import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { integratedTarget, verifyDatabase } from './database-safety.mjs';

export function requireIntegratedUrl(env = process.env) {
  const url = new URL(env.UAT_INTEGRATED_DATABASE_URL ?? '');
  if (env.DATABASE_URL && env.DATABASE_URL !== url.href ||
      url.protocol !== 'postgresql:' || url.hostname !== integratedTarget.host ||
      url.port !== String(integratedTarget.externalPort) || url.username !== integratedTarget.owner ||
      url.pathname !== '/' + integratedTarget.name || url.search !== '?schema=public' || url.hash || !url.password) {
    throw new Error('Integrated UAT requires its dedicated loopback target');
  }
  return url.href;
}

export async function verifyIntegratedFixtures(prisma) {
  const [row] = await prisma.$queryRaw`
    SELECT NOT EXISTS (SELECT 1 FROM public.pat_patients WHERE NOT is_dummy)
       AND NOT EXISTS (SELECT 1 FROM public.core_users WHERE NOT is_dummy)
       AND NOT EXISTS (SELECT 1 FROM public.reg_registrations WHERE NOT is_dummy)
       AND NOT EXISTS (SELECT 1 FROM public.cln_encounters WHERE NOT is_dummy) AS verified`;
  if (row?.verified !== true) throw new Error('Integrated UAT contains records without synthetic flags');
}

export async function verifyIntegratedTarget(prisma) {
  const [identity] = await prisma.$queryRaw`SELECT current_schema() AS schema`;
  if (identity?.schema !== 'public') throw new Error('Integrated UAT schema mismatch');
  const directory = fileURLToPath(new URL('../../', import.meta.url));
  await verifyDatabase(prisma, directory, 'integrated');
  await verifyIntegratedFixtures(prisma);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const require = createRequire(import.meta.url);
  const { PrismaClient } = require('@prisma/client');
  const prisma = new PrismaClient({ datasourceUrl: requireIntegratedUrl() });
  try {
    await verifyIntegratedTarget(prisma);
    console.log('Integrated UAT target verified');
  } finally {
    await prisma.$disconnect();
  }
}
