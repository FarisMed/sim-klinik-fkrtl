import { UnitAccessService, type UnitActor } from '../core/unit-access.service';
import { activeClinicalVisitScope } from '../../clinic-care-scope';
import { ACTIVE_OUTPATIENT_SEP, assertAdmitted, hasPaidPrescription } from '../reg/queue-flow';
import { lockClinicVisit } from '../../clinic-visit-lock';
import { clinicDate, clinicDayStart, DAY_MS } from '../../clinic-date';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { BilService } from '../bil/bil.service';
import { CreateMedicineDto, hasInitialStock } from './dto/create-medicine.dto';
import { ReceiveStockDto } from './dto/receive-stock.dto';
import { CreatePrescriptionDto } from './dto/create-prescription.dto';
import { UpdateMedicineDto } from './dto/update-medicine.dto';
import { AdjustStockDto } from './dto/adjust-stock.dto';
import {
  assertAdjustmentQuantity,
  assertPurchasePrice,
  assertReceiptQuantity,
  assertStockBalance,
  normalizeAdjustmentReason,
  normalizeBatchNumber,
  parseInventoryDate,
} from './inventory-validation';
import {
  canonicalReceipt,
  isReceiptRequestConflict,
  receiptResponse,
  replayReceipt,
} from './receipt-idempotency';

const PRESCRIPTION_INCLUDE = {
  encounter: {
    select: {
      id: true,
      encounterNumber: true,
      status: true,
      registration: {
        select: {
          id: true,
          registrationNumber: true,
          payerType: true,
          patient: {
            select: {
              id: true,
              mrn: true,
              fullName: true,
              allergiesNote: true,
            },
          },
          polyclinic: { select: { id: true, code: true, name: true } },
        },
      },
    },
  },
  prescriber: { select: { id: true, fullName: true, sipNumber: true } },
  items: {
    include: {
      medicine: {
        select: {
          id: true,
          code: true,
          name: true,
          genericName: true,
          dosageForm: true,
          strength: true,
          unit: true,
        },
      },
    },
    orderBy: { createdAt: 'asc' as const },
  },
};

type PrescriptionReleaseStatus = 'READY' | 'RME_PENDING' | 'SEP_PENDING' | 'PAYMENT_PENDING' | 'CLOSED';

const ALLOWED_PRESCRIPTION_STATUS = ['ORDERED', 'VERIFIED', 'DISPENSED', 'CANCELLED'];
@Injectable()
export class PhaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly billing: BilService,
    private readonly unitAccess: UnitAccessService,
  ) {}

  private async audit(
    tx: Prisma.TransactionClient,
    input: {
      actorId: string;
      action: string;
      entityType: string;
      entityId: string;
      metadata?: Prisma.InputJsonValue;
      ipAddress?: string;
    },
  ) {
    await tx.coreAuditLog.create({
      data: {
        actorId: input.actorId,
        moduleCode: 'PHA',
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId,
        metadata: input.metadata ?? Prisma.JsonNull,
        ipAddress: input.ipAddress,
      },
    });
  }

  private async lockMedicine(tx: Prisma.TransactionClient, medicineId: string) {
    const rows = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM pha_medicines WHERE id = ${medicineId} FOR UPDATE
    `;
    if (!rows.length) throw new NotFoundException('Master obat tidak ditemukan');
  }

  // Call under the medicine lock. Physical stock includes expired batches.
  private async physicalBalanceAfter(tx: Prisma.TransactionClient, medicineId: string, delta: number) {
    const [row] = await tx.$queryRaw<Array<{ total: bigint }>>`
      SELECT COALESCE(SUM(remaining_qty), 0::bigint) AS total
      FROM pha_stock_batches WHERE medicine_id = ${medicineId}
    `;
    const balance = Number(row.total + BigInt(delta));
    assertStockBalance(balance, 'stok fisik');
    return balance;
  }

  private async lockPrescription(tx: Prisma.TransactionClient, prescriptionId: string) {
    await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM pha_prescriptions WHERE id = ${prescriptionId} FOR UPDATE
    `;
  }

  private async generatePrescriptionNumber(tx: Prisma.TransactionClient, yyyymmdd: string): Promise<string> {
    const prefix = `RX-${yyyymmdd}-`;
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`PHA:${prefix}`}))::text AS lock_status`;
    const count = await tx.phaPrescription.count({
      where: { prescriptionNumber: { startsWith: prefix } },
    });
    let seq = count + 1;
    while (true) {
      const candidate = `${prefix}${String(seq).padStart(4, '0')}`;
      const exists = await tx.phaPrescription.findUnique({
        where: { prescriptionNumber: candidate },
        select: { id: true },
      });
      if (!exists) return candidate;
      seq += 1;
    }
  }

  async listMedicines(query?: string, roleCode?: string) {
    const trimmed = query?.trim();
    if (trimmed && trimmed.length > 100) throw new BadRequestException('Pencarian maksimal 100 karakter');
    const medicines = await this.prisma.phaMedicine.findMany({
      where: trimmed
        ? {
            isActive: true,
            OR: [
              { code: { contains: trimmed, mode: 'insensitive' } },
              { name: { contains: trimmed, mode: 'insensitive' } },
              { genericName: { contains: trimmed, mode: 'insensitive' } },
            ],
          }
        : { isActive: true },
      orderBy: { name: 'asc' },
      include: {
        batches: {
          where: { remainingQty: { gt: 0 }, expiredDate: { gt: clinicDate() } },
          select: {
            id: true,
            medicineId: true,
            batchNumber: true,
            expiredDate: true,
            initialQty: true,
            remainingQty: true,
            purchasePrice: roleCode === 'ADMIN' || roleCode === 'PHARMACY',
            receivedAt: true,
            createdAt: true,
            updatedAt: true,
          },
          orderBy: [{ expiredDate: 'asc' }, { receivedAt: 'asc' }],
        },
      },
    });

    return medicines.map((medicine) => {
      const totalStock = medicine.batches.reduce((acc, batch) => acc + batch.remainingQty, 0);
      return { ...medicine, totalStock, isLowStock: totalStock <= medicine.minStock };
    });
  }

  async createMedicine(dto: CreateMedicineDto, actorId: string, ip?: string) {
    const normalizedCode = dto.code.trim().toUpperCase();
    if (!normalizedCode) throw new BadRequestException('Kode obat wajib diisi');
    let initial: { batchNumber: string; expiredDate: string; quantity: number } | undefined;
    if (hasInitialStock(dto)) {
      if (dto.initialBatchNumber === undefined || dto.initialExpiredDate === undefined || dto.initialQty === undefined) {
        throw new BadRequestException('Nomor batch, tanggal kedaluwarsa, dan jumlah stok awal wajib diisi bersama');
      }
      assertReceiptQuantity(dto.initialQty);
      assertPurchasePrice(dto.purchasePrice);
      initial = {
        batchNumber: normalizeBatchNumber(dto.initialBatchNumber),
        expiredDate: dto.initialExpiredDate,
        quantity: dto.initialQty,
      };
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        const created = await tx.phaMedicine.create({
          data: {
            code: normalizedCode,
            kfaCode: dto.kfaCode?.trim() || null,
            dphoCode: dto.dphoCode?.trim() || null,
            itemKind: dto.itemKind ?? null, drugClass: dto.drugClass ?? null,
            packagingUnit: dto.packagingUnit?.trim() || null, unitsPerPackage: dto.unitsPerPackage ?? null,
            isDummy: dto.isDummy ?? true,
            name: dto.name.trim(),
            genericName: dto.genericName?.trim() || null,
            dosageForm: dto.dosageForm ?? 'TABLET',
            strength: dto.strength?.trim() || null,
            unit: dto.unit?.trim().toUpperCase() || 'TABLET',
            unitPrice: new Prisma.Decimal(dto.unitPrice),
            minStock: dto.minStock ?? 10,
            isFornas: dto.isFornas ?? true,
            isActive: true,
          },
        });

        if (initial) {
          const expiredDate = parseInventoryDate(initial.expiredDate);
          if (expiredDate <= clinicDate()) throw new BadRequestException('Batch awal harus belum kedaluwarsa');
          const batch = await tx.phaStockBatch.create({
            data: {
              medicineId: created.id,
              batchNumber: initial.batchNumber,
              expiredDate,
              initialQty: initial.quantity,
              remainingQty: initial.quantity,
              purchasePrice: new Prisma.Decimal(dto.purchasePrice ?? 0),
            },
          });
          await tx.phaStockMovement.create({
            data: {
              medicineId: created.id,
              batchId: batch.id,
              movementType: 'IN_PURCHASE',
              quantity: initial.quantity,
              balanceAfter: initial.quantity,
              referenceType: 'ManualReceive',
              referenceId: batch.id,
              notes: 'Stok awal master obat',
              createdBy: actorId,
            },
          });
          await this.audit(tx, {
            actorId,
            action: 'STOCK_RECEIVE',
            entityType: 'PhaMedicine',
            entityId: created.id,
            metadata: { batchNumber: batch.batchNumber, addedQty: initial.quantity, balanceAfter: initial.quantity },
            ipAddress: ip,
          });
        }
        await this.audit(tx, {
          actorId,
          action: 'MEDICINE_CREATE',
          entityType: 'PhaMedicine',
          entityId: created.id,
          metadata: { code: created.code, name: created.name },
          ipAddress: ip,
        });
        return created;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException(`Kode obat ${normalizedCode} sudah terdaftar`);
      }
      throw error;
    }
  }

  async updateMedicine(id: string, dto: UpdateMedicineDto, actorId: string, ip?: string) {
    const patch: Prisma.PhaMedicineUpdateInput = {};
    if (dto.code !== undefined) patch.code = dto.code.trim().toUpperCase();
    if (dto.kfaCode !== undefined) patch.kfaCode = dto.kfaCode?.trim() || null;
    if (dto.dphoCode !== undefined) patch.dphoCode = dto.dphoCode?.trim() || null;
    if (dto.itemKind !== undefined) patch.itemKind = dto.itemKind;
    if (dto.drugClass !== undefined) patch.drugClass = dto.drugClass;
    if (dto.packagingUnit !== undefined) patch.packagingUnit = dto.packagingUnit?.trim() || null;
    if (dto.unitsPerPackage !== undefined) patch.unitsPerPackage = dto.unitsPerPackage;
    if (dto.name !== undefined) patch.name = dto.name.trim();
    if (dto.genericName !== undefined) patch.genericName = dto.genericName?.trim() || null;
    if (dto.dosageForm !== undefined) patch.dosageForm = dto.dosageForm;
    if (dto.strength !== undefined) patch.strength = dto.strength?.trim() || null;
    if (dto.unit !== undefined) patch.unit = dto.unit.trim().toUpperCase();
    if (dto.unitPrice !== undefined) patch.unitPrice = new Prisma.Decimal(dto.unitPrice);
    if (dto.minStock !== undefined) patch.minStock = dto.minStock;
    if (dto.isFornas !== undefined) patch.isFornas = dto.isFornas;
    if (dto.isActive !== undefined) patch.isActive = dto.isActive;
    if (!Object.keys(patch).length) throw new BadRequestException('Tidak ada data obat yang diubah');
    try {
      return await this.prisma.$transaction(async (tx) => {
        const updated = await tx.phaMedicine.update({ where: { id }, data: patch });
        await this.audit(tx, {
          actorId, action: 'MEDICINE_UPDATE', entityType: 'PhaMedicine', entityId: id,
          metadata: { fields: Object.keys(patch) }, ipAddress: ip,
        });
        return updated;
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        throw new NotFoundException('Master obat tidak ditemukan');
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException('Kode obat sudah digunakan');
      }
      throw error;
    }
  }

  async receiveStock(medicineId: string, dto: ReceiveStockDto, actorId: string, ip?: string) {
    const request = canonicalReceipt(medicineId, dto, actorId);
    const { requestId, batchNumber: normalizedBatch, expiredDate: expDate, quantity } = request;
    const applyReceipt = async (tx: Prisma.TransactionClient) => {
      // A separate READ COMMITTED lookup sees the preceding lock holder's commit.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(
        hashtextextended(${'pha-stock-receipt:' + requestId}, 0)
      )::text AS lock_status`;
      const previous = await tx.phaStockReceipt.findUnique({ where: { requestId } });
      if (previous) return replayReceipt(previous, request);

      await this.lockMedicine(tx, medicineId);
      const medicine = await tx.phaMedicine.findUnique({ where: { id: medicineId }, select: { isActive: true } });
      if (!medicine) throw new NotFoundException('Master obat tidak ditemukan');
      if (!medicine.isActive) throw new ConflictException('Penerimaan stok obat nonaktif ditolak');
      if (expDate <= clinicDate()) throw new BadRequestException('Tanggal kedaluwarsa penerimaan harus di masa depan');
      const existing = await tx.phaStockBatch.findUnique({
        where: { medicineId_batchNumber: { medicineId, batchNumber: normalizedBatch } },
      });
      const balanceAfter = await this.physicalBalanceAfter(tx, medicineId, quantity);
      let batch;
      if (existing) {
        if (existing.expiredDate.getTime() !== expDate.getTime()) {
          throw new ConflictException('Tanggal kedaluwarsa batch yang sama tidak boleh diubah saat penerimaan ulang');
        }
        assertStockBalance(existing.initialQty + quantity, 'jumlah awal batch');
        assertStockBalance(existing.remainingQty + quantity, 'sisa batch');
        batch = await tx.phaStockBatch.update({
          where: { id: existing.id },
          data: { remainingQty: { increment: quantity }, initialQty: { increment: quantity } },
        });
      } else {
        batch = await tx.phaStockBatch.create({
          data: {
            medicineId,
            batchNumber: normalizedBatch,
            expiredDate: expDate,
            initialQty: quantity,
            remainingQty: quantity,
            purchasePrice: request.submittedPurchasePrice ?? new Prisma.Decimal(0),
          },
        });
      }
      const movement = await tx.phaStockMovement.create({
        data: {
          medicineId, batchId: batch.id, movementType: 'IN_PURCHASE', quantity,
          balanceAfter, referenceType: 'ManualReceive', referenceId: batch.id,
          notes: request.notes ?? `Penerimaan batch ${normalizedBatch}`, createdBy: actorId,
        },
        select: { id: true },
      });
      await this.audit(tx, {
        actorId, action: 'STOCK_RECEIVE', entityType: 'PhaMedicine', entityId: medicineId,
        metadata: { batchNumber: normalizedBatch, addedQty: quantity, balanceAfter }, ipAddress: ip,
      });
      const receipt = await tx.phaStockReceipt.create({
        data: { ...request, batchId: batch.id, movementId: movement.id, balanceAfter },
      });
      return receiptResponse(receipt);
    };

    const options = { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted };
    try {
      return await this.prisma.$transaction(applyReceipt, options);
    } catch (error) {
      // Only recover the request PK race after all losing inventory writes roll back.
      if (!isReceiptRequestConflict(error)) throw error;
      return this.prisma.$transaction(async (tx) => {
        const winner = await tx.phaStockReceipt.findUnique({ where: { requestId } });
        if (!winner) throw error;
        return replayReceipt(winner, request);
      }, options);
    }
  }

  async adjustStock(medicineId: string, dto: AdjustStockDto, actorId: string, ip?: string) {
    if (dto.movementType !== 'ADJUSTMENT' && dto.movementType !== 'EXPIRED_WRITE_OFF') {
      throw new BadRequestException('Jenis penyesuaian stok tidak valid');
    }
    assertAdjustmentQuantity(dto.quantityChange);
    const reason = normalizeAdjustmentReason(dto.reason);
    if (dto.movementType === 'EXPIRED_WRITE_OFF' && dto.quantityChange >= 0) {
      throw new BadRequestException('Write-off kedaluwarsa harus mengurangi stok');
    }
    return this.prisma.$transaction(async (tx) => {
      await this.lockMedicine(tx, medicineId);
      const batch = await tx.phaStockBatch.findFirst({ where: { id: dto.batchId, medicineId } });
      if (!batch) throw new NotFoundException('Batch obat tidak ditemukan');
      if (dto.movementType === 'EXPIRED_WRITE_OFF' && batch.expiredDate > clinicDate()) {
        throw new BadRequestException('Write-off hanya diperbolehkan untuk batch yang sudah kedaluwarsa');
      }
      const rows = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM pha_stock_batches WHERE id = ${batch.id} FOR UPDATE
      `;
      if (!rows.length) throw new NotFoundException('Batch obat tidak ditemukan');
      const latest = await tx.phaStockBatch.findUnique({ where: { id: batch.id } });
      if (!latest) throw new NotFoundException('Batch obat tidak ditemukan');
      const nextQty = latest.remainingQty + dto.quantityChange;
      if (nextQty < 0) throw new ConflictException('Penyesuaian ditolak: stok batch tidak mencukupi');
      assertStockBalance(nextQty, 'sisa batch');
      const balanceAfter = await this.physicalBalanceAfter(tx, medicineId, dto.quantityChange);
      await tx.phaStockBatch.update({ where: { id: batch.id }, data: { remainingQty: nextQty } });
      await tx.phaStockMovement.create({
        data: {
          medicineId, batchId: batch.id, movementType: dto.movementType, quantity: dto.quantityChange,
          balanceAfter, referenceType: 'ManualAdjust', referenceId: batch.id,
          notes: reason, createdBy: actorId,
        },
      });
      await this.audit(tx, {
        actorId, action: dto.movementType === 'EXPIRED_WRITE_OFF' ? 'STOCK_EXPIRED_WRITE_OFF' : 'STOCK_ADJUSTMENT',
        entityType: 'PhaStockBatch', entityId: batch.id,
        metadata: { medicineId, quantityChange: dto.quantityChange, reason, balanceAfter }, ipAddress: ip,
      });
      return { medicineId, batchId: batch.id, movementType: dto.movementType, quantityChange: dto.quantityChange, balanceAfter };
    });
  }

  async createPrescription(dto: CreatePrescriptionDto, actorId: string, roleCode: string, ip?: string) {
    if (roleCode !== 'DOCTOR') throw new ForbiddenException('Resep memerlukan dokter aktif');
    return this.prisma.$transaction(async (tx) => {
      const locator = await tx.clnEncounter.findUnique({ where: { id: dto.encounterId }, select: { registrationId: true } });
      if (!locator) throw new NotFoundException('Encounter klinis tidak ditemukan');
      await lockClinicVisit(tx, locator.registrationId);
      const encounter = await tx.clnEncounter.findUnique({
        where: { id: dto.encounterId },
        include: { registration: { include: { queue: true } } },
      });
      if (!encounter) throw new NotFoundException('Encounter klinis tidak ditemukan');
      if (encounter.practitionerId !== actorId || !await tx.coreUser.findFirst({
        where: { id: actorId, isActive: true, role: { code: 'DOCTOR' } }, select: { id: true },
      })) {
        throw new ForbiddenException('Dokter hanya dapat membuat resep pada encounter miliknya');
      }
      await this.unitAccess.assertUnit(tx, { sub: actorId, role: roleCode }, encounter.registration.polyclinicId);
      if (dto.requestId) {
        const existing = await tx.phaPrescription.findUnique({
          where: { id: dto.requestId }, include: PRESCRIPTION_INCLUDE,
        });
        if (existing) {
          const savedItems = existing.items.map((item) => JSON.stringify([
            item.medicineId, item.quantity, item.dosageSigna, item.route, item.notes,
          ])).sort();
          const submittedItems = dto.items.map((item) => JSON.stringify([
            item.medicineId, item.quantity, item.dosageSigna.trim(), item.route ?? 'ORAL', item.notes?.trim() || null,
          ])).sort();
          if (existing.encounterId !== encounter.id || existing.prescriberId !== actorId ||
              existing.notes !== (dto.notes?.trim() || null) ||
              JSON.stringify(savedItems) !== JSON.stringify(submittedItems)) {
            throw new ConflictException('Permintaan e-resep sudah digunakan untuk rincian yang berbeda.');
          }
          return existing;
        }
      }
      if (encounter.status !== 'IN_PROGRESS' || encounter.registration.status === 'CANCELLED') {
        throw new ConflictException('Resep hanya dapat dibuat pada encounter yang masih aktif');
      }
      if (encounter.registration.queue?.stage) {
        const queue = encounter.registration.queue;
        await assertAdmitted(tx, encounter.registration, queue);
        if (queue.stage !== 'DOCTOR' || queue.status !== 'IN_SERVICE') {
          throw new ConflictException('Mulai pelayanan dokter sebelum menerbitkan resep.');
        }
      }
      const medicineIds = [...new Set(dto.items.map((item) => item.medicineId))];
      const medicines = await tx.phaMedicine.findMany({ where: { id: { in: medicineIds }, isActive: true } });
      if (medicines.length !== medicineIds.length) throw new BadRequestException('Sebagian obat tidak ditemukan atau nonaktif');
      const medicineMap = new Map(medicines.map((medicine) => [medicine.id, medicine]));
      const createdAt = new Date();
      const yyyymmdd = clinicDate(createdAt).toISOString().slice(0, 10).replace(/-/g, '');
      const prescriptionNumber = await this.generatePrescriptionNumber(tx, yyyymmdd);
      const created = await tx.phaPrescription.create({
        data: {
          ...(dto.requestId ? { id: dto.requestId } : {}),
          prescriptionNumber, encounterId: encounter.id, createdAt,
          prescriberId: actorId,
          status: 'ORDERED', notes: dto.notes?.trim() || null,
          isDummy: true, createdBy: actorId, updatedBy: actorId,
          items: {
            create: dto.items.map((item) => {
              const medicine = medicineMap.get(item.medicineId)!;
              const unitPrice = medicine.unitPrice;
              return {
                medicineId: medicine.id,
                quantity: item.quantity,
                dispensedQty: 0,
                dosageSigna: item.dosageSigna.trim(),
                route: item.route ?? 'ORAL',
                unitPrice,
                subtotal: unitPrice.mul(item.quantity),
                notes: item.notes?.trim() || null,
              };
            }),
          },
        },
        include: PRESCRIPTION_INCLUDE,
      });
      await this.audit(tx, {
        actorId, action: 'PRESCRIPTION_CREATE', entityType: 'PhaPrescription', entityId: created.id,
        metadata: { prescriptionNumber, encounterNumber: encounter.encounterNumber, itemCount: created.items.length }, ipAddress: ip,
      });
      return created;
    });
  }

  private prescriptionScope(actor?: UnitActor): Prisma.PhaPrescriptionWhereInput {
    if (!actor || !this.unitAccess.enforced() || !['DOCTOR', 'NURSE'].includes(actor.role)) return {};
    return { encounter: { registration: {
      AND: [activeClinicalVisitScope(actor.sub, actor.role), { polyclinic: this.unitAccess.unitScope(actor) }],
    } } };
  }

  async listPrescriptions(filters: { status?: string; date?: string; q?: string; visitId?: string; invoiceId?: string; prescriptionId?: string } = {}, showReleaseStatus = false, actor?: UnitActor) {
    if (filters.status && !ALLOWED_PRESCRIPTION_STATUS.includes(filters.status)) {
      throw new BadRequestException('Filter status resep tidak valid');
    }
    const q = filters.q?.trim();
    if (q && q.length > 100) throw new BadRequestException('Pencarian maksimal 100 karakter');
    let createdAt: Prisma.DateTimeFilter | undefined;
    if (filters.date) {
      const day = this.parseExpiry(filters.date);
      createdAt = { gte: clinicDayStart(day), lt: clinicDayStart(new Date(day.getTime() + DAY_MS)) };
    }
    if (filters.visitId) this.assertUuid(filters.visitId, 'visitId');
    if (filters.invoiceId) this.assertUuid(filters.invoiceId, 'invoiceId');
    if (filters.prescriptionId) this.assertUuid(filters.prescriptionId, 'prescriptionId');
    const prescriptions = await this.prisma.phaPrescription.findMany({
      where: {
        ...(filters.prescriptionId ? { id: filters.prescriptionId } : {}),
        AND: [this.prescriptionScope(actor), ...(filters.visitId ? [{ encounter: { registrationId: filters.visitId } }] : [])],
        ...(filters.invoiceId ? { encounter: { registration: {
          invoices: { some: { id: filters.invoiceId, status: { not: 'VOID' } } },
        } } } : {}),
        ...(filters.status ? { status: filters.status } : {}),
        ...(createdAt ? { createdAt } : {}),
        ...(q ? {
          OR: [
            { prescriptionNumber: { contains: q, mode: 'insensitive' } },
            { encounter: { encounterNumber: { contains: q, mode: 'insensitive' } } },
            { encounter: { registration: { registrationNumber: { contains: q, mode: 'insensitive' } } } },
            { encounter: { registration: { patient: { mrn: { contains: q, mode: 'insensitive' } } } } },
            { encounter: { registration: { patient: { fullName: { contains: q, mode: 'insensitive' } } } } },
          ],
        } : {}),
      },
      take: 100,
      orderBy: { createdAt: 'desc' },
      include: {
        ...PRESCRIPTION_INCLUDE,
        serviceTicket: showReleaseStatus ? { select: { displayNumber: true, status: true, lane: true } } : false,
      },
    });
    if (!showReleaseStatus || !prescriptions.length) return prescriptions;
    const registrationIds = [...new Set(prescriptions.map((rx) => rx.encounter.registration.id))];
    const registrations = await this.prisma.regRegistration.findMany({
      where: { id: { in: registrationIds } },
      select: {
        id: true, status: true, payerType: true, careType: true, registrationDate: true,
        bpjsSepRecords: { where: ACTIVE_OUTPATIENT_SEP, select: { sepDate: true } },
        invoices: {
          where: { status: 'PAID', remainingAmount: 0 },
          select: { items: { where: { referenceType: 'PHA_PRESCRIPTION_ITEM' }, select: { referenceId: true } } },
        },
      },
    });
    const byRegistration = new Map(registrations.map((registration) => [registration.id, {
      ...registration,
      paidItemIds: new Set(registration.invoices.flatMap((invoice) => invoice.items.map((item) => item.referenceId))),
    }]));
    return prescriptions.map((rx) => {
      const registration = byRegistration.get(rx.encounter.registration.id);
      const releaseStatus = registration
        ? this.prescriptionReleaseStatus(
          rx.status, rx.encounter.status, registration,
          registration.bpjsSepRecords.some((record) => record.sepDate.getTime() === registration.registrationDate.getTime()),
          rx.items.length > 0 && rx.items.every((item) => registration.paidItemIds.has(item.id)),
        )
        : 'CLOSED';
      return { ...rx, releaseStatus };
    });
  }

  private prescriptionReleaseStatus(
    prescriptionStatus: string,
    encounterStatus: string,
    registration: { status: string; careType: string; payerType: string },
    hasActiveSep: boolean,
    paid: boolean,
  ): PrescriptionReleaseStatus {
    if (registration.status === 'CANCELLED' || !['ORDERED', 'VERIFIED'].includes(prescriptionStatus)) return 'CLOSED';
    if (registration.careType === 'OUTPATIENT' && ['SELF_PAY', 'BPJS'].includes(registration.payerType)) {
      if (!['SIGNED', 'AMENDED'].includes(encounterStatus)) return 'RME_PENDING';
      if (registration.payerType === 'BPJS' && !hasActiveSep) return 'SEP_PENDING';
      if (registration.payerType === 'SELF_PAY' && !paid) return 'PAYMENT_PENDING';
    }
    return 'READY';
  }

  async getPrescription(id: string, actor: UnitActor) {
    const prescription = await this.prisma.phaPrescription.findFirst({
      where: { id, AND: [this.prescriptionScope(actor)] }, include: PRESCRIPTION_INCLUDE,
    });
    if (!prescription) throw new NotFoundException('e-Resep tidak ditemukan');
    return prescription;
  }

  async verifyPrescription(id: string, actorId: string, ip?: string) {
    return this.prisma.$transaction(async (tx) => {
      await this.lockPrescription(tx, id);
      const existing = await tx.phaPrescription.findUnique({ where: { id }, select: { status: true, prescriptionNumber: true } });
      if (!existing) throw new NotFoundException('e-Resep tidak ditemukan');
      if (existing.status !== 'ORDERED') throw new ConflictException('Hanya resep ORDERED yang dapat diverifikasi');
      const result = await tx.phaPrescription.update({
        where: { id }, data: { status: 'VERIFIED', updatedBy: actorId }, include: PRESCRIPTION_INCLUDE,
      });
      await this.audit(tx, {
        actorId, action: 'PRESCRIPTION_VERIFY', entityType: 'PhaPrescription', entityId: id,
        metadata: { prescriptionNumber: existing.prescriptionNumber }, ipAddress: ip,
      });
      return result;
    });
  }

  async cancelPrescription(id: string, reason: string, actorId: string, roleCode: string, ip?: string) {
    const cleanReason = reason?.trim();
    if (!cleanReason || cleanReason.length < 3 || cleanReason.length > 300) {
      throw new BadRequestException('Alasan pembatalan wajib diisi (3–300 karakter)');
    }
    return this.prisma.$transaction(async (tx) => {
      const locator = await tx.phaPrescription.findUnique({ where: { id }, select: { encounter: { select: { registrationId: true } } } });
      if (!locator) throw new NotFoundException('e-Resep tidak ditemukan');
      await lockClinicVisit(tx, locator.encounter.registrationId);
      await this.lockPrescription(tx, id);
      const existing = await tx.phaPrescription.findUniqueOrThrow({
        where: { id },
        select: { status: true, prescriberId: true, prescriptionNumber: true, items: { select: { id: true } },
          encounter: { select: { registration: { select: { polyclinicId: true } } } } },
      });
      if (roleCode === 'DOCTOR' && existing.prescriberId !== actorId) {
        throw new ForbiddenException('Dokter hanya dapat membatalkan resep yang diterbitkannya.');
      }
      await this.unitAccess.assertUnit(tx, { sub: actorId, role: roleCode }, existing.encounter.registration.polyclinicId);
      if (!['ORDERED', 'VERIFIED'].includes(existing.status)) throw new ConflictException('Resep yang sudah diserahkan atau dibatalkan tidak dapat dibatalkan');
      await this.billing.removeUnpaidPrescriptionItems(
        tx, locator.encounter.registrationId, existing.items.map((item) => item.id), actorId, ip,
      );
      const result = await tx.phaPrescription.update({
        where: { id }, data: { status: 'CANCELLED', cancelReason: cleanReason, updatedBy: actorId }, include: PRESCRIPTION_INCLUDE,
      });
      await tx.regServiceTicket.updateMany({
        where: { prescriptionId: id }, data: { status: 'CANCELLED' },
      });
      await this.audit(tx, {
        actorId, action: 'PRESCRIPTION_CANCEL', entityType: 'PhaPrescription', entityId: id,
        metadata: { prescriptionNumber: existing.prescriptionNumber, reasonCode: 'PRESCRIPTION_CANCELLED' }, ipAddress: ip,
      });
      return result;
    });
  }

  async dispensePrescription(prescriptionId: string, actorId: string, ip?: string) {
    const now = new Date();
    const result = await this.prisma.$transaction(async (tx) => {
      const locator = await tx.phaPrescription.findUnique({
        where: { id: prescriptionId }, select: { encounter: { select: { registrationId: true } } },
      });
      if (!locator) throw new NotFoundException('e-Resep tidak ditemukan');
      await lockClinicVisit(tx, locator.encounter.registrationId);
      await this.lockPrescription(tx, prescriptionId);
      const rx = await tx.phaPrescription.findUnique({
        where: { id: prescriptionId },
        include: { items: { include: { medicine: true } }, encounter: { include: { registration: true } } },
      });
      if (!rx) throw new NotFoundException('e-Resep tidak ditemukan');
      if (rx.status !== 'VERIFIED') {
        if (rx.status === 'DISPENSED') throw new ConflictException('e-Resep ini sudah diserahkan (DISPENSED)');
        throw new ConflictException('Resep harus diverifikasi sebelum diserahkan');
      }
      if (!rx.items.length) throw new ConflictException('Resep tidak memiliki item obat');
      const registration = rx.encounter.registration;
      const isOutpatient = registration.careType === 'OUTPATIENT';
      const sep = isOutpatient && registration.payerType === 'BPJS'
        ? await tx.bpjsSepRecord.findFirst({
          where: { ...ACTIVE_OUTPATIENT_SEP, registrationId: registration.id, sepDate: registration.registrationDate }, select: { id: true },
        })
        : null;
      const paid = isOutpatient && registration.payerType === 'SELF_PAY'
        ? await hasPaidPrescription(tx, registration.id, rx.items.map((item) => item.id))
        : false;
      const releaseStatus = this.prescriptionReleaseStatus(
        rx.status, rx.encounter.status, registration, Boolean(sep), paid,
      );
      if (releaseStatus !== 'READY') {
        const reasons = {
          CLOSED: 'Obat tidak dapat diserahkan untuk registrasi yang dibatalkan.',
          RME_PENDING: 'RME harus ditandatangani sebelum obat diserahkan.',
          SEP_PENDING: 'SEP rawat jalan aktif diperlukan sebelum obat diserahkan.',
          PAYMENT_PENDING: 'Tagihan yang mencakup resep ini harus lunas sebelum obat diserahkan.',
        };
        throw new ConflictException(reasons[releaseStatus]);
      }

      const stationTicket = await tx.regServiceTicket.findUnique({
        where: { prescriptionId }, select: { id: true, status: true, lane: true },
      });
      if (stationTicket && (stationTicket.status !== 'IN_SERVICE' || !stationTicket.lane)) {
        throw new ConflictException('Pilih jalur resep dan mulai pelayanan antrean farmasi sebelum penyerahan.');
      }

      // Lock medicine rows in a stable order. Stock receipt and adjustment also lock these rows.
      const medicineIds = [...new Set(rx.items.map((item) => item.medicineId))].sort();
      for (const medicineId of medicineIds) await this.lockMedicine(tx, medicineId);
      for (const item of rx.items) {
        const batches = await tx.phaStockBatch.findMany({
          where: { medicineId: item.medicineId, remainingQty: { gt: 0 }, expiredDate: { gt: clinicDate() } },
          orderBy: [{ expiredDate: 'asc' }, { receivedAt: 'asc' }, { id: 'asc' }],
        });
        const totalAvailable = batches.reduce((sum, batch) => sum + batch.remainingQty, 0);
        if (totalAvailable < item.quantity) {
          throw new ConflictException(`Stok FEFO tidak mencukupi untuk ${item.medicine.name} (tersedia: ${totalAvailable}, diminta: ${item.quantity})`);
        }
        let remaining = item.quantity;
        for (const batch of batches) {
          if (remaining <= 0) break;
          const take = Math.min(batch.remainingQty, remaining);
          const update = await tx.phaStockBatch.updateMany({
            where: { id: batch.id, remainingQty: { gte: take }, expiredDate: { gt: clinicDate() } },
            data: { remainingQty: { decrement: take } },
          });
          if (update.count !== 1) throw new ConflictException('Stok batch berubah bersamaan; silakan ulangi dispensing');
          const balanceAfter = await this.physicalBalanceAfter(tx, item.medicineId, 0);
          await tx.phaStockMovement.create({
            data: {
              medicineId: item.medicineId, batchId: batch.id, movementType: 'OUT_DISPENSE', quantity: -take,
              balanceAfter,
              referenceType: 'PhaPrescription', referenceId: rx.id,
              notes: `Penyerahan resep ${rx.prescriptionNumber} (FEFO batch ${batch.batchNumber})`, createdBy: actorId,
            },
          });
          remaining -= take;
        }
        if (remaining !== 0) throw new ConflictException('Stok batch tidak cukup untuk menyelesaikan dispensing');
        await tx.phaPrescriptionItem.update({ where: { id: item.id }, data: { dispensedQty: item.quantity } });
      }
      const dispensed = await tx.phaPrescription.update({
        where: { id: rx.id }, data: { status: 'DISPENSED', dispensedBy: actorId, dispensedAt: now, updatedBy: actorId },
        include: PRESCRIPTION_INCLUDE,
      });
      await this.audit(tx, {
        actorId, action: 'PRESCRIPTION_DISPENSE', entityType: 'PhaPrescription', entityId: dispensed.id,
        metadata: {
          prescriptionNumber: dispensed.prescriptionNumber,
          registrationNumber: rx.encounter.registration.registrationNumber,
          items: rx.items.map((item) => ({ medicineId: item.medicineId, quantity: item.quantity, subtotal: item.subtotal.toString() })),
        }, ipAddress: ip,
      });
      if (stationTicket) await tx.regServiceTicket.update({ where: { id: stationTicket.id }, data: { status: 'DONE' } });
      if (!isOutpatient || registration.payerType !== 'SELF_PAY') {
        await this.billing.reconcileDispensing(tx, registration, actorId, ip);
      }
      return dispensed;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
    return result;
  }

  async listBatches(filters: { medicineId?: string; q?: string; status?: string; page?: string; pageSize?: string }) {
    const { medicineId, q, status = 'ALL' } = filters;
    if (medicineId !== undefined) this.assertUuid(medicineId, 'medicineId');
    if (q !== undefined && (typeof q !== 'string' || q.trim().length > 100)) {
      throw new BadRequestException('Pencarian maksimal 100 karakter');
    }
    const page = Number(filters.page ?? '1');
    const pageSize = Number(filters.pageSize ?? '50');
    if (!Number.isSafeInteger(page) || page < 1 || !Number.isSafeInteger(pageSize) ||
        pageSize < 1 || pageSize > 100 || (page - 1) * pageSize > 2_147_483_647) {
      throw new BadRequestException('Halaman atau ukuran halaman tidak valid');
    }
    const today = clinicDate();
    const statuses: Record<string, Prisma.PhaStockBatchWhereInput> = {
      ALL: {},
      AVAILABLE: { remainingQty: { gt: 0 }, expiredDate: { gt: today } },
      EXPIRED: { remainingQty: { gt: 0 }, expiredDate: { lte: today } },
      DEPLETED: { remainingQty: 0 },
    };
    if (!Object.hasOwn(statuses, status)) throw new BadRequestException('Status batch tidak valid');
    const search = q?.trim();
    const where: Prisma.PhaStockBatchWhereInput = {
      ...statuses[status],
      ...(medicineId ? { medicineId } : {}),
      ...(search ? { OR: [
        { batchNumber: { contains: search, mode: 'insensitive' } },
        { medicine: { name: { contains: search, mode: 'insensitive' } } },
        { medicine: { code: { contains: search, mode: 'insensitive' } } },
      ] } : {}),
    };
    const [total, items] = await this.prisma.$transaction([
      this.prisma.phaStockBatch.count({ where }),
      this.prisma.phaStockBatch.findMany({
        where, skip: (page - 1) * pageSize, take: pageSize,
        orderBy: [{ expiredDate: 'asc' }, { id: 'asc' }],
        select: {
          id: true, medicineId: true, batchNumber: true, expiredDate: true, remainingQty: true,
          medicine: { select: { id: true, code: true, name: true, unit: true } },
        },
      }),
    ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
    return { total, page, pageSize, asOfDate: today.toISOString().slice(0, 10), items };
  }

  async listStockMovements(filters: { medicineId?: string; batchId?: string; movementType?: string; from?: string; to?: string } = {}) {
    const allowedTypes = ['IN_PURCHASE', 'OUT_DISPENSE', 'ADJUSTMENT', 'EXPIRED_WRITE_OFF'];
    if (filters.movementType && !allowedTypes.includes(filters.movementType)) throw new BadRequestException('Jenis mutasi tidak valid');
    if (filters.medicineId) this.assertUuid(filters.medicineId, 'medicineId');
    if (filters.batchId) this.assertUuid(filters.batchId, 'batchId');
    const createdAt: Prisma.DateTimeFilter = {};
    const from = filters.from ? this.parseExpiry(filters.from) : undefined;
    const to = filters.to ? this.parseExpiry(filters.to) : undefined;
    if (from && to && from > to) throw new BadRequestException('Rentang tanggal mutasi tidak valid');
    if (from) createdAt.gte = clinicDayStart(from);
    if (to) createdAt.lt = clinicDayStart(new Date(to.getTime() + DAY_MS));
    return this.prisma.phaStockMovement.findMany({
      where: {
        ...(filters.medicineId ? { medicineId: filters.medicineId } : {}),
        ...(filters.batchId ? { batchId: filters.batchId } : {}),
        ...(filters.movementType ? { movementType: filters.movementType } : {}),
        ...(filters.from || filters.to ? { createdAt } : {}),
      },
      take: 200,
      orderBy: { createdAt: 'desc' },
      include: {
        medicine: { select: { id: true, code: true, name: true, unit: true } },
        batch: { select: { id: true, batchNumber: true, expiredDate: true } },
      },
    });
  }

  private parseExpiry(value: string): Date {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) throw new BadRequestException('Format tanggal tidak valid');
    return clinicDate(date);
  }

  private assertUuid(value: string, field: string) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
      throw new BadRequestException(`Filter ${field} harus berupa UUID valid`);
    }
  }
}
