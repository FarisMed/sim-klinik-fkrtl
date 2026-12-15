const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { test } = require('node:test');
const { PrismaClient } = require('@prisma/client');
const { PhaService } = require('../dist/src/modules/pha/pha.service');
const { PhaController } = require('../dist/src/modules/pha/pha.controller');
const { clinicDate, DAY_MS } = require('../dist/src/clinic-date');

const target = new URL(process.env.DATABASE_URL);
if (target.hostname !== '127.0.0.1' || target.port !== '5432' ||
    target.pathname !== '/sim_klinik_pharmacy_development' ||
    target.username !== 'sim_klinik_user' || (target.searchParams.get('schema') ?? 'public') !== 'public') {
  throw new Error('The isolated pharmacy database is required.');
}

test('pharmacy inventory integration', async (t) => {
  const prisma = new PrismaClient();
  const pha = new PhaService(prisma, undefined, undefined);
  const actors = [];
  let medicine;
  const date = (offset) => new Date(clinicDate().getTime() + offset * DAY_MS).toISOString().slice(0, 10);
  const request = (batchNumber, quantity, purchasePrice) => ({
    requestId: randomUUID(), batchNumber, quantity, purchasePrice, expiredDate: date(30),
  });
  const hasStatus = (status) => (error) => error.getStatus?.() === status;
  try {
    const [identity] = await prisma.$queryRaw`SELECT current_database() AS db, current_schema() AS schema`;
    assert.deepEqual(identity, { db: 'sim_klinik_pharmacy_development', schema: 'public' });
    const role = await prisma.coreRole.findUniqueOrThrow({ where: { code: 'PHARMACY' } });
    for (let i = 0; i < 2; i++) {
      actors.push(await prisma.coreUser.create({
        data: { username: `pha-test-${randomUUID()}@example.invalid`, fullName: 'Synthetic Pharmacy Test',
          passwordHash: 'disabled-synthetic-fixture', roleId: role.id, isDummy: true, isActive: false },
      }));
    }
    medicine = await prisma.phaMedicine.create({
      data: { code: `TEST-${randomUUID()}`, name: 'Synthetic inventory medicine', dosageForm: 'Tablet',
        unit: 'tablet', isDummy: true },
    });
    const medicineId = medicine.id;
    const actorId = actors[0].id;
    const first = request(' FIRST ', 8, 2.5);
    let original;

    await t.test('concurrent duplicate, payload conflict, and actor isolation', async () => {
      const results = await Promise.all([pha.receiveStock(medicineId, first, actorId), pha.receiveStock(medicineId, first, actorId)]);
      original = results[0];
      assert.deepEqual(results[1], original);
      assert.equal(original.balanceAfter, 8);
      await assert.rejects(pha.receiveStock(medicineId, { ...first, quantity: 9 }, actorId), hasStatus(409));
      await assert.rejects(pha.receiveStock(medicineId, first, actors[1].id), hasStatus(409));
      assert.equal(await prisma.phaStockMovement.count({ where: { medicineId } }), 1);
      assert.equal(await prisma.coreAuditLog.count({ where: { entityId: medicineId, action: 'STOCK_RECEIVE' } }), 1);
    });

    await t.test('price history, immutable replay, and rollback/retry', async () => {
      const failed = request('FIRST', 2, 0);
      await assert.rejects(pha.receiveStock(medicineId, failed, randomUUID()));
      assert.equal(await prisma.phaStockReceipt.count({ where: { medicineId } }), 1);
      assert.equal((await prisma.phaStockBatch.findUniqueOrThrow({ where: { id: original.batchId } })).remainingQty, 8);
      await pha.receiveStock(medicineId, failed, actorId);
      const omitted = request('FIRST', 1, undefined);
      await pha.receiveStock(medicineId, omitted, actorId);
      assert.deepEqual(await pha.receiveStock(medicineId, first, actorId), original);
      const costs = await Promise.all([first, failed, omitted].map(({ requestId }) =>
        prisma.phaStockReceipt.findUniqueOrThrow({ where: { requestId } })));
      assert.deepEqual(costs.map((row) => row.submittedPurchasePrice?.toFixed(2) ?? null), ['2.50', '0.00', null]);
      assert.equal((await prisma.phaStockBatch.findUniqueOrThrow({ where: { id: original.batchId } })).purchasePrice.toFixed(2), '2.50');
    });

    await t.test('validation, negative balance and overflow prevention', async () => {
      await assert.rejects(pha.receiveStock(medicineId, request('INVALID', 0), actorId), hasStatus(400));
      await assert.rejects(prisma.phaStockBatch.update({
        where: { id: original.batchId }, data: { remainingQty: -1 },
      }));
      await assert.rejects(pha.adjustStock(medicineId, {
        batchId: original.batchId, movementType: 'ADJUSTMENT', quantityChange: -12, reason: 'Synthetic check',
      }, actorId), hasStatus(409));
      const capped = await prisma.phaStockBatch.create({
        data: { medicineId, batchNumber: 'CAP', expiredDate: new Date(date(10)), initialQty: 1, remainingQty: 2_147_483_647 },
      });
      try {
        await assert.rejects(pha.receiveStock(medicineId, request('OVERFLOW', 1), actorId), hasStatus(409));
      } finally {
        await prisma.phaStockBatch.delete({ where: { id: capped.id } });
      }
    });

    await t.test('batch scope, pagination, expiry and adjustment Finance capture', async () => {
      const expired = await prisma.phaStockBatch.create({
        data: { medicineId, batchNumber: 'EXPIRED', expiredDate: new Date(date(0)), initialQty: 2, remainingQty: 2 },
      });
      const depleted = await prisma.phaStockBatch.create({
        data: { medicineId, batchNumber: 'DEPLETED', expiredDate: new Date(date(20)), initialQty: 1, remainingQty: 0 },
      });
      assert.deepEqual(Reflect.getMetadata('roles', PhaController.prototype.listBatches), ['ADMIN', 'PHARMACY']);
      assert.equal((await pha.listBatches({ medicineId, status: 'AVAILABLE' })).total, 1);
      assert.equal((await pha.listBatches({ medicineId, status: 'DEPLETED' })).items[0].id, depleted.id);
      assert.equal((await pha.listBatches({ medicineId, status: 'EXPIRED', q: 'expired' })).items[0].id, expired.id);
      const page = await pha.listBatches({ medicineId, status: 'ALL', page: '2', pageSize: '1' });
      assert.equal(page.total, 3);
      assert.equal(page.items.length, 1);
      for (const [batchId, movementType, quantityChange] of [
        [expired.id, 'EXPIRED_WRITE_OFF', -2],
        [depleted.id, 'ADJUSTMENT', 2],
        [depleted.id, 'ADJUSTMENT', -1],
      ]) {
        await pha.adjustStock(medicineId, { batchId, movementType, quantityChange, reason: 'Synthetic check' }, actorId);
      }
      const moves = await prisma.phaStockMovement.findMany({ where: { medicineId } });
      const finance = await prisma.finExportEvent.findMany({ where: { dataset: 'stock', sourceId: { in: moves.map((row) => row.id) } } });
      assert.equal(finance.length, 6);
      assert.equal(finance.filter((row) => row.fields.reference_type === 'ManualAdjust').length, 3);
      assert.equal(await prisma.coreAuditLog.count({
        where: { actorId, entityId: { in: [medicineId, expired.id, depleted.id] }, moduleCode: 'PHA' },
      }), 6);
    });
  } finally {
    try {
      if (medicine) {
        const where = { medicineId: medicine.id };
        const moves = await prisma.phaStockMovement.findMany({ where, select: { id: true } });
        await prisma.$transaction([
          prisma.finExportEvent.deleteMany({ where: { dataset: 'stock', sourceId: { in: moves.map((row) => row.id) } } }),
          prisma.phaStockReceipt.deleteMany({ where }),
          prisma.phaStockMovement.deleteMany({ where }),
          prisma.phaStockBatch.deleteMany({ where }),
          prisma.phaMedicine.delete({ where: { id: medicine.id } }),
        ]);
      }
      for (const { id } of actors) {
        await prisma.coreAuditLog.deleteMany({ where: { actorId: id } });
        await prisma.coreUser.delete({ where: { id } });
      }
    } finally {
      await prisma.$disconnect();
    }
  }
});
