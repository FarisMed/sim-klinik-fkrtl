import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../core/audit.service';
import { CreateMedicineDto } from './dto/create-medicine.dto';
import { ReceiveStockDto } from './dto/receive-stock.dto';
import { CreatePrescriptionDto } from './dto/create-prescription.dto';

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

@Injectable()
export class PhaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private async generatePrescriptionNumber(tx: Prisma.TransactionClient, yyyymmdd: string): Promise<string> {
    const prefix = `RX-${yyyymmdd}-`;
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

  async listMedicines(query?: string) {
    const trimmed = query?.trim();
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
          where: { remainingQty: { gt: 0 } },
          orderBy: { expiredDate: 'asc' },
        },
      },
    });

    return medicines.map((m) => {
      const totalStock = m.batches.reduce((acc, b) => acc + b.remainingQty, 0);
      return {
        ...m,
        totalStock,
        isLowStock: totalStock <= m.minStock,
      };
    });
  }

  async createMedicine(dto: CreateMedicineDto, actorId: string, ip?: string) {
    const normalizedCode = dto.code.trim().toUpperCase();
    const existing = await this.prisma.phaMedicine.findUnique({ where: { code: normalizedCode } });
    if (existing) {
      throw new ConflictException(`Kode obat ${normalizedCode} sudah terdaftar`);
    }

    const created = await this.prisma.$transaction(async (tx) => {
      const med = await tx.phaMedicine.create({
        data: {
          code: normalizedCode,
          kfaCode: dto.kfaCode?.trim() ?? null,
          name: dto.name.trim(),
          genericName: dto.genericName?.trim() ?? null,
          dosageForm: dto.dosageForm ?? 'TABLET',
          strength: dto.strength?.trim() ?? null,
          unit: dto.unit?.trim().toUpperCase() ?? 'TABLET',
          unitPrice: new Prisma.Decimal(dto.unitPrice),
          minStock: dto.minStock ?? 10,
          isFornas: dto.isFornas ?? true,
          isActive: true,
          isDummy: true,
        },
      });

      if (dto.initialBatchNumber && dto.initialExpiredDate && dto.initialQty && dto.initialQty > 0) {
        const expDate = new Date(dto.initialExpiredDate);
        if (Number.isNaN(expDate.getTime())) {
          throw new BadRequestException('Format tanggal kedaluwarsa batch awal tidak valid');
        }
        const batch = await tx.phaStockBatch.create({
          data: {
            medicineId: med.id,
            batchNumber: dto.initialBatchNumber.trim().toUpperCase(),
            expiredDate: expDate,
            initialQty: dto.initialQty,
            remainingQty: dto.initialQty,
            purchasePrice: new Prisma.Decimal(dto.purchasePrice ?? 0),
          },
        });

        await tx.phaStockMovement.create({
          data: {
            medicineId: med.id,
            batchId: batch.id,
            movementType: 'IN_PURCHASE',
            quantity: dto.initialQty,
            balanceAfter: dto.initialQty,
            referenceType: 'ManualReceive',
            referenceId: batch.id,
            notes: 'Stok awal master obat',
            createdBy: actorId,
          },
        });
      }

      return med;
    });

    await this.auditService.record({
      actorId,
      moduleCode: 'PHA',
      action: 'MEDICINE_CREATE',
      entityType: 'PhaMedicine',
      entityId: created.id,
      metadata: { code: created.code, name: created.name } as Prisma.InputJsonValue,
      ipAddress: ip,
    });

    return created;
  }

  async receiveStock(medicineId: string, dto: ReceiveStockDto, actorId: string, ip?: string) {
    const medicine = await this.prisma.phaMedicine.findUnique({ where: { id: medicineId } });
    if (!medicine) {
      throw new NotFoundException('Master obat tidak ditemukan');
    }

    const expDate = new Date(dto.expiredDate);
    if (Number.isNaN(expDate.getTime())) {
      throw new BadRequestException('Format tanggal kedaluwarsa tidak valid');
    }

    const normalizedBatch = dto.batchNumber.trim().toUpperCase();

    const result = await this.prisma.$transaction(async (tx) => {
      const existingBatch = await tx.phaStockBatch.findUnique({
        where: {
          medicineId_batchNumber: {
            medicineId,
            batchNumber: normalizedBatch,
          },
        },
      });

      let batchId: string;
      if (existingBatch) {
        const updatedBatch = await tx.phaStockBatch.update({
          where: { id: existingBatch.id },
          data: {
            remainingQty: existingBatch.remainingQty + dto.quantity,
            initialQty: existingBatch.initialQty + dto.quantity,
            expiredDate: expDate,
          },
        });
        batchId = updatedBatch.id;
      } else {
        const createdBatch = await tx.phaStockBatch.create({
          data: {
            medicineId,
            batchNumber: normalizedBatch,
            expiredDate: expDate,
            initialQty: dto.quantity,
            remainingQty: dto.quantity,
            purchasePrice: new Prisma.Decimal(dto.purchasePrice ?? 0),
          },
        });
        batchId = createdBatch.id;
      }

      const agg = await tx.phaStockBatch.aggregate({
        where: { medicineId },
        _sum: { remainingQty: true },
      });
      const balanceAfter = agg._sum.remainingQty ?? dto.quantity;

      await tx.phaStockMovement.create({
        data: {
          medicineId,
          batchId,
          movementType: 'IN_PURCHASE',
          quantity: dto.quantity,
          balanceAfter,
          referenceType: 'ManualReceive',
          referenceId: batchId,
          notes: dto.notes?.trim() ?? `Penerimaan batch ${normalizedBatch}`,
          createdBy: actorId,
        },
      });

      return { medicineId, batchNumber: normalizedBatch, balanceAfter };
    });

    await this.auditService.record({
      actorId,
      moduleCode: 'PHA',
      action: 'STOCK_RECEIVE',
      entityType: 'PhaMedicine',
      entityId: medicineId,
      metadata: {
        medicineCode: medicine.code,
        batchNumber: normalizedBatch,
        addedQty: dto.quantity,
        balanceAfter: result.balanceAfter,
      } as Prisma.InputJsonValue,
      ipAddress: ip,
    });

    return result;
  }

  async createPrescription(dto: CreatePrescriptionDto, actorId: string, ip?: string) {
    const encounter = await this.prisma.clnEncounter.findUnique({
      where: { id: dto.encounterId },
      include: { registration: true },
    });

    if (!encounter) {
      throw new NotFoundException('Encounter klinis tidak ditemukan');
    }
    if (encounter.registration.status === 'CANCELLED') {
      throw new ConflictException('Kunjungan berstatus CANCELLED tidak dapat dibuatkan e-Resep');
    }

    const medicineIds = [...new Set(dto.items.map((i) => i.medicineId))];
    const medicines = await this.prisma.phaMedicine.findMany({
      where: { id: { in: medicineIds }, isActive: true },
    });

    if (medicines.length !== medicineIds.length) {
      throw new BadRequestException('Sebagian obat tidak ditemukan atau nonaktif');
    }

    const medMap = new Map(medicines.map((m) => [m.id, m]));
    const yyyymmdd = new Date().toISOString().slice(0, 10).replace(/-/g, '');

    const created = await this.prisma.$transaction(async (tx) => {
      const prescriptionNumber = await this.generatePrescriptionNumber(tx, yyyymmdd);

      return tx.phaPrescription.create({
        data: {
          prescriptionNumber,
          encounterId: encounter.id,
          prescriberId: encounter.practitionerId ?? actorId,
          status: 'ORDERED',
          notes: dto.notes?.trim() ?? null,
          isDummy: true,
          createdBy: actorId,
          updatedBy: actorId,
          items: {
            create: dto.items.map((item) => {
              const med = medMap.get(item.medicineId)!;
              const unitPrice = med.unitPrice;
              const subtotal = unitPrice.mul(item.quantity);
              return {
                medicineId: med.id,
                quantity: item.quantity,
                dispensedQty: 0,
                dosageSigna: item.dosageSigna.trim(),
                route: item.route ?? 'ORAL',
                unitPrice,
                subtotal,
                notes: item.notes?.trim() ?? null,
              };
            }),
          },
        },
        include: PRESCRIPTION_INCLUDE,
      });
    });

    await this.auditService.record({
      actorId,
      moduleCode: 'PHA',
      action: 'PRESCRIPTION_CREATE',
      entityType: 'PhaPrescription',
      entityId: created.id,
      metadata: {
        prescriptionNumber: created.prescriptionNumber,
        encounterNumber: encounter.encounterNumber,
        itemCount: created.items.length,
      } as Prisma.InputJsonValue,
      ipAddress: ip,
    });

    return created;
  }

  async listPrescriptions(status?: string) {
    return this.prisma.phaPrescription.findMany({
      where: status ? { status } : undefined,
      take: 100,
      orderBy: { createdAt: 'desc' },
      include: PRESCRIPTION_INCLUDE,
    });
  }

  async dispensePrescription(prescriptionId: string, actorId: string, ip?: string) {
    const rx = await this.prisma.phaPrescription.findUnique({
      where: { id: prescriptionId },
      include: {
        items: { include: { medicine: true } },
        encounter: { include: { registration: true } },
      },
    });

    if (!rx) {
      throw new NotFoundException('e-Resep tidak ditemukan');
    }
    if (rx.status === 'DISPENSED') {
      throw new ConflictException('e-Resep ini sudah diserahkan (DISPENSED)');
    }
    if (rx.status === 'CANCELLED') {
      throw new ConflictException('e-Resep berstatus CANCELLED tidak dapat diproses');
    }

    const now = new Date();
    const todayDateOnly = new Date(`${now.toISOString().slice(0, 10)}T00:00:00.000Z`);

    const dispensed = await this.prisma.$transaction(async (tx) => {
      for (const item of rx.items) {
        const batches = await tx.phaStockBatch.findMany({
          where: {
            medicineId: item.medicineId,
            remainingQty: { gt: 0 },
            expiredDate: { gte: todayDateOnly },
          },
          orderBy: [{ expiredDate: 'asc' }, { receivedAt: 'asc' }],
        });

        const totalAvailable = batches.reduce((sum, b) => sum + b.remainingQty, 0);
        if (totalAvailable < item.quantity) {
          throw new BadRequestException(
            `Stok FEFO tidak mencukupi untuk ${item.medicine.name} (tersedia: ${totalAvailable}, diminta: ${item.quantity})`,
          );
        }

        let need = item.quantity;
        for (const batch of batches) {
          if (need <= 0) break;
          const take = Math.min(batch.remainingQty, need);
          await tx.phaStockBatch.update({
            where: { id: batch.id },
            data: { remainingQty: batch.remainingQty - take },
          });

          const aggAfter = await tx.phaStockBatch.aggregate({
            where: { medicineId: item.medicineId },
            _sum: { remainingQty: true },
          });

          await tx.phaStockMovement.create({
            data: {
              medicineId: item.medicineId,
              batchId: batch.id,
              movementType: 'OUT_DISPENSE',
              quantity: -take,
              balanceAfter: aggAfter._sum.remainingQty ?? 0,
              referenceType: 'PhaPrescription',
              referenceId: rx.id,
              notes: `Penyerahan resep ${rx.prescriptionNumber} (FEFO batch ${batch.batchNumber})`,
              createdBy: actorId,
            },
          });

          need -= take;
        }

        await tx.phaPrescriptionItem.update({
          where: { id: item.id },
          data: { dispensedQty: item.quantity },
        });
      }

      return tx.phaPrescription.update({
        where: { id: rx.id },
        data: {
          status: 'DISPENSED',
          dispensedBy: actorId,
          dispensedAt: now,
          updatedBy: actorId,
        },
        include: PRESCRIPTION_INCLUDE,
      });
    });

    await this.auditService.record({
      actorId,
      moduleCode: 'PHA',
      action: 'PRESCRIPTION_DISPENSE',
      entityType: 'PhaPrescription',
      entityId: dispensed.id,
      metadata: {
        prescriptionNumber: dispensed.prescriptionNumber,
        registrationNumber: rx.encounter.registration.registrationNumber,
      } as Prisma.InputJsonValue,
      ipAddress: ip,
    });

    return dispensed;
  }
}
