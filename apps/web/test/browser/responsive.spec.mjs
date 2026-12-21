import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.mjs';
import { patientName, queueNumber } from './environment.mjs';

const cases = [
  ['REGISTRATION', /03-REG Pendaftaran/, 375, (page) =>
    [page.getByRole('cell', { name: queueNumber, exact: true }),
      page.getByRole('combobox', { name: 'Filter antrean berdasarkan poliklinik' })]],
  ['DOCTOR', /04-CLN Rekam Medis/, 768, (page) =>
    [page.getByRole('combobox', { name: /Pilih Kunjungan/ }), page.getByLabel('Subjective (Anamnesis)'),
      page.getByRole('button', { name: /Simpan Draft RME/ })]],
  ['PHARMACY', /05-PHA Farmasi/, 375, (page) =>
    [page.getByRole('table').first(), page.getByRole('button', { name: 'Refresh', exact: true })]],
  ['CASHIER', /06-BIL Kasir/, 768, (page) =>
    [page.getByRole('table'), page.getByRole('button', { name: /Generate|Buat Tagihan/ })]],
  ['MANAGEMENT', /09-BI Intelligence/, 1440, (page) =>
    [page.getByRole('button', { name: 'Export CSV' }), page.getByRole('combobox')]],
];

for (const [role, moduleName, width, controls] of cases) {
  test(`QA-02 ${role} core controls fit at ${width}px`, async ({ page, signIn }) => {
    await page.setViewportSize({ width, height: 900 });
    await signIn(role);
    await page.getByRole('navigation', { name: 'Navigasi Modul Dashboard' })
      .getByRole('button', { name: moduleName }).click();
    if (role === 'REGISTRATION') {
      await expect(page.getByRole('button', { name: /Daftarkan kunjungan/i })).toBeDisabled();
      await page.getByRole('tab', { name: 'Antrean Poliklinik' }).click();
    }
    if (role === 'DOCTOR') {
      const encounter = page.getByRole('combobox', { name: /Pilih Kunjungan/ });
      const option = encounter.getByRole('option', { name: new RegExp(patientName) });
      await expect(option).toBeAttached();
      await encounter.selectOption(await option.getAttribute('value'));
      const subjective = page.getByLabel('Subjective (Anamnesis)');
      await subjective.fill('Catatan responsif sintetis');
      await expect(subjective).toHaveValue('Catatan responsif sintetis');
    }
    for (const control of controls(page)) {
      await expect(control).toBeVisible();
      await control.scrollIntoViewIfNeeded();
      expect(await control.evaluate((node) => {
        const box = node.getBoundingClientRect();
        return Math.min(box.right, window.innerWidth) - Math.max(box.left, 0) > 0;
      })).toBe(true);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth))
      .toBeLessThanOrEqual(1);
    if (role === 'REGISTRATION') {
      const filter = page.getByRole('combobox', { name: 'Filter antrean berdasarkan poliklinik' });
      await filter.focus();
      await expect(filter).toBeFocused();
      const scan = await new AxeBuilder({ page }).withRules(['select-name', 'label', 'button-name']).analyze();
      expect(scan.violations.map(({ id }) => id)).toEqual([]);
    }
  });
}
