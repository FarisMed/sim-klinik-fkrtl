export const webOrigin = 'http://127.0.0.1:3300';
export const apiOrigin = 'http://127.0.0.1:4400';
export const apiBase = `${apiOrigin}/api/v1`;
export const fixturePassword = 'Synthetic-browser-UAT-only-2026';
export const roles = ['ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE', 'PHARMACY', 'CASHIER', 'MANAGEMENT'];
export const usernameFor = (role) => `browser-${role.toLowerCase()}@example.invalid`;
export const patientName = 'Synthetic Browser UAT Patient';
export const queueNumber = 'UAT-001';

export function requireUatDatabase() {
  const expected = 'postgresql://simklinik_uat:simklinik_uat_only@127.0.0.1:55432/simklinik_browser_uat?schema=public';
  if (process.env.UAT_DATABASE_URL !== expected ||
      (process.env.DATABASE_URL && process.env.DATABASE_URL !== expected)) {
    throw new Error('Browser UAT requires the dedicated loopback database. See docs/testing/browser-uat.md.');
  }
  return expected;
}
