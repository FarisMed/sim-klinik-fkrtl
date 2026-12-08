import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import {
  requireUatDatabase, roles, usernameFor, fixturePassword, patientName, queueNumber, webOrigin,
} from '../../../web/test/browser/environment.mjs';

const databaseUrl = requireUatDatabase();
const apiDirectory = fileURLToPath(new URL('../../', import.meta.url));
const require = createRequire(import.meta.url);
const env = {
  ...process.env,
  DATABASE_URL: databaseUrl,
  NODE_ENV: 'test',
  API_PORT: '4400',
  CORS_ALLOWED_ORIGINS: webOrigin,
  TRUSTED_PROXY_CIDRS: '',
  JWT_SECRET: randomBytes(32).toString('hex'),
};

function prismaCommand(...args) {
  const result = spawnSync(process.execPath, [require.resolve('prisma'), ...args], {
    cwd: apiDirectory, env, stdio: 'inherit',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Prisma ${args.slice(0, 2).join(' ')} failed`);
}

prismaCommand('validate');
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient({ datasourceUrl: databaseUrl });
try {
  const [db] = await prisma.$queryRaw`
    SELECT current_database() AS name, current_user AS owner,
           current_setting('server_version_num')::int AS version,
           shobj_description(oid, 'pg_database') AS marker
    FROM pg_database WHERE datname = current_database()
  `;
  if (db?.name !== 'simklinik_browser_uat' || db.owner !== 'simklinik_uat' ||
      db.version < 160000 || db.version >= 170000 || db.marker !== 'simklinik-browser-uat') {
    throw new Error('Expected a provisioned PostgreSQL 16 browser UAT database.');
  }

  prismaCommand('migrate', 'deploy');
  prismaCommand('migrate', 'status');
  prismaCommand('migrate', 'diff', '--from-schema-datasource', 'prisma/schema.prisma',
    '--to-schema-datamodel', 'prisma/schema.prisma', '--exit-code');

  const passwordHash = await bcrypt.hash(fixturePassword, 10);
  await prisma.$transaction(async (db) => {
    if (await db.coreUser.count({ where: { OR: [
      { isDummy: false }, { username: { notIn: roles.map(usernameFor) } },
    ] } }) || await db.patPatient.count({ where: { OR: [
      { isDummy: false }, { mrn: { not: 'UAT-000001' } },
    ] } })) {
      throw new Error('Browser UAT database contains records outside the fixture set.');
    }
    for (const code of roles) {
      const role = await db.coreRole.upsert({ where: { code }, update: {}, create: { code, name: code } });
      const username = usernameFor(code);
      const account = { fullName: `Synthetic Browser ${code}`, passwordHash, roleId: role.id, isDummy: true, isActive: true };
      await db.coreUser.upsert({ where: { username }, update: account, create: { username, ...account } });
    }
    const patient = await db.patPatient.upsert({
      where: { mrn: 'UAT-000001' },
      update: {},
      create: { mrn: 'UAT-000001', fullName: patientName, gender: 'FEMALE', birthDate: new Date('1990-01-01'), isDummy: true },
    });
    const unit = await db.coreClinicUnit.upsert({
      where: { code: 'BROWSER-UAT' },
      update: {},
      create: { code: 'BROWSER-UAT', name: 'Synthetic UAT Clinic', unitType: 'POLYCLINIC' },
    });
    const clinicDay = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta' }).format(new Date());
    const date = new Date(`${clinicDay}T00:00:00Z`);
    await db.regRegistration.upsert({
      where: { registrationNumber: `BROWSER-UAT-${clinicDay}` },
      update: {},
      create: {
        registrationNumber: `BROWSER-UAT-${clinicDay}`,
        patientId: patient.id,
        polyclinicId: unit.id,
        registrationDate: date,
        isDummy: true,
        queue: {
          create: { polyclinicId: unit.id, queueDate: date, queueNumber: 1, displayNumber: queueNumber },
        },
      },
    });
  });
} finally {
  await prisma.$disconnect();
}

Object.assign(process.env, env);
process.chdir(fileURLToPath(new URL('./', import.meta.url)));
const { NestFactory } = require('@nestjs/core');
const { AppModule } = require('../../dist/src/app.module.js');
const { configureHttp } = require('../../dist/src/configure-http.js');
const app = await NestFactory.create(AppModule);
configureHttp(app);
await app.listen(4400, '127.0.0.1');
