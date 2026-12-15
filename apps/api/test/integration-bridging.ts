import { browserTarget, verifyBrowserTarget } from './browser/verified-target';
import * as assert from 'node:assert/strict';
import { createHash, randomInt, randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { setTimeout as delay } from 'node:timers/promises';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { clinicDate } from '../src/clinic-date';
import { configureHttp } from '../src/configure-http';
import { IntegrationSettings } from '../src/modules/integration/integration-settings';
import { fixtureBooking, fixtureCard, fixtureIhs, startBridgingProvider } from './bridging-provider-fixture';

const database = new URL(process.env.DATABASE_URL ?? 'postgresql://invalid/disabled');
if (database.protocol !== 'postgresql:' || !['127.0.0.1', 'localhost', '[::1]'].includes(database.hostname) ||
    (!/^\/[a-z0-9_]+_test$/i.test(database.pathname) && !browserTarget(database))) {
  throw new Error('Uji bridging memerlukan PostgreSQL lokal dengan nama database berakhiran _test.');
}

const prisma = new PrismaClient();
const suffix = randomUUID();
const userId = randomUUID();
const unitId = randomUUID();
const patientId = randomUUID();
const registrationId = randomUUID();
const nik = '000000' + String(randomInt(10_000_000_000)).padStart(10, '0');
const password = 'Bridging-test-' + suffix;
const eventTime = Date.now();
const originalFetch = globalThis.fetch;

async function run() {
  await verifyBrowserTarget(prisma, database);
  const fixture = await startBridgingProvider(nik, eventTime);
  let app: NestExpressApplication | undefined;
  let roleId: string | undefined;
  let simOrigin: string | undefined;
  // Every request crosses a real loopback socket. A mistaken configuration fails locally.
  globalThis.fetch = (input, init) => {
    const destination = new URL(input instanceof Request ? input.url : input.toString());
    assert.ok(destination.origin === fixture.origin || destination.origin === simOrigin, 'Permintaan keluar dari lingkungan uji');
    return originalFetch(input, init);
  };

  try {
    const { consId, secret, antrean, vclaim, clientId, clientSecret } = fixture.credentials;
    Object.assign(process.env, {
      NODE_ENV: 'test',
      JWT_SECRET: 'synthetic-bridging-test-only-' + suffix,
      BPJS_BRIDGE_MODE: 'LIVE_BPJS',
      BPJS_ENVIRONMENT: 'DEV',
      BPJS_DEV_PPK_CODE: 'SIM-TEST',
      BPJS_DEV_CONS_ID: consId,
      BPJS_DEV_SECRET_KEY: secret,
      BPJS_DEV_VCLAIM_USER_KEY: vclaim,
      BPJS_DEV_VCLAIM_BASE_URL: fixture.origin + '/vclaim/',
      BPJS_DEV_ANTREAN_USER_KEY: antrean,
      BPJS_DEV_ANTREAN_BASE_URL: fixture.origin + '/antrean/',
      SATUSEHAT_ENVIRONMENT: 'STAGING',
      SATUSEHAT_STAGING_ORGANIZATION_ID: 'SIM-TEST',
      SATUSEHAT_STAGING_CLIENT_ID: clientId,
      SATUSEHAT_STAGING_CLIENT_SECRET: clientSecret,
      SATUSEHAT_STAGING_AUTH_BASE_URL: 'https://api-satusehat-stg.dto.kemkes.go.id/oauth2/v1/',
      SATUSEHAT_STAGING_FHIR_BASE_URL: 'https://api-satusehat-stg.dto.kemkes.go.id/fhir-r4/v1/',
      INTEGRATION_WORKER_ENABLED: 'true',
    });

    const existingRole = await prisma.coreRole.findUnique({ where: { code: 'ADMIN' } });
    const role = existingRole ?? await prisma.coreRole.create({
      data: { code: 'ADMIN', name: 'Synthetic bridging administrator', permissions: [] },
    });
    if (!existingRole) roleId = role.id;
    const username = 'it_bridge_' + suffix;
    await prisma.coreUser.create({ data: {
      id: userId, username, fullName: 'Synthetic bridging administrator',
      passwordHash: await bcrypt.hash(password, 4), roleId: role.id, isDummy: true,
    } });
    await prisma.coreClinicUnit.create({ data: {
      id: unitId, code: 'BR-' + suffix, name: 'Synthetic bridging clinic', unitType: 'POLYCLINIC',
    } });
    await prisma.patPatient.create({ data: {
      id: patientId, mrn: 'MR-' + suffix.replace(/-/g, '').slice(0, 17), fullName: 'Synthetic bridging patient', isDummy: true,
      gender: 'UNKNOWN', birthDate: new Date('2000-01-01'),
      identities: { create: { identityType: 'NIK', identityNumber: nik } },
    } });
    await prisma.regRegistration.create({ data: {
      id: registrationId, registrationNumber: 'REG-' + suffix, patientId, polyclinicId: unitId,
      registrationDate: clinicDate(), payerType: 'BPJS', isDummy: true,
    } });

    const { AppModule } = await import('../src/app.module');
    app = await NestFactory.create<NestExpressApplication>(AppModule, { logger: false, abortOnError: false });
    configureHttp(app);
    const settings = app.get(IntegrationSettings);
    const staging = settings.satusehat();
    // Keep official-host validation intact in the app. Redirect only this test instance.
    settings.satusehat = () => ({
      ...staging, auth: new URL(staging.auth.pathname, fixture.origin), fhir: new URL(staging.fhir.pathname, fixture.origin),
      dispatchScope: createHash('sha256').update(staging.dispatchScope + suffix).digest('hex'),
    });
    await app.listen(0, '127.0.0.1');
    simOrigin = 'http://127.0.0.1:' + (app.getHttpServer().address() as AddressInfo).port;

    let token = '';
    async function api(path: string, expected: number, body?: object) {
      const result = await fetch(simOrigin + '/api/v1' + path, {
        method: body === undefined ? 'GET' : 'POST',
        headers: {
          ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
          ...(token ? { Authorization: 'Bearer ' + token } : {}),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(12_000),
      });
      const response = await result.json();
      assert.equal(result.status, expected, path + ' returned ' + result.status);
      return response;
    }

    token = (await api('/core/auth/login', 201, { username, password })).accessToken;
    assert.ok(token);
    const participant = await api('/int-bpjs/participants?noKartu=' + fixtureCard, 200);
    assert.equal(participant.response.peserta.nama, 'PESERTA SINTETIS');
    const referralFailure = await api('/int-bpjs/referrals?noRujukan=SIM-NOT-FOUND', 502);
    assert.match(referralFailure.message, /BPJS_CODE_404/);
    await api('/int-bpjs/seps', 501, { registrationId, noKartu: fixtureCard, poliTujuan: 'SIM' });

    const enqueue = (taskId: number) => api('/int-bpjs/antrean/task', 201, {
      registrationId, kodeBooking: fixtureBooking, taskId, timestampMs: eventTime + taskId,
    });
    const first = await enqueue(1);
    const second = await enqueue(2);
    assert.equal((await enqueue(1)).id, first.id);
    const resolve = () => api('/int-ss/patient/resolve-ihs', 201, { nik, patientId });
    assert.equal((await resolve()).metaData.code, 'QUEUED');

    const readTasks = () => prisma.bpjsQueueTask.findMany({
      where: { registrationId }, orderBy: { taskId: 'asc' },
    });
    const readMapping = () => prisma.intSsMapping.findFirst({
      where: { localResourceType: 'PATIENT', localResourceId: patientId },
    });
    const deadline = Date.now() + 55_000;
    let sawRetry = false;
    while (Date.now() < deadline) {
      assert.deepEqual(fixture.errors, []);
      const [tasks, mapping] = await Promise.all([readTasks(), readMapping()]);
      if (tasks[0]?.syncStatus === 'FAILED_RETRYABLE') sawRetry = true;
      if (tasks[1]?.syncStatus === 'NEEDS_REVIEW' && mapping) break;
      await delay(200);
    }

    const tasks = await readTasks();
    assert.equal(sawRetry, true, 'HTTP 429 harus masuk antrean retry');
    assert.deepEqual(tasks.map(({ id, syncStatus, responseCode }) => [id, syncStatus, responseCode]), [
      [first.id, 'SYNCED', '200'], [second.id, 'NEEDS_REVIEW', 'PROVIDER_HTTP_503'],
    ]);
    const outbox = await prisma.intOutboxEvent.findMany({
      where: { aggregateId: { in: [registrationId, patientId] } }, orderBy: { eventType: 'asc' },
    });
    assert.deepEqual(outbox.map(({ eventType, status, retryCount }) => [eventType, status, retryCount]), [
      ['RESOLVE_IHS', 'SUCCEEDED', 1],
      ['UPDATE_TASK_ID_1', 'SUCCEEDED', 2],
      ['UPDATE_TASK_ID_2', 'NEEDS_REVIEW', 1],
    ]);
    assert.equal((await readMapping())?.satusehatResourceId, fixtureIhs);
    const resolved = await resolve();
    assert.equal(resolved.metaData.code, 'MAPPED');
    assert.equal(resolved.ihsNumber, fixtureIhs);
    assert.deepEqual(fixture.history, { vclaim: 1, rejectedVclaim: 1, tasks: [1, 1, 2], tokens: 2, patientReads: 2 });
    assert.deepEqual(fixture.errors, []);
    console.log('PASS: HTTPS provider fixture → VClaim HMAC/AES/LZ-String; Antrean retry dan tinjauan; SATUSEHAT OAuth2, refresh 401, dan mapping IHS.');
  } finally {
    try {
      if (app) await app.close();
      if (!browserTarget(database) && !(process.env.EMR_DISPOSABLE_TEST === '1' && new URL(process.env.DATABASE_URL!).pathname === '/sim_klinik_emr_regression_test')) {
      await prisma.intOutboxEvent.deleteMany({ where: { aggregateId: { in: [registrationId, patientId] } } });
      await prisma.intSsMapping.deleteMany({ where: { localResourceId: patientId } });
      await prisma.coreAuditLog.deleteMany({ where: { actorId: userId } });
      await prisma.regRegistration.deleteMany({ where: { id: registrationId } });
      await prisma.patPatient.deleteMany({ where: { id: patientId } });
      await prisma.coreClinicUnit.deleteMany({ where: { id: unitId } });
      await prisma.coreUser.deleteMany({ where: { id: userId } });
      if (roleId) await prisma.coreRole.deleteMany({ where: { id: roleId } });
      }
    } finally {
      globalThis.fetch = originalFetch;
      await prisma.$disconnect();
      await fixture.close();
    }
  }
}

run().catch((error) => {
  console.error('FAIL: uji adapter bridging HTTPS', error);
  process.exitCode = 1;
});
