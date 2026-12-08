import { test, expect } from './fixtures.mjs';
import { apiBase, queueNumber } from './environment.mjs';

test('QUEUE-01 through QUEUE-07 queue stabilizes and refreshes on demand', async ({ page, signIn }) => {
  let requests = 0;
  const isQueue = (url) => url.startsWith(`${apiBase}/reg/queues?`);
  page.on('request', (request) => {
    if (request.method() === 'GET' && isQueue(request.url())) requests++;
  });
  await signIn('REGISTRATION');
  await page.getByRole('navigation', { name: 'Navigasi Modul Dashboard' })
    .getByRole('button', { name: /03-REG Pendaftaran/ }).click();
  const row = page.getByRole('cell', { name: queueNumber, exact: true });
  await expect(row).toBeVisible();
  await expect(page.getByText('Memuat antrean poli...')).toBeHidden();
  expect(requests).toBeGreaterThan(0);
  expect(requests).toBeLessThanOrEqual(3);
  const filter = page.getByRole('combobox', { name: 'Filter antrean berdasarkan poliklinik' });
  const filtered = page.waitForResponse((response) =>
    response.request().method() === 'GET' && isQueue(response.url()) && new URL(response.url()).searchParams.has('polyclinicId'));
  await filter.selectOption({ index: 1 });
  expect((await filtered).status()).toBe(200);
  await expect(row).toBeVisible();
  const manual = page.waitForResponse((response) => response.request().method() === 'GET' && isQueue(response.url()));
  await page.getByRole('button', { name: 'Muat Ulang Data' }).click();
  expect((await manual).status()).toBe(200);
  await expect(row).toBeVisible();
  const settled = requests;
  await page.getByRole('button', { name: 'Buka Copilot' }).click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Buka Copilot' })).toBeFocused();
  await expect(page.getByText('Memuat antrean poli...')).toBeHidden();
  expect(requests).toBe(settled);
});
