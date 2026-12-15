import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { test, expect } from './fixtures.mjs';
import { apiBase, fixturePassword, requireUatDatabase, usernameFor } from './environment.mjs';

async function headers(request, role) {
  const response = await request.post(`${apiBase}/core/auth/login`, {
    data: { username: usernameFor(role), password: fixturePassword },
  });
  expect(response.ok()).toBeTruthy();
  return { Authorization: `Bearer ${(await response.json()).accessToken}` };
}

test('inventory HTTP and UI access is restricted', async ({ page, request, signIn }) => {
  expect((await request.get(`${apiBase}/pha/batches`)).status()).toBe(401);
  for (const role of ['ADMIN', 'PHARMACY', 'DOCTOR', 'CASHIER']) {
    const response = await request.get(`${apiBase}/pha/batches`, { headers: await headers(request, role) });
    expect(response.status()).toBe(['ADMIN', 'PHARMACY'].includes(role) ? 200 : 403);
  }
  await signIn('DOCTOR');
  await page.getByRole('button', { name: /05-PHA/ }).click();
  await expect(page.getByRole('button', { name: 'Inventori', exact: true })).toHaveCount(0);
});

test('receipt retry, adjustments, expired write-off and inventory views', async ({ page, request, signIn }) => {
  const auth = await headers(request, 'PHARMACY');
  const code = `UAT-${randomUUID().slice(0, 8)}`;
  const created = await request.post(`${apiBase}/pha/medicines`, {
    headers: auth, data: { name: 'Synthetic Pharmacy UAT', code, unit: 'tablet', unitsPerPackage: 10, unitPrice: 0 },
  });
  expect(created.status()).toBe(201);
  const medicine = await created.json();
  const requireApi = createRequire(new URL('../../../api/package.json', import.meta.url));
  const { PrismaClient } = requireApi('@prisma/client');
  const prisma = new PrismaClient({ datasourceUrl: requireUatDatabase() });
  try {
    const expired = await prisma.phaStockBatch.create({ data: {
      medicineId: medicine.id, batchNumber: 'UAT-EXPIRED', expiredDate: new Date('2000-01-01'), initialQty: 3, remainingQty: 3,
    } });
    await signIn('PHARMACY');
    const openInventory = async () => {
      await page.getByRole('button', { name: /05-PHA/ }).click();
      await page.getByRole('button', { name: 'Inventori', exact: true }).click();
    };
    await openInventory();
    const receipt = page.locator('details').filter({ has: page.locator('summary', { hasText: 'Terima / tambah stok' }) });
    await receipt.getByRole('combobox', { name: 'Obat', exact: true }).selectOption(medicine.id);
    await receipt.getByLabel('Nomor batch').fill('UAT-RECEIPT');
    await receipt.getByLabel('Tanggal kedaluwarsa').fill(new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10));
    await receipt.getByLabel('Jumlah diterima').fill('2');
    await receipt.getByRole('combobox', { name: 'Satuan', exact: true }).selectOption('package');
    await receipt.getByLabel(/Harga beli/).fill('50.01');
    await expect(receipt.getByRole('button', { name: 'Simpan penerimaan' })).toBeDisabled();
    await receipt.getByLabel(/Harga beli/).fill('50.00');
    await expect(receipt.getByText(/Konversi: 20 tablet/i)).toBeVisible();
    const url = `**/pha/medicines/${medicine.id}/receive-stock`;
    let sent;
    await page.route(url, async (route) => {
      sent = route.request().postDataJSON();
      const response = await route.fetch({ maxRedirects: 0 });
      expect(response.status()).toBe(201);
      await route.abort();
    }, { times: 1 });
    await receipt.getByRole('button', { name: 'Simpan penerimaan' }).click();
    await expect(receipt.getByRole('alert')).toContainText('belum dapat dipastikan');
    await page.reload();
    await openInventory();
    const replay = page.waitForRequest((req) => req.url().endsWith('/receive-stock') && req.method() === 'POST');
    await receipt.getByRole('button', { name: /Coba ulang penerimaan/ }).click();
    expect((await replay).postDataJSON()).toEqual(sent);
    await expect(receipt.getByRole('status')).toContainText('Penerimaan berhasil');
    const saved = await prisma.phaStockReceipt.findUniqueOrThrow({ where: { requestId: sent.requestId } });
    expect(saved.quantity).toBe(20);
    expect(saved.submittedPurchasePrice.toFixed(2)).toBe('5.00');
    expect(await prisma.phaStockReceipt.count({ where: { medicineId: medicine.id } })).toBe(1);
    await receipt.getByRole('combobox', { name: 'Obat', exact: true }).selectOption(medicine.id);
    await receipt.getByLabel('Nomor batch').fill('UAT-RECEIPT');
    await receipt.getByLabel('Tanggal kedaluwarsa').fill(sent.expiredDate);
    await receipt.getByRole('combobox', { name: 'Satuan', exact: true }).selectOption('base');
    await receipt.getByLabel('Jumlah diterima').fill('3');
    const restock = page.waitForResponse((res) => res.url().endsWith('/receive-stock') && res.request().method() === 'POST');
    await receipt.getByRole('button', { name: 'Simpan penerimaan' }).click();
    expect((await restock).status()).toBe(201);
    const receipts = await prisma.phaStockReceipt.findMany({ where: { batchId: saved.batchId }, orderBy: { createdAt: 'asc' } });
    expect(receipts).toHaveLength(2);
    expect(receipts[1].submittedPurchasePrice).toBeNull();
    expect(receipts[1].requestId).not.toBe(saved.requestId);

    const adjustment = page.locator('details').filter({ has: page.locator('summary', { hasText: 'Penyesuaian stok' }) });
    await adjustment.locator('summary').click();
    await adjustment.getByRole('combobox', { name: 'Obat', exact: true }).selectOption(medicine.id);
    for (const [type, batchId, delta] of [
      ['ADJUSTMENT', saved.batchId, 2], ['ADJUSTMENT', saved.batchId, -1],
      ['EXPIRED_WRITE_OFF', expired.id, -3], ['ADJUSTMENT', expired.id, 1],
    ]) {
      await adjustment.getByRole('combobox', { name: 'Jenis penyesuaian' }).selectOption(type);
      await adjustment.getByRole('combobox', { name: 'Batch', exact: true }).selectOption(batchId);
      await adjustment.getByLabel(/Perubahan jumlah/).fill(String(delta));
      await adjustment.getByLabel('Alasan penyesuaian').fill('Synthetic browser UAT');
      const button = adjustment.getByRole('button', { name: 'Simpan penyesuaian' });
      await expect(button).toBeDisabled();
      await adjustment.getByRole('checkbox').check();
      await button.click();
      await expect(adjustment.getByRole('status').filter({ hasText: 'Penyesuaian tersimpan' })).toBeVisible();
    }
    const stock = page.locator('details').filter({ has: page.locator('summary', { hasText: 'Kartu stok' }) });
    await stock.locator('summary').click();
    await stock.getByRole('combobox', { name: 'Obat', exact: true }).selectOption(medicine.id);
    await stock.getByRole('button', { name: /Muat \/ perbarui mutasi/ }).click();
    await expect(stock.getByText('Penghapusan kedaluwarsa', { exact: true }).last()).toBeVisible();
    await expect(stock.getByRole('cell', { name: 'ManualAdjust', exact: false }).first()).toBeVisible();
    const expiry = page.locator('details').filter({ has: page.locator('summary', { hasText: 'Pemantauan kedaluwarsa' }) });
    await expiry.locator('summary').click();
    await expiry.getByLabel('Cari batch atau obat').fill(code);
    await expiry.getByRole('combobox', { name: 'Status', exact: true }).selectOption('EXPIRED');
    await expect(expiry.getByRole('cell', { name: 'UAT-EXPIRED', exact: true })).toBeVisible();
    const moves = await prisma.phaStockMovement.findMany({ where: { medicineId: medicine.id }, orderBy: { createdAt: 'asc' } });
    expect(moves.map((row) => row.quantity)).toEqual([20, 3, 2, -1, -3, 1]);
    expect(moves.map((row) => row.balanceAfter)).toEqual([23, 26, 28, 27, 24, 25]);
    const events = await prisma.finExportEvent.findMany({ where: { dataset: 'stock', sourceId: { in: moves.map((row) => row.id) } } });
    expect(events.map((row) => row.sourceId).sort()).toEqual(moves.map((row) => row.id).sort());
    expect(await prisma.coreAuditLog.count({ where: {
      actorId: saved.actorId, entityId: { in: [medicine.id, expired.id, saved.batchId] },
      action: { in: ['STOCK_RECEIVE', 'STOCK_ADJUSTMENT', 'STOCK_EXPIRED_WRITE_OFF'] },
    } })).toBe(6);
  } finally {
    await prisma.$disconnect();
  }
});
