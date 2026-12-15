import { createHash } from 'node:crypto';
import { BadRequestException, ConflictException } from '@nestjs/common';
import { type PhaStockReceipt, Prisma } from '@prisma/client';
import { isUUID } from 'class-validator';
import type { ReceiveStockDto } from './dto/receive-stock.dto';
import {
  assertPurchasePrice,
  assertReceiptQuantity,
  normalizeBatchNumber,
  parseInventoryDate,
} from './inventory-validation';

export function canonicalReceipt(medicineId: string, dto: ReceiveStockDto, actorId: string) {
  if (!isUUID(dto.requestId)) {
    throw new BadRequestException('requestId penerimaan harus berupa UUID');
  }
  const batchNumber = normalizeBatchNumber(dto.batchNumber);
  const expiredDate = parseInventoryDate(dto.expiredDate);
  const { quantity, purchasePrice } = dto;
  assertReceiptQuantity(quantity);
  assertPurchasePrice(purchasePrice);
  const submittedPurchasePrice = purchasePrice === undefined ? null : new Prisma.Decimal(purchasePrice);
  const notes = dto.notes?.trim() || null;
  const canonicalVersion = 1;
  // V1 uses a fixed field order across both routes. Omitted cost differs from zero.
  const payload = JSON.stringify([
    canonicalVersion, medicineId, batchNumber, dto.expiredDate, quantity,
    submittedPurchasePrice?.toFixed(2) ?? null, notes,
  ]);
  return {
    requestId: dto.requestId.toLowerCase(),
    requestHash: createHash('sha256').update(payload, 'utf8').digest('hex'),
    canonicalVersion, actorId, medicineId, batchNumber, expiredDate, quantity,
    submittedPurchasePrice, notes,
  };
}

export function receiptResponse(receipt: PhaStockReceipt) {
  const { medicineId, batchId, batchNumber, balanceAfter } = receipt;
  return { medicineId, batchId, batchNumber, balanceAfter };
}

export function replayReceipt(receipt: PhaStockReceipt, request: ReturnType<typeof canonicalReceipt>) {
  if (
    receipt.actorId !== request.actorId ||
    receipt.canonicalVersion !== request.canonicalVersion ||
    receipt.requestHash !== request.requestHash ||
    receipt.medicineId !== request.medicineId ||
    receipt.batchNumber !== request.batchNumber ||
    receipt.expiredDate.getTime() !== request.expiredDate.getTime() ||
    receipt.quantity !== request.quantity ||
    receipt.submittedPurchasePrice?.toFixed(2) !== request.submittedPurchasePrice?.toFixed(2) ||
    receipt.notes !== request.notes
  ) {
    throw new ConflictException('requestId penerimaan sudah digunakan');
  }
  return receiptResponse(receipt);
}

export function isReceiptRequestConflict(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') {
    return false;
  }
  const { modelName, target } = error.meta ?? {};
  if (modelName !== undefined && modelName !== 'PhaStockReceipt') return false;
  return target === 'pha_stock_receipts_pkey' ||
    (Array.isArray(target) && target.length === 1 &&
      (target[0] === 'request_id' || target[0] === 'requestId'));
}
