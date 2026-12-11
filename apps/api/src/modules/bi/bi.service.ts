import { clinicDate, clinicDayStart, DAY_MS } from '../../clinic-date';
import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../core/audit.service';
import { BiQueryDto, ExportBiQueryDto } from './dto/bi-query.dto';

type Period = { from: Date; to: Date; toExclusive: Date };

@Injectable()
export class BiService {
  constructor(private readonly prisma: PrismaService, private readonly auditService: AuditService) {}

  private parseDay(value: string): Date {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new BadRequestException('Tanggal harus berformat YYYY-MM-DD');
    const parsed = new Date(`${value}T00:00:00.000Z`);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
      throw new BadRequestException('Tanggal BI tidak valid');
    }
    return parsed;
  }

  private period(query: BiQueryDto): Period {
    const today = clinicDate();
    const defaultFrom = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
    const fromValue = query.fromDate ?? query.startDate;
    const toValue = query.toDate ?? query.endDate;
    const from = fromValue ? this.parseDay(fromValue) : defaultFrom;
    const to = toValue ? this.parseDay(toValue) : today;
    if (from > to) throw new BadRequestException('Tanggal mulai tidak boleh setelah tanggal akhir');
    if (to.getTime() - from.getTime() > 366 * DAY_MS) throw new BadRequestException('Rentang laporan maksimum 366 hari');
    return { from, to, toExclusive: new Date(to.getTime() + DAY_MS) };
  }

  private registrationWhere(query: BiQueryDto, period: Period): Prisma.RegRegistrationWhereInput {
    return {
      registrationDate: { gte: period.from, lt: period.toExclusive },
      status: { not: 'CANCELLED' },
      ...(query.polyclinicId ? { polyclinicId: query.polyclinicId } : {}),
      ...(query.payerType ? { payerType: query.payerType } : {}),
    };
  }

  private paymentWhere(query: BiQueryDto, period: Period): Prisma.BilPaymentWhereInput {
    return {
      paidAt: { gte: clinicDayStart(period.from), lt: clinicDayStart(period.toExclusive) },
      invoice: {
        status: { not: 'VOID' },
        ...(query.payerType ? { payerType: query.payerType } : {}),
        ...(query.polyclinicId ? { registration: { polyclinicId: query.polyclinicId } } : {}),
      },
    };
  }

  private amount(value: Prisma.Decimal | null | undefined): number {
    return value ? Number(value.toString()) : 0;
  }

  async getSummary(query: BiQueryDto) {
    const period = this.period(query);
    const registration = this.registrationWhere(query, period);
    const invoiceWhere: Prisma.BilInvoiceWhereInput = { registration, status: { not: 'VOID' } };
    const [registrations, activeRegistrations, bpjsRegistrations, selfPayRegistrations, completedEncounters,
      dispensedPrescriptions, invoices, payments, bpjsSepActive, ssSyncCount] = await Promise.all([
      this.prisma.regRegistration.findMany({ where: registration, distinct: ['patientId'], select: { patientId: true } }),
      this.prisma.regRegistration.count({ where: registration }),
      this.prisma.regRegistration.count({ where: { ...registration, payerType: 'BPJS' } }),
      this.prisma.regRegistration.count({ where: { ...registration, payerType: 'SELF_PAY' } }),
      this.prisma.clnEncounter.count({ where: { registration, signedAt: { not: null } } }),
      this.prisma.phaPrescription.count({ where: { status: 'DISPENSED', encounter: { registration } } }),
      this.prisma.bilInvoice.aggregate({ where: invoiceWhere, _sum: { totalAmount: true, remainingAmount: true } }),
      this.prisma.bilPayment.aggregate({ where: this.paymentWhere(query, period), _sum: { amount: true } }),
      this.prisma.bpjsSepRecord.count({ where: { status: 'ACTIVE', registration } }),
      this.prisma.intSsMapping.count({ where: { syncedAt: { gte: clinicDayStart(period.from), lt: clinicDayStart(period.toExclusive) } } }),
    ]);
    return {
      period: { from: period.from.toISOString().slice(0, 10), to: period.to.toISOString().slice(0, 10) },
      kpis: {
        totalPatients: registrations.length,
        activeRegistrations,
        bpjsRegistrations,
        selfPayRegistrations,
        completedEncounters,
        dispensedPrescriptions,
        grossRevenue: this.amount(invoices._sum.totalAmount),
        collectedRevenue: this.amount(payments._sum.amount),
        outstandingReceivable: this.amount(invoices._sum.remainingAmount),
        bpjsSepActive,
        ssSyncCount,
      },
    };
  }

  async getVisitsByPolyclinic(query: BiQueryDto) {
    const period = this.period(query);
    const registrations = await this.prisma.regRegistration.findMany({
      where: this.registrationWhere(query, period),
      select: { polyclinicId: true, payerType: true, polyclinic: { select: { id: true, code: true, name: true, bpjsCode: true } } },
      take: 20000,
      orderBy: [{ registrationDate: 'asc' }, { polyclinicId: 'asc' }],
    });
    const groups = new Map<string, { polyclinicId: string; code: string; name: string; bpjsCode: string | null; totalVisits: number; bpjsVisits: number; nonBpjsVisits: number }>();
    for (const row of registrations) {
      const existing = groups.get(row.polyclinicId) ?? {
        polyclinicId: row.polyclinic.id, code: row.polyclinic.code, name: row.polyclinic.name,
        bpjsCode: row.polyclinic.bpjsCode, totalVisits: 0, bpjsVisits: 0, nonBpjsVisits: 0,
      };
      existing.totalVisits += 1;
      if (row.payerType === 'BPJS') existing.bpjsVisits += 1;
      else existing.nonBpjsVisits += 1;
      groups.set(row.polyclinicId, existing);
    }
    return [...groups.values()].sort((a, b) => b.totalVisits - a.totalVisits || a.code.localeCompare(b.code));
  }

  async getTopDiagnoses(query: BiQueryDto) {
    const period = this.period(query);
    const take = query.limit ?? 10;
    const where: Prisma.ClnDiagnosisWhereInput = {
      encounter: { registration: this.registrationWhere(query, period) },
    };
    const [totals, primary] = await Promise.all([
      this.prisma.clnDiagnosis.groupBy({
        by: ['icd10Code', 'icd10Name'], where,
        _count: { _all: true }, orderBy: { _count: { id: 'desc' } }, take,
      }),
      this.prisma.clnDiagnosis.groupBy({
        by: ['icd10Code', 'icd10Name'], where: { ...where, diagnosisType: 'PRIMARY' },
        _count: { _all: true },
      }),
    ]);
    const primaryCounts = new Map(primary.map((row) => [`${row.icd10Code}\u0000${row.icd10Name}`, row._count._all]));
    return totals.map((row) => ({
      icd10Code: row.icd10Code,
      icd10Name: row.icd10Name,
      count: row._count._all,
      primaryCount: primaryCounts.get(`${row.icd10Code}\u0000${row.icd10Name}`) ?? 0,
    }));
  }

  async getRevenueBreakdown(query: BiQueryDto) {
    const period = this.period(query);
    const registration = this.registrationWhere(query, period);
    const [itemGroups, paymentGroups] = await Promise.all([
      this.prisma.bilInvoiceItem.groupBy({
        by: ['itemCategory'],
        where: { invoice: { registration, status: { not: 'VOID' } } },
        _sum: { subtotal: true },
      }),
      this.prisma.bilPayment.groupBy({
        by: ['paymentMethod'],
        where: this.paymentWhere(query, period),
        _sum: { amount: true },
      }),
    ]);
    return {
      period: { from: period.from.toISOString().slice(0, 10), to: period.to.toISOString().slice(0, 10) },
      byCategory: itemGroups.map((row) => ({ category: row.itemCategory, amount: this.amount(row._sum.subtotal) })),
      byPaymentMethod: paymentGroups.map((row) => ({ paymentMethod: row.paymentMethod, amount: this.amount(row._sum.amount) })),
    };
  }

  async getPatientAnalytics(query: BiQueryDto) {
    const period = this.period(query);
    const patients = await this.prisma.patPatient.findMany({
      where: { registrations: { some: this.registrationWhere(query, period) } },
      select: { gender: true, birthDate: true },
      take: 20000,
    });
    const asOf = period.to;
    const gender: Record<string, number> = {};
    const ageGroups: Record<string, number> = { '0-17': 0, '18-34': 0, '35-54': 0, '55+': 0 };
    for (const patient of patients) {
      gender[patient.gender] = (gender[patient.gender] ?? 0) + 1;
      if (!patient.birthDate) continue;
      let age = asOf.getUTCFullYear() - patient.birthDate.getUTCFullYear();
      const beforeBirthday = asOf.getUTCMonth() < patient.birthDate.getUTCMonth() ||
        (asOf.getUTCMonth() === patient.birthDate.getUTCMonth() && asOf.getUTCDate() < patient.birthDate.getUTCDate());
      if (beforeBirthday) age -= 1;
      const group = age < 18 ? '0-17' : age < 35 ? '18-34' : age < 55 ? '35-54' : '55+';
      ageGroups[group] += 1;
    }
    return {
      period: { from: period.from.toISOString().slice(0, 10), to: period.to.toISOString().slice(0, 10) },
      totalPatients: patients.length,
      byGender: Object.entries(gender).map(([value, count]) => ({ value, count })),
      byAgeGroup: Object.entries(ageGroups).map(([group, count]) => ({ group, count })),
      topDiagnoses: await this.getTopDiagnoses(query),
    };
  }

  async getPerformance(query: BiQueryDto) {
    const period = this.period(query);
    const to = new Date(period.to.getTime() + 90 * DAY_MS);
    const todayStart = clinicDate();
    const [visits, medicines, outbox, bpjsLogs] = await Promise.all([
      this.getVisitsByPolyclinic(query),
      this.prisma.phaMedicine.findMany({
        where: { isActive: true },
        include: { batches: { where: { remainingQty: { gt: 0 } }, orderBy: { expiredDate: 'asc' } } },
        take: 2000,
      }),
      this.prisma.intOutboxEvent.groupBy({ by: ['targetSystem', 'status'], _count: { _all: true } }),
      this.prisma.bpjsBridgeLog.groupBy({ by: ['serviceType', 'isSuccess'], _count: { _all: true } }),
    ]);
    const stockAlerts = medicines.flatMap((medicine) => {
      const usable = medicine.batches.filter((batch) => batch.expiredDate > todayStart);
      const currentStock = usable.reduce((sum, batch) => sum + batch.remainingQty, 0);
      const lowStock = currentStock <= medicine.minStock;
      const expiring = medicine.batches.filter((batch) => batch.expiredDate >= todayStart && batch.expiredDate <= to);
      if (!lowStock && expiring.length === 0) return [];
      return [{
        medicineId: medicine.id,
        code: medicine.code,
        name: medicine.name,
        currentStock,
        minStock: medicine.minStock,
        isLowStock: lowStock,
        expiringBatches: expiring.map((batch) => ({ batchNumber: batch.batchNumber, expiredDate: batch.expiredDate.toISOString().slice(0, 10), quantity: batch.remainingQty })),
      }];
    });
    return {
      period: { from: period.from.toISOString().slice(0, 10), to: period.to.toISOString().slice(0, 10) },
      visitsByPolyclinic: visits,
      stockAlerts,
      integrationStatus: {
        outbox: outbox.map((row) => ({ targetSystem: row.targetSystem, status: row.status, count: row._count._all })),
        bpjsBridge: bpjsLogs.map((row) => ({ serviceType: row.serviceType, isSuccess: row.isSuccess, count: row._count._all })),
        note: 'Status ini merefleksikan log lokal/mock, bukan status koneksi live ke layanan eksternal.',
      },
    };
  }

  private csvCell(value: unknown): string {
    let text = value === null || value === undefined ? '' : String(value);
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replace(/"/g, '""')}"`;
  }

  private toCsv(rows: Array<Record<string, unknown>>): string {
    if (!rows.length) return '\uFEFF"Tidak ada data"\r\n';
    const headers = [...new Set(rows.flatMap((row) => Object.keys(row)))];
    return '\uFEFF' + [headers, ...rows.map((row) => headers.map((header) => row[header] ?? ''))]
      .map((row) => row.map((value) => this.csvCell(value)).join(','))
      .join('\r\n') + '\r\n';
  }

  async exportCsv(query: ExportBiQueryDto): Promise<string> {
    const params: BiQueryDto = query;
    switch (query.dataset) {
      case 'summary': {
        const result = await this.getSummary(params);
        return this.toCsv(Object.entries(result.kpis).map(([metric, value]) => ({ metric, value })));
      }
      case 'polyclinic':
        return this.toCsv(await this.getVisitsByPolyclinic(params));
      case 'top-diagnoses':
        return this.toCsv(await this.getTopDiagnoses(params));
      case 'revenue': {
        const result = await this.getRevenueBreakdown(params);
        return this.toCsv([
          ...result.byCategory.map((row) => ({ type: 'CATEGORY', key: row.category, amount: row.amount })),
          ...result.byPaymentMethod.map((row) => ({ type: 'PAYMENT_METHOD', key: row.paymentMethod, amount: row.amount })),
        ]);
      }
      default:
        throw new BadRequestException('Dataset ekspor BI tidak dikenal');
    }
  }

  async refresh(actorId: string, ip?: string) {
    await this.auditService.record({
      actorId,
      moduleCode: 'BI',
      action: 'ANALYTICS_REFRESH_REQUEST',
      entityType: 'BI_READ_MODEL',
      metadata: { mode: 'QUERY_ON_READ', materializedViewsConfigured: false },
      ipAddress: ip,
    });
    return {
      status: 'QUERY_ON_READ',
      refreshed: false,
      message: 'Backend menghitung agregasi langsung dari tabel transaksi; tidak ada materialized view yang perlu di-refresh.',
    };
  }
}
