import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../core/audit.service';
import { GenerateInvoiceDto } from './dto/generate-invoice.dto';
import { RecordPaymentDto } from './dto/record-payment.dto';
import { VoidInvoiceDto } from './dto/void-invoice.dto';

const INVOICE_INCLUDE = {
  registration: {
    select: {
      id: true,
      registrationNumber: true,
      registrationDate: true,
      payerType: true,
      bpjsSepNumber: true,
      status: true,
      patient: {
        select: {
          id: true,
          mrn: true,
          fullName: true,
          phone: true,
        },
      },
      polyclinic: { select: { id: true, code: true, name: true } },
    },
  },
  items: { orderBy: { createdAt: 'asc' as const } },
  payments: { orderBy: { paidAt: 'asc' as const } },
};

@Injectable()
export class BilService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private async generateInvoiceNumber(tx: Prisma.TransactionClient, yyyymmdd: string): Promise<string> {
    const prefix = `INV-${yyyymmdd}-`;
    const count = await tx.bilInvoice.count({
      where: { invoiceNumber: { startsWith: prefix } },
    });
    let seq = count + 1;
    while (true) {
      const candidate = `${prefix}${String(seq).padStart(4, '0')}`;
      const exists = await tx.bilInvoice.findUnique({
        where: { invoiceNumber: candidate },
        select: { id: true },
      });
      if (!exists) return candidate;
      seq += 1;
    }
  }

  private async generateReceiptNumber(tx: Prisma.TransactionClient, yyyymmdd: string): Promise<string> {
    const prefix = `RCP-${yyyymmdd}-`;
    const count = await tx.bilPayment.count({
      where: { receiptNumber: { startsWith: prefix } },
    });
    let seq = count + 1;
    while (true) {
      const candidate = `${prefix}${String(seq).padStart(4, '0')}`;
      const exists = await tx.bilPayment.findUnique({
        where: { receiptNumber: candidate },
        select: { id: true },
      });
      if (!exists) return candidate;
      seq += 1;
    }
  }

  async listInvoices(status?: string) {
    return this.prisma.bilInvoice.findMany({
      where: status ? { status } : undefined,
      take: 100,
      orderBy: { createdAt: 'desc' },
      include: INVOICE_INCLUDE,
    });
  }

  async getByRegistrationId(registrationId: string) {
    const invoice = await this.prisma.bilInvoice.findUnique({
      where: { registrationId },
      include: INVOICE_INCLUDE,
    });
    if (!invoice) {
      throw new NotFoundException('Tagihan untuk registrasi ini belum dibuat');
    }
    return invoice;
  }

  async generateInvoice(dto: GenerateInvoiceDto, actorId: string, ip?: string) {
    const registration = await this.prisma.regRegistration.findUnique({
      where: { id: dto.registrationId },
      include: {
        polyclinic: true,
        invoice: true,
        encounter: {
          include: {
            procedures: true,
            prescriptions: {
              where: { status: 'DISPENSED' },
              include: {
                items: { include: { medicine: true } },
              },
            },
          },
        },
      },
    });

    if (!registration) {
      throw new NotFoundException('Data registrasi kunjungan tidak ditemukan');
    }
    if (registration.status === 'CANCELLED') {
      throw new ConflictException('Kunjungan berstatus CANCELLED tidak dapat diterbitkan tagihan');
    }
    if (registration.invoice && registration.invoice.status !== 'VOID') {
      throw new ConflictException(
        `Tagihan aktif sudah ada untuk kunjungan ini (${registration.invoice.invoiceNumber})`,
      );
    }

    const lineItems: Array<{
      itemCategory: string;
      referenceType: string | null;
      referenceId: string | null;
      description: string;
      quantity: number;
      unitPrice: Prisma.Decimal;
      subtotal: Prisma.Decimal;
    }> = [];

    const regFee = new Prisma.Decimal(dto.registrationFee ?? 25000);
    if (regFee.gt(0)) {
      lineItems.push({
        itemCategory: 'REGISTRATION',
        referenceType: 'RegistrationFee',
        referenceId: registration.id,
        description: `Administrasi & Pendaftaran ${registration.polyclinic.name}`,
        quantity: 1,
        unitPrice: regFee,
        subtotal: regFee,
      });
    }

    if (registration.encounter) {
      for (const proc of registration.encounter.procedures) {
        const sub = proc.unitPrice.mul(proc.quantity);
        lineItems.push({
          itemCategory: 'PROCEDURE',
          referenceType: 'ClnProcedure',
          referenceId: proc.id,
          description: proc.icd9cmCode ? `[${proc.icd9cmCode}] ${proc.procedureName}` : proc.procedureName,
          quantity: proc.quantity,
          unitPrice: proc.unitPrice,
          subtotal: sub,
        });
      }

      for (const rx of registration.encounter.prescriptions) {
        for (const rxItem of rx.items) {
          const qty = rxItem.dispensedQty > 0 ? rxItem.dispensedQty : rxItem.quantity;
          const sub = rxItem.unitPrice.mul(qty);
          lineItems.push({
            itemCategory: 'MEDICINE',
            referenceType: 'PhaPrescriptionItem',
            referenceId: rxItem.id,
            description: `${rxItem.medicine.name} (${rx.prescriptionNumber})`,
            quantity: qty,
            unitPrice: rxItem.unitPrice,
            subtotal: sub,
          });
        }
      }
    }

    const subtotalAmount = lineItems.reduce((acc, item) => acc.plus(item.subtotal), new Prisma.Decimal(0));
    const discountAmount = new Prisma.Decimal(dto.discountAmount ?? 0);
    if (discountAmount.gt(subtotalAmount)) {
      throw new BadRequestException('Diskon tidak boleh melebihi subtotal tagihan');
    }

    const totalAmount = subtotalAmount.minus(discountAmount);
    const yyyymmdd = new Date().toISOString().slice(0, 10).replace(/-/g, '');

    const created = await this.prisma.$transaction(async (tx) => {
      if (registration.invoice && registration.invoice.status === 'VOID') {
        await tx.bilInvoice.delete({ where: { id: registration.invoice.id } });
      }

      const invoiceNumber = await this.generateInvoiceNumber(tx, yyyymmdd);
      return tx.bilInvoice.create({
        data: {
          invoiceNumber,
          registrationId: registration.id,
          payerType: registration.payerType,
          subtotalAmount,
          discountAmount,
          taxAmount: new Prisma.Decimal(0),
          totalAmount,
          paidAmount: new Prisma.Decimal(0),
          remainingAmount: totalAmount,
          status: totalAmount.eq(0) ? 'PAID' : 'ISSUED',
          notes: dto.notes?.trim() ?? null,
          isDummy: true,
          createdBy: actorId,
          updatedBy: actorId,
          items: {
            create: lineItems,
          },
        },
        include: INVOICE_INCLUDE,
      });
    });

    await this.auditService.record({
      actorId,
      moduleCode: 'BIL',
      action: 'INVOICE_CREATE',
      entityType: 'BilInvoice',
      entityId: created.id,
      metadata: {
        invoiceNumber: created.invoiceNumber,
        registrationNumber: registration.registrationNumber,
        totalAmount: created.totalAmount.toString(),
      } as Prisma.InputJsonValue,
      ipAddress: ip,
    });

    return created;
  }

  async recordPayment(invoiceId: string, dto: RecordPaymentDto, actorId: string, ip?: string) {
    const invoice = await this.prisma.bilInvoice.findUnique({
      where: { id: invoiceId },
    });

    if (!invoice) {
      throw new NotFoundException('Tagihan tidak ditemukan');
    }
    if (invoice.status === 'VOID') {
      throw new ConflictException('Tagihan yang sudah VOID tidak dapat dibayar');
    }
    if (invoice.status === 'PAID' || invoice.remainingAmount.lte(0)) {
      throw new ConflictException('Tagihan ini sudah lunas (PAID)');
    }

    const payAmount = new Prisma.Decimal(dto.amount);
    if (payAmount.gt(invoice.remainingAmount)) {
      throw new BadRequestException(
        `Nominal pembayaran (${payAmount.toString()}) melebihi sisa tagihan (${invoice.remainingAmount.toString()})`,
      );
    }

    const newPaid = invoice.paidAmount.plus(payAmount);
    const newRemaining = invoice.totalAmount.minus(newPaid);
    const newStatus = newRemaining.lte(0) ? 'PAID' : 'PARTIAL';
    const yyyymmdd = new Date().toISOString().slice(0, 10).replace(/-/g, '');

    const updated = await this.prisma.$transaction(async (tx) => {
      const receiptNumber = await this.generateReceiptNumber(tx, yyyymmdd);
      await tx.bilPayment.create({
        data: {
          receiptNumber,
          invoiceId: invoice.id,
          paymentMethod: dto.paymentMethod,
          amount: payAmount,
          referenceNumber: dto.referenceNumber?.trim() ?? null,
          notes: dto.notes?.trim() ?? null,
          receivedBy: actorId,
        },
      });

      return tx.bilInvoice.update({
        where: { id: invoice.id },
        data: {
          paidAmount: newPaid,
          remainingAmount: newRemaining,
          status: newStatus,
          updatedBy: actorId,
        },
        include: INVOICE_INCLUDE,
      });
    });

    await this.auditService.record({
      actorId,
      moduleCode: 'BIL',
      action: 'PAYMENT_RECORD',
      entityType: 'BilInvoice',
      entityId: updated.id,
      metadata: {
        invoiceNumber: updated.invoiceNumber,
        paymentMethod: dto.paymentMethod,
        paidAmount: payAmount.toString(),
        status: updated.status,
      } as Prisma.InputJsonValue,
      ipAddress: ip,
    });

    return updated;
  }

  async voidInvoice(invoiceId: string, dto: VoidInvoiceDto, actorId: string, ip?: string) {
    const invoice = await this.prisma.bilInvoice.findUnique({ where: { id: invoiceId } });
    if (!invoice) {
      throw new NotFoundException('Tagihan tidak ditemukan');
    }
    if (invoice.status === 'VOID') {
      throw new ConflictException('Tagihan sudah berstatus VOID');
    }
    if (invoice.paidAmount.gt(0)) {
      throw new ConflictException('Tagihan yang sudah menerima pembayaran tidak dapat di-VOID');
    }

    const voided = await this.prisma.bilInvoice.update({
      where: { id: invoiceId },
      data: {
        status: 'VOID',
        voidReason: dto.voidReason.trim(),
        voidedAt: new Date(),
        voidedBy: actorId,
        updatedBy: actorId,
      },
      include: INVOICE_INCLUDE,
    });

    await this.auditService.record({
      actorId,
      moduleCode: 'BIL',
      action: 'INVOICE_VOID',
      entityType: 'BilInvoice',
      entityId: voided.id,
      metadata: {
        invoiceNumber: voided.invoiceNumber,
        voidReason: voided.voidReason,
      } as Prisma.InputJsonValue,
      ipAddress: ip,
    });

    return voided;
  }
}
