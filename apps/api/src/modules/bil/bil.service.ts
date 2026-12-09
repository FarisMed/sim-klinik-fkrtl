import { lockClinicVisit } from '../../clinic-visit-lock';
import { clinicDate, clinicDayStart, DAY_MS } from '../../clinic-date';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { GenerateInvoiceDto } from './dto/generate-invoice.dto';
import { InvoiceQueryDto } from './dto/invoice-query.dto';

const INVOICE_INCLUDE = {
  registration: {
    select: {
      id: true,
      registrationNumber: true,
      registrationDate: true,
      payerType: true,
      bpjsSepNumber: true,
      status: true,
      patient: { select: { id: true, mrn: true, fullName: true, phone: true } },
      polyclinic: { select: { id: true, code: true, name: true } },
    },
  },
  items: { orderBy: { createdAt: 'asc' as const } },
  payments: { orderBy: { paidAt: 'asc' as const } },
};

type InvoiceRow = {
  itemCategory: string;
  referenceType: string;
  referenceId: string;
  description: string;
  quantity: number;
  unitPrice: Prisma.Decimal;
  subtotal: Prisma.Decimal;
};

@Injectable()
export class BilService {
  constructor(private readonly prisma: PrismaService) {}

  private async audit(
    tx: Prisma.TransactionClient,
    actorId: string,
    action: string,
    entityType: string,
    entityId: string,
    metadata: Prisma.InputJsonValue,
    ip?: string,
  ) {
    await tx.coreAuditLog.create({
      data: {
        actorId,
        moduleCode: 'BIL',
        action,
        entityType,
        entityId,
        metadata,
        ipAddress: ip,
      },
    });
  }

  private parseDate(value?: string): Date {
    if (!value) return clinicDate();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new BadRequestException('Tanggal harus berformat YYYY-MM-DD');
    const date = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
      throw new BadRequestException('Tanggal tidak valid');
    }
    return date;
  }

  private async nextInvoiceNumber(tx: Prisma.TransactionClient, prefix: string): Promise<string> {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`BIL:${prefix}`}))::text AS lock_status`;
    let sequence = (await tx.bilInvoice.count({ where: { invoiceNumber: { startsWith: prefix } } })) + 1;
    while (true) {
      const candidate = `${prefix}${String(sequence).padStart(4, '0')}`;
      const exists = await tx.bilInvoice.findUnique({ where: { invoiceNumber: candidate }, select: { id: true } });
      if (!exists) return candidate;
      sequence += 1;
    }
  }

  private async nextReceiptNumber(tx: Prisma.TransactionClient, prefix: string): Promise<string> {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`BIL:${prefix}`}))::text AS lock_status`;
    let sequence = (await tx.bilPayment.count({ where: { receiptNumber: { startsWith: prefix } } })) + 1;
    while (true) {
      const candidate = `${prefix}${String(sequence).padStart(4, '0')}`;
      const exists = await tx.bilPayment.findUnique({ where: { receiptNumber: candidate }, select: { id: true } });
      if (!exists) return candidate;
      sequence += 1;
    }
  }

  async listInvoices(filters: InvoiceQueryDto = {}) {
    const where: Prisma.BilInvoiceWhereInput = {};
    if (filters.status) where.status = filters.status === 'PARTIALLY_PAID' ? 'PARTIAL' : filters.status;
    if (filters.payerType) where.payerType = filters.payerType;
    if (filters.date) {
      const day = this.parseDate(filters.date);
      where.createdAt = { gte: clinicDayStart(day), lt: clinicDayStart(new Date(day.getTime() + DAY_MS)) };
    }
    const q = filters.q?.trim();
    if (q) {
      if (q.length > 100) throw new BadRequestException('Pencarian maksimal 100 karakter');
      where.OR = [
        { invoiceNumber: { contains: q, mode: 'insensitive' } },
        { registration: { registrationNumber: { contains: q, mode: 'insensitive' } } },
        { registration: { patient: { mrn: { contains: q, mode: 'insensitive' } } } },
        { registration: { patient: { fullName: { contains: q, mode: 'insensitive' } } } },
      ];
    }
    return this.prisma.bilInvoice.findMany({
      where,
      take: 200,
      orderBy: { createdAt: 'desc' },
      include: INVOICE_INCLUDE,
    });
  }

  async listReadyOutpatientVisits() {
    return this.prisma.regRegistration.findMany({
      where: {
        careType: 'OUTPATIENT',
        payerType: 'SELF_PAY',
        status: { not: 'CANCELLED' },
        encounter: { status: { in: ['SIGNED', 'AMENDED'] } },
        invoices: { none: { status: { not: 'VOID' } } },
      },
      select: {
        id: true,
        registrationNumber: true,
        patient: { select: { fullName: true } },
        polyclinic: { select: { name: true } },
      },
      orderBy: [{ registrationDate: 'desc' }, { createdAt: 'desc' }],
      take: 100,
    });
  }

  async getOutpatientCheckout(registrationId: string) {
    const visit = await this.prisma.regRegistration.findFirst({
      where: { id: registrationId, careType: 'OUTPATIENT', payerType: 'SELF_PAY', status: { not: 'CANCELLED' } },
      select: {
        id: true,
        registrationNumber: true,
        patient: { select: { fullName: true } },
        polyclinic: { select: { name: true } },
        encounter: { select: { status: true } },
        invoices: { where: { status: { not: 'VOID' } }, include: INVOICE_INCLUDE, take: 1 },
      },
    });
    if (!visit) throw new NotFoundException('Kunjungan umum tidak ditemukan.');
    this.assertOutpatientBillingReady(true, visit.encounter?.status);
    const { encounter, invoices, ...summary } = visit;
    return { visit: summary, invoice: invoices[0] ?? null };
  }

  async getInvoice(id: string) {
    const invoice = await this.prisma.bilInvoice.findUnique({ where: { id }, include: INVOICE_INCLUDE });
    if (!invoice) throw new NotFoundException('Invoice tidak ditemukan');
    return invoice;
  }

  async lockRegistration(tx: Prisma.TransactionClient, registrationId: string) {
    await lockClinicVisit(tx, registrationId);
  }

  private async medicationRows(
    tx: Prisma.TransactionClient, registrationId: string, billedIds: string[], billBeforeDispense = false,
  ) {
    const items = await tx.phaPrescriptionItem.findMany({
      where: {
        id: { notIn: billedIds },
        prescription: { encounter: { registrationId } },
        OR: [
          { dispensedQty: { gt: 0 }, prescription: { status: 'DISPENSED' } },
          ...(billBeforeDispense ? [{ prescription: { status: { in: ['ORDERED', 'VERIFIED'] } } }] : []),
        ],
      },
      include: { medicine: true, prescription: { select: { prescriptionNumber: true } } },
    });
    return items.map((item) => {
      const quantity = item.dispensedQty > 0 ? item.dispensedQty : item.quantity;
      return {
        itemCategory: 'PHA_MEDICATION',
        referenceType: 'PHA_PRESCRIPTION_ITEM',
        referenceId: item.id,
        description: `${item.medicine.name} (${item.prescription.prescriptionNumber})`,
        quantity,
        unitPrice: item.unitPrice,
        subtotal: item.unitPrice.mul(quantity),
      };
    });
  }

  // The caller holds the registration lock across dispensing or invoice generation.
  private async syncMedication(
    tx: Prisma.TransactionClient, registrationId: string, actorId: string, ip?: string, billBeforeDispense = false,
  ) {
    const [locked] = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM bil_invoices WHERE registration_id = ${registrationId} AND status <> 'VOID' FOR UPDATE
    `;
    if (!locked) return null;

    const invoice = await tx.bilInvoice.findUniqueOrThrow({ where: { id: locked.id }, include: INVOICE_INCLUDE });
    const billedIds = invoice.items.flatMap((item) =>
      item.referenceType === 'PHA_PRESCRIPTION_ITEM' && item.referenceId ? [item.referenceId] : [],
    );
    const rows = await this.medicationRows(tx, registrationId, billedIds, billBeforeDispense);
    const addedAmount = rows.reduce((sum, item) => sum.add(item.subtotal), new Prisma.Decimal(0));
    const totalAmount = invoice.totalAmount.add(addedAmount);
    const remainingAmount = totalAmount.sub(invoice.paidAmount);
    const status = invoice.status === 'DRAFT' ? 'DRAFT' : this.issuedStatus(remainingAmount, invoice.paidAmount);
    if (rows.length === 0 && status === invoice.status) return invoice;

    const updated = await tx.bilInvoice.update({
      where: { id: invoice.id },
      data: {
        subtotalAmount: invoice.subtotalAmount.add(addedAmount),
        totalAmount,
        remainingAmount,
        status,
        updatedBy: actorId,
        items: { create: rows },
      },
      include: INVOICE_INCLUDE,
    });
    await this.audit(tx, actorId, 'INVOICE_RECONCILE', 'BilInvoice', invoice.id, {
      previousStatus: invoice.status,
      status,
      prescriptionItemIds: rows.map((item) => item.referenceId),
      addedAmount: addedAmount.toString(),
      totalAmount: totalAmount.toString(),
    }, ip);
    return updated;
  }

  async reconcileDispensing(
    tx: Prisma.TransactionClient,
    registration: { id: string; registrationNumber: string; payerType: string; status: string },
    actorId: string,
    ip?: string,
  ) {
    if (await this.syncMedication(tx, registration.id, actorId, ip)) return;

    const cancelledInvoice = await tx.bilInvoice.findFirst({
      where: { registrationId: registration.id, status: 'VOID' },
      orderBy: [{ voidedAt: 'desc' }, { id: 'desc' }],
      select: { id: true },
    });
    if (!cancelledInvoice || registration.status === 'CANCELLED') return;
    const rows = await this.medicationRows(tx, registration.id, []);
    if (rows.length === 0) return;

    // Preserve the voided invoice and charge only medication actually handed over.
    await this.createInvoice(tx, registration, rows, new Prisma.Decimal(0), actorId, ip, null, cancelledInvoice.id);
  }

  async removeUnpaidPrescriptionItems(
    tx: Prisma.TransactionClient, registrationId: string, prescriptionItemIds: string[], actorId: string, ip?: string,
  ) {
    const [locked] = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM bil_invoices WHERE registration_id = ${registrationId} AND status <> 'VOID' FOR UPDATE
    `;
    if (!locked) return;
    const invoice = await tx.bilInvoice.findUniqueOrThrow({ where: { id: locked.id }, include: { items: true } });
    const rows = invoice.items.filter((item) =>
      item.referenceType === 'PHA_PRESCRIPTION_ITEM' && item.referenceId && prescriptionItemIds.includes(item.referenceId),
    );
    if (!rows.length) return;
    if (invoice.paidAmount.greaterThan(0)) {
      throw new ConflictException('Resep sudah masuk tagihan dengan pembayaran. Selesaikan koreksi pembayaran sebelum membatalkan resep.');
    }
    const reduction = rows.reduce((sum, item) => sum.add(item.subtotal), new Prisma.Decimal(0));
    const subtotalAmount = invoice.subtotalAmount.sub(reduction);
    if (invoice.discountAmount.greaterThan(subtotalAmount)) {
      throw new ConflictException('Void tagihan yang belum dibayar sebelum membatalkan resep ini.');
    }
    const totalAmount = invoice.totalAmount.sub(reduction);
    const status = invoice.status === 'DRAFT' ? 'DRAFT' : this.issuedStatus(totalAmount, invoice.paidAmount);
    await tx.bilInvoice.update({
      where: { id: invoice.id },
      data: {
        subtotalAmount, totalAmount, remainingAmount: totalAmount, status, updatedBy: actorId,
        items: { deleteMany: { id: { in: rows.map((item) => item.id) } } },
      },
    });
    if (status === 'PAID') {
      await tx.regServiceTicket.updateMany({
        where: { ticketKey: `CASHIER:${registrationId}`, status: { not: 'DONE' } }, data: { status: 'DONE' },
      });
    }
    await this.audit(tx, actorId, 'INVOICE_RECONCILE', 'BilInvoice', invoice.id, {
      previousStatus: invoice.status, status, removedPrescriptionItemIds: rows.map((item) => item.referenceId),
      removedAmount: reduction.toString(), totalAmount: totalAmount.toString(),
    }, ip);
  }

  private assertOutpatientBillingReady(billBeforeDispense: boolean, encounterStatus?: string) {
    if (billBeforeDispense && !['SIGNED', 'AMENDED'].includes(encounterStatus ?? '')) {
      throw new ConflictException('RME rawat jalan harus ditandatangani sebelum tagihan diproses.');
    }
  }

  private issuedStatus(remainingAmount: Prisma.Decimal, paidAmount: Prisma.Decimal) {
    if (remainingAmount.lessThanOrEqualTo(0)) return 'PAID';
    return paidAmount.greaterThan(0) ? 'PARTIAL' : 'ISSUED';
  }

  async generateInvoice(dto: GenerateInvoiceDto, actorId: string, ip?: string) {
    return this.prisma.$transaction(async (tx) => {
      await this.lockRegistration(tx, dto.registrationId);
      const registration = await tx.regRegistration.findUnique({
        where: { id: dto.registrationId },
        include: { encounter: { include: { procedures: true } } },
      });
      if (!registration) throw new NotFoundException('Registrasi kunjungan tidak ditemukan');
      if (registration.status === 'CANCELLED') throw new ConflictException('Invoice tidak dapat dibuat untuk registrasi yang dibatalkan');

      const billBeforeDispense = registration.payerType === 'SELF_PAY' && registration.careType === 'OUTPATIENT';
      this.assertOutpatientBillingReady(billBeforeDispense, registration.encounter?.status);
      const existing = await this.syncMedication(tx, dto.registrationId, actorId, ip, billBeforeDispense);
      if (existing) return existing;
      const stationTicket = billBeforeDispense ? await tx.regServiceTicket.findUnique({
        where: { ticketKey: `CASHIER:${registration.id}` }, select: { status: true },
      }) : null;
      if (stationTicket && stationTicket.status !== 'IN_SERVICE') {
        throw new ConflictException('Mulai pelayanan pada antrean kasir sebelum menerbitkan tagihan.');
      }
      const rows: InvoiceRow[] = [];

      if ((dto.registrationFee ?? 0) > 0) {
        const fee = new Prisma.Decimal(dto.registrationFee ?? 0);
        rows.push({ itemCategory: 'REGISTRATION', referenceType: 'REGISTRATION', referenceId: registration.id, description: 'Biaya pendaftaran', quantity: 1, unitPrice: fee, subtotal: fee });
      }
      if ((dto.consultationFee ?? 0) > 0) {
        const fee = new Prisma.Decimal(dto.consultationFee ?? 0);
        rows.push({ itemCategory: 'CONSULTATION', referenceType: 'REGISTRATION', referenceId: registration.id, description: 'Jasa konsultasi dokter', quantity: 1, unitPrice: fee, subtotal: fee });
      }
      for (const procedure of registration.encounter?.procedures ?? []) {
        const unitPrice = new Prisma.Decimal(procedure.unitPrice);
        rows.push({
          itemCategory: 'CLN_PROCEDURE', referenceType: 'CLN_PROCEDURE', referenceId: procedure.id,
          description: procedure.procedureName, quantity: procedure.quantity, unitPrice,
          subtotal: unitPrice.mul(procedure.quantity),
        });
      }
      rows.push(...await this.medicationRows(tx, registration.id, [], billBeforeDispense));

      const invoice = await this.createInvoice(
        tx, registration, rows, new Prisma.Decimal(dto.discountAmount ?? 0), actorId, ip, dto.notes?.trim() || null,
      );
      if (stationTicket && invoice.status === 'PAID') {
        await tx.regServiceTicket.update({
          where: { ticketKey: `CASHIER:${registration.id}` }, data: { status: 'DONE' },
        });
      }
      return invoice;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  private async createInvoice(
    tx: Prisma.TransactionClient,
    registration: { id: string; payerType: string; registrationNumber: string },
    rows: InvoiceRow[],
    discount: Prisma.Decimal,
    actorId: string,
    ip?: string,
    notes: string | null = null,
    previousVoidInvoiceId?: string,
  ) {
    const subtotal = rows.reduce((sum, item) => sum.add(item.subtotal), new Prisma.Decimal(0));
    if (discount.greaterThan(subtotal)) throw new BadRequestException('Diskon tidak boleh melebihi subtotal invoice');
    const total = subtotal.sub(discount);
    const createdAt = new Date();
    const today = clinicDate(createdAt).toISOString().slice(0, 10).replace(/-/g, '');
    const invoiceNumber = await this.nextInvoiceNumber(tx, `INV-${today}-`);
    const invoice = await tx.bilInvoice.create({
      data: {
        invoiceNumber,
        createdAt,
        registrationId: registration.id,
        payerType: registration.payerType,
        subtotalAmount: subtotal,
        discountAmount: discount,
        taxAmount: new Prisma.Decimal(0),
        totalAmount: total,
        paidAmount: new Prisma.Decimal(0),
        remainingAmount: total,
        status: total.isZero() ? 'PAID' : 'ISSUED',
        notes,
        isDummy: true,
        createdBy: actorId,
        updatedBy: actorId,
        items: { create: rows },
      },
      include: INVOICE_INCLUDE,
    });
    await this.audit(tx, actorId, 'INVOICE_GENERATE_ISSUED', 'BilInvoice', invoice.id, {
      invoiceNumber,
      ...(previousVoidInvoiceId ? { previousVoidInvoiceId } : {}),
      registrationNumber: registration.registrationNumber,
      itemCount: rows.length,
      subtotal: subtotal.toString(),
      discount: discount.toString(),
      total: total.toString(),
    }, ip);
    return invoice;
  }

  async issueInvoice(id: string, actorId: string, ip?: string) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM bil_invoices WHERE id = ${id} FOR UPDATE`;
      const invoice = await tx.bilInvoice.findUnique({ where: { id } });
      if (!invoice) throw new NotFoundException('Invoice tidak ditemukan');
      if (invoice.status === 'VOID') throw new ConflictException('Invoice VOID tidak dapat diterbitkan');
      if (invoice.status === 'DRAFT' || invoice.status === 'ISSUED') {
        const status = this.issuedStatus(invoice.totalAmount.sub(invoice.paidAmount), invoice.paidAmount);
        if (invoice.status !== status) {
          await tx.bilInvoice.update({ where: { id }, data: { status, updatedBy: actorId } });
        }
      }
      await this.audit(tx, actorId, 'INVOICE_ISSUE', 'BilInvoice', id, { invoiceNumber: invoice.invoiceNumber }, ip);
      return tx.bilInvoice.findUniqueOrThrow({ where: { id }, include: INVOICE_INCLUDE });
    });
  }

  async recordPayment(id: string, dto: CreatePaymentDto, actorId: string, ip?: string) {
    const amount = new Prisma.Decimal(dto.amount);
    const notes = dto.notes?.trim() || null;
    const referenceNumber = dto.referenceNumber?.trim() || null;
    if (dto.paymentMethod !== 'CASH' && !referenceNumber) {
      throw new BadRequestException('Nomor referensi wajib untuk pembayaran non-tunai/klaim');
    }
    return this.prisma.$transaction(async (tx) => {
      const locator = await tx.bilInvoice.findUnique({ where: { id }, select: { registrationId: true } });
      if (!locator) throw new NotFoundException('Invoice tidak ditemukan');
      await this.lockRegistration(tx, locator.registrationId);
      await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM bil_invoices WHERE id = ${id} FOR UPDATE`;
      const invoice = await tx.bilInvoice.findUniqueOrThrow({
        where: { id },
        include: { registration: { include: { encounter: { select: { status: true } } } } },
      });
      const previousPayment = await tx.bilPayment.findUnique({
        where: { invoiceId_idempotencyKey: { invoiceId: id, idempotencyKey: dto.idempotencyKey } },
      });
      if (previousPayment) {
        if (
          !previousPayment.amount.equals(amount) ||
          previousPayment.paymentMethod !== dto.paymentMethod ||
          previousPayment.referenceNumber !== referenceNumber ||
          previousPayment.notes !== notes
        ) {
          throw new ConflictException('Kunci idempotensi sudah digunakan untuk pembayaran dengan rincian berbeda');
        }
        return tx.bilInvoice.findUniqueOrThrow({ where: { id }, include: INVOICE_INCLUDE });
      }

      if (invoice.status === 'VOID') throw new ConflictException('Pembayaran tidak dapat dicatat pada invoice VOID');
      if (invoice.status === 'DRAFT') throw new ConflictException('Invoice harus diterbitkan sebelum menerima pembayaran');

      const { registration } = invoice;
      if (registration.status === 'CANCELLED') throw new ConflictException('Registrasi kunjungan sudah dibatalkan.');
      if (registration.payerType === 'BPJS' && dto.paymentMethod !== 'BPJS_CLAIM') {
        throw new ConflictException('Tagihan BPJS reguler hanya dapat dicatat sebagai pembayaran klaim BPJS.');
      }
      const billBeforeDispense = registration.payerType === 'SELF_PAY' && registration.careType === 'OUTPATIENT';
      this.assertOutpatientBillingReady(billBeforeDispense, registration.encounter?.status);
      const current = billBeforeDispense
        ? await this.syncMedication(tx, registration.id, actorId, ip, true) ?? invoice
        : invoice;
      const stationTicket = billBeforeDispense ? await tx.regServiceTicket.findUnique({
        where: { ticketKey: `CASHIER:${registration.id}` }, select: { status: true },
      }) : null;
      if (stationTicket && stationTicket.status !== 'IN_SERVICE') {
        throw new ConflictException('Mulai pelayanan pada antrean kasir sebelum mencatat pembayaran.');
      }
      const remaining = new Prisma.Decimal(current.totalAmount).sub(current.paidAmount);
      if (amount.lessThanOrEqualTo(0)) throw new BadRequestException('Nominal pembayaran harus lebih dari 0');
      if (amount.greaterThan(remaining)) throw new BadRequestException('Nominal pembayaran melebihi sisa tagihan');
      const paidAmount = new Prisma.Decimal(current.paidAmount).add(amount);
      const remainingAmount = new Prisma.Decimal(current.totalAmount).sub(paidAmount);
      const status = this.issuedStatus(remainingAmount, paidAmount);
      const paidAt = new Date();
      const today = clinicDate(paidAt).toISOString().slice(0, 10).replace(/-/g, '');
      const receiptNumber = await this.nextReceiptNumber(tx, `RCP-${today}-`);
      const payment = await tx.bilPayment.create({
        data: {
          receiptNumber,
          paidAt,
          invoiceId: invoice.id,
          idempotencyKey: dto.idempotencyKey,
          paymentMethod: dto.paymentMethod,
          amount,
          referenceNumber,
          notes,
          receivedBy: actorId,
        },
      });
      await tx.bilInvoice.update({
        where: { id },
        data: { paidAmount, remainingAmount, status, updatedBy: actorId },
      });
      if (stationTicket && status === 'PAID') {
        await tx.regServiceTicket.update({
          where: { ticketKey: `CASHIER:${registration.id}` }, data: { status: 'DONE' },
        });
      }
      await this.audit(tx, actorId, 'PAYMENT_CREATE', 'BilPayment', payment.id, {
        invoiceNumber: invoice.invoiceNumber,
        receiptNumber,
        paymentMethod: dto.paymentMethod,
        amount: amount.toString(),
        status,
      }, ip);
      return tx.bilInvoice.findUniqueOrThrow({ where: { id }, include: INVOICE_INCLUDE });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
  }

  async voidInvoice(id: string, reason: string, actorId: string, ip?: string) {
    const cleanReason = reason?.trim();
    if (!cleanReason || cleanReason.length < 3 || cleanReason.length > 300) {
      throw new BadRequestException('Alasan void wajib diisi (3–300 karakter)');
    }
    return this.prisma.$transaction(async (tx) => {
      const existing = await tx.bilInvoice.findUnique({ where: { id }, select: { registrationId: true } });
      if (!existing) throw new NotFoundException('Invoice tidak ditemukan');
      await this.lockRegistration(tx, existing.registrationId);
      await tx.$queryRaw<Array<{ id: string }>>`SELECT id FROM bil_invoices WHERE id = ${id} FOR UPDATE`;
      const invoice = await tx.bilInvoice.findUnique({ where: { id } });
      if (!invoice) throw new NotFoundException('Invoice tidak ditemukan');
      if (invoice.status === 'VOID') throw new ConflictException('Invoice sudah VOID');
      if (new Prisma.Decimal(invoice.paidAmount).greaterThan(0)) {
        throw new ConflictException('Invoice sudah memiliki pembayaran; lakukan proses koreksi/refund terpisah sebelum void');
      }
      const updated = await tx.bilInvoice.update({
        where: { id },
        data: { status: 'VOID', voidReason: cleanReason, voidedAt: new Date(), voidedBy: actorId, updatedBy: actorId },
        include: INVOICE_INCLUDE,
      });
      await tx.regServiceTicket.updateMany({
        where: { ticketKey: `CASHIER:${invoice.registrationId}`, status: 'DONE' },
        data: { status: 'WAITING', calledAt: null },
      });
      await this.audit(tx, actorId, 'INVOICE_VOID', 'BilInvoice', id, {
        invoiceNumber: invoice.invoiceNumber,
        reason: cleanReason,
      }, ip);
      return updated;
    });
  }

  async dailySummary(date?: string) {
    const day = this.parseDate(date);
    const range = { gte: clinicDayStart(day), lt: clinicDayStart(new Date(day.getTime() + DAY_MS)) };
    const [invoices, payments] = await Promise.all([
      this.prisma.bilInvoice.findMany({
        where: { createdAt: range, status: { not: 'VOID' } },
        select: { totalAmount: true },
      }),
      this.prisma.bilPayment.findMany({
        where: { paidAt: range, invoice: { status: { not: 'VOID' } } },
        select: { paymentMethod: true, amount: true },
      }),
    ]);
    const byPaymentMethod = new Map<string, Prisma.Decimal>();
    let totalCollected = new Prisma.Decimal(0);
    for (const payment of payments) {
      const amount = new Prisma.Decimal(payment.amount);
      totalCollected = totalCollected.add(amount);
      byPaymentMethod.set(payment.paymentMethod, (byPaymentMethod.get(payment.paymentMethod) ?? new Prisma.Decimal(0)).add(amount));
    }
    return {
      date: day.toISOString().slice(0, 10),
      invoiceCount: invoices.length,
      totalBilled: invoices.reduce((sum, item) => sum.add(item.totalAmount), new Prisma.Decimal(0)).toNumber(),
      totalCollected: totalCollected.toNumber(),
      byPaymentMethod: [...byPaymentMethod.entries()].map(([paymentMethod, amount]) => ({ paymentMethod, amount: amount.toNumber() })),
    };
  }
}
