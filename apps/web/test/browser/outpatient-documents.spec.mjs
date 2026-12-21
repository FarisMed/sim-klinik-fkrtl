import { readFile } from 'node:fs/promises';
import { test, expect } from './fixtures.mjs';
import { patientName, queueNumber } from './environment.mjs';

const navigation = (page) => page.getByRole('navigation', { name: 'Navigasi Modul Dashboard' });

test('struk poli mencetak Code 128 yang dapat diterima pemindai di RME', async ({ page, signIn }) => {
  await signIn('REGISTRATION');
  await navigation(page).getByRole('button', { name: /03-REG Pendaftaran/ }).click();
  await page.getByRole('tab', { name: 'Antrean Poliklinik' }).click();
  await page.evaluate(() => {
    const originalAppend = document.body.append;
    document.body.append = function (...nodes) {
      originalAppend.apply(this, nodes);
      for (const frame of nodes) {
        if (!(frame instanceof HTMLIFrameElement) || frame.title !== 'Dokumen cetak SIM Klinik') continue;
        frame.contentWindow.print = () => {
          const doc = frame.contentDocument;
          window.printedClinicDocument = {
            title: doc.title,
            number: doc.querySelector('h2').textContent,
            code: doc.querySelector('figcaption').textContent,
            bars: doc.querySelectorAll('svg rect').length,
          };
          frame.contentWindow.dispatchEvent(new Event('afterprint'));
        };
      }
    };
  });
  const queue = page.getByRole('row').filter({ has: page.getByRole('cell', { name: queueNumber, exact: true }) });
  await queue.getByRole('button', { name: 'Cetak struk poli' }).click();
  const printed = await page.evaluate(() => window.printedClinicDocument);
  expect(printed).toMatchObject({ title: 'Struk antrean poli', number: queueNumber });
  expect(printed.code).toMatch(/^12\d{40}$/);
  expect(printed.bars).toBeGreaterThan(60);
  await expect(page.locator('iframe[title="Dokumen cetak SIM Klinik"]')).toHaveCount(0);

  await page.getByRole('button', { name: 'Keluar', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Masuk untuk membuka dashboard' })).toBeVisible();
  await signIn('DOCTOR');
  await navigation(page).getByRole('button', { name: /04-CLN Rekam Medis/ }).click();
  const visit = page.getByRole('combobox', { name: /Pilih Kunjungan/ });
  const option = visit.getByRole('option', { name: new RegExp(patientName) });
  await expect(option).toBeAttached();
  const scanner = page.getByLabel('Pindai struk poli');
  await scanner.fill('11' + printed.code.slice(2));
  await scanner.press('Enter');
  await expect(page.getByRole('alert').filter({ hasText: 'Jenis barcode tidak sesuai dengan layanan ini.' })).toBeVisible();
  await scanner.fill(']C0' + printed.code);
  await scanner.press('Enter');
  await expect(scanner).toHaveValue('');
  await expect(visit).toHaveValue(await option.getAttribute('value'));
});

test('administrator dapat mengunduh paket ZIP Finance dari dashboard', async ({ page, signIn }) => {
  await signIn('ADMIN');
  await navigation(page).getByRole('button', { name: 'Laporan dan Analitik' }).click();
  await page.getByLabel('Lingkungan data').selectOption('SYNTHETIC');
  const downloadEvent = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Unduh CSV Finance' }).click();
  const download = await downloadEvent;
  expect(download.suggestedFilename()).toMatch(/\.zip$/);
  const bytes = await readFile(await download.path());
  expect(bytes.subarray(0, 4)).toEqual(Buffer.from([0x50, 0x4b, 0x03, 0x04]));
});
