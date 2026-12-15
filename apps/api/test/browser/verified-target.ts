import type { PrismaClient } from '@prisma/client';

export function browserTarget(url: URL) {
  return process.env.UAT_DATABASE_URL === url.href &&
    url.protocol === 'postgresql:' && url.hostname === '127.0.0.1' &&
    url.port === '55432' && url.username === 'simklinik_uat' &&
    url.pathname === '/simklinik_browser_uat' && url.search === '?schema=public';
}

export async function verifyBrowserTarget(prisma: PrismaClient, url: URL) {
  if (!browserTarget(url)) return;
  const [row] = await prisma.$queryRaw<{ verified: boolean }[]>`
    SELECT current_database() = 'simklinik_browser_uat' AND current_user = 'simklinik_uat'
      AND current_schema() = 'public' AND inet_server_port() = 55432
      AND shobj_description(oid, 'pg_database') = 'simklinik-browser-uat' AS verified
    FROM pg_database WHERE datname = current_database()`;
  if (row?.verified !== true) throw new Error('Browser UAT identity check failed');
}
