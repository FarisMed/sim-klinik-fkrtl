import { test, expect } from './fixtures.mjs';
import { apiBase, patientName, roles } from './environment.mjs';

const clinical = ['ADMIN', 'DOCTOR', 'NURSE'];
const dispensary = [...clinical, 'PHARMACY', 'CASHIER'];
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
};

for (const role of roles) {
  test(`SEC-UI-01/02 ${role} navigation and baseline dashboard reads match the guard contract`, async ({ page, signIn }) => {
    const observed = new Map();
    page.on('response', (response) => {
      const endpoint = response.url().startsWith(`${apiBase}/`) && new URL(response.url()).pathname.slice('/api/v1'.length);
      if (endpoint && endpoint in dashboardReads && response.request().method() === 'GET') observed.set(endpoint, response);
    });
    await signIn(role);
    await expect.poll(() => observed.size).toBe(Object.keys(dashboardReads).length);
    for (const [endpoint, allowed] of Object.entries(dashboardReads)) {
      const response = observed.get(endpoint);
      const authorized = allowed.includes(role);
      expect(response.status(), endpoint).toBe(authorized ? 200 : 403);
      if (!authorized) {
        const body = await response.json();
        expect(Object.keys(body).sort(), endpoint).toEqual(['error', 'message', 'statusCode']);
        expect(body.statusCode, endpoint).toBe(403);
        expect(JSON.stringify(body).includes(patientName), endpoint).toBe(false);
      }
    }
    const nav = page.getByRole('navigation', { name: 'Navigasi Modul Dashboard' });
    for (const [name, allowed] of [
      [/02-PAT/, [...dispensary, 'REGISTRATION']], [/03-REG/, [...clinical, 'REGISTRATION']],
      [/04-CLN/, clinical], [/05-PHA/, roles], [/06-BIL/, roles], [/07-INT-BPJS/, roles],
      [/08-INT-SS/, roles], [/09-BI/, roles],
    ]) {
      await expect(nav.getByRole('button', { name })).toHaveCount(Number(allowed.includes(role)));
      await expect(page.getByRole('button', { name: new RegExp(`^Buka ${name.source}`) }))
        .toHaveCount(Number(allowed.includes(role)));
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
    await page.getByRole('button', { name: 'Muat Data', exact: true }).click();
    await expect(summary).toHaveText('Ringkasan tidak tersedia atau akses dibatasi.');
  });
}

test('SEC-UI-03 patient screen is removed across a logout and role change', async ({ page, signIn }) => {
  await signIn('REGISTRATION');
  await page.getByRole('navigation').getByRole('button', { name: /02-PAT/ }).click();
  await expect(page.getByRole('cell', { name: patientName, exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Keluar', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Masuk untuk membuka dashboard' })).toBeVisible();
  await signIn('MANAGEMENT');
  await expect(page.getByRole('navigation').getByRole('button', { name: /02-PAT/ })).toHaveCount(0);
  await expect(page.getByText(patientName, { exact: true })).toHaveCount(0);
});
