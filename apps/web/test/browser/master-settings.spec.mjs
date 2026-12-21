import { test, expect } from './fixtures.mjs';
import { apiBase, fixturePassword, usernameFor } from './environment.mjs';

const nav = (page) => page.getByRole('navigation', { name: 'Navigasi Modul Dashboard' });

async function authorization(request, role) {
  const response = await request.post(apiBase + '/core/auth/login', {
    data: { username: usernameFor(role), password: fixturePassword },
  });
  expect(response.status()).toBe(201);
  return { Authorization: 'Bearer ' + (await response.json()).accessToken };
}

test('admin saves a profile and edits or deactivates an audited master entry', async ({ page, signIn, request }) => {
  await signIn('ADMIN');
  await nav(page).getByRole('button', { name: 'Master Pengaturan' }).click();
  await expect(page.getByRole('navigation', { name: 'Kelompok master pengaturan' }).locator('.master-group-toggle')).toHaveCount(6);
  await page.getByLabel(/^Nama fasilitas kesehatan/).fill('Klinik UAT Master');
  await page.getByLabel(/^Alamat fasilitas kesehatan/).fill('Alamat sintetis');
  await page.getByLabel('Kode PPK BPJS', { exact: true }).fill('PPK-SIM');
  await page.getByRole('button', { name: 'Simpan pengaturan' }).click();
  await expect(page.getByText('Pengaturan tersimpan.', { exact: true })).toBeVisible();

  const headers = await authorization(request, 'ADMIN');
  const profile = await request.get(apiBase + '/master/print-profile', { headers });
  expect(await profile.json()).toEqual({ name: 'Klinik UAT Master', address: 'Alamat sintetis' });

  await page.getByRole('button', { name: 'Klinis dan Rekam Medis', exact: true }).click();
  await page.getByRole('button', { name: 'Diagnosis (ICD-10)', exact: true }).click();
  await page.getByRole('button', { name: 'Tambah data', exact: true }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('dialog').getByLabel(/^Kode(?:\s*\*)?$/).fill('UAT-DX');
  await page.getByRole('dialog').getByLabel(/^Nama(?:\s*\*)?$/).fill('Diagnosis sintetis');
  await page.getByLabel('Flag pemetaan BPJS', { exact: true }).fill('UAT');
  await page.getByRole('button', { name: 'Simpan pengaturan' }).click();
  await expect(page.getByRole('cell', { name: 'Diagnosis sintetis', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Ubah Diagnosis sintetis', exact: true }).click();
  await page.getByRole('dialog').getByLabel(/^Nama(?:\s*\*)?$/).fill('Diagnosis sintetis diperbarui');
  await page.getByRole('checkbox', { name: 'Status Aktif', exact: true }).uncheck();
  await page.getByRole('button', { name: 'Simpan pengaturan' }).click();
  await expect(page.getByRole('row').filter({ hasText: 'Diagnosis sintetis diperbarui' })).toContainText('Nonaktif');

  const list = await request.get(apiBase + '/master/catalogs/diagnoses?q=UAT-DX', { headers });
  const { rows } = await list.json();
  expect(rows).toHaveLength(1);
  const audit = await request.get(apiBase + '/core/audit-logs?limit=100', { headers });
  expect((await audit.json()).filter(({ entityId }) => entityId === rows[0].id).map(({ action }) => action))
    .toEqual(['MASTER_DEACTIVATE', 'MASTER_CREATE']);
});

test('master settings are protected and a weekly schedule can publish a registration session', async ({ page, signIn, request }) => {
  await signIn('NURSE');
  await expect(nav(page).getByRole('button', { name: 'Master Pengaturan' })).toHaveCount(0);
  const nurse = await authorization(request, 'NURSE');
  expect((await request.get(apiBase + '/master/options', { headers: nurse })).status()).toBe(403);
  expect((await request.post(apiBase + '/master/catalogs/diagnoses', {
    headers: nurse, data: { code: 'UAT', name: 'UAT', details: {} },
  })).status()).toBe(403);

  const headers = await authorization(request, 'ADMIN');
  const directory = await (await request.get(apiBase + '/master/options', { headers })).json();
  expect(directory.users.every((row) => !('passwordHash' in row))).toBe(true);
  const doctor = directory.users.find((row) => row.role.code === 'DOCTOR');
  const clinic = directory.units.find((row) => row.unitType === 'POLYCLINIC');
  const date = new Date(Date.now() + 86400000);
  const sessionDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
  const day = new Intl.DateTimeFormat('id-ID', { timeZone: 'Asia/Jakarta', weekday: 'long' }).format(date);
  const master = await request.post(apiBase + '/master/catalogs/practice', { headers, data: {
    code: 'UAT-PRACTICE', name: 'Jadwal sintetis', details: {
      unitId: clinic.id, doctorId: doctor.id, day, startsAt: '09:00', endsAt: '11:00', capacity: 12, effectiveFrom: sessionDate,
    },
  } });
  expect(master.status()).toBe(201);
  const schedule = await master.json();
  const session = await request.post(apiBase + '/master/practice/' + schedule.id + '/sessions', { headers, data: { sessionDate } });
  expect(session.status()).toBe(201);
  expect((await session.json()).capacity).toBe(12);
});

test('native unit, account, employee and medicine masters write to their domain sources', async ({ request }) => {
  const headers = await authorization(request, 'ADMIN');
  const unit = await request.post(apiBase + '/master/units', { headers, data: {
    code: 'POLI-UAT-MASTER', name: 'Poli sintetis master', unitType: 'POLYCLINIC',
    bpjsCode: 'UAT', locationIhsId: 'UAT-LOCATION', physicalLocation: 'Lantai uji',
  } });
  expect(unit.status()).toBe(201);
  const savedUnit = await unit.json();
  const units = await request.get(apiBase + '/core/units', { headers });
  expect((await units.json()).find(({ id }) => id === savedUnit.id)?.locationIhsId).toBe('UAT-LOCATION');

  const account = await request.post(apiBase + '/master/accounts', { headers, data: {
    username: 'uat-master-nurse', fullName: 'Perawat sintetis', roleCode: 'NURSE',
    password: 'SyntheticAccountTestOnly!', isDummy: true,
  } });
  expect(account.status()).toBe(201);
  const user = await account.json();
  expect(user).not.toHaveProperty('passwordHash');

  const staff = await request.post(apiBase + '/master/staff', { headers, data: {
    fullName: user.fullName, profession: 'Perawat', nik: '0000000000123456', strNumber: 'UAT-STR',
    sipNumber: 'UAT-SIP', userId: user.id,
  } });
  expect(staff.status()).toBe(201);
  const staffBody = await staff.json();
  const directory = await request.get(apiBase + '/master/staff', { headers });
  expect((await directory.json()).find(({ id }) => id === staffBody.id)).not.toHaveProperty('nik');
  const detail = await request.get(apiBase + '/master/staff/' + staffBody.id, { headers });
  expect((await detail.json()).nik).toBe('0000000000123456');

  const assignment = await request.post(apiBase + '/core/unit-assignments', { headers, data: {
    userId: user.id, unitId: savedUnit.id, startsAt: new Date().toISOString(),
  } });
  expect(assignment.status()).toBe(201);
  const drug = await request.post(apiBase + '/pha/items', { headers, data: {
    code: 'UAT-MASTER-OBAT', name: 'Obat sintetis master', unit: 'TABLET', unitPrice: 100,
    itemKind: 'OBAT', drugClass: 'BEBAS', packagingUnit: 'STRIP', unitsPerPackage: 10, dphoCode: 'UAT-DPHO',
  } });
  expect(drug.status()).toBe(201);
  const drugs = await request.get(apiBase + '/master/medicines?q=UAT-MASTER-OBAT', { headers });
  expect((await drugs.json())[0]).toMatchObject({ unitsPerPackage: 10, dphoCode: 'UAT-DPHO' });
});

test('master settings search, dialog cancellation and mobile layout preserve unsaved data', async ({ page, signIn }) => {
  await signIn('ADMIN');
  await nav(page).getByRole('button', { name: 'Master Pengaturan' }).click();
  const profileName = page.getByLabel(/^Nama fasilitas kesehatan/);
  await expect(profileName).toBeVisible();
  const previous = await profileName.inputValue();
  await profileName.fill('Perubahan UAT tidak disimpan');
  page.once('dialog', dialog => dialog.dismiss());
  await nav(page).getByRole('button', { name: 'Dasbor', exact: true }).click();
  await expect(profileName).toHaveValue('Perubahan UAT tidak disimpan');
  await page.getByLabel('Cari pengaturan').fill('diagnosis');
  page.once('dialog', dialog => dialog.dismiss());
  await page.getByRole('button', { name: 'Diagnosis (ICD-10)', exact: true }).click();
  await expect(profileName).toHaveValue('Perubahan UAT tidak disimpan');
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: 'Batalkan', exact: true }).click();
  await expect(profileName).toHaveValue(previous);
  await page.setViewportSize({ width: 375, height: 900 });
  await page.getByRole('button', { name: 'Diagnosis (ICD-10)', exact: true }).click();
  const add = page.getByRole('button', { name: 'Tambah data', exact: true });
  await add.click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(add).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
});
