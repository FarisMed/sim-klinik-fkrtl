import { test, expect } from './fixtures.mjs';
import { apiBase, patientName, queueNumber } from './environment.mjs';

test('QUEUE-01 through QUEUE-07 queue stabilizes and refreshes on demand', async ({ page, signIn }) => {
  let requests = 0;
  const isQueue = (url) => url.startsWith(`${apiBase}/reg/queues?`);
  const isQueueGet = (response) => response.request().method() === 'GET' && isQueue(response.url());
  await page.route(`${apiBase}/reg/queues?*`, (route) => {
    if (route.request().method() === 'GET') requests++;
    return route.fallback();
  });
  await signIn('REGISTRATION');
  const row = page.getByRole('cell', { name: queueNumber, exact: true });
  const loading = page.getByText('Memuat antrean poli...');
  await test.step('initial queue settles', async () => {
    const initial = page.waitForResponse(isQueueGet);
    await page.getByRole('navigation', { name: 'Navigasi Modul Dashboard' })
      .getByRole('button', { name: /03-REG Pendaftaran/ }).click();
    expect((await initial).status()).toBe(200);
    await page.getByRole('tab', { name: 'Antrean Poliklinik' }).click();
    await expect(row).toBeVisible();
    await expect(loading).toBeHidden();
    await expect.poll(() => requests).toBeGreaterThan(0);
  });
  const filter = page.getByRole('combobox', { name: 'Filter antrean berdasarkan poliklinik' });
  const filtered = page.waitForResponse((response) =>
    isQueueGet(response) && new URL(response.url()).searchParams.has('polyclinicId'));
  await filter.selectOption({ index: 1 });
  await test.step('filter request completes', async () => {
    expect((await filtered).status()).toBe(200);
    await expect(loading).toBeHidden();
    await expect(row).toBeVisible();
  });
  await test.step('manual refresh completes', async () => {
    const manual = page.waitForResponse(isQueueGet);
    await page.getByRole('button', { name: /^Muat ulang data$/i }).click();
    expect((await manual).status()).toBe(200);
    await expect(loading).toBeHidden();
    await expect(row).toBeVisible();
  });
  await test.step('rerender has a bounded request count and goes idle', async () => {
    const trigger = page.getByRole('button', { name: 'Buka Copilot' });
    await trigger.click();
    await expect(page.getByRole('dialog', { name: 'AI Copilot' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
    await expect(loading).toBeHidden();
    // Three actions can cause initialization, filter and refresh GETs. A 300ms
    // quiet period after the last GET detects a loop across React renders.
    let previous = requests;
    let unchangedSince = Date.now();
    await expect.poll(() => {
      if (requests !== previous) {
        previous = requests;
        unchangedSince = Date.now();
      }
      return Date.now() - unchangedSince;
    }, { intervals: [100], timeout: 2000 }).toBeGreaterThanOrEqual(300);
    expect(requests).toBeLessThanOrEqual(6);
  });
});

test('QUEUE delayed response does not overwrite the latest filter', async ({ page, signIn }) => {
  await signIn('REGISTRATION');
  await page.getByRole('navigation').getByRole('button', { name: /03-REG Pendaftaran/ }).click();
  await page.getByRole('tab', { name: 'Antrean Poliklinik' }).click();
  const row = page.getByRole('cell', { name: queueNumber, exact: true });
  await expect(row).toBeVisible();
  const filter = page.getByRole('combobox', { name: 'Filter antrean berdasarkan poliklinik' });
  const filterLabel = 'Antrean Harian Poliklinik';
  let release;
  const hold = new Promise((resolve) => { release = resolve; });
  let captured;
  const ready = new Promise((resolve) => { captured = resolve; });
  await page.route(`${apiBase}/reg/queues?*`, async (route) => {
    if (route.request().method() !== 'GET') return route.continue();
    if (new URL(route.request().url()).searchParams.has('polyclinicId')) {
      return route.fulfill({ json: [] });
    }
    const response = await route.fetch();
    captured();
    await hold;
    return route.fulfill({ response });
  });
  try {
    await page.getByRole('button', { name: /^Muat ulang data$/i }).click();
    await ready;
    await filter.selectOption({ index: 1 });
    await expect(page.getByRole('heading', { name: `${filterLabel} (0)` })).toBeVisible();
    const earlier = page.waitForResponse((response) => response.request().method() === 'GET' &&
      response.url().startsWith(`${apiBase}/reg/queues?`) && !new URL(response.url()).searchParams.has('polyclinicId'));
    release();
    expect(await (await earlier).finished()).toBeNull();
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await expect(row).toHaveCount(0);
    await expect(page.getByRole('heading', { name: `${filterLabel} (0)` })).toBeVisible();
  } finally {
    release();
  }
});

test('RME clears the selected visit when the scoped queue no longer includes it', async ({ page, signIn }) => {
  await signIn('DOCTOR');
  await page.getByRole('navigation', { name: 'Navigasi Modul Dashboard' })
    .getByRole('button', { name: /04-CLN Rekam Medis/ }).click();
  const visits = page.getByRole('combobox', { name: /Pilih Kunjungan/ });
  const selected = visits.getByRole('option', { name: new RegExp(patientName) });
  await expect(selected).toBeAttached();
  await visits.selectOption(await selected.getAttribute('value'));
  await expect(page.getByLabel('Subjective (Anamnesis)')).toBeVisible();
  await page.route(`${apiBase}/reg/queues?*`, (route) =>
    route.request().method() === 'GET' ? route.fulfill({ json: [] }) : route.fallback());
  await page.getByRole('button', { name: 'Segarkan Kunjungan' }).click();
  await expect(visits).toHaveValue('');
  await expect(selected).toHaveCount(0);
  await expect(page.getByLabel('Subjective (Anamnesis)')).toHaveCount(0);
});
