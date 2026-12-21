import { createRequire } from 'node:module';
import { test, expect } from './fixtures.mjs';
import { apiBase, fixturePassword, patientName, requireUatDatabase, roles, usernameFor } from './environment.mjs';

const clinical = ['DOCTOR', 'NURSE'];
const dispensary = ['ADMIN', ...clinical, 'PHARMACY', 'CASHIER'];
const registration = ['ADMIN', 'REGISTRATION'];
const management = ['ADMIN', 'MANAGEMENT'];
const dashboardReads = {
  '/core/units': roles,
  '/pha/medicines': dispensary,
  '/pha/prescriptions': dispensary,
  '/bil/invoices': [...management, 'CASHIER'],
  '/int-bpjs/vclaim/sep': registration,
  '/int-bpjs/antrean/tasks': [...registration, 'DOCTOR', 'NURSE', 'PHARMACY'],
  '/int-bpjs/logs': ['ADMIN'],
  '/int-ss/syncs': [...management, 'DOCTOR', 'PHARMACY'],
  '/bi/executive-summary': management,
  '/bi/visits/by-polyclinic': management,
  '/bi/diagnoses/top': management,
  '/bi/revenue/breakdown': management,
  '/bi/performance': management,
};

for (const role of roles) {
  test(`SEC-UI-01/02 ${role} navigation and permitted dashboard reads match the guard contract`, async ({ page, request, signIn }) => {
    const requested = new Set();
    page.on('request', (req) => {
      if (req.method() === 'GET' && req.url().startsWith(`${apiBase}/`)) requested.add(new URL(req.url()).pathname.slice('/api/v1'.length));
    });
    const observed = new Map();
    page.on('response', (response) => {
      const endpoint = response.url().startsWith(`${apiBase}/`) && new URL(response.url()).pathname.slice('/api/v1'.length);
      if (endpoint && endpoint in dashboardReads && response.request().method() === 'GET') observed.set(endpoint, response);
    });
    await signIn(role);
    const authorizedEndpoints = Object.keys(dashboardReads).filter((endpoint) => dashboardReads[endpoint].includes(role) && (endpoint !== '/bi/performance' || role === 'ADMIN'));
    await expect.poll(() => [...observed.keys()].sort()).toEqual(authorizedEndpoints.sort());
    const login = await request.post(`${apiBase}/core/auth/login`, { data: { username: usernameFor(role), password: fixturePassword } });
    expect(login.status()).toBe(201);
    const { accessToken } = await login.json();
    for (const [endpoint, allowed] of Object.entries(dashboardReads)) {
      const authorized = allowed.includes(role);
      if (authorized) {
        if (endpoint === '/bi/performance' && role === 'MANAGEMENT') {
          expect(requested.has(endpoint)).toBe(false);
          expect((await request.get(apiBase + endpoint, { headers: { Authorization: `Bearer ${accessToken}` } })).status()).toBe(200);
        } else expect(observed.get(endpoint).status(), endpoint).toBe(200);
      } else {
        expect(requested.has(endpoint), endpoint).toBe(false);
        const response = await request.get(`${apiBase}${endpoint}`, { headers: { Authorization: `Bearer ${accessToken}` } });
        expect(response.status(), endpoint).toBe(403);
        const body = await response.json();
        expect(Object.keys(body).sort(), endpoint).toEqual(['error', 'message', 'statusCode']);
        expect(body.statusCode, endpoint).toBe(403);
        expect(JSON.stringify(body).includes(patientName), endpoint).toBe(false);
      }
    }
    await expect(page.getByText(role === 'ADMIN' ? 'Kunjungan terdaftar' : 'Kunjungan Aktif', { exact: true })).toHaveCount(Number(management.includes(role)));
    const nav = page.getByRole('navigation', { name: 'Navigasi Modul Dashboard' });
    const adminLabels = { '02-PAT': 'Master Pasien', '03-REG': 'Pendaftaran dan Antrean', '04-CLN': 'Rekam Medis', '05-PHA': 'Farmasi dan Inventori', '06-BIL': 'Kasir dan Penagihan', '07-INT-BPJS': 'BPJS Kesehatan', '08-INT-SS': 'SATUSEHAT', '09-BI': 'Laporan dan Analitik' };
    const navName = (name) => role === 'ADMIN' ? adminLabels[name.source] : name;
    const shortcutLabels = { '02-PAT': 'Master Pasien', '03-REG': 'Pendaftaran dan Antrean', '04-CLN': 'Rekam Medis', '05-PHA': 'Farmasi', '06-BIL': 'Kasir dan Billing', '07-INT-BPJS': 'BPJS Kesehatan', '08-INT-SS': 'SATUSEHAT', '09-BI': 'Business Intelligence' };
    for (const [name, allowed] of [
      [/02-PAT/, [...dispensary, 'REGISTRATION']], [/03-REG/, ['ADMIN', ...clinical, 'REGISTRATION']],
      [/04-CLN/, clinical], [/05-PHA/, dispensary], [/06-BIL/, [...management, 'CASHIER']], [/07-INT-BPJS/, dashboardReads['/int-bpjs/antrean/tasks']],
      [/08-INT-SS/, [...dashboardReads['/int-ss/syncs'], 'REGISTRATION']], [/09-BI/, management],
    ]) {
      await expect(nav.getByRole('button', { name: navName(name) })).toHaveCount(Number(allowed.includes(role)));
      if (role !== 'ADMIN') await expect(page.locator('.workspace-shortcuts').getByRole('button', { name: new RegExp('^' + shortcutLabels[name.source]) })).toHaveCount(Number(allowed.includes(role)));
    }
    if (role === 'ADMIN') {
      for (const name of ['Kelola pendaftaran', 'Cari pasien', 'Pengaturan klinik']) await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
    }
    for (const [module, allowed, actions] of [
      [/06-BIL/, dashboardReads['/bil/invoices'], [[/Catat Pembayaran Kasir/, ['ADMIN', 'CASHIER']]]],
      [/07-INT-BPJS/, dashboardReads['/int-bpjs/antrean/tasks'], [
        [/Penerbitan SEP/, registration], [/iCare FKTRL/, ['ADMIN', 'DOCTOR']],
      ]],
      [/08-INT-SS/, [...dashboardReads['/int-ss/syncs'], 'REGISTRATION'], [
        [/Resolve IHS Number/, [...registration, 'DOCTOR']],
        [/Sync Bundle Encounter/, ['ADMIN', 'DOCTOR']],
        [/Sync MedicationRequest/, ['ADMIN', 'DOCTOR', 'PHARMACY']],
      ]],
    ]) {
      if (!allowed.includes(role)) continue;
      await nav.getByRole('button', { name: navName(module) }).click();
      for (const [name, actionRoles] of actions) {
        await expect(page.getByRole('heading', { name })).toHaveCount(Number(actionRoles.includes(role)));
      }
    }
  });
}

for (const failure of [401, 403, 'offline']) {
  test(`SEC-UI-03 overview clears its API summary on injected ${failure}`, async ({ page, signIn }) => {
    await signIn();
    const summary = page.getByRole('status');
    await expect(summary).toHaveText('Ringkasan dari API klinik');
    await page.route(`${apiBase}/bi/executive-summary*`, (route) => failure === 'offline'
      ? route.abort('internetdisconnected')
      : route.fulfill({ status: failure, json: { statusCode: failure } }));
    await page.getByRole('button', { name: 'Muat ulang', exact: true }).click();
    await expect(summary).toHaveText('Ringkasan tidak tersedia atau akses dibatasi.');
    await expect(page.locator('.fm-admin-kpi').filter({ hasText: 'Kunjungan terdaftar' }).locator('strong')).toHaveText('—');
  });
}

test('SEC-UI-03 patient screen is removed across a logout and role change', async ({ page, signIn }) => {
  await signIn('REGISTRATION');
  await page.getByRole('navigation').getByRole('button', { name: /02-PAT/ }).click();
  await expect(page.getByRole('cell', { name: patientName, exact: true })).toBeVisible();
  let releaseLogout;
  const pendingLogout = new Promise((resolve) => { releaseLogout = resolve; });
  await page.route(`${apiBase}/core/auth/logout`, async (route) => {
    await pendingLogout;
    await route.continue();
  });
  const logoutResponse = page.waitForResponse(`${apiBase}/core/auth/logout`);
  try {
    await page.getByRole('button', { name: 'Keluar', exact: true }).click();
    await expect(page.getByRole('navigation', { name: 'Navigasi Modul Dashboard' })).toHaveCount(0);
    await expect(page.getByText(patientName, { exact: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Masuk untuk membuka dashboard' })).toHaveCount(0);
  } finally {
    releaseLogout();
  }
  expect((await logoutResponse).status()).toBe(204);
  await expect(page.getByRole('link', { name: 'Masuk untuk membuka dashboard' })).toBeVisible();
  await signIn('MANAGEMENT');
  await expect(page.getByRole('navigation').getByRole('button', { name: /02-PAT/ })).toHaveCount(0);
  await expect(page.getByText(patientName, { exact: true })).toHaveCount(0);
});

test('SEC-UI-03 cross-tab logout clears workspace while a dataset response is in flight', async ({ page, context, signIn }) => {
  await signIn('ADMIN');
  const sibling = await context.newPage();
  await sibling.goto('/dashboard');
  await expect(sibling.getByRole('button', { name: 'Menu akun administrator' })).toBeVisible();

  let release;
  let intercept;
  const ready = new Promise((resolve) => { intercept = resolve; });
  const held = new Promise((resolve) => { release = resolve; });
  await page.route(`${apiBase}/bi/executive-summary*`, async (route) => {
    intercept();
    await held;
    await route.fulfill({ json: { kpis: { activeRegistrations: 987654 } } });
  });
  try {
    await page.getByRole('button', { name: 'Muat ulang', exact: true }).click();
    await ready;
    await sibling.getByRole('button', { name: 'Menu akun administrator' }).click();
    await sibling.getByRole('button', { name: 'Keluar', exact: true }).click();
    await expect(page.getByRole('link', { name: 'Masuk untuk membuka dashboard' })).toBeVisible();
  } finally {
    release();
  }
  await expect(page.getByText('987654', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Navigasi Modul Dashboard' })).toHaveCount(0);
});

test('SEC-RBAC-09 dashboard remounts when the same user changes role', async ({ page, signIn }) => {
  await signIn('REGISTRATION');
  await page.getByRole('navigation').getByRole('button', { name: /02-PAT/ }).click();
  await expect(page.getByRole('cell', { name: patientName, exact: true })).toBeVisible();
  const require = createRequire(new URL('../../../api/package.json', import.meta.url));
  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient({ datasourceUrl: requireUatDatabase() });
  const where = { username: usernameFor('REGISTRATION'), isDummy: true };
  let originalRole;
  try {
    originalRole = (await prisma.coreUser.findFirstOrThrow({ where })).roleId;
    const management = await prisma.coreRole.findUniqueOrThrow({ where: { code: 'MANAGEMENT' } });
    expect((await prisma.coreUser.updateMany({ where, data: { roleId: management.id } })).count).toBe(1);
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await expect(page.getByText('Sesi tervalidasi: MANAGEMENT', { exact: true })).toBeVisible();
    await expect(page.getByText(patientName, { exact: true })).toHaveCount(0);
    await expect(page.getByRole('navigation').getByRole('button', { name: /02-PAT/ })).toHaveCount(0);
    await expect(page.getByRole('navigation').getByRole('button', { name: /09-BI/ })).toBeVisible();
  } finally {
    if (originalRole) await prisma.coreUser.updateMany({ where, data: { roleId: originalRole } });
    await prisma.$disconnect();
  }
});
