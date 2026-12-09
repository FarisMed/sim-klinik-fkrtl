import { BadRequestException, Injectable, PayloadTooLargeException } from '@nestjs/common';
import { FinExportEvent, Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { strToU8, zipSync } from 'fflate';
import { clinicDate, clinicDayStart, DAY_MS } from '../../clinic-date';
import { PrismaService } from '../../prisma/prisma.service';
import { FinanceExportQuery } from './finance-export.query';

type Cell = { text: string | number | null; kind: 'text' | 'numeric' };

const version = '1';
const maxRows = 25_000;
const datasets = ['invoices', 'invoice_lines', 'payments', 'stock'] as const;
type Dataset = (typeof datasets)[number];

const financeColumns: Record<Dataset, readonly string[]> = {
  invoices: ['invoice_number', 'payer_type', 'care_type', 'clinic_unit_code', 'invoice_status', 'gross', 'discount', 'tax'],
  invoice_lines: [
    'invoice_id', 'invoice_number', 'payer_type', 'care_type', 'clinic_unit_code', 'revenue_unit_code',
    'tariff_component', 'quantity', 'unit_price', 'reference_type',
  ],
  payments: [
    'invoice_id', 'invoice_number', 'payer_type', 'care_type', 'clinic_unit_code', 'receipt_number',
    'payment_method', 'cashier_id', 'external_reference',
  ],
  stock: [
    'item_code', 'unit', 'batch_number', 'movement_type', 'quantity', 'balance_after',
    'reference_number', 'reference_type', 'cost_unit', 'dispensed_cost', 'cost_basis',
  ],
};

const amountColumns: Record<Dataset, string> = {
  invoices: 'net_billed_idr',
  invoice_lines: 'line_gross_idr',
  payments: 'received_idr',
  stock: 'inventory_value_change_idr',
};

const numericFields = new Set(['gross', 'discount', 'tax', 'quantity', 'unit_price', 'balance_after', 'cost_unit', 'dispensed_cost']);
const commonHeaders = ['event_id', 'schema_version', 'origin', 'event_code', 'source_id', 'business_date_wib', 'occurred_at_utc', 'currency'];

function csv(values: readonly string[], rows: Cell[][]) {
  const header = values.join(',');
  const lines = rows.map((row) => row.map(({ text, kind }) => {
    if (text === null) return '';
    const original = String(text);
    const protectedValue = kind === 'text' && (/^[\t\r\n]/.test(original) || /^\s*[=+\-@]/.test(original)) ? "'" + original : original;
    return `"${protectedValue.replaceAll('"', '""')}"`;
  }).join(','));
  return [header, ...lines].join('\r\n') + '\r\n';
}

function text(value: string | number | null): Cell {
  return { kind: 'text', text: value };
}

function numeric(value: string | number | null): Cell {
  return { kind: 'numeric', text: value };
}

function readColumn(fields: FinExportEvent['fields'], key: string): Cell {
  const object: Prisma.JsonObject = fields && typeof fields === 'object' && !Array.isArray(fields) ? fields : {};
  const value = object[key];
  if (numericFields.has(key)) {
    return numeric((typeof value === 'string' || typeof value === 'number') && /^-?\d+(?:\.\d+)?$/.test(String(value)) ? value : null);
  }
  return text(typeof value === 'string' ? value : null);
}

function readDate(value: string) {
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new BadRequestException('Tanggal ekspor harus berupa tanggal kalender yang valid.');
  }
  return date;
}

@Injectable()
export class FinanceExportService {
  constructor(private readonly prisma: PrismaService) {}

  async build(query: FinanceExportQuery, actorId: string, ip?: string) {
    const from = readDate(query.from);
    const to = readDate(query.to);
    const days = (to.getTime() - from.getTime()) / DAY_MS + 1;
    if (days < 1 || days > 31) throw new BadRequestException('Pilih periode paling lama 31 hari dalam urutan yang benar.');
    const history = query.history ?? 'TRANSACTIONS';
    // One statement reads all datasets from a single database snapshot.
    const all = await this.prisma.finExportEvent.findMany({
      where: {
        isDummy: query.scope === 'SYNTHETIC', dataset: { in: [...datasets] },
        ...(history === 'BOTH' ? {} : { baseline: history === 'BASELINE' }),
        occurredAt: { gte: clinicDayStart(from), lt: clinicDayStart(new Date(to.getTime() + DAY_MS)) },
      },
      orderBy: [{ occurredAt: 'asc' }, { recordedAt: 'asc' }, { id: 'asc' }],
      take: maxRows + 1,
    });
    if (all.length > maxRows) throw new PayloadTooLargeException('Paket melebihi 25.000 baris. Gunakan periode yang lebih pendek.');

    const packageId = randomUUID();
    const generatedAt = new Date().toISOString();
    const files: Record<string, Uint8Array> = {};
    const controlRows: Cell[][] = [];
    for (const dataset of datasets) {
      const items = all.filter((event) => event.dataset === dataset);
      const output = items.map((event) => [
        text(event.id), text(version), text(event.baseline ? 'BASELINE' : 'TRANSACTION'), text(event.eventCode),
        text(event.sourceId), text(clinicDate(event.occurredAt).toISOString().slice(0, 10)),
        text(event.occurredAt.toISOString()), text('IDR'), numeric(event.amount?.toFixed(2) ?? null),
        ...financeColumns[dataset].map((field) => readColumn(event.fields, field)),
      ]);
      files[`${dataset}.csv`] = strToU8(csv([...commonHeaders, amountColumns[dataset], ...financeColumns[dataset]], output));
      const sum = items.reduce((amount, { amount: value }) => amount.add(value ?? 0), new Prisma.Decimal(0));
      controlRows.push([
        text(packageId), text(version), text(query.from), text(query.to), text('Asia/Jakarta'),
        text(query.scope), text(history), text(generatedAt), text(`${dataset}.csv`),
        text(amountColumns[dataset]), numeric(items.length), numeric(sum.toFixed(2)),
        numeric(items.filter((event) => event.amount === null).length),
      ]);
    }
    files['control.csv'] = strToU8(csv([
      'export_id', 'schema_version', 'from_date', 'to_date', 'timezone', 'scope', 'history', 'generated_at_utc',
      'file', 'amount_column', 'row_count', 'known_amount_total_idr', 'unknown_amount_count',
    ], controlRows));
    const bytes = zipSync(files, { level: 3 });
    await this.prisma.coreAuditLog.create({
      data: {
        moduleCode: 'FIN', action: 'EXPORT_CSV', entityType: 'FinanceExport', entityId: packageId,
        actorId, ipAddress: ip, metadata: { ...query, history, schemaVersion: version, rowCount: all.length },
      },
    });
    return {
      filename: `finance-${query.scope.toLowerCase()}-${query.from}-${query.to}.zip`,
      bytes: Buffer.from(bytes),
    };
  }
}
