import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { test, expect } from './fixtures.mjs';
import { apiBase, apiOrigin, fixturePassword, requireUatDatabase, usernameFor } from './environment.mjs';

const auth = `${apiBase}/core/auth`;
const login = (request, username, password = fixturePassword) =>
  request.post(`${auth}/login`, { data: { username, password } });

for (const [id, username] of [['AUTH-N01', usernameFor('NURSE')], ['AUTH-N02', 'unknown-uat@example.invalid']]) {
  test(`${id} denies invalid browser credentials`, async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Nama pengguna atau surel').fill(username);
    await page.getByLabel('Kata sandi', { exact: true }).fill('synthetic-incorrect-password');
    const response = page.waitForResponse(`${auth}/login`);
    await page.getByRole('button', { name: 'Masuk', exact: true }).click();
    expect((await response).status()).toBe(401);
    await expect(page.getByRole('main').getByRole('alert')).toHaveText('Nama pengguna atau kata sandi tidak valid.');
    await expect(page.getByRole('link', { name: 'Buka Dashboard' })).toHaveCount(0);
  });
}

test('AUTH-N03/N07 dashboard requires login after failed session restoration', async ({ page, context }) => {
  await context.addCookies([{ name: 'sim_klinik_refresh', value: 'invalid-synthetic-cookie', url: apiOrigin }]);
  const refresh = page.waitForResponse(`${auth}/refresh`);
  await page.goto('/dashboard');
  expect((await refresh).status()).toBe(401);
  await expect(page.getByRole('link', { name: 'Masuk untuk membuka dashboard' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Navigasi Modul Dashboard' })).toHaveCount(0);
});

test('AUTH-N04/N05 protected API denies missing and invalid access tokens', async ({ request }) => {
  for (const headers of [{}, { Authorization: 'Bearer invalid-synthetic-token' }]) {
    expect((await request.get(`${apiBase}/pat/patients`, { headers })).status()).toBe(401);
  }
});

test('AUTH-N06/N08 rotated and logged-out credentials are rejected', async ({ request, page, signIn, context }) => {
  await signIn('PHARMACY');
  const cookieHeader = async () => {
    const cookies = await context.cookies(`${auth}/refresh`);
    return cookies.map(({ name, value }) => `${name}=${value}`).join('; ');
  };
  const original = await cookieHeader();
  expect(Boolean(original)).toBe(true);
  const refreshed = await page.request.post(`${auth}/refresh`);
  expect(refreshed.status()).toBe(200);
  const token = (await refreshed.json()).accessToken;
  expect((await request.post(`${auth}/refresh`, { headers: { Cookie: original } })).status()).toBe(401);
  const current = await cookieHeader();
  const logout = page.waitForResponse(`${auth}/logout`);
  await page.getByRole('button', { name: 'Keluar', exact: true }).click();
  expect((await logout).status()).toBe(204);
  expect((await request.post(`${auth}/refresh`, { headers: { Cookie: current } })).status()).toBe(401);
  expect((await request.get(`${auth}/me`, { headers: { Authorization: `Bearer ${token}` } })).status()).toBe(401);
});

test('AUTH-N10 isolated synthetic account is throttled with Retry-After', async ({ request }) => {
  const username = `throttle-${randomUUID()}@example.invalid`;
  for (let attempt = 1; attempt <= 15; attempt++) {
    const response = await login(request, username, 'synthetic-incorrect-password');
    expect(response.status()).toBe(attempt < 15 ? 401 : 429);
    if (attempt === 15) expect(Number(response.headers()['retry-after'])).toBeGreaterThan(0);
  }
});

test('AUTH-N09 session expiration rejects an otherwise unexpired access token and refresh', async ({ request }) => {
  const require = createRequire(new URL('../../../api/package.json', import.meta.url));
  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient({ datasourceUrl: requireUatDatabase() });
  const response = await login(request, usernameFor('MANAGEMENT'));
  expect(response.status()).toBe(201);
  const { accessToken, expiresIn } = await response.json();
  expect(expiresIn).toBe(900);
  const cookie = response.headers()['set-cookie'].split(';')[0];
  const refreshHash = createHash('sha256').update(cookie.slice(cookie.indexOf('=') + 1)).digest('hex');
  const headers = { Authorization: `Bearer ${accessToken}` };
  try {
    expect((await request.get(`${auth}/me`, { headers })).status()).toBe(200);
    const expired = await prisma.coreAuthSession.updateMany({
      where: { refreshHash, user: { username: usernameFor('MANAGEMENT'), isDummy: true } },
      data: { expiresAt: new Date(0) },
    });
    expect(expired.count).toBe(1);
    expect((await request.get(`${auth}/me`, { headers })).status()).toBe(401);
    expect((await request.post(`${auth}/refresh`, { headers: { Cookie: cookie } })).status()).toBe(401);
  } finally {
    await prisma.$disconnect();
  }
});

test('SEC-RBAC-30 logout remains effective with an already-rotated cookie and with concurrent refresh', async ({ request }) => {
  const cookieFrom = (response) => response.headers()['set-cookie'].split(';')[0];
  for (const concurrent of [false, true]) {
    const signedIn = await login(request, usernameFor('PHARMACY'));
    expect(signedIn.status()).toBe(201);
    const original = await signedIn.json();
    const headers = { Cookie: cookieFrom(signedIn) };
    const rotate = () => request.post(`${auth}/refresh`, { headers });
    const signOut = () => request.post(`${auth}/logout`, { headers });
    const [rotated, loggedOut] = concurrent
      ? await Promise.all([rotate(), signOut()])
      : [await rotate(), await signOut()];

    expect(loggedOut.status()).toBe(204);
    if (!concurrent) expect(rotated.status()).toBe(200);
    expect([200, 401]).toContain(rotated.status());
    expect((await request.get(`${auth}/me`, { headers: { Authorization: `Bearer ${original.accessToken}` } })).status()).toBe(401);
    if (rotated.ok()) {
      const replacement = await rotated.json();
      expect(replacement.sessionId).toBe(original.sessionId);
      expect((await request.get(`${auth}/me`, { headers: { Authorization: `Bearer ${replacement.accessToken}` } })).status()).toBe(401);
      expect((await request.post(`${auth}/refresh`, { headers: { Cookie: cookieFrom(rotated) } })).status()).toBe(401);
    }
  }
});

test('SEC-RBAC-30 pre-upgrade opaque refresh cookie can still revoke the rotated session', async ({ request }) => {
  const require = createRequire(new URL('../../../api/package.json', import.meta.url));
  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient({ datasourceUrl: requireUatDatabase() });
  const signedIn = await login(request, usernameFor('PHARMACY'));
  expect(signedIn.status()).toBe(201);
  const { sessionId } = await signedIn.json();
  const oldToken = randomBytes(32).toString('base64url');
  const headers = { Cookie: `sim_klinik_refresh=${oldToken}` };
  try {
    const changed = await prisma.coreAuthSession.updateMany({
      where: { id: sessionId, user: { username: usernameFor('PHARMACY'), isDummy: true } },
      data: { refreshHash: createHash('sha256').update(oldToken).digest('hex') },
    });
    expect(changed.count).toBe(1);
    const rotated = await request.post(`${auth}/refresh`, { headers });
    expect(rotated.status()).toBe(200);
    expect((await request.post(`${auth}/refresh`, { headers })).status()).toBe(401);
    expect((await request.post(`${auth}/logout`, { headers })).status()).toBe(204);
    const { accessToken } = await rotated.json();
    expect((await request.get(`${auth}/me`, { headers: { Authorization: `Bearer ${accessToken}` } })).status()).toBe(401);
  } finally {
    await prisma.$disconnect();
  }
});

test('LOGIN-UI-01 Indonesian login form fits mobile and supports password visibility', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/');
  const username = page.getByLabel('Nama pengguna atau surel');
  const password = page.getByLabel('Kata sandi', { exact: true });
  await expect(username).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Masuk ke akun Anda' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Masuk', exact: true })).toBeEnabled();
  await expect(password).toHaveAttribute('type', 'password');
  await password.fill('synthetic-visibility-check');
  await page.getByRole('button', { name: 'Tampilkan', exact: true }).click();
  await expect(password).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Sembunyikan', exact: true }).click();
  await expect(password).toHaveAttribute('type', 'password');
  await expect(password).toHaveValue('synthetic-visibility-check');
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  await password.clear();
});
