import { test as base, expect } from '@playwright/test';
import { apiOrigin, webOrigin, fixturePassword, usernameFor } from './environment.mjs';

export { expect };
export const test = base.extend({
  page: async ({ page, context }, use) => {
    const unexpected = [];
    await context.route('**/*', (route) => {
      const url = new URL(route.request().url());
      if ([apiOrigin, webOrigin].includes(url.origin)) return route.continue();
      unexpected.push(url.origin);
      return route.abort();
    });
    await context.routeWebSocket(/.*/, (socket) => {
      unexpected.push('WebSocket');
      socket.close();
    });
    await use(page);
    expect(unexpected, 'The workspace should use only the local test services').toEqual([]);
  },
  signIn: async ({ page }, use) => {
    await use(async (role = 'ADMIN') => {
      await page.goto('/');
      await page.getByLabel('Nama pengguna atau surel').fill(usernameFor(role));
      await page.getByLabel('Kata sandi', { exact: true }).fill(fixturePassword);
      await page.getByRole('button', { name: 'Masuk', exact: true }).click();
      await page.getByRole('link', { name: 'Buka Dashboard', exact: true }).click();
      await expect(page).toHaveURL(/\/dashboard$/);
      if (role === 'ADMIN') await expect(page.getByRole('button', { name: 'Menu akun administrator' })).toBeVisible();
      else await expect(page.getByText(`Sesi tervalidasi: ${role}`, { exact: true })).toBeVisible();
    });
  },
});
