import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures.mjs';
import { patientName, queueNumber, roles } from './environment.mjs';

const modules = {
  ADMIN: [/^Dasbor$/, 'Ringkasan Operasional'],
  REGISTRATION: [/03-REG Pendaftaran/, 'Modul Pendaftaran & Antrean (03-REG)'],
  DOCTOR: [/04-CLN Rekam Medis/, 'Rekam Medis Elektronik & SOAP (04-CLN)'],
  NURSE: [/04-CLN Rekam Medis/, 'Rekam Medis Elektronik & SOAP (04-CLN)'],
  PHARMACY: [/05-PHA Farmasi/, 'Modul Farmasi & Stok Obat (05-PHA)'],
  CASHIER: [/06-BIL Kasir/, 'Modul Kasir & Penagihan (06-BIL)'],
  MANAGEMENT: [/09-BI Intelligence/, 'Business Intelligence Eksekutif (09-BI)'],
};

function navigation(page) {
  return page.getByRole('navigation', { name: 'Navigasi Modul Dashboard' });
}

function copilot(page) {
  return {
    trigger: page.getByRole('button', { name: 'Buka Copilot' }),
    drawer: page.getByRole('dialog', { name: 'AI Copilot' }),
  };
}

async function expectNoPageOverflow(page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth))
    .toBeLessThanOrEqual(1);
}

for (const role of roles) {
  test(`${role} can open its workspace module`, async ({ page, signIn }) => {
    await signIn(role);
    const [name, heading] = modules[role];
    const control = navigation(page).getByRole('button', { name });
    await control.click();
    await expect(control).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
    if (role === 'REGISTRATION') {
      await page.getByRole('tab', { name: 'Antrean Poliklinik' }).click();
      await expect(page.getByRole('cell', { name: queueNumber, exact: true })).toBeVisible();
    }
    if (role === 'DOCTOR' || role === 'NURSE') {
      await expect(page.getByRole('combobox', { name: /Pilih Kunjungan/ })
        .getByRole('option', { name: new RegExp(patientName) })).toBeAttached();
    }
  });
}

test('browser restores the session and logout revokes it', async ({ page, signIn }) => {
  await page.goto('/dashboard');
  await expect(page.getByRole('link', { name: 'Masuk untuk membuka dashboard' })).toBeVisible();
  await signIn();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Menu akun administrator' })).toBeVisible();
  await page.getByRole('button', { name: 'Menu akun administrator' }).click();
  await page.getByRole('button', { name: 'Keluar', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Masuk untuk membuka dashboard' })).toBeVisible();
  await page.goto('/dashboard');
  await expect(page.getByRole('link', { name: 'Masuk untuk membuka dashboard' })).toBeVisible();
});

for (const width of [320, 375, 768, 1024, 1440, 1920]) {
  test(`workspace and Copilot fit a ${width}px viewport`, async ({ page, signIn }) => {
    await page.setViewportSize({ width, height: 900 });
    await signIn();
    const main = page.getByRole('main');
    const before = await main.boundingBox();
    const { trigger, drawer } = copilot(page);
    await expectNoPageOverflow(page);
    await trigger.click();
    await expect(drawer).toBeVisible();
    const box = await drawer.boundingBox();
    expect(box.x + box.width).toBeCloseTo(width, 0);
    if (width <= 760) {
      expect(box.x).toBe(0);
      expect(box.y + box.height).toBeCloseTo(900, 0);
    } else {
      expect(box.y).toBe(0);
      expect(box.height).toBe(900);
      expect(box.width).toBeLessThan(width);
    }
    const after = await page.locator('main.workspace-main').boundingBox();
    expect(after.width).toBe(before.width);
    expect(after.x).toBe(before.x);
    await expectNoPageOverflow(page);
    if (process.env.UAT_VISUAL_REVIEW === '1') {
      await page.screenshot({ path: `test-results/visual/workspace-${width}.png` });
    }
    await drawer.getByRole('button', { name: 'Tutup panel' }).click();
    await expect(trigger).toBeFocused();
  });
}

test('patient search, table and form stay usable at 320px', async ({ page, signIn }) => {
  await page.setViewportSize({ width: 320, height: 900 });
  await signIn('REGISTRATION');
  await navigation(page).getByRole('button', { name: /02-PAT Master Pasien/ }).click();
  await page.getByPlaceholder(/Cari No\. RM/).fill(patientName);
  await page.getByRole('button', { name: 'Cari', exact: true }).click();
  const table = page.getByRole('table');
  await expect(table.getByRole('cell', { name: patientName })).toBeVisible();
  await table.getByRole('row').last().getByRole('cell').last().scrollIntoViewIfNeeded();
  await page.getByRole('button', { name: /Tambah pasien/i }).click();
  const form = page.getByRole('dialog', { name: 'Tambah Pasien Baru' }).getByRole('combobox', { name: /^Jenis kelamin/i });
  await expect(form).toBeVisible();
  await form.selectOption('MALE');
  await expect(form).toHaveValue('MALE');
  await expectNoPageOverflow(page);
});

test('Copilot supports keyboard entry, focus containment and Escape', async ({ page, signIn }) => {
  await signIn('DOCTOR');
  const clinical = navigation(page).getByRole('button', { name: /04-CLN Rekam Medis/ });
  await clinical.focus();
  await page.keyboard.press('Enter');
  await expect(clinical).toHaveAttribute('aria-current', 'page');
  const { trigger, drawer } = copilot(page);
  // Tab from the last module to the first workspace action.
  await navigation(page).getByRole('button').last().focus();
  await page.keyboard.press('Tab');
  await expect(trigger).toBeFocused();
  expect(await trigger.evaluate((node) => getComputedStyle(node).outlineStyle)).toBe('solid');
  await page.keyboard.press('Enter');
  await expect(drawer.getByText('Model AI belum aktif.')).toBeVisible();
  await expect(drawer.getByText(/untuk modul Rekam Medis/)).toBeVisible();
  await expect(drawer.getByRole('textbox')).toHaveCount(0);
  const close = drawer.getByRole('button', { name: 'Tutup panel' });
  await expect(close).toBeFocused();
  for (const key of ['Tab', 'Shift+Tab']) {
    // Chromium can traverse its own chrome between cycles. The document must remain modal.
    await page.keyboard.press(key);
    expect(await drawer.evaluate((node) => node.contains(document.activeElement) ||
      document.activeElement === document.body)).toBe(true);
  }
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
  await expect(trigger).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(drawer).toBeVisible();
  await clinical.focus();
  await expect(clinical).not.toBeFocused();
  await page.keyboard.press('Escape');
  await expect(trigger).toBeFocused();
});

for (const width of [375, 1440]) {
  test(`workspace and open Copilot pass Axe at ${width}px`, async ({ page, signIn }) => {
    await page.setViewportSize({ width, height: 900 });
    await signIn();
    await expect(page.getByRole('status')).toHaveText('Ringkasan dari API klinik');
    const scan = async () => new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect((await scan()).violations).toEqual([]);
    const { trigger, drawer } = copilot(page);
    await trigger.click();
    await expect(drawer).toBeVisible();
    expect((await scan()).violations).toEqual([]);
  });
}

test('prototype route is excluded from the operational application', async ({ page }) => {
  const response = await page.goto('/prototype');
  expect(response?.status()).toBe(404);
});

test('administrator period changes use API query and module search respects role', async ({ page, signIn }) => {
  await signIn('ADMIN');
  await expect(page.getByRole('status')).toHaveText('Ringkasan dari API klinik');
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta' }).format(new Date());
  const response = page.waitForResponse(res => {
    const url = new URL(res.url());
    return url.pathname.endsWith('/bi/executive-summary') && url.searchParams.get('fromDate') === today && url.searchParams.get('toDate') === today;
  });
  await page.getByRole('combobox', { name: 'Periode laporan' }).selectOption('today');
  const summary = await response;
  expect(summary.status()).toBe(200);
  const { kpis } = await summary.json();
  await expect(page.getByRole('status')).toHaveText('Ringkasan dari API klinik');
  await expect(page.locator('.fm-admin-kpi').filter({ hasText: 'Kunjungan terdaftar' }).locator('strong')).toHaveText(new Intl.NumberFormat('id-ID').format(kpis.activeRegistrations));
  await page.getByRole('button', { name: 'Cari modul', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Cari modul' });
  await dialog.getByLabel('Nama modul').fill('Rekam Medis');
  await expect(dialog.getByText('Modul tidak ditemukan.')).toBeVisible();
  await dialog.getByLabel('Nama modul').fill('Farmasi');
  await dialog.getByRole('button', { name: 'Farmasi dan Inventori' }).click();
  await expect(navigation(page).getByRole('button', { name: 'Farmasi dan Inventori' })).toHaveAttribute('aria-current', 'page');
});

test('patient directory opens a separate profile and preserves search on return', async ({ page, signIn }) => {
  await signIn('REGISTRATION');
  await navigation(page).getByRole('button', { name: /02-PAT Master Pasien/ }).click();
  await page.getByPlaceholder(/Cari No\. RM/).fill(patientName);
  await page.getByRole('button', { name: 'Cari', exact: true }).click();
  await expect(page.getByRole('cell', { name: patientName, exact: true })).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Buka detail pasien ' + patientName }).click();
  await expect(page.getByRole('heading', { name: patientName, exact: true })).toBeVisible();
  await expect(page.getByRole('table')).toHaveCount(0);
  await page.getByRole('tab', { name: 'Penjamin', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Kepesertaan Penjamin' })).toBeVisible();
  await page.getByRole('tab', { name: 'Riwayat Kunjungan' }).click();
  await expect(page.getByText(/Riwayat kunjungan belum terintegrasi/)).toBeVisible();
  await page.getByRole('button', { name: 'Ubah profil pasien' }).click();
  await expect(page.getByRole('dialog', { name: 'Ubah Profil Pasien' })).toBeVisible();
  await page.getByRole('button', { name: 'Tutup formulir' }).click();
  await page.getByRole('button', { name: /Kembali ke daftar pasien/ }).click();
  await expect(page.getByPlaceholder(/Cari No\. RM/)).toHaveValue(patientName);
  await expect(page.getByRole('cell', { name: patientName, exact: true })).toBeVisible();
});

test('registration workflow requires explicit selection and exposes separate tabs', async ({ page, signIn }) => {
  await signIn('REGISTRATION');
  await navigation(page).getByRole('button', {name:/03-REG Pendaftaran/}).click();
  const workspace = page.getByRole('region', {name:'Pendaftaran dan Antrean'});
  await expect(workspace.getByRole('button',{name:/Daftarkan kunjungan/i})).toBeDisabled();
  await workspace.getByRole('searchbox',{name:'Cari pasien'}).fill(patientName);
  await workspace.getByRole('button',{name:'Cari',exact:true}).click();
  await expect(workspace.getByRole('region',{name:'Hasil pencarian pasien'}).getByText(patientName,{exact:true})).toBeVisible();
  await workspace.getByRole('region',{name:'Hasil pencarian pasien'}).getByRole('button',{name:'Pilih pasien'}).first().click();
  await expect(workspace.getByRole('button',{name:/Daftarkan kunjungan/i})).toBeDisabled();
  await workspace.getByRole('button',{name:'Check-in booking',exact:true}).click();
  await expect(workspace.getByLabel(/Kode booking aplikasi klinik/)).toBeVisible();
  await workspace.getByRole('tab',{name:'Antrean Poliklinik'}).click();
  await expect(workspace.getByRole('cell',{name:queueNumber,exact:true})).toBeVisible();
  await workspace.getByRole('tab',{name:'Janji Temu'}).click();
  await expect(workspace.getByRole('heading',{name:'Pasien dan Tujuan Janji Temu'})).toBeVisible();
  await workspace.getByRole('tab',{name:'Jadwal dan Kuota'}).click();
  await expect(workspace.getByRole('heading',{name:'Jadwal Sesi Dokter dan Kuota'})).toBeVisible();
});
