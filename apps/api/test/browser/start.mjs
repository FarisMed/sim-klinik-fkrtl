import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';
import { restrictNodeSockets } from './network.mjs';
import { verifyDatabase, verifyFixtures } from './database-safety.mjs';
import {
  assertNoEnvFiles, runtimeEnvironment, requireUatDatabase, roles, usernameFor, fixturePassword, patientName, queueNumber, webOrigin,
} from '../../../web/test/browser/environment.mjs';

const databaseUrl = requireUatDatabase();
const apiDirectory = fileURLToPath(new URL('../../', import.meta.url));
const bootstrapDirectory = fileURLToPath(new URL('./', import.meta.url));
assertNoEnvFiles(apiDirectory, join(apiDirectory, 'prisma'), bootstrapDirectory);
const require = createRequire(import.meta.url);
const env = {
  ...runtimeEnvironment(),
  DATABASE_URL: databaseUrl,
  NODE_ENV: 'test',
  API_PORT: '4400',
  CORS_ALLOWED_ORIGINS: webOrigin,
  TRUSTED_PROXY_CIDRS: '',
  BPJS_BRIDGE_MODE: 'SANDBOX_MOCK',
  JWT_SECRET: randomBytes(32).toString('hex'),
};
for (const key of Object.keys(process.env)) delete process.env[key];
Object.assign(process.env, env);
restrictNodeSockets();

function prismaCommand(...args) {
  const result = spawnSync(process.execPath, [require.resolve('prisma'), ...args], {
    cwd: apiDirectory, env, stdio: 'inherit',
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Prisma ${args.slice(0, 2).join(' ')} failed`);
}

const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient({ datasourceUrl: databaseUrl });
try {
  const fresh = await verifyDatabase(prisma, apiDirectory);
  if (!fresh) {
    prismaCommand('migrate', 'diff', '--from-schema-datasource', 'prisma/schema.prisma',
      '--to-schema-datamodel', 'prisma/schema.prisma', '--exit-code');
    await verifyFixtures(prisma, bcrypt, apiDirectory);
  }
  prismaCommand('validate');
  if (fresh) prismaCommand('migrate', 'deploy');
  prismaCommand('migrate', 'status');
  prismaCommand('migrate', 'diff', '--from-schema-datasource', 'prisma/schema.prisma',
    '--to-schema-datamodel', 'prisma/schema.prisma', '--exit-code');

  const passwordHash = await bcrypt.hash(fixturePassword, 10);
  await prisma.$transaction(async (db) => {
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
  await verifyFixtures(prisma, bcrypt, apiDirectory);
} finally {
  await prisma.$disconnect();
}

if (!process.argv.includes('--seed-only')) {
  process.chdir(bootstrapDirectory);
  const { NestFactory } = require('@nestjs/core');
  const { AppModule } = require('../../dist/src/app.module.js');
  const { configureHttp } = require('../../dist/src/configure-http.js');
  const app = await NestFactory.create(AppModule);
  configureHttp(app);
  await app.listen(4400, '127.0.0.1');
}
