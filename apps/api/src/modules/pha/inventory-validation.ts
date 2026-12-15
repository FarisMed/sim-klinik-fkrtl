import {
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';

export const MAX_STOCK_QUANTITY = 1_000_000;
export const MAX_POSTGRES_INTEGER = 2_147_483_647;
export const MAX_PURCHASE_PRICE = 9_999_999_999.99;

export function normalizeBatchNumber(value: string): string {
  if (typeof value !== 'string') {
    throw new BadRequestException('Nomor batch tidak valid');
  }

  const normalized = value.trim().toUpperCase();

  if (normalized.length < 2 || normalized.length > 64) {
    throw new BadRequestException(
      'Nomor batch harus terdiri dari 2-64 karakter',
    );
  }

  return normalized;
}

export function parseInventoryDate(value: string): Date {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    value.startsWith('0000-')
  ) {
    throw new BadRequestException(
      'Tanggal harus menggunakan format YYYY-MM-DD',
    );
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== value
  ) {
    throw new BadRequestException('Tanggal kalender tidak valid');
  }

  return date;
}

export function assertReceiptQuantity(value: number): void {
  if (
    !Number.isSafeInteger(value) ||
    value < 1 ||
    value > MAX_STOCK_QUANTITY
  ) {
    throw new BadRequestException(
      'Jumlah penerimaan harus berupa integer 1-1000000',
    );
  }
}

export function assertPurchasePrice(
  value: number | undefined,
): void {
  if (value === undefined) return;

  if (
    typeof value !== 'number' ||
    !Number.isFinite(value) ||
    value < 0 ||
    value > MAX_PURCHASE_PRICE
  ) {
    throw new BadRequestException(
      'Harga pembelian tidak valid',
    );
  }

  if (new Prisma.Decimal(value).decimalPlaces() > 2) {
    throw new BadRequestException(
      'Harga pembelian maksimal dua angka desimal',
    );
  }
}

export function assertAdjustmentQuantity(value: number): void {
  if (
    !Number.isSafeInteger(value) ||
    value === 0 ||
    Math.abs(value) > MAX_STOCK_QUANTITY
  ) {
    throw new BadRequestException(
      'Jumlah penyesuaian stok tidak valid',
    );
  }
}

export function normalizeAdjustmentReason(value: string): string {
  if (typeof value !== 'string') {
    throw new BadRequestException(
      'Alasan penyesuaian stok tidak valid',
    );
  }

  const reason = value.trim();

  if (reason.length < 3 || reason.length > 300) {
    throw new BadRequestException(
      'Alasan penyesuaian harus terdiri dari 3-300 karakter',
    );
  }

  return reason;
}

export function assertStockBalance(
  value: number,
  field: string,
): void {
  if (
    !Number.isSafeInteger(value) ||
    value < 0 ||
    value > MAX_POSTGRES_INTEGER
  ) {
    throw new ConflictException(
      `Saldo ${field} berada di luar batas persediaan`,
    );
  }
}
