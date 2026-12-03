import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../core/audit.service';

@Injectable()
export class BiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private buildDateRange(fromDate?: string, toDate?: string) {
    const start = fromDate
      ? new Date(`${fromDate.slice(0, 10)}T00:00:00.000Z`)
      : new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);

    const endBase = toDate ? toDate.slice(0, 10) : new Date().toISOString().slice(0, 10);
    const end = new Date(`${endBase}T23:59:59.999Z`);

    return { start, end };
  }

  async getExecutiveSummary(fromDate?: string, toDate?: string) {
    const { start, end } = this.buildDateRange(fromDate, toDate);

    const [
      totalPatients,
      activeRegistrations,
      bpjsRegistrations,
      completedEncounters,
      dispensedPrescriptions,
      invoices,
      bpjsSepActive,
      ssSyncCount,
    ] = await Promise.all([
      this.prisma.patPatient.count({ where: { isActive: true } }),
      this.prisma.regRegistration.count({
        where: {
          createdAt: { gte: start, lte: end },
          status: { not: 'CANCELLED' },
        },
      }),
      this.prisma.regRegistration.count({
        where: {
          createdAt: { gte: start, lte: end },
          payerType: 'BPJS',
          status: { not: 'CANCELLED' },
        },
      }),
      this.prisma.clnEncounter.count({
        where: {
          createdAt: { gte: start, lte: end },
          status: 'SIGNED',
        },
      }),
      this.prisma.phaPrescription.count({
        where: {
          createdAt: { gte: start, lte: end },
          status: 'DISPENSED',
        },
      }),
      this.prisma.bilInvoice.findMany({
        where: {
          createdAt: { gte: start, lte: end },
          status: { not: 'VOID' },
        },
        select: {
          totalAmount: true,
          paidAmount: true,
          remainingAmount: true,
        },
      }),
      this.prisma.bpjsSepRecord.count({
        where: {
          createdAt: { gte: start, lte: end },
          status: 'ACTIVE',
        },
      }),
      this.prisma.satusehatResourceSync.count({
        where: {
          syncedAt: { gte: start, lte: end },
          syncStatus: 'SYNCED',
        },
      }),
    ]);

    const grossRevenue = invoices.reduce((acc, inv) => acc + Number(inv.totalAmount), 0);
    const collectedRevenue = invoices.reduce((acc, inv) => acc + Number(inv.paidAmount), 0);
    const outstandingReceivable = invoices.reduce((acc, inv) => acc + Number(inv.remainingAmount), 0);

    return {
      period: {
        from: start.toISOString(),
        to: end.toISOString(),
      },
      kpis: {
        totalPatients,
        activeRegistrations,
        bpjsRegistrations,
        selfPayRegistrations: Math.max(0, activeRegistrations - bpjsRegistrations),
        completedEncounters,
        dispensedPrescriptions,
        grossRevenue,
        collectedRevenue,
        outstandingReceivable,
        bpjsSepActive,
        ssSyncCount,
      },
    };
  }

  async getPolyclinicVisits(fromDate?: string, toDate?: string) {
    const { start, end } = this.buildDateRange(fromDate, toDate);

    const units = await this.prisma.coreClinicUnit.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
      include: {
        registrations: {
          where: {
            createdAt: { gte: start, lte: end },
            status: { not: 'CANCELLED' },
          },
          select: {
            id: true,
            payerType: true,
            status: true,
          },
        },
      },
    });

    return units.map((u) => {
      const totalVisits = u.registrations.length;
      const bpjsVisits = u.registrations.filter((r) => r.payerType === 'BPJS').length;
      return {
        polyclinicId: u.id,
        code: u.code,
        name: u.name,
        bpjsCode: u.bpjsCode,
        totalVisits,
        bpjsVisits,
        nonBpjsVisits: totalVisits - bpjsVisits,
      };
    });
  }

  async getTopDiagnoses(fromDate?: string, toDate?: string, limit = 10) {
    const { start, end } = this.buildDateRange(fromDate, toDate);

    const rows = await this.prisma.clnDiagnosis.findMany({
      where: {
        createdAt: { gte: start, lte: end },
      },
      select: {
        icd10Code: true,
        icd10Name: true,
        diagnosisType: true,
      },
    });

    const grouped = new Map<
      string,
      { icd10Code: string; icd10Name: string; count: number; primaryCount: number }
    >();

    for (const r of rows) {
      const key = `${r.icd10Code}::${r.icd10Name}`;
      const existing = grouped.get(key) ?? {
        icd10Code: r.icd10Code,
        icd10Name: r.icd10Name,
        count: 0,
        primaryCount: 0,
      };
      existing.count += 1;
      if (r.diagnosisType === 'PRIMARY') {
        existing.primaryCount += 1;
      }
      grouped.set(key, existing);
    }

    return [...grouped.values()]
      .sort((a, b) => b.count - a.count)
      .slice(0, limit);
  }

  async getRevenueBreakdown(fromDate?: string, toDate?: string) {
    const { start, end } = this.buildDateRange(fromDate, toDate);

    const [lineItems, payments] = await Promise.all([
      this.prisma.bilInvoiceItem.findMany({
        where: {
          invoice: {
            createdAt: { gte: start, lte: end },
            status: { not: 'VOID' },
          },
        },
        select: {
          itemCategory: true,
          subtotal: true,
        },
      }),
      this.prisma.bilPayment.findMany({
        where: {
          paidAt: { gte: start, lte: end },
          invoice: { status: { not: 'VOID' } },
        },
        select: {
          paymentMethod: true,
          amount: true,
        },
      }),
    ]);

    const byCategoryMap = new Map<string, number>();
    for (const item of lineItems) {
      const prev = byCategoryMap.get(item.itemCategory) ?? 0;
      byCategoryMap.set(item.itemCategory, prev + Number(item.subtotal));
    }

    const byMethodMap = new Map<string, number>();
    for (const pay of payments) {
      const prev = byMethodMap.get(pay.paymentMethod) ?? 0;
      byMethodMap.set(pay.paymentMethod, prev + Number(pay.amount));
    }

    return {
      byCategory: [...byCategoryMap.entries()].map(([category, amount]) => ({
        category,
        amount,
      })),
      byPaymentMethod: [...byMethodMap.entries()].map(([paymentMethod, amount]) => ({
        paymentMethod,
        amount,
      })),
    };
  }

  async exportCsv(
    dataset: 'summary' | 'polyclinic' | 'top-diagnoses' | 'revenue' = 'polyclinic',
    fromDate?: string,
    toDate?: string,
    actorId?: string,
    ip?: string,
  ): Promise<{ filename: string; csv: string }> {
    const dateStamp = new Date().toISOString().slice(0, 10);
    let csv = '';

    if (dataset === 'summary') {
      const { kpis } = await this.getExecutiveSummary(fromDate, toDate);
      csv = [
        'metric,value',
        `total_patients,${kpis.totalPatients}`,
        `active_registrations,${kpis.activeRegistrations}`,
        `bpjs_registrations,${kpis.bpjsRegistrations}`,
        `self_pay_registrations,${kpis.selfPayRegistrations}`,
        `completed_encounters,${kpis.completedEncounters}`,
        `dispensed_prescriptions,${kpis.dispensedPrescriptions}`,
        `gross_revenue,${kpis.grossRevenue}`,
        `collected_revenue,${kpis.collectedRevenue}`,
        `outstanding_receivable,${kpis.outstandingReceivable}`,
        `bpjs_sep_active,${kpis.bpjsSepActive}`,
        `satusehat_synced,${kpis.ssSyncCount}`,
      ].join('
');
    } else if (dataset === 'top-diagnoses') {
      const rows = await this.getTopDiagnoses(fromDate, toDate, 25);
      csv = ['icd10_code,icd10_name,total_cases,primary_cases'].concat(
        rows.map((r) => `"${r.icd10Code}","${r.icd10Name.replace(/"/g, '""')}",${r.count},${r.primaryCount}`),
      ).join('
');
    } else if (dataset === 'revenue') {
      const breakdown = await this.getRevenueBreakdown(fromDate, toDate);
      const catLines = breakdown.byCategory.map((c) => `CATEGORY,${c.category},${c.amount}`);
      const payLines = breakdown.byPaymentMethod.map((p) => `PAYMENT_METHOD,${p.paymentMethod},${p.amount}`);
      csv = ['group_type,key,amount'].concat(catLines, payLines).join('
');
    } else {
      const rows = await this.getPolyclinicVisits(fromDate, toDate);
      csv = ['polyclinic_code,polyclinic_name,bpjs_code,total_visits,bpjs_visits,non_bpjs_visits'].concat(
        rows.map(
          (r) => `"${r.code}","${r.name.replace(/"/g, '""')}","${r.bpjsCode ?? ''}",${r.totalVisits},${r.bpjsVisits},${r.nonBpjsVisits}`,
        ),
      ).join('
');
    }

    if (actorId) {
      await this.auditService.record({
        actorId,
        moduleCode: 'BI',
        action: 'REPORT_EXPORT_CSV',
        entityType: 'BiReport',
        metadata: { dataset, fromDate: fromDate ?? null, toDate: toDate ?? null },
        ipAddress: ip,
      });
    }

    return {
      filename: `sim-klinik-${dataset}-${dateStamp}.csv`,
      csv,
    };
  }
}
