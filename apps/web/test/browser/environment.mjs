export const webOrigin = 'http://127.0.0.1:3300';
export const apiOrigin = 'http://127.0.0.1:4400';
export const apiBase = `${apiOrigin}/api/v1`;
export const fixturePassword = 'Synthetic-browser-UAT-only-2026';
export const roles = ['ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE', 'PHARMACY', 'CASHIER', 'MANAGEMENT'];
export const usernameFor = (role) => `browser-${role.toLowerCase()}@example.invalid`;
export const patientName = 'Synthetic Browser UAT Patient';
export const queueNumber = 'UAT-001';

export function requireUatDatabase(env = process.env) {
  const expected = 'postgresql://simklinik_uat:simklinik_uat_only@127.0.0.1:55432/simklinik_browser_uat?schema=public';
  if (env.UAT_DATABASE_URL !== expected ||
      (env.DATABASE_URL && env.DATABASE_URL !== expected)) {
    throw new Error('Browser UAT requires the dedicated loopback database. See docs/testing/browser-uat.md.');
  }
  return expected;
}
import { existsSync } from 'node:fs';
import { join } from 'node:path';


const systemKeys = new Set([
  'PATH', 'SYSTEMROOT', 'WINDIR', 'SYSTEMDRIVE', 'COMSPEC', 'PATHEXT',
  'TEMP', 'TMP', 'TMPDIR', 'HOME', 'USERPROFILE', 'LOCALAPPDATA', 'APPDATA',
]);

export function runtimeEnvironment(parent = process.env) {
  return Object.fromEntries(Object.entries(parent).filter(([key]) => systemKeys.has(key.toUpperCase())));
}

export function assertNoEnvFiles(...directories) {
  for (const directory of directories) {
    for (const name of ['.env', '.env.local', '.env.production', '.env.production.local']) {
      if (existsSync(join(directory, name))) {
        throw new Error(`Browser UAT refuses environment file ${name} in an application directory.`);
      }
    }
  }
}
