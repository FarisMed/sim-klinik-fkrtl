import { browserTarget, verifyBrowserTarget } from './browser/verified-target';
import * as assert from 'node:assert/strict';
import { createHmac, randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { PrismaClient } from '@prisma/client';
import { strFromU8, unzipSync } from 'fflate';
import * as bcrypt from 'bcryptjs';
import { Controller, Get, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { clinicDate, DAY_MS } from '../src/clinic-date';
import { AuditService } from '../src/modules/core/audit.service';
import { configureHttp } from '../src/configure-http';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error('DATABASE_URL wajib menunjuk database integration test lokal.');
const parsedDatabaseUrl = new URL(databaseUrl);
const databaseName = parsedDatabaseUrl.pathname.replace(/^\//, '');
if (
  parsedDatabaseUrl.protocol !== 'postgresql:' ||
  !['127.0.0.1', 'localhost', '::1', '[::1]'].includes(parsedDatabaseUrl.hostname) ||
  (!databaseName.endsWith('_test') && !browserTarget(parsedDatabaseUrl))
) {
  throw new Error(
    'PENGAMAN: integration test hanya boleh dijalankan pada PostgreSQL lokal dengan nama database berakhiran _test.',
  );
}

// Secret default ini hanya untuk proses test lokal/CI yang dibatasi ke database *_test.
process.env.JWT_SECRET ??= 'integration-test-only-secret-never-use-outside-disposable-test';
process.env.BPJS_BRIDGE_MODE = 'SANDBOX_MOCK';
process.env.SATUSEHAT_ENVIRONMENT = 'OFF';
process.env.INTEGRATION_WORKER_ENABLED = 'false';
process.env.CORS_ALLOWED_ORIGINS = 'https://clinic.example.test';
process.env.TRUSTED_PROXY_CIDRS = '';
process.env.OUTPATIENT_ABAC_MODE = 'OFF';

if (process.env.CTX_REGRESSION_GATE === '1' &&
    (databaseName !== 'sim_klinik_emr_regression_test' || process.env.EMR_DISPOSABLE_TEST !== '1' ||
      parsedDatabaseUrl.searchParams.get('schema') !== 'public')) {
  throw new Error('CTX gate requires the disposable EMR regression database.');
}
const prisma = new PrismaClient();
const suffix = `${Date.now().toString(36)}${Math.floor(Math.random() * 1_000_000).toString(36)}`;
const password = `Dummy-IT-${suffix}-Only!`;
const userIds: string[] = [];
const createdRoleIds: string[] = [];
const roleIds = new Map<string, string>();
const registrationIds: string[] = [];
const loginThrottleKeys: string[] = [];

let clinicUnitId: string | undefined;
let otherUnitId: string | undefined;
const patientIds: string[] = [];
const appointmentIds: string[] = [];
const clinicSessionIds: string[] = [];
const admissionTicketIds: string[] = [];
let encounterId: string | undefined;
let medicineId: string | undefined;
let app: NestExpressApplication | undefined;
let baseUrl = '';

interface ApiResult {
  status: number;
  body: any;
  headers: Headers;
}

async function api(
  path: string,
  options: { method?: string; token?: string; body?: unknown; headers?: Record<string, string> } = {},
): Promise<ApiResult> {
  const headers = { ...options.headers };
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (path === '/cln/encounters' && options.method === 'POST' && !headers['If-Match']) {
    const body = options.body as { registrationId?: string } | undefined;
    if (body?.registrationId) {
      const current = await prisma.clnEncounter.findUnique({ where: { registrationId: body.registrationId }, select: { updatedAt: true } });
      if (current) headers['If-Match'] = current.updatedAt.toISOString();
    }
  }

  const response = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers,
    ...(options.body !== undefined ? { body: JSON.stringify(options.body) } : {}),
  });
  const raw = await response.text();
  let body: any = null;
  if (raw) {
    try {
      body = JSON.parse(raw);
    } catch {
      body = raw;
    }
  }
  return { status: response.status, body, headers: response.headers };
}

function expectStatus(result: ApiResult, status: number, label: string): any {
  assert.equal(result.status, status, `${label}; response=${JSON.stringify(result.body)}`);
  return result.body;
}

async function provisionRole(code: string): Promise<string> {
  const existing = await prisma.coreRole.findUnique({ where: { code } });
  if (existing) return existing.id;

  const role = await prisma.coreRole.create({
    data: { code, name: `Dummy integration ${code}`, permissions: [] },
  });
  createdRoleIds.push(role.id);
  return role.id;
}

async function provisionUser(
  roleCode: string,
  label = '',
): Promise<{ id: string; username: string }> {
  const roleId = roleIds.get(roleCode);
  assert.ok(roleId, `Role test ${roleCode} harus tersedia`);
  const username = `it_${roleCode.toLowerCase()}${label ? `_${label}` : ''}_${suffix}`;
  const user = await prisma.coreUser.create({
    data: {
      username,
      fullName: `Dummy Integration ${roleCode}`,
      passwordHash: await bcrypt.hash(password, 4),
      roleId,
      isActive: true,
      isDummy: true,
    },
  });
  userIds.push(user.id);
  return { id: user.id, username };
}

async function cleanup() {
  if (loginThrottleKeys.length) {
    await prisma.coreLoginThrottle.deleteMany({ where: { key: { in: loginThrottleKeys } } });
  }
  if (userIds.length) {
    await prisma.bpjsBridgeLog.deleteMany({ where: { actorId: { in: userIds } } });
    await prisma.coreAuditLog.deleteMany({ where: { actorId: { in: userIds } } });
  }
  if (encounterId) {
    await prisma.clnEncounter.deleteMany({ where: { id: encounterId } });
  }
  if (registrationIds.length) {
    await prisma.bpjsSepRecord.deleteMany({ where: { registrationId: { in: registrationIds } } });
    await prisma.bpjsQueueTask.deleteMany({ where: { registrationId: { in: registrationIds } } });
    await prisma.intOutboxEvent.deleteMany({ where: { aggregateId: { in: registrationIds } } });
    await prisma.regQueue.deleteMany({ where: { registrationId: { in: registrationIds } } });
    await prisma.regRegistration.deleteMany({ where: { id: { in: registrationIds } } });
  }
  if (appointmentIds.length) {
    await prisma.regAppointment.deleteMany({ where: { id: { in: appointmentIds } } });
  }
  if (medicineId) {
    await prisma.phaStockMovement.deleteMany({ where: { medicineId } });
    await prisma.phaMedicine.deleteMany({ where: { id: medicineId } });
  }
  if (admissionTicketIds.length) {
    await prisma.regServiceTicket.deleteMany({ where: { id: { in: admissionTicketIds } } });
  }
  if (clinicSessionIds.length) {
    await prisma.regClinicSession.deleteMany({ where: { id: { in: clinicSessionIds } } });
  }
  if (patientIds.length) {
    await prisma.intOutboxEvent.deleteMany({ where: { aggregateId: { in: patientIds } } });
    await prisma.patPatientIdentity.deleteMany({ where: { patientId: { in: patientIds } } });
    await prisma.patPatient.deleteMany({ where: { id: { in: patientIds } } });
  }
  await prisma.coreUnitAssignment.deleteMany({ where: { userId: { in: userIds } } });
  const syntheticUnits = [clinicUnitId, otherUnitId].filter((id): id is string => Boolean(id));
  await prisma.coreClinicUnit.deleteMany({ where: { id: { in: syntheticUnits } } });
  if (userIds.length) {
    await prisma.coreUser.deleteMany({ where: { id: { in: userIds } } });
  }
  if (createdRoleIds.length) {
    await prisma.coreRole.deleteMany({ where: { id: { in: createdRoleIds } } });
  }
}

async function run() {
  let connected = false;
  try {
    await prisma.$connect();
    await verifyBrowserTarget(prisma, parsedDatabaseUrl);
    connected = true;

    for (const code of ['ADMIN', 'REGISTRATION', 'NURSE', 'DOCTOR', 'PHARMACY', 'CASHIER']) {
      roleIds.set(code, await provisionRole(code));
    }
    const admin = await provisionUser('ADMIN');
    const registrationUser = await provisionUser('REGISTRATION');
    const nurse = await provisionUser('NURSE');
    const doctor = await provisionUser('DOCTOR');
    const otherDoctor = await provisionUser('DOCTOR', 'other');
    const pharmacy = await provisionUser('PHARMACY');
    const cashier = await provisionUser('CASHIER');
    const rateLimitedUser = await provisionUser('REGISTRATION', 'lockout');

    const { AppModule } = await import('../src/app.module');
    @Controller('test-policy')
    class MissingPolicyController {
      @Get()
      denied() { return { exposed: true }; }
    }
    @Module({ imports: [AppModule], controllers: [MissingPolicyController] })
    class PolicyTestModule {}
    app = await NestFactory.create<NestExpressApplication>(PolicyTestModule, { logger: false });
    configureHttp(app);
    await app.listen(0, '127.0.0.1');
    const address = app.getHttpServer().address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${address.port}/api/v1`;

    expectStatus(await api('/core/auth/me'), 401, 'endpoint CORE harus menolak request tanpa token');

    const allowedOrigin = 'https://clinic.example.test';
    const preflight = await api('/core/auth/login', {
      method: 'OPTIONS',
      headers: { Origin: allowedOrigin, 'Access-Control-Request-Method': 'POST' },
    });
    expectStatus(preflight, 204, 'origin klinik harus dapat memakai CORS');
    assert.equal(preflight.headers.get('access-control-allow-origin'), allowedOrigin);
    assert.equal(preflight.headers.get('access-control-allow-credentials'), 'true');
    const rejectedOrigin = await api('/core/auth/logout', {
      method: 'POST', headers: { Origin: 'https://external.example.test' },
    });
    expectStatus(rejectedOrigin, 403, 'origin di luar konfigurasi harus ditolak sebelum handler');
    assert.equal(rejectedOrigin.headers.get('access-control-allow-origin'), null);
    assert.equal(rejectedOrigin.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(rejectedOrigin.headers.get('x-frame-options'), 'SAMEORIGIN');

    const jwtSecret = process.env.JWT_SECRET!;
    for (const scope of [
      `account:${rateLimitedUser.username.toLowerCase()}`,
      'ip:127.0.0.1',
    ]) {
      loginThrottleKeys.push(createHmac('sha256', jwtSecret).update(scope).digest('hex'));
    }
    for (let attempt = 1; attempt < 15; attempt += 1) {
      expectStatus(
        await api('/core/auth/login', {
          method: 'POST',
          body: { username: rateLimitedUser.username, password: 'wrong-test-password' },
        }),
        401,
        `percobaan password salah ke-${attempt} harus tetap menjadi kegagalan autentikasi biasa`,
      );
    }
    const lockout = await api('/core/auth/login', {
      method: 'POST',
      body: { username: rateLimitedUser.username, password: 'wrong-test-password' },
    });
    expectStatus(lockout, 429, 'percobaan salah ke-15 harus mengaktifkan pembatasan login');
    assert.ok(Number(lockout.headers.get('retry-after')) > 0, '429 harus menyertakan Retry-After');
    expectStatus(
      await api('/core/auth/login', {
        method: 'POST',
        body: { username: rateLimitedUser.username, password },
      }),
      429,
      'password benar tidak boleh melewati lockout aktif',
    );
    const expiredLockout = await prisma.coreLoginThrottle.updateMany({
      where: { key: loginThrottleKeys[0] },
      data: {
        windowStartedAt: new Date(Date.now() - 16 * 60 * 1000),
        lockedUntil: new Date(Date.now() - 1000),
      },
    });
    assert.equal(expiredLockout.count, 1, 'lockout harus tersimpan persisten untuk diuji masa berlakunya');
    expectStatus(
      await api('/core/auth/login', {
        method: 'POST',
        body: { username: rateLimitedUser.username, password },
      }),
      201,
      'login sah harus kembali diizinkan setelah lockout 15 menit berakhir',
    );

    const clientIp = '192.0.2.10';
    const clientKey = createHmac('sha256', jwtSecret).update(`ip:${clientIp}`).digest('hex');
    loginThrottleKeys.push(clientKey);
    await prisma.coreLoginThrottle.create({
      data: { key: clientKey, failedAttempts: 100, windowStartedAt: new Date(), lockedUntil: new Date(Date.now() + 60_000) },
    });
    const browserLogin = (ip: string) => api('/core/auth/login', {
      method: 'POST',
      headers: { Origin: allowedOrigin, 'X-Forwarded-For': ip, 'X-Forwarded-Proto': 'https' },
      body: { username: rateLimitedUser.username, password },
    });
    expectStatus(await browserLogin(clientIp), 201, 'server langsung harus mengabaikan alamat terusan');
    app.set('trust proxy', ['127.0.0.1']);
    expectStatus(await browserLogin(clientIp), 429, 'alamat klien dari proxy tepercaya memakai bucket tersendiri');
    const browserResponse = await browserLogin('192.0.2.11');
    const browserSession = expectStatus(browserResponse, 201, 'klien lain dari proxy yang sama tetap dapat login');
    assert.equal(browserSession.expiresIn, 900);
    assert.equal(browserSession.refreshToken, undefined);
    assert.equal(browserResponse.headers.get('cache-control'), 'no-store');
    const issuedJwt = JSON.parse(Buffer.from(browserSession.accessToken.split('.')[1], 'base64url').toString());
    assert.equal(issuedJwt.exp - issuedJwt.iat, 900);
    const initialCookie = browserResponse.headers.get('set-cookie')!;
    assert.match(initialCookie, /; HttpOnly/i);
    assert.match(initialCookie, /; Secure/i);
    assert.match(initialCookie, /; SameSite=Strict/i);
    assert.match(initialCookie, /Path=\/api\/v1\/core\/auth/i);

    const refreshOptions = {
      method: 'POST', headers: { Origin: allowedOrigin, Cookie: initialCookie.split(';')[0], 'X-Forwarded-Proto': 'https' },
    };
    const rotations = await Promise.all([
      api('/core/auth/refresh', refreshOptions),
      api('/core/auth/refresh', refreshOptions),
    ]);
    assert.deepEqual(rotations.map((response) => response.status).sort(), [200, 401]);
    const refreshed = rotations.find((response) => response.status === 200)!;
    const refreshedCookie = refreshed.headers.get('set-cookie')!.split(';')[0];
    assert.notEqual(refreshedCookie, refreshOptions.headers.Cookie);
    expectStatus(await api('/core/auth/me', { token: refreshed.body.accessToken }), 200, 'token hasil rotasi dapat dipakai');
    expectStatus(await api('/core/auth/refresh', refreshOptions), 401, 'refresh token lama sudah tidak berlaku');

    const loggedOut = await api('/core/auth/logout', {
      method: 'POST', headers: { Origin: allowedOrigin, Cookie: refreshedCookie, 'X-Forwarded-Proto': 'https' },
    });
    expectStatus(loggedOut, 204, 'logout mencabut sesi aktif');
    assert.match(loggedOut.headers.get('set-cookie')!, /sim_klinik_refresh=;/i);
    expectStatus(await api('/core/auth/me', { token: refreshed.body.accessToken }), 401, 'access token ditolak setelah logout');
    expectStatus(await api('/core/auth/refresh', {
      method: 'POST', headers: { Cookie: refreshedCookie },
    }), 401, 'refresh token ditolak setelah logout');
    app.set('trust proxy', false);

    const adminLogin = expectStatus(
      await api('/core/auth/login', {
        method: 'POST',
        body: { username: admin.username, password },
      }),
      201,
      'ADMIN harus berhasil login melalui CORE',
    );
    const registrationLogin = expectStatus(
      await api('/core/auth/login', {
        method: 'POST',
        body: { username: registrationUser.username, password },
      }),
      201,
      'petugas REGISTRATION harus berhasil login melalui CORE',
    );
    const nurseLogin = expectStatus(
      await api('/core/auth/login', {
        method: 'POST',
        body: { username: nurse.username, password },
      }),
      201,
      'perawat harus berhasil login melalui CORE',
    );
    const doctorLogin = expectStatus(
      await api('/core/auth/login', {
        method: 'POST',
        body: { username: doctor.username, password },
      }),
      201,
      'dokter harus berhasil login melalui CORE',
    );
    const otherDoctorLogin = expectStatus(
      await api('/core/auth/login', {
        method: 'POST',
        body: { username: otherDoctor.username, password },
      }),
      201,
      'dokter kedua harus berhasil login melalui CORE',
    );
    const pharmacyLogin = expectStatus(
      await api('/core/auth/login', {
        method: 'POST',
        body: { username: pharmacy.username, password },
      }),
      201,
      'petugas farmasi harus berhasil login melalui CORE',
    );
    const cashierLogin = expectStatus(
      await api('/core/auth/login', {
        method: 'POST',
        body: { username: cashier.username, password },
      }),
      201,
      'kasir harus berhasil login melalui CORE',
    );

    const adminToken = adminLogin.accessToken as string;
    expectStatus(await api('/test-policy'), 401, 'missing policy still requires authentication');
    expectStatus(await api('/test-policy', { token: adminToken }), 403, 'SEC-RBAC-05 endpoint without role policy is denied');
    const registrationToken = registrationLogin.accessToken as string;
    const nurseToken = nurseLogin.accessToken as string;
    const doctorToken = doctorLogin.accessToken as string;
    const otherDoctorToken = otherDoctorLogin.accessToken as string;
    const pharmacyToken = pharmacyLogin.accessToken as string;
    const cashierToken = cashierLogin.accessToken as string;
    assert.ok(
      adminToken && registrationToken && nurseToken && doctorToken && otherDoctorToken && pharmacyToken && cashierToken,
      'login harus mengembalikan access token',
    );

    const medicine = expectStatus(
      await api('/pha/medicines', {
        method: 'POST',
        token: pharmacyToken,
        body: {
          code: `IT${suffix.slice(-10)}`,
          name: `Dummy Ownership Test Medicine ${suffix.slice(-8)}`,
          unitPrice: 100,
          minStock: 0,
          initialBatchNumber: `IT-${suffix}`,
          initialExpiredDate: new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10),
          initialQty: 3,
          purchasePrice: 25,
        },
      }),
      201,
      'farmasi harus dapat menyediakan obat sintetis untuk uji resep',
    );
    medicineId = medicine.id;
    expectStatus(await api(`/pha/items/${medicine.id}`, {
      method: 'PATCH', token: pharmacyToken, body: { unitPrice: null },
    }), 400, 'SEC-RBAC-35 rejects null price before write');
    expectStatus(await api(`/pha/items/${medicine.id}`, {
      method: 'PATCH', token: pharmacyToken, body: { code: null },
    }), 400, 'SEC-RBAC-35 rejects null medicine code');
    assert.equal((await prisma.phaMedicine.findUniqueOrThrow({ where: { id: medicine.id } })).code, medicine.code);

    for (const [token, canSeePurchasePrice] of [
      [adminToken, true], [pharmacyToken, true], [nurseToken, false], [cashierToken, false], [doctorToken, false],
    ] as const) {
      for (const route of ['medicines', 'items']) {
        const medicines = expectStatus(
          await api(`/pha/${route}?q=${encodeURIComponent(medicine.code)}`, { token }),
          200,
          'katalog obat tersedia untuk petugas sesuai peran',
        );
        const item = medicines.find((entry: { id: string }) => entry.id === medicine.id);
        assert.equal(Number(item.unitPrice), 100);
        assert.equal(item.totalStock, 3);
        assert.equal('purchasePrice' in item.batches[0], canSeePurchasePrice);
        if (canSeePurchasePrice) assert.equal(Number(item.batches[0].purchasePrice), 25);
      }
    }

    const currentUser = expectStatus(
      await api('/core/auth/me', { token: registrationToken }),
      200,
      'CORE harus mengembalikan identitas sesi aktif',
    );
    assert.equal(currentUser.role.code, 'REGISTRATION');

    const unitCode = `IT${suffix.slice(-8)}`.toUpperCase();
    const clinic = expectStatus(
      await api('/core/units', {
        method: 'POST',
        token: adminToken,
        body: { code: unitCode, name: 'Dummy Poli Integration Test', unitType: 'POLYCLINIC' },
      }),
      201,
      'ADMIN harus dapat membuat master poliklinik CORE',
    );
    clinicUnitId = clinic.id;
    assert.equal(clinic.code, unitCode);
    expectStatus(
      await api('/core/units', {
        method: 'POST',
        token: registrationToken,
        body: { code: `NO${suffix.slice(-7)}`, name: 'Dummy Poli Tidak Diizinkan', unitType: 'POLYCLINIC' },
      }),
      403,
      'role REGISTRATION tidak boleh membuat master poliklinik',
    );

    const dummyIdentity = `IT-NIK-${suffix}`;
    const patient = expectStatus(
      await api('/pat/patients', {
        method: 'POST',
        token: registrationToken,
        body: {
          fullName: `Dummy Patient ${suffix}`,
          gender: 'UNKNOWN',
          birthDate: '2000-01-15',
          phone: 'CONTACT-TEST-ONLY',
          allergiesNote: 'Catatan alergi sintetis untuk integration test',
          isDummy: true,
          identities: [{ identityType: 'OTHER', identityNumber: dummyIdentity, isPrimary: true }],
        },
      }),
      201,
      'REGISTRATION harus dapat membuat master pasien PAT',
    );
    patientIds.push(patient.id);
    for (const body of [{ fullName: null }, { isActive: null }]) {
      expectStatus(await api(`/pat/patients/${patient.id}`, {
        method: 'PATCH', token: registrationToken, body,
      }), 400, 'SEC-RBAC-35 rejects explicit null for non-nullable patient fields');
    }
    assert.equal(patient.phone, 'CONTACT-TEST-ONLY');
    const patched = expectStatus(await api(`/pat/patients/${patient.id}`, {
      method: 'PATCH', token: registrationToken, body: { phone: null },
    }), 200, 'SEC-RBAC-35 allows clearing a nullable contact');
    assert.equal(patched.phone, null);
    assert.equal(patched.fullName, patient.fullName);
    assert.equal(patched.isActive, patient.isActive);
    assert.match(patient.mrn, /^RM-\d{6}$/);
    assert.equal(patient.isDummy, true);
    assert.equal(patient.identities[0].identityNumber, dummyIdentity);

    const identitySearch = expectStatus(
      await api(`/pat/patients?q=${encodeURIComponent(dummyIdentity)}`, { token: registrationToken }),
      200,
      'REGISTRATION harus dapat mencari pasien memakai identitas sintetis',
    );
    assert.ok(identitySearch.some((item: any) => item.id === patient.id));

    expectStatus(await api(`/pat/patients/${patient.id}`, { token: doctorToken }), 404,
      'dokter tanpa hubungan perawatan tidak dapat membaca pasien');
    const auditWriter = app.get(AuditService);
    const originalRecord = auditWriter.record;
    const rejectedName = `Dummy audit rollback ${suffix}`;
    try {
      auditWriter.record = async (input, db) => {
        if (input.moduleCode === 'PAT' && input.action === 'CREATE') throw new Error('Synthetic audit failure');
        await originalRecord.call(auditWriter, input, db);
      };
      expectStatus(await api('/pat/patients', {
        method: 'POST', token: registrationToken,
        body: { fullName: rejectedName, gender: 'UNKNOWN', birthDate: '2000-01-15', isDummy: true },
      }), 500, 'kegagalan audit wajib menolak mutasi');
      assert.equal(await prisma.patPatient.count({ where: { fullName: rejectedName } }), 0);
    } finally {
      auditWriter.record = originalRecord;
    }

    const doctorIdentitySearch = expectStatus(
      await api(`/pat/patients?q=${encodeURIComponent(dummyIdentity)}`, { token: doctorToken }),
      200,
      'pencarian identitas oleh dokter harus menghasilkan response yang sah',
    );
    assert.ok(!doctorIdentitySearch.some((item: any) => item.id === patient.id));

    const today = clinicDate();
    const registrationDate = today.toISOString().slice(0, 10);
    const additionalPatients = await Promise.all(
      [registrationToken, adminToken].map((token, index) => api('/pat/patients', {
        method: 'POST',
        token,
        body: { fullName: `Dummy Concurrent Patient ${index} ${suffix}`, gender: 'UNKNOWN', birthDate: '2000-01-15' },
      })),
    );
    patientIds.push(...additionalPatients.filter(({ status }) => status === 201).map(({ body }) => body.id));
    const [firstAdditional, secondAdditional] = additionalPatients.map((result) =>
      expectStatus(result, 201, 'pembuatan pasien bersamaan harus sama-sama berhasil'),
    );
    assert.equal(new Set([patient.mrn, firstAdditional.mrn, secondAdditional.mrn]).size, 3);

    const registrationPayload = {
      patientId: patient.id,
      polyclinicId: clinic.id,
      registrationDate,
      visitType: 'NEW_VISIT',
      payerType: 'SELF_PAY',
      chiefComplaint: 'Keluhan dummy untuk validasi alur klinik',
    };
    const register = (token: string, body: object) => api('/reg/registrations', { method: 'POST', token, body });
    const competingVisits = await Promise.all([
      register(registrationToken, registrationPayload),
      register(adminToken, registrationPayload),
    ]);
    registrationIds.push(...competingVisits.filter(({ status }) => status === 201).map(({ body }) => body.id));
    assert.deepEqual(competingVisits.map(({ status }) => status).sort(), [201, 409]);
    const visit = competingVisits.find(({ status }) => status === 201)!.body;
    assert.match(visit.registrationNumber, /^REG-\d{8}-\d{4}$/);
    assert.equal(visit.status, 'REGISTERED');
    assert.equal(visit.patient.id, patient.id);
    assert.equal(visit.patient.allergiesNote, patient.allergiesNote);
    assert.equal(visit.queue.status, 'WAITING');
    assert.match(visit.queue.displayNumber, /^[A-Z0-9]+-\d{3}$/);
    assert.equal(await prisma.regRegistration.count({
      where: { patientId: patient.id, polyclinicId: clinic.id, registrationDate: new Date(registrationDate) },
    }), 1);

    const independentVisits = await Promise.all([
      register(registrationToken, { ...registrationPayload, patientId: firstAdditional.id }),
      register(adminToken, { ...registrationPayload, patientId: secondAdditional.id }),
    ]);
    registrationIds.push(...independentVisits.filter(({ status }) => status === 201).map(({ body }) => body.id));
    const additionalVisits = independentVisits.map((result) => expectStatus(result, 201, 'registrasi pasien berbeda harus berhasil'));
    assert.equal(new Set([visit, ...additionalVisits].map((item) => item.registrationNumber)).size, 3);
    assert.deepEqual(additionalVisits.map((item) => item.queue.queueNumber).sort((a, b) => a - b), [
      visit.queue.queueNumber + 1, visit.queue.queueNumber + 2,
    ]);

    expectStatus(await register(adminToken, {
      ...registrationPayload, patientId: firstAdditional.id, forceDuplicateSameDay: true,
    }), 403, 'ADMIN tidak memiliki grant override yang disetujui');
    assert.equal(await prisma.regRegistration.count({ where: { patientId: firstAdditional.id } }), 1);
    expectStatus(await register(registrationToken, {
      ...registrationPayload, practitionerId: cashier.id, registrationDate: new Date(today.getTime() + DAY_MS).toISOString(),
    }), 400, 'kasir bukan praktisi yang sah');
    await prisma.coreUser.update({ where: { id: otherDoctor.id }, data: { isActive: false } });
    try {
      expectStatus(await register(registrationToken, {
        ...registrationPayload, practitionerId: otherDoctor.id, registrationDate: new Date(today.getTime() + DAY_MS).toISOString(),
      }), 400, 'dokter nonaktif tidak dapat ditugaskan');
    } finally {
      await prisma.coreUser.update({ where: { id: otherDoctor.id }, data: { isActive: true } });
    }

    const appointments = await Promise.all(
      [registrationToken, adminToken].map((token) => api('/reg/appointments', {
        method: 'POST',
        token,
        body: {
          patientId: firstAdditional.id, polyclinicId: clinic.id,
          scheduledDate: new Date(today.getTime() + DAY_MS).toISOString().slice(0, 10),
        },
      })),
    );
    appointmentIds.push(...appointments.filter(({ status }) => status === 201).map(({ body }) => body.id));
    const [firstAppointment, secondAppointment] = appointments.map((result) =>
      expectStatus(result, 201, 'pembuatan janji temu bersamaan harus sama-sama berhasil'),
    );
    assert.notEqual(firstAppointment.appointmentCode, secondAppointment.appointmentCode);
    const substitutionDate = new Date(today.getTime() + 3 * DAY_MS).toISOString().slice(0, 10);
    const planned = expectStatus(await api('/reg/appointments', {
      method: 'POST', token: registrationToken,
      body: { patientId: secondAdditional.id, polyclinicId: clinic.id, scheduledDate: substitutionDate, practitionerId: doctor.id },
    }), 201, 'petugas dapat membuat jadwal manual dengan dokter aktif');
    appointmentIds.push(planned.id);
    const substitute = expectStatus(await register(registrationToken, {
      ...registrationPayload, patientId: secondAdditional.id, appointmentId: planned.id,
      registrationDate: substitutionDate, practitionerId: otherDoctor.id,
    }), 201, 'check-in eksplisit mengizinkan dokter pengganti aktif');
    registrationIds.push(substitute.id);
    assert.equal((await prisma.regRegistration.findUniqueOrThrow({ where: { id: substitute.id } })).practitionerId, otherDoctor.id);
    assert.equal((await prisma.regAppointment.findUniqueOrThrow({ where: { id: planned.id } })).practitionerId, doctor.id);
    const checkIns = await Promise.all(
      [registrationToken, adminToken].map((token) => api(`/reg/appointments/${firstAppointment.id}/check-in`, {
        method: 'POST', token,
      })),
    );
    registrationIds.push(...checkIns.filter(({ status }) => status === 201).map(({ body }) => body.id));
    assert.deepEqual(checkIns.map(({ status }) => status).sort(), [201, 409]);
    assert.equal(await prisma.regRegistration.count({ where: { appointmentId: firstAppointment.id } }), 1);

    const bpjsVisitPayload = {
      patientId: patient.id,
      polyclinicId: clinic.id,
      registrationDate: new Date(today.getTime() + DAY_MS).toISOString().slice(0, 10),
      payerType: 'BPJS',
    };
    const manualSep = expectStatus(
      await api('/reg/registrations', {
        method: 'POST', token: registrationToken,
        body: { ...bpjsVisitPayload, bpjsSepNumber: 'SYNTHETIC-UNVERIFIED' },
      }),
      400,
      'registrasi BPJS harus menolak input SEP manual',
    );
    assert.ok((manualSep.message as string[]).some((message) => message.includes('bpjsSepNumber')));
    const bpjsVisit = expectStatus(
      await api('/reg/registrations', { method: 'POST', token: registrationToken, body: bpjsVisitPayload }),
      201,
      'registrasi BPJS dapat dibuat sambil menunggu SEP resmi',
    );
    registrationIds.push(bpjsVisit.id);
    assert.equal(bpjsVisit.payerType, 'BPJS');
    assert.equal(bpjsVisit.bpjsSepNumber, null);

    const mockSepPayload = { registrationId: visit.id, noKartu: '0000000000000', poliTujuan: 'SYNTHETIC' };
    const mockTask = { registrationId: visit.id, taskId: 1 };
    try {
      auditWriter.record = async (input, db) => {
        if (input.moduleCode === 'INT-BPJS') throw new Error('Synthetic BPJS audit failure');
        await originalRecord.call(auditWriter, input, db);
      };
      expectStatus(await api('/int-bpjs/seps', {
        method: 'POST', token: registrationToken, body: mockSepPayload,
      }), 500, 'SEP dan audit wajib rollback bersama');
      expectStatus(await api('/int-bpjs/antrean/task', {
        method: 'POST', token: registrationToken, body: mockTask,
      }), 500, 'task dan outbox rollback jika audit wajib gagal');
      assert.equal(await prisma.bpjsSepRecord.count({ where: { registrationId: visit.id } }), 0);
      assert.equal(await prisma.bpjsQueueTask.count({ where: { registrationId: visit.id } }), 0);
      assert.equal(await prisma.intOutboxEvent.count({ where: { aggregateId: visit.id } }), 0);
    } finally {
      auditWriter.record = originalRecord;
    }
    const mockSep = expectStatus(await api('/int-bpjs/seps', {
      method: 'POST', token: registrationToken, body: mockSepPayload,
    }), 201, 'mock SEP masih dapat dibuat');
    assert.equal(mockSep.bridgeMode, 'SANDBOX_MOCK');
    const cancelledSep = expectStatus(await api(`/int-bpjs/seps/${mockSep.id}`, {
      method: 'DELETE', token: registrationToken, body: { deleteReason: 'Synthetic explanation' },
    }), 200, 'mock SEP masih dapat dibatalkan');
    assert.equal(cancelledSep.status, 'DELETED');
    expectStatus(await api('/int-bpjs/antrean/task', {
      method: 'POST', token: registrationToken, body: mockTask,
    }), 201, 'task BPJS sintetis masih masuk outbox');
    assert.equal(await prisma.intOutboxEvent.count({ where: { aggregateId: visit.id, targetSystem: 'BPJS_ANTREAN' } }), 1);
    expectStatus(await api(`/int-ss/patients/${patient.id}/sync`, {
      method: 'POST', token: registrationToken,
    }), 201, 'SATUSEHAT mock masih dapat mengantrekan sinkronisasi lokal');
    assert.equal(await prisma.intOutboxEvent.count({ where: { aggregateId: patient.id, targetSystem: 'SATUSEHAT' } }), 1);

    for (const [registration, payerType] of [[visit, 'SELF_PAY'], [bpjsVisit, 'BPJS']] as const) {
      const mockSep = expectStatus(
        await api('/int-bpjs/vclaim/sep', {
          method: 'POST', token: registrationToken,
          body: { registrationId: registration.id, noKartu: '0000000000000', poliTujuan: 'DUMMY' },
        }),
        201,
        'simulasi SEP harus tersedia di modul BPJS',
      );
      assert.equal(mockSep.bridgeMode, 'SANDBOX_MOCK');
      assert.match(mockSep.sepNumber, /^MOCK-SEP-/);

      const invoice = expectStatus(
        await api('/bil/invoices/generate', {
          method: 'POST', token: cashierToken, body: { registrationId: registration.id, registrationFee: 100 },
        }),
        payerType === 'SELF_PAY' ? 409 : 201,
        'tagihan pasien umum menunggu final sign dan tagihan BPJS tidak memakai nomor SEP simulasi',
      );
      if (payerType === 'BPJS') {
        assert.equal(invoice.payerType, payerType);
        assert.equal(invoice.registration.bpjsSepNumber, null);
      }

      const cancelled = expectStatus(
        await api(`/int-bpjs/vclaim/sep/${mockSep.id}`, {
          method: 'DELETE', token: registrationToken, body: { deleteReason: 'Pembatalan simulasi uji' },
        }),
        200,
        'pembatalan simulasi hanya memengaruhi record sandbox',
      );
      assert.equal(cancelled.status, 'DELETED');
      const persisted = await prisma.regRegistration.findUniqueOrThrow({ where: { id: registration.id } });
      assert.equal(persisted.payerType, payerType);
      assert.equal(persisted.bpjsSepNumber, null);
      assert.equal(persisted.updatedAt.toISOString(), registration.updatedAt);
    }

    expectStatus(
      await api(`/reg/queues/${visit.queue.id}/status`, {
        method: 'PATCH',
        token: registrationToken,
        body: { status: 'CALLED' },
      }),
      200,
      'petugas harus dapat memanggil antrean',
    );

    expectStatus(await api(`/reg/queues/${visit.queue.id}/status`, {
      method: 'PATCH', token: registrationToken, body: { status: 'IN_SERVICE' },
    }), 200, 'petugas dapat memulai pelayanan antrean tanpa mengubah catatan klinis');
    const nurseEncounter = expectStatus(
      await api('/cln/encounters', {
        method: 'POST',
        token: nurseToken,
        body: {
          registrationId: visit.id,
          vitalSign: { systolicBp: 116, diastolicBp: 74, heartRate: 78, temperatureC: 36.7, spo2: 98 },
        },
      }),
      201,
      'perawat harus dapat membuat encounter dan menyimpan TTV',
    );
    encounterId = nurseEncounter.id;
    const beforeInvalid = await prisma.clnEncounter.findUniqueOrThrow({
      where: { id: encounterId }, include: { vitalSigns: true, diagnoses: true, procedures: true },
    });
    for (const invalid of [
      { diagnoses: null }, { procedures: null }, { vitalSign: [] },
      { vitalSign: { temperatureC: null } }, { vitalSign: { unknownField: true } },
      { diagnoses: [[{ icd10Code: 'Z00', icd10Name: 'Synthetic' }]] },
    ]) {
      expectStatus(await api('/cln/encounters', {
        method: 'POST', token: doctorToken, body: { registrationId: visit.id, ...invalid },
      }), 400, 'SEC-RBAC-35 rejects invalid nested clinical data');
    }
    assert.deepEqual(await prisma.clnEncounter.findUniqueOrThrow({
      where: { id: encounterId }, include: { vitalSigns: true, diagnoses: true, procedures: true },
    }), beforeInvalid, 'invalid payloads must leave encounter unchanged');
    assert.equal(nurseEncounter.status, 'IN_PROGRESS');
    assert.equal(nurseEncounter.registration.status, 'IN_PROGRESS');
    assert.equal(nurseEncounter.registration.queue.status, 'IN_SERVICE');
    assert.equal(nurseEncounter.vitalSigns.length, 1);
    assert.equal(nurseEncounter.vitalSigns[0].systolicBp, 116);

    expectStatus(
      await api('/cln/encounters', {
        method: 'POST',
        token: nurseToken,
        body: { registrationId: visit.id, subjective: 'Field klinis yang hanya boleh diisi dokter' },
      }),
      403,
      'perawat tidak boleh mengisi SOAP dokter',
    );
    const triage = expectStatus(await api(`/cln/encounters/by-registration/${visit.id}`, { token: doctorToken }),
      200, 'dokter dapat melihat TTV dari intake belum ditugaskan');
    assert.equal(triage.subjective, null);
    assert.ok(triage.vitalSigns.length > 0);
    expectStatus(await api(`/cln/patients/${patient.id}/history`, { token: doctorToken }), 404,
      'akses intake terbatas tidak memberi akses riwayat');
    const unassignedEncounter = expectStatus(
      await api('/cln/encounters', {
        method: 'POST',
        token: doctorToken,
        body: { registrationId: visit.id, vitalSign: { heartRate: 80 } },
      }),
      201,
      'dokter dapat mencatat TTV pada encounter yang belum ditugaskan',
    );
    assert.equal(unassignedEncounter.practitioner, null, 'pencatatan TTV saja tidak menetapkan dokter penanggung jawab');

    expectStatus(
      await api('/cln/encounters', {
        method: 'POST', token: nurseToken,
        body: { registrationId: visit.id, obstetricAssessment: { gravida: 2 } },
      }),
      403,
      'perawat tidak dapat mengubah asesmen obstetri',
    );
    expectStatus(
      await api('/cln/encounters', {
        method: 'POST', token: doctorToken,
        body: { registrationId: visit.id, obstetricAssessment: { hpht: '2026-02-30', gestationalAgeDays: 7 } },
      }),
      400,
      'tanggal HPHT dan komponen hari usia kehamilan harus divalidasi',
    );
    const obstetricAssessment = {
      hpht: '2026-05-04',
      gravida: 2, para: 1, abortus: 0,
      gestationalAgeWeeks: 22, gestationalAgeDays: 3,
      fundalHeightCm: 21.5, fetalHeartRateBpm: 144,
      ultrasoundFindings: 'Temuan USG sintetis untuk uji integrasi.',
    };

    const doctorDraft = expectStatus(
      await api('/cln/encounters', {
        method: 'POST',
        token: doctorToken,
        body: { registrationId: visit.id, subjective: 'Draft sintetis sebelum validasi diagnosis', obstetricAssessment },
      }),
      201,
      'dokter pertama harus dapat mengklaim encounter baru dengan mencatat draft SOAP',
    );
    assert.equal(doctorDraft.practitioner.id, doctor.id);
    const savedAssessment = doctorDraft.obstetricAssessment;
    assert.deepEqual({
      ...savedAssessment,
      hpht: savedAssessment.hpht.slice(0, 10),
      fundalHeightCm: Number(savedAssessment.fundalHeightCm),
    }, {
      encounterId, ...obstetricAssessment,
      pregnancyDatingId: null, fetalMovement: null, maternalSymptoms: null,
      leopoldFindings: null, edema: null, obstetricExam: null,
      dangerSigns: null, counseling: null,
    });
    expectStatus(
      await api('/cln/encounters', {
        method: 'POST', token: otherDoctorToken,
        body: { registrationId: visit.id, obstetricAssessment: { fetalHeartRateBpm: 150 } },
      }),
      403,
      'dokter lain tidak dapat mengubah asesmen obstetri encounter ini',
    );
    expectStatus(
      await api(`/cln/encounters/${encounterId}/sign`, { method: 'POST', token: doctorToken }),
      400,
      'final sign harus ditolak sebelum diagnosis PRIMARY dicatat',
    );

    const doctorEncounter = expectStatus(
      await api('/cln/encounters', {
        method: 'POST',
        token: doctorToken,
        body: {
          registrationId: visit.id,
          subjective: 'Keluhan sintetis yang dinilai dokter',
          objective: 'Temuan pemeriksaan dummy',
          obstetricAssessment: { fetalHeartRateBpm: 146 },
          assessment: 'Assessment sintetis untuk test; bukan rekomendasi klinis',
          plan: 'Plan dummy tanpa terapi nyata',
          diagnoses: [
            {
              icd10Code: 'J06.9',
              icd10Name: 'Dummy diagnosis for integration testing',
              diagnosisType: 'PRIMARY',
            },
          ],
          procedures: [
            {
              icd9cmCode: '89.03',
              procedureName: 'Dummy consultation procedure',
              quantity: 1,
              unitPrice: 0,
            },
          ],
        },
      }),
      201,
      'dokter harus dapat melengkapi SOAP, diagnosis, dan tindakan',
    );
    assert.equal(doctorEncounter.id, encounterId);
    assert.equal(doctorEncounter.practitioner.id, doctor.id);
    assert.equal(doctorEncounter.diagnoses[0].diagnosisType, 'PRIMARY');
    assert.equal(doctorEncounter.procedures.length, 1);

    expectStatus(
      await api('/cln/encounters', {
        method: 'POST',
        token: otherDoctorToken,
        body: { registrationId: visit.id, subjective: 'Perubahan oleh dokter yang bukan pemilik' },
      }),
      403,
      'dokter lain tidak boleh mengambil alih SOAP encounter yang sudah dimiliki',
    );
    const encounterAfterRejectedEdit = await prisma.clnEncounter.findUniqueOrThrow({ where: { id: encounterId } });
    assert.equal(encounterAfterRejectedEdit.practitionerId, doctor.id, 'dokter pemilik tidak boleh berubah setelah penolakan');
    assert.equal(encounterAfterRejectedEdit.subjective, 'Keluhan sintetis yang dinilai dokter', 'SOAP tidak boleh berubah setelah penolakan');

    for (const token of [otherDoctorToken, adminToken]) {
      expectStatus(await api('/cln/encounters', {
        method: 'POST', token, body: { registrationId: visit.id, vitalSign: { heartRate: 89 } },
      }), 403, 'TTV memerlukan petugas klinis dalam konteks perawatan');
    }
    for (const [token, actorId, heartRate] of [
      [nurseToken, nurse.id, 81],
      [doctorToken, doctor.id, 82],
    ] as const) {
      const updatedEncounter = expectStatus(
        await api('/cln/encounters', {
          method: 'POST',
          token,
          body: { registrationId: visit.id, vitalSign: { heartRate } },
        }),
        201,
        'pembaruan TTV yang diizinkan harus berhasil',
      );
      assert.equal(updatedEncounter.practitioner.id, doctor.id, 'penanggung jawab tetap tercatat setelah pembaruan TTV');
      assert.equal(updatedEncounter.updatedBy, actorId);
      assert.ok(updatedEncounter.vitalSigns.some((vital: any) =>
        vital.heartRate === heartRate && vital.recordedBy === actorId,
      ));
      assert.equal(updatedEncounter.subjective, doctorEncounter.subjective);
    }

    const prescriptionPayload = {
      encounterId,
      items: [{ medicineId: medicine.id, quantity: 1, dosageSigna: 'Dummy test only' }],
    };
    expectStatus(
      await api('/pha/prescriptions', { method: 'POST', token: otherDoctorToken, body: prescriptionPayload }),
      403,
      'dokter lain tidak boleh membuat resep pada encounter milik dokter pertama',
    );
    assert.equal(
      await prisma.phaPrescription.count({ where: { encounterId } }),
      0,
      'permintaan resep yang ditolak tidak boleh membuat prescription atau item',
    );

    expectStatus(await api('/pha/prescriptions', { method: 'POST', token: adminToken, body: prescriptionPayload }),
      403, 'ADMIN tidak dapat meresepkan obat');
    expectStatus(await api('/pha/prescriptions', {
      method: 'POST', token: doctorToken, body: { ...prescriptionPayload, patientId: firstAdditional.id },
    }), 400, 'identitas pasien tambahan yang tidak cocok ditolak; pasien diturunkan dari encounter');
    const prescription = expectStatus(
      await api('/pha/prescriptions', { method: 'POST', token: doctorToken, body: prescriptionPayload }),
      201,
      'dokter pemilik harus tetap dapat membuat resep',
    );
    assert.equal(prescription.prescriberId, doctor.id, 'resep pemilik harus mencatat dokter yang benar sebagai prescriber');
    assert.equal(await prisma.phaPrescription.count({ where: { encounterId } }), 1);

    const reread = expectStatus(
      await api(`/cln/encounters/by-registration/${visit.id}`, { token: doctorToken }),
      200,
      'encounter harus dapat dibaca kembali melalui relasi registrasi',
    );
    assert.equal(reread.registration.patient.id, patient.id);
    const doctorPatient = expectStatus(await api(`/pat/patients/${patient.id}`, { token: doctorToken }), 200,
      'dokter yang merawat dapat membaca ringkasan klinis pasien');
    assert.deepEqual(doctorPatient.identities, []);
    assert.equal(doctorPatient.allergiesNote, patient.allergiesNote);
    assert.equal(doctorPatient.addressLine, null);
    expectStatus(await api(`/cln/encounters/by-registration/${visit.id}`, { token: otherDoctorToken }), 404,
      'dokter tanpa hubungan tidak dapat membaca encounter');
    const unrelatedList = expectStatus(await api('/cln/encounters', { token: otherDoctorToken }), 200, 'koleksi klinis terfilter');
    assert.ok(!unrelatedList.some((item: any) => item.id === encounterId));
    assert.equal(reread.registration.patient.allergiesNote, patient.allergiesNote);
    assert.equal(reread.vitalSigns.length, 4);
    assert.equal(reread.subjective, 'Keluhan sintetis yang dinilai dokter');
    assert.equal(reread.diagnoses[0].icd10Code, 'J06.9');
    assert.deepEqual(reread.obstetricAssessment, { ...savedAssessment, fetalHeartRateBpm: 146 });

    for (const [roleName, token] of [
      ['REGISTRATION', registrationToken],
      ['PHARMACY', pharmacyToken],
      ['CASHIER', cashierToken],
    ] as const) {
      expectStatus(
        await api(`/cln/encounters/by-registration/${visit.id}`, { token }),
        403,
        `${roleName} tidak boleh membaca isi encounter klinis`,
      );
      expectStatus(
        await api(`/cln/patients/${patient.id}/history`, { token }),
        403,
        `${roleName} tidak boleh membaca riwayat klinis pasien`,
      );
    }
    expectStatus(
      await api('/cln/encounters', { token: cashierToken }),
      403,
      'CASHIER tidak boleh membaca daftar encounter klinis',
    );
    expectStatus(
      await api('/cln/encounters', { token: pharmacyToken }),
      403,
      'PHARMACY tidak boleh membaca daftar encounter klinis',
    );

    expectStatus(
      await api(`/cln/encounters/${encounterId}/sign`, { method: 'POST', token: otherDoctorToken }),
      403,
      'dokter lain tidak boleh menandatangani encounter milik dokter pertama',
    );
    expectStatus(
      await api(`/cln/encounters/${encounterId}/sign`, { method: 'POST', token: adminToken }),
      403,
      'ADMIN tidak boleh melakukan Final Sign karena bukan role klinis DOCTOR',
    );
    const encounterAfterRejectedSign = await prisma.clnEncounter.findUniqueOrThrow({
      where: { id: encounterId },
      include: { registration: { include: { queue: true } } },
    });
    assert.equal(encounterAfterRejectedSign.status, 'IN_PROGRESS', 'encounter tetap aktif setelah percobaan sign ditolak');
    assert.equal(encounterAfterRejectedSign.signedBy, null, 'signedBy tidak boleh terisi setelah percobaan sign ditolak');
    assert.equal(encounterAfterRejectedSign.registration.status, 'IN_PROGRESS', 'registrasi tetap berjalan setelah percobaan sign ditolak');
    assert.equal(encounterAfterRejectedSign.registration.queue?.status, 'IN_SERVICE', 'antrean tidak boleh selesai setelah percobaan sign ditolak');

    expectStatus(await api(`/cln/encounters/${encounterId}/sign`, {
      method: 'POST', token: doctorToken,
    }), 409, 'final sign memerlukan versi catatan yang telah ditinjau');
    const staleVersion = new Date(new Date(reread.updatedAt).getTime() - 1000).toISOString();
    expectStatus(await api('/cln/encounters', {
      method: 'POST', token: doctorToken, headers: { 'If-Match': staleVersion },
      body: { registrationId: visit.id, subjective: 'Stale synthetic draft' },
    }), 409, 'versi SOAP lama tidak dapat menimpa catatan');
    expectStatus(await api(`/reg/queues/${visit.queue.id}/status`, {
      method: 'PATCH', token: registrationToken, body: { status: 'DONE' },
    }), 200, 'antrean dapat selesai secara independen');
    assert.equal((await prisma.clnEncounter.findUniqueOrThrow({ where: { id: encounterId } })).status, 'IN_PROGRESS');
    assert.equal((await prisma.regRegistration.findUniqueOrThrow({ where: { id: visit.id } })).status, 'IN_PROGRESS');
    expectStatus(await api(`/reg/registrations/${visit.id}/complete`, {
      method: 'PATCH', token: registrationToken,
    }), 409, 'registrasi belum dapat ditutup sebelum final sign');
    const attempts = await Promise.all([1, 2].map(() => api(`/cln/encounters/${encounterId}/sign`, {
      method: 'POST', token: doctorToken, headers: { 'If-Match': reread.updatedAt },
    })));
    assert.deepEqual(attempts.map(result => result.status).sort(), [201, 409]);
    const signed = attempts.find(result => result.status === 201)!.body;
    assert.equal(signed.status, 'SIGNED');
    assert.equal(signed.signedBy, doctor.id);
    assert.equal(signed.registration.status, 'IN_PROGRESS');
    assert.equal(signed.registration.queue.status, 'DONE');
    const closeAttempts = await Promise.all([
      api(`/reg/registrations/${visit.id}/complete`, { method: 'PATCH', token: registrationToken }),
      api(`/reg/registrations/${visit.id}/cancel`, {
        method: 'PATCH', token: registrationToken, body: { cancelReason: 'Synthetic cancellation attempt' },
      }),
    ]);
    assert.deepEqual(closeAttempts.map(result => result.status), [200, 409]);

    expectStatus(
      await api('/cln/encounters', {
        method: 'POST',
        token: doctorToken,
        body: { registrationId: visit.id, obstetricAssessment: { ultrasoundFindings: 'Perubahan pasca-sign' } },
      }),
      409,
      'rekam medis SIGNED harus terkunci dari perubahan langsung',
    );

    for (const token of [adminToken, otherDoctorToken]) {
      expectStatus(
        await api(`/cln/encounters/${encounterId}/addendums`, {
          method: 'POST', token,
          body: { reason: 'Koreksi sintetis', addendumNote: 'Uji batas akses addendum.' },
        }),
        403,
        'penulisan addendum hanya diizinkan bagi dokter penanggung jawab',
      );
    }
    assert.equal(await prisma.clnAddendum.count({ where: { encounterId } }), 0);

    const amended = expectStatus(
      await api(`/cln/encounters/${encounterId}/addendums`, {
        method: 'POST',
        token: doctorToken,
        body: {
          reason: 'Koreksi dummy untuk pengujian append-only',
          addendumNote: 'Catatan tambahan sintetis; tidak mewakili tindakan klinis nyata.',
        },
      }),
      201,
      'koreksi setelah sign harus dicatat melalui addendum',
    );
    assert.equal(amended.status, 'AMENDED');
    assert.equal(amended.addendums.length, 1);
    assert.deepEqual(amended.obstetricAssessment, reread.obstetricAssessment);

    const assignedVisit = expectStatus(
      await api('/reg/registrations', {
        method: 'POST',
        token: registrationToken,
        body: {
          patientId: patient.id,
          polyclinicId: clinic.id,
          practitionerId: otherDoctor.id,
          registrationDate,
          visitType: 'FOLLOW_UP',
          payerType: 'SELF_PAY',
        },
      }),
      201,
      'petugas dapat membuat registrasi dengan dokter penanggung jawab',
    );
    registrationIds.push(assignedVisit.id);

    const assignedEncounter = expectStatus(
      await api('/cln/encounters', {
        method: 'POST',
        token: otherDoctorToken,
        body: { registrationId: assignedVisit.id, vitalSign: { heartRate: 83 } },
      }),
      201,
      'Dokter yang ditugaskan dapat membuka encounter pada registrasi yang telah ditugaskan',
    );
    assert.equal(assignedEncounter.practitioner.id, otherDoctor.id);
    assert.equal(assignedEncounter.createdBy, otherDoctor.id);
    assert.equal(assignedEncounter.updatedBy, otherDoctor.id);

    const history = expectStatus(
      await api(`/cln/patients/${patient.id}/history`, { token: otherDoctorToken }),
      200,
      'riwayat klinis pasien harus menautkan encounter lintas kunjungan',
    );
    assert.ok(history.some((item: any) => item.id === encounterId));

    const invoice = expectStatus(
      await api('/bil/invoices/generate', {
        method: 'POST', token: cashierToken,
        body: { registrationId: visit.id, registrationFee: 100 },
      }),
      201,
      'kasir dapat menerbitkan invoice untuk uji kontrak pembayaran',
    );
    expectStatus(
      await api(`/bil/invoices/${invoice.id}/payments`, {
        method: 'POST', token: cashierToken, body: { paymentMethod: 'CASH', amount: 25 },
      }),
      400,
      'API pembayaran mewajibkan idempotency key',
    );
    assert.equal(await prisma.bilPayment.count({ where: { invoiceId: invoice.id } }), 0);

    const session = expectStatus(await api('/reg/clinic-sessions', {
      method: 'POST', token: registrationToken,
      body: { polyclinicId: clinic.id, practitionerId: doctor.id, sessionDate: registrationDate,
        startsAt: '07:00', endsAt: '11:00', capacity: 2 },
    }), 201, 'sesi poli untuk dua jalur masuk');
    clinicSessionIds.push(session.id);

    const updateTicket = (id: string, token: string, status: string) =>
      api('/reg/service-queues/tickets/' + id, { method: 'PATCH', token, body: { status } });
    const admission = expectStatus(await api('/reg/service-queues/admission', {
      method: 'POST', token: registrationToken, body: { requestId: randomUUID(), service: 'ADM_UMUM' },
    }), 201, 'tiket loket umum');
    admissionTicketIds.push(admission.id);
    expectStatus(await updateTicket(admission.id, registrationToken, 'CALLED'), 200, 'panggilan loket');
    expectStatus(await updateTicket(admission.id, registrationToken, 'IN_SERVICE'), 200, 'layanan loket');

    const makePatient = async (payer: string) => {
      const person = expectStatus(await api('/pat/patients', {
        method: 'POST', token: registrationToken,
        body: { fullName: 'Dummy Queue ' + payer + ' ' + suffix, gender: 'UNKNOWN', birthDate: '2000-01-01' },
      }), 201, 'pasien sintetis untuk alur antrean');
      patientIds.push(person.id);
      return person;
    };
    const generalPatient = await makePatient('UMUM');
    const general = expectStatus(await register(registrationToken, {
      ...registrationPayload, patientId: generalPatient.id, clinicSessionId: session.id,
      admissionTicketId: admission.id, identityVerified: true,
    }), 201, 'pasien umum dari loket ke poli');
    registrationIds.push(general.id);
    assert.equal((await prisma.regServiceTicket.findUniqueOrThrow({ where: { id: admission.id } })).status, 'DONE');

    const bpjsPatient = await makePatient('BPJS');
    const bookingCode = 'JKN-' + suffix;
    const booking = expectStatus(await api('/reg/appointments', {
      method: 'POST', token: registrationToken,
      body: { patientId: bpjsPatient.id, polyclinicId: clinic.id, scheduledDate: registrationDate,
        clinicSessionId: session.id, bookingSource: 'MOBILE_JKN', externalBookingCode: bookingCode, payerType: 'BPJS' },
    }), 201, 'booking Mobile JKN sintetis');
    appointmentIds.push(booking.id);
    const checkIn = () => api('/reg/bookings/check-in', { method: 'POST', token: registrationToken, body: { bookingCode } });
    const bpjs = expectStatus(await checkIn(), 201, 'check-in booking BPJS');
    registrationIds.push(bpjs.id);
    assert.equal(expectStatus(await checkIn(), 201, 'check-in ulang menggunakan antrean yang sama').queue.id, bpjs.queue.id);

    const updateClinicQueue = (id: string, token: string, status: string) =>
      api('/reg/queues/' + id + '/status', { method: 'PATCH', token, body: { status } });
    expectStatus(await updateClinicQueue(bpjs.queue.id, nurseToken, 'CALLED'), 409, 'BPJS menunggu SEP sebelum dipanggil');
    const sep = expectStatus(await api('/int-bpjs/seps', {
      method: 'POST', token: registrationToken,
      body: { registrationId: bpjs.id, noKartu: '0000000000123', poliTujuan: clinic.code },
    }), 201, 'SEP simulasi untuk kunjungan sintetis');
    assert.equal(sep.status, 'ACTIVE');

    const readiness = expectStatus(await api('/integrations/readiness', { token: adminToken }), 200, 'status konfigurasi bridging');
    assert.equal(readiness.verification, 'CONFIGURATION_ONLY');
    assert.equal(readiness.workerEnabled, false);
    assert.equal(readiness.bpjs.mode, 'SANDBOX_MOCK');
    assert.equal(readiness.satusehat.environment, 'OFF');

    const taskTimestamp = Date.now();
    const sendBpjsTask = async (taskId: number) => expectStatus(await api('/int-bpjs/antrean/task', {
      method: 'POST', token: registrationToken,
      body: { registrationId: bpjs.id, taskId, timestampMs: taskTimestamp + taskId },
    }), 201, 'Task ID BPJS simulasi ' + taskId);
    const firstTask = await sendBpjsTask(1);
    const secondTask = await sendBpjsTask(2);
    assert.equal(firstTask.kodeBooking, bookingCode);
    assert.equal(firstTask.syncStatus, 'MOCK_ONLY');
    assert.notEqual(firstTask.id, secondTask.id);
    assert.equal(secondTask.kodeBooking, bookingCode);
    assert.equal((await sendBpjsTask(2)).id, secondTask.id, 'pengiriman ulang memakai Task ID yang sama');


    let paidInvoiceNumber = '';
    for (const [visit, lane] of [[general, 'NON_COMPOUND'], [bpjs, 'COMPOUND']]) {
      const step = async (token: string, status: string) =>
        expectStatus(await updateClinicQueue(visit.queue.id, token, status), 200, 'tahap antrean poli ' + status);
      await step(nurseToken, 'CALLED');
      await step(nurseToken, 'IN_SERVICE');
      expectStatus(await api('/cln/encounters', {
        method: 'POST', token: nurseToken, body: { registrationId: visit.id, vitalSign: { heartRate: 80 } },
      }), 201, 'perawat mencatat tanda vital');
      const handedOff = await step(nurseToken, 'DONE');
      assert.equal(handedOff.stage, 'DOCTOR');
      assert.equal(handedOff.status, 'WAITING');
      await step(doctorToken, 'CALLED');
      await step(doctorToken, 'IN_SERVICE');

      const record = expectStatus(await api('/cln/encounters', {
        method: 'POST', token: doctorToken, body: { registrationId: visit.id, subjective: 'Dummy flow',
          diagnoses: [{ icd10Code: 'J06.9', icd10Name: 'Dummy diagnosis', diagnosisType: 'PRIMARY' }] },
      }), 201, 'dokter mencatat SOAP dan diagnosis');
      const rx = expectStatus(await api('/pha/prescriptions', {
        method: 'POST', token: doctorToken, body: { encounterId: record.id,
          items: [{ medicineId: medicine.id, quantity: 1, dosageSigna: 'Dummy only' }] },
      }), 201, 'dokter membuat e-resep');
      const rxList = expectStatus(await api('/pha/prescriptions?visitId=' + visit.id, { token: pharmacyToken }),
        200, 'pencarian resep dari barcode kunjungan');
      assert.ok(rxList.some((entry: { id: string }) => entry.id === rx.id));

      const signed = expectStatus(await api('/cln/encounters/' + record.id + '/sign', {
        method: 'POST', token: doctorToken, headers: { 'If-Match': record.updatedAt },
      }), 201, 'final sign mengunci RME');
      assert.equal(signed.status, 'SIGNED');
      const pharmacyTickets = expectStatus(await api('/reg/service-queues/PHARMACY', { token: pharmacyToken }), 200, 'antrean farmasi');
      const pharmacyTicket = pharmacyTickets.find((ticket: { prescriptionId: string }) => ticket.prescriptionId === rx.id);
      assert.ok(pharmacyTicket);
      expectStatus(await api('/pha/prescriptions/' + rx.id + '/verify', {
        method: 'POST', token: pharmacyToken,
      }), 201, 'farmasi dapat menyiapkan obat');
      expectStatus(await api('/reg/service-queues/tickets/' + pharmacyTicket.id + '/pharmacy-lane', {
        method: 'PATCH', token: pharmacyToken, body: { lane },
      }), 200, 'farmasi menentukan jalur ' + lane);
      const cashierTickets = expectStatus(await api('/reg/service-queues/CASHIER', { token: cashierToken }), 200, 'antrean kasir');
      const cashierTicket = cashierTickets.find((ticket: { registrationId: string }) => ticket.registrationId === visit.id);

      if (visit.id === general.id) {
        assert.ok(cashierTicket);
        expectStatus(await updateTicket(pharmacyTicket.id, pharmacyToken, 'CALLED'), 409, 'farmasi menunggu pembayaran pasien umum');
        expectStatus(await updateTicket(cashierTicket.id, cashierToken, 'CALLED'), 200, 'panggilan kasir');
        expectStatus(await updateTicket(cashierTicket.id, cashierToken, 'IN_SERVICE'), 200, 'layanan kasir');
        const invoice = expectStatus(await api('/bil/invoices/generate', {
          method: 'POST', token: cashierToken, body: { registrationId: visit.id, registrationFee: 100 },
        }), 201, 'tagihan pasien umum mencakup obat');
        expectStatus(await api('/bil/invoices/' + invoice.id + '/payments', {
          method: 'POST', token: cashierToken,
          body: { paymentMethod: 'CASH', idempotencyKey: randomUUID(), amount: Number(invoice.totalAmount) },
        }), 201, 'pelunasan kasir');
        paidInvoiceNumber = invoice.invoiceNumber;
        assert.equal((await prisma.bilInvoice.findUniqueOrThrow({ where: { id: invoice.id } })).status, 'PAID');
      } else {
        assert.equal(cashierTicket, undefined, 'pasien BPJS langsung ke farmasi');
        assert.equal(await prisma.bilInvoice.count({ where: { registrationId: visit.id } }), 0);
      }

      expectStatus(await updateTicket(pharmacyTicket.id, pharmacyToken, 'CALLED'), 200, 'panggilan farmasi');
      expectStatus(await updateTicket(pharmacyTicket.id, pharmacyToken, 'IN_SERVICE'), 200, 'layanan farmasi');
      const dispensed = expectStatus(await api('/pha/prescriptions/' + rx.id + '/dispense', {
        method: 'POST', token: pharmacyToken,
      }), 201, 'farmasi menyerahkan obat');
      assert.equal(dispensed.status, 'DISPENSED');
      assert.equal((await prisma.regServiceTicket.findUniqueOrThrow({ where: { id: pharmacyTicket.id } })).status, 'DONE');
    }

    const financePath = '/finance/exports/csv?from=' + registrationDate + '&to=' + registrationDate;
    const download = async (scope: string, token: string) => {
      const response = await fetch(baseUrl + financePath + '&scope=' + scope, { headers: { Authorization: 'Bearer ' + token } });
      assert.equal(response.status, 200);
      assert.match(response.headers.get('content-type') ?? '', /application\/zip/);
      const archive = unzipSync(new Uint8Array(await response.arrayBuffer()));
      return Object.fromEntries(Object.entries(archive).map(([name, content]) => [name, strFromU8(content)]));
    };
    expectStatus(await api(financePath + '&scope=SYNTHETIC', { token: cashierToken }), 403, 'ekspor Finance terbatas untuk ADMIN');
    const finance = await download('SYNTHETIC', adminToken);
    const repeatedFinance = await download('SYNTHETIC', adminToken);
    assert.deepEqual(Object.keys(finance).sort(), ['control.csv', 'invoice_lines.csv', 'invoices.csv', 'payments.csv', 'stock.csv']);
    for (const dataset of ['invoices.csv', 'invoice_lines.csv', 'payments.csv', 'stock.csv']) {
      assert.equal(finance[dataset], repeatedFinance[dataset], 'ekspor ulang mempertahankan ID dan isi transaksi');
    }
    for (const dataset of ['invoices.csv', 'invoice_lines.csv', 'payments.csv']) {
      assert.ok(finance[dataset].includes(paidInvoiceNumber));
    }
    assert.ok(finance['stock.csv'].includes('OUT_DISPENSE'));
    assert.ok(!Object.values(finance).some((csv) => csv.includes(generalPatient.fullName) || csv.includes(bpjsPatient.fullName)));
    assert.ok(!(await download('OPERATIONAL', adminToken))['payments.csv'].includes(paidInvoiceNumber));
    console.log('PASS: alur walk-in umum dan booking BPJS → poli → kasir sesuai penjamin → farmasi serta ZIP Finance sintetis.');

    const auditLogs = expectStatus(
      await api('/core/audit-logs?limit=200', { token: adminToken }),
      200,
      'ADMIN harus dapat meninjau audit lintas modul',
    );
    const relevantAuditLogs = auditLogs.filter((entry: any) =>
      [clinicUnitId, patient.id, visit.id, encounterId].includes(entry.entityId),
    );
    const auditedModules = new Set(relevantAuditLogs.map((entry: any) => entry.moduleCode));
    for (const moduleCode of ['CORE', 'PAT', 'REG', 'CLN']) {
      assert.ok(auditedModules.has(moduleCode), `audit ${moduleCode} harus mencatat tindakan uji yang relevan`);
    }
    assert.ok(
      !JSON.stringify(relevantAuditLogs).includes(dummyIdentity),
      'audit yang relevan tidak boleh menyimpan nomor identitas mentah',
    );

    const otherUnit = await prisma.coreClinicUnit.create({ data: {
      code: 'POLI-ABAC-' + suffix, name: 'Dummy second unit ' + suffix, unitType: 'POLYCLINIC',
    } });
    otherUnitId = otherUnit.id;
    const scopedPatient = await makePatient('ABAC-IN');
    const unrelatedPatient = await makePatient('ABAC-OTHER-DOCTOR');
    const outsidePatient = await makePatient('ABAC-OTHER-UNIT');
    const unassignedPatient = await makePatient('ABAC-NO-DOCTOR');
    const createScopedVisit = async (patientId: string, polyclinicId: string, practitionerId?: string) => {
      const scopedVisit = expectStatus(await register(adminToken, {
        ...registrationPayload, patientId, polyclinicId, practitionerId,
      }), 201, 'registrasi sintetis untuk uji cakupan');
      registrationIds.push(scopedVisit.id);
      return scopedVisit;
    };
    const mine = await createScopedVisit(scopedPatient.id, clinic.id, doctor.id);
    const unrelated = await createScopedVisit(unrelatedPatient.id, clinic.id, otherDoctor.id);
    const outside = await createScopedVisit(outsidePatient.id, otherUnit.id, doctor.id);
    const unassigned = await createScopedVisit(unassignedPatient.id, clinic.id);
    process.env.OUTPATIENT_ABAC_MODE = 'ENFORCE';

    const startsAt = new Date(Date.now() - 2 * DAY_MS).toISOString();
    const assignmentPayload = (userId: string, unitId: string, endsAt?: string) => ({ userId, unitId, startsAt, endsAt });
    const grant = async (userId: string, unitId: string, endsAt?: string) => expectStatus(await api('/core/unit-assignments', {
      method: 'POST', token: adminToken, body: assignmentPayload(userId, unitId, endsAt),
    }), 201, 'ADMIN mengelola penugasan unit');

    expectStatus(await api('/core/unit-assignments', { method: 'POST', token: nurseToken,
      body: assignmentPayload(nurse.id, otherUnit.id),
    }), 403, 'perawat tidak dapat menambah grant sendiri');
    const nurseGrant = await grant(nurse.id, clinic.id);
    assert.equal((await grant(nurse.id, clinic.id)).id, nurseGrant.id);
    assert.equal(nurseGrant.roleCode, 'NURSE');
    await grant(nurse.id, otherUnit.id, new Date(Date.now() - DAY_MS).toISOString());
    await grant(doctor.id, clinic.id);
    await grant(registrationUser.id, clinic.id);

    async function visibleIds(path: string, token: string) {
      const result = expectStatus(await api(path, { token }), 200, 'membaca daftar dengan cakupan petugas');
      return result.map((row: { id: string }) => row.id);
    }
    assert.deepEqual(await visibleIds('/core/units', nurseToken), [clinic.id]);
    assert.deepEqual(await visibleIds('/core/units', otherDoctorToken), []);
    const unitVisits = await visibleIds('/reg/registrations?date=' + registrationDate, registrationToken);
    assert.ok(unitVisits.includes(mine.id));
    assert.ok(!unitVisits.includes(outside.id));
    assert.deepEqual(await visibleIds('/reg/queues?date=' + registrationDate + '&polyclinicId=' + otherUnit.id, nurseToken), []);

    const doctorQueues = await visibleIds('/reg/queues?date=' + registrationDate, doctorToken);
    assert.ok(doctorQueues.includes(mine.queue.id));
    for (const disallowed of [unrelated, outside, unassigned]) assert.ok(!doctorQueues.includes(disallowed.queue.id));
    expectStatus(await updateClinicQueue(outside.queue.id, nurseToken, 'CALLED'), 403, 'triase lintas poli ditolak');
    expectStatus(await updateClinicQueue(unrelated.queue.id, doctorToken, 'CALLED'), 403, 'dokter tidak menangani antrean rekan');
    expectStatus(await register(registrationToken, {
      ...registrationPayload, patientId: scopedPatient.id, polyclinicId: otherUnit.id,
    }), 403, 'pendaftaran hanya dapat membuat kunjungan di poli penugasan');

    function saveNote(token: string, id: string, data: object) {
      return api('/cln/encounters', { method: 'POST', token, body: { registrationId: id, ...data } });
    }
    expectStatus(await saveNote(nurseToken, outside.id, { vitalSign: { heartRate: 80 } }), 403, 'penulisan RME lintas unit ditolak');
    expectStatus(await saveNote(doctorToken, unassigned.id, { subjective: 'Dummy encounter without doctor' }),
      403, 'dokter tidak dapat mengambil sendiri encounter tanpa penugasan');
    expectStatus(await saveNote(nurseToken, mine.id, { vitalSign: { heartRate: 80 } }), 201, 'perawat mencatat TTV pada poli penugasan');
    const note = expectStatus(await saveNote(doctorToken, mine.id, { subjective: 'Scoped synthetic SOAP' }),
      201, 'dokter pemilik dengan penugasan unit mencatat SOAP');
    const summaryPath = '/cln/patients/' + scopedPatient.id + '/registrations/' + mine.id + '/summary';
    const clinicalSummary = expectStatus(await api(summaryPath, { token: doctorToken }), 200, 'ringkasan klinis dokter pemilik');
    assert.equal(clinicalSummary.patient.id, scopedPatient.id);
    assert.equal(clinicalSummary.registration.id, mine.id);
    assert.equal(clinicalSummary.encounter.id, note.id);
    assert.equal('identities' in clinicalSummary.patient, false);
    assert.equal('ihsPatientId' in clinicalSummary.patient, false);
    const nurseSummary = expectStatus(await api(summaryPath, { token: nurseToken }), 200, 'ringkasan triase');
    assert.equal(nurseSummary.patient.maskedNik, null);
    assert.equal(nurseSummary.patient.maskedIhs, null);
    expectStatus(await api(summaryPath, { token: otherDoctorToken }), 404, 'ringkasan dokter lain ditolak');
    expectStatus(await api(summaryPath, { token: registrationToken }), 403, 'ringkasan role pendaftaran ditolak');
    expectStatus(await api('/cln/patients/' + randomUUID() + '/registrations/' + mine.id + '/summary', { token: doctorToken }), 404, 'ringkasan pasangan pasien registrasi salah ditolak');
    const nurseView = expectStatus(await api('/cln/encounters/by-registration/' + mine.id, { token: nurseToken }),
      200, 'perawat membaca proyeksi triase');
    assert.equal(nurseView.subjective, null);
    assert.ok(nurseView.vitalSigns.length);
    const rx = expectStatus(await api('/pha/prescriptions', { method: 'POST', token: doctorToken, body: {
      encounterId: note.id, items: [{ medicineId: medicine.id, quantity: 1, dosageSigna: 'Dummy scoped Rx' }],
    } }), 201, 'dokter yang menangani pasien dapat menerbitkan resep');
    expectStatus(await api('/pha/prescriptions/' + rx.id, { token: otherDoctorToken }), 404, 'dokter lain tidak dapat membaca resep');
    assert.ok((await visibleIds('/pha/prescriptions', doctorToken)).includes(rx.id));

    await api('/core/unit-assignments/' + nurseGrant.id + '/revoke', { method: 'PATCH', token: adminToken })
      .then((result) => expectStatus(result, 204, 'ADMIN mencabut penugasan'));
    assert.deepEqual(await visibleIds('/core/units', nurseToken), []);
    expectStatus(await api(summaryPath, { token: nurseToken }), 404, 'ringkasan setelah penugasan dicabut ditolak');
    expectStatus(await api('/cln/encounters/by-registration/' + mine.id, { token: nurseToken }), 404,
      'pencabutan berlaku untuk sesi yang sedang berjalan');
    expectStatus(await saveNote(nurseToken, mine.id, { vitalSign: { heartRate: 84 } }), 403, 'penugasan yang dicabut menolak tulis');
    if (process.env.CTX_REGRESSION_GATE === '1') {
      const read = async () => expectStatus(await api('/cln/encounters/by-registration/' + mine.id, { token: doctorToken }), 200, 'CTX read');
      const rows = async () => ({
        diagnoses: await prisma.clnDiagnosis.findMany({ where: { encounterId: note.id }, orderBy: { id: 'asc' } }),
        procedures: await prisma.clnProcedure.findMany({ where: { encounterId: note.id }, orderBy: { id: 'asc' } }),
      });
      expectStatus(await saveNote(doctorToken, mine.id, {
        diagnoses: [
          { icd10Code: 'Z00.0', icd10Name: 'Synthetic primary', diagnosisType: 'PRIMARY', clinicalNote: 'Preserve A' },
          { icd10Code: 'Z71.9', icd10Name: 'Synthetic secondary', diagnosisType: 'SECONDARY', clinicalNote: 'Preserve B' },
        ],
        procedures: [
          { icd9cmCode: '89.03', procedureName: 'Synthetic procedure A', quantity: 1, unitPrice: 0, clinicalNote: 'Preserve C' },
          { icd9cmCode: '89.01', procedureName: 'Synthetic procedure B', quantity: 2, unitPrice: 0, clinicalNote: 'Preserve D' },
        ],
      }), 201, 'CTX seed multiple clinical rows');
      const before = await rows();
      const beforeApi = await read();
      expectStatus(await saveNote(doctorToken, mine.id, { subjective: 'CTX SOAP only synthetic update' }), 201, 'CTX partial update');
      const afterApi = await read();
      assert.deepEqual(afterApi.diagnoses, beforeApi.diagnoses, 'CTX-T12 API diagnosis metadata preserved');
      assert.deepEqual(afterApi.procedures, beforeApi.procedures, 'CTX-T13 API procedure metadata preserved');
      assert.deepEqual(await rows(), before, 'CTX-T12/T13 physical rows unchanged including IDs, timestamps and nullable metadata');
      assert.equal(afterApi.subjective, 'CTX SOAP only synthetic update');
      console.log('PASS CTX-T12/T13: partial SOAP API + database row preservation');

      const deniedBefore = await prisma.clnEncounter.findUniqueOrThrow({ where: { id: note.id }, include: { vitalSigns: true } });
      expectStatus(await saveNote(nurseToken, mine.id, { vitalSign: { heartRate: 85 } }), 403, 'CTX-T11 revoked unit write denied');
      assert.deepEqual(await prisma.clnEncounter.findUniqueOrThrow({ where: { id: note.id }, include: { vitalSigns: true } }), deniedBefore);
      console.log('PASS CTX-T11: actual unit revocation blocks writes without mutation');

      const countBefore = await prisma.clnVitalSign.count({ where: { encounterId: note.id } });
      const key = randomUUID();
      const body = { registrationId: mine.id, vitalSign: { heartRate: 86 } };
      const first = await api('/cln/encounters', { method: 'POST', token: doctorToken, headers: { 'Idempotency-Key': key }, body });
      assert.ok([200, 201].includes(first.status), 'CTX-T15 initial TTV request accepted');
      const replay = await api('/cln/encounters', { method: 'POST', token: doctorToken, headers: { 'Idempotency-Key': key }, body });
      assert.ok([200, 201].includes(replay.status), 'CTX-T15 replay returns success');
      const countAfter = await prisma.clnVitalSign.count({ where: { encounterId: note.id } });
      assert.equal(countAfter - countBefore, 1, 'CTX-T15 same idempotency key must not create a second TTV row');
      console.log('PASS CTX-T15: persistent replay protection');
      const parallelKey=randomUUID();
      const oldVersion=(await read()).updatedAt;
      const parallelBody={registrationId:mine.id,vitalSign:{heartRate:87}};
      const initialCount=await prisma.clnVitalSign.count({where:{encounterId:note.id}});
      const request=(body:object,token=doctorToken,key:string=parallelKey)=>api('/cln/encounters',{method:'POST',token,headers:{'Idempotency-Key':key,'If-Match':oldVersion},body});
      const parallel=await Promise.all(Array.from({length:5},()=>request(parallelBody)));
      for(const response of parallel)assert.equal(response.status,201,'IDEM-03 parallel replay status');
      const inserted=await prisma.clnVitalSign.findMany({where:{encounterId:note.id,heartRate:87}});
      assert.equal(inserted.length,1);
      assert.equal(await prisma.clnVitalSign.count({where:{encounterId:note.id}}),initialCount+1);
      for(const response of parallel)assert.ok(response.body.vitalSigns.some((v:any)=>v.id===inserted[0].id));
      const mismatch=await request({...parallelBody,vitalSign:{heartRate:88}});
      assert.equal(mismatch.status,422);
      assert.equal(mismatch.body.code,'IDEMPOTENCY_PAYLOAD_MISMATCH');
      assert.equal((await request(parallelBody,nurseToken)).status,403);
      assert.equal((await request(parallelBody,doctorToken,'invalid-key')).status,400);
      assert.equal((await request({...parallelBody,registrationId:outside.id})).status,403);
      assert.equal((await request(parallelBody)).status,201);
      assert.equal(await prisma.clnVitalSign.count({where:{encounterId:note.id}}),initialCount+1);
      assert.equal(await prisma.clnSaveReceipt.count({where:{key:parallelKey}}),1);
      console.log('PASS IDEM-03/04/09/10/11: parallel, mismatch, revoked actor, stale version and malformed key');
    }
    const assignmentAudit = await prisma.coreAuditLog.findMany({ where: { entityId: nurseGrant.id } });
    assert.deepEqual(assignmentAudit.map(({ action }) => action).sort(), ['UNIT_ASSIGNMENT_GRANT', 'UNIT_ASSIGNMENT_REVOKE']);
    console.log('PASS: RBAC + ABAC unit dan hubungan perawatan, grant kedaluwarsa dan dicabut, proyeksi perawat, dan resep.');

    console.log(
      'PASS: CORE CORS, proxy, login lockout, rotasi sesi, logout, dan master unit → PAT pasien dan masking identitas → REG registrasi/antrean serentak → CLN TTV/SOAP/diagnosis/sign/addendum; seluruh fixture sintetis.',
    );
  } finally {
    try {
      if (app) await app.close();
    } finally {
      if (connected) {
        try {
          if (!browserTarget(parsedDatabaseUrl) && !(process.env.EMR_DISPOSABLE_TEST === '1' && new URL(process.env.DATABASE_URL!).pathname === '/sim_klinik_emr_regression_test')) await cleanup();
        } finally {
          await prisma.$disconnect();
        }
      }
    }
  }
}

run().catch((error) => {
  console.error('FAIL: integration test CORE/PAT/REG/CLN', error);
  process.exitCode = 1;
});
