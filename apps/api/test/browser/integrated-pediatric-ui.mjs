import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { requireIntegratedUrl, verifyIntegratedTarget, verifyIntegratedFixtures } from './integrated-target.mjs';

const require = createRequire(import.meta.url);
const { PrismaClient } = require('@prisma/client');
const { chromium, expect } = require('../../../web/node_modules/@playwright/test');
const prisma = new PrismaClient({ datasourceUrl: requireIntegratedUrl() });
const username = 'pediatric-doctor@integrated-uat.example.invalid';
const api = 'http://localhost:4000/api/v1';
const ui = 'http://localhost:3000';
const date = new Date(new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta' }).format(new Date()) + 'T00:00:00Z');
const daysAgo = days => new Date(date.getTime() - days * 86400000);
const tag = randomUUID().slice(0, 8);
const historical = { weightKg: 12.25, heightCm: 91.5, headCircumferenceCm: 48.2, midUpperArmCircumferenceCm: 14.2 };
const current = { weightKg: 13.5, heightCm: 95, headCircumferenceCm: 49.1, midUpperArmCircumferenceCm: 15.3 };
const labels = { weightKg: 'BB (kg)', heightCm: 'PB/TB (cm)', headCircumferenceCm: 'LK (cm)', midUpperArmCircumferenceCm: 'LILA (cm)' };
const unitFor = key => key === 'weightKg' ? 'kg' : 'cm';
const pathFor = (patientId, regId) => '/cln/patients/' + patientId + '/registrations/' + regId + '/specialty-context';
let browser;
let stage = 'target verification';
const pass = (code, text) => console.log('PASS ' + code + ' ' + text);

async function seed(actor, assignment, preparedPatient) {
  return prisma.$transaction(async tx => {
    await verifyIntegratedFixtures(tx);
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'pediatric-uat:' + assignment.unitId}))::text`;
    const patient = await tx.patPatient.create({ data: {
      mrn: 'PED-' + tag, fullName: 'Synthetic Pediatric Browser ' + tag,
      birthDate: new Date('2022-12-01T00:00:00Z'), gender: 'MALE', isDummy: true,
    } });
    const max = await tx.regQueue.aggregate({ where: { polyclinicId: assignment.unitId, queueDate: date }, _max: { queueNumber: true } });
    let queue = max._max.queueNumber ?? 0;
    async function visit(subject, suffix, when, active) {
      const number = 'PED-' + tag + '-' + suffix;
      const registration = await tx.regRegistration.create({ data: {
        registrationNumber: number, patientId: subject.id, polyclinicId: assignment.unitId,
        practitionerId: actor.id, registrationDate: when, isDummy: true, status: 'IN_PROGRESS',
        ...(active ? { queue: { create: { polyclinicId: assignment.unitId, queueDate: when,
          queueNumber: ++queue, displayNumber: number, status: 'IN_SERVICE' } } } : {}),
      } });
      const encounter = await tx.clnEncounter.create({ data: {
        registrationId: registration.id, encounterNumber: number, practitionerId: actor.id,
        isDummy: true, status: 'IN_PROGRESS',
      } });
      return { patient: subject, registration, encounter };
    }
    const prior = await visit(patient, 'H', daysAgo(30), false);
    const measured = new Date(daysAgo(30).getTime() + 3 * 3600000);
    await tx.clnVitalSign.create({ data: {
      encounterId: prior.encounter.id, ...historical, measuredAt: measured, recordedAt: measured,
      recordedBy: actor.id,
    } });
    await tx.clnDiagnosis.create({ data: {
      encounterId: prior.encounter.id, icd10Code: 'Z00.1', icd10Name: 'Synthetic historical examination', diagnosisType: 'PRIMARY',
    } });
    await tx.clnEncounter.update({ where: { id: prior.encounter.id }, data: {
      status: 'SIGNED', signedAt: measured, signedBy: actor.id, subjective: 'Synthetic signed history',
    } });
    const unsigned = await visit(patient, 'D', daysAgo(10), false);
    await tx.clnVitalSign.create({ data: { encounterId: unsigned.encounter.id, weightKg: 77.77, recordedBy: actor.id } });
    const main = await visit(patient, 'A', date, true);
    // The prepared EMR-06B.01 patient is an independent current encounter.
    const other = await visit(preparedPatient, 'B', date, true);
    return { prior, unsigned, main, other };
  }, { isolationLevel: 'Serializable', timeout: 30000 });
}

async function run() {
  await verifyIntegratedTarget(prisma);
  stage = 'fixture and credentials';
  const password = process.env.UAT_INTEGRATED_PEDIATRIC_DOCTOR_PASSWORD;
  assert.ok(password);
  const actor = await prisma.coreUser.findUniqueOrThrow({ where: { username }, include: { role: true } });
  assert.ok(actor.isDummy && actor.isActive && actor.role.code === 'DOCTOR' && actor.role.isActive);
  assert.ok(await require('bcryptjs').compare(password, actor.passwordHash));
  const assignment = await prisma.coreDoctorUnit.findFirstOrThrow({ where: {
    isActive: true, startDate: { lte: date }, OR: [{ endDate: null }, { endDate: { gte: date } }],
    unit: { code: 'PEDIATRIC-UAT', isActive: true },
    doctor: { isActive: true, practiceStatus: 'ACTIVE', doctorType: 'SPECIALIST',
      staffProfile: { userId: actor.id, isActive: true }, specialty: { code: 'PEDIATRICS', isActive: true } },
  } });
  const now = new Date();
  const grants = await prisma.coreUnitAssignment.findMany({ where: {
    userId: actor.id, roleCode: 'DOCTOR', revokedAt: null, startsAt: { lte: now },
    OR: [{ endsAt: null }, { endsAt: { gt: now } }],
  } });
  assert.equal(grants.length, 1);
  assert.equal(grants[0].unitId, assignment.unitId);
  const prepared = await prisma.patPatient.findUniqueOrThrow({ where: { mrn: 'UAT-PED-000001' } });
  assert.ok(prepared.isDummy && prepared.isActive);
  const foreign = await prisma.clnEncounter.findFirstOrThrow({ where: {
    isDummy: true, practitioner: { username: 'doctor@integrated-uat.example.invalid', isDummy: true },
    registration: { isDummy: true, status: { not: 'CANCELLED' }, polyclinicId: { not: assignment.unitId } },
  }, include: { registration: true } });
  const obScope = { practitioner: { username: 'doctor@integrated-uat.example.invalid' } };
  const obBefore = await prisma.clnEncounter.findMany({ where: obScope, orderBy: { id: 'asc' }, select: { id: true, updatedAt: true, status: true, pregnancyEpisodeId: true } });
  const pregBefore = await prisma.clnPregnancyEpisode.count();
  const usgBefore = await prisma.clnUltrasoundReport.count();

  stage = 'browser login';
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1440, height: 900 } });
  const allowed = new Set([ui, 'http://localhost:4000']);
  await context.route('**/*', route => allowed.has(new URL(route.request().url()).origin) ? route.continue() : route.abort());
  await context.routeWebSocket(/.*/, socket => socket.close());
  const page = await context.newPage();
  await page.goto(ui);
  await page.getByLabel('Nama pengguna atau surel').fill(username);
  await page.getByLabel('Kata sandi', { exact: true }).fill(password);
  const loginResponse = page.waitForResponse(r => new URL(r.url()).pathname.endsWith('/core/auth/login') && r.request().method() === 'POST');
  await verifyIntegratedTarget(prisma);
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  const login = await loginResponse;
  assert.equal(login.status(), 201);
  const session = await login.json();
  assert.equal(session.user?.id, actor.id);
  assert.equal(session.user?.roleCode, 'DOCTOR');
  assert.ok(session.accessToken);
  const headers = { Authorization: 'Bearer ' + session.accessToken };
  const get = endpoint => context.request.get(api + endpoint, { headers, maxRedirects: 0 });
  const post = (endpoint, data, extraHeaders = {}) => context.request.post(api + endpoint, {
    data, headers: { ...headers, ...extraHeaders }, maxRedirects: 0,
  });
  const denied = async endpoint => {
    const response = await get(endpoint);
    assert.ok([403, 404].includes(response.status()));
  };
  pass('PED-01', 'actual synthetic browser login and actor identity');

  stage = 'isolated synthetic clinical visits';
  await verifyIntegratedTarget(prisma);
  const { prior, unsigned, main, other } = await seed(actor, assignment, prepared);
  console.log('Synthetic visits for visual UAT: ' + main.patient.mrn + ' (' + main.registration.registrationNumber + '), ' + other.registration.registrationNumber);
  // Read freshly generated UUIDs from the running API before allowing any browser clinical write.
  const mainPath = pathFor(main.patient.id, main.registration.id);
  async function projection(target, endpoint = pathFor(target.patient.id, target.registration.id)) {
    const response = await get(endpoint);
    assert.equal(response.status(), 200);
    const result = await response.json();
    assert.equal(result.context.patientId, target.patient.id);
    assert.equal(result.context.registrationId, target.registration.id);
    assert.equal(result.context.encounterId, target.encounter.id);
    assert.equal(result.specialty, 'PEDIATRIC');
    assert.equal(result.mode, 'PEDIATRIC_LINKED');
    assert.equal(result.pregnancy, null);
    assert.deepEqual(result.episodes, []);
    assert.equal(result.pediatric.currentEncounterId, target.encounter.id);
    return result;
  }
  const initial = await projection(main);
  assert.equal(initial.context.encounterVersion, main.encounter.updatedAt.toISOString());
  assert.deepEqual(new Set(initial.pediatric.visits.map(v => v.id)), new Set([main.encounter.id, prior.encounter.id]));
  assert.ok(!initial.pediatric.visits.some(v => v.id === unsigned.encounter.id));

  stage = 'workspace navigation and banner';
  await page.getByRole('link', { name: 'Buka Dashboard', exact: true }).click();
  await page.getByRole('navigation', { name: 'Navigasi Modul Dashboard' }).getByRole('button', { name: /04-CLN Rekam Medis/ }).click();
  const select = page.getByRole('combobox', { name: /Pilih Kunjungan/ });
  const workspace = page.getByRole('region', { name: 'Workspace spesialis anak' });
  const banner = page.getByRole('region', { name: 'Identitas dan konteks klinis pasien' });
  const nav = workspace.getByRole('navigation', { name: 'Bagian spesialis anak' });
  const open = title => nav.getByRole('button', { name: title, exact: true }).click();
  async function selectVisit(target) {
    await select.selectOption(target.registration.id);
    await expect(banner).toContainText(target.patient.mrn);
    await expect(workspace.getByRole('heading', { name: 'Kesehatan anak' })).toBeVisible();
    await expect(nav.getByRole('button', { name: 'Ringkasan', exact: true })).toHaveAttribute('aria-pressed', 'true');
  }
  await selectVisit(main);
  await expect(banner).toContainText(main.patient.fullName);
  await expect(banner).toContainText(/\d+ bl \d+ hr/);
  await expect(banner).toContainText('ALERGI BELUM TERKONFIRMASI');
  await expect(workspace.getByText('Belum ada asesmen anak dalam kunjungan ini.')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Bagian obstetri' })).toHaveCount(0);
  pass('PED-02', 'pediatric workspace automatically resolved');
  pass('PED-03', 'patient banner, age and unconfirmed allergy indicator');
  pass('PED-04', 'actual empty clinical summary and selected encounter');

  stage = 'browser anthropometry and SOAP draft';
  await open('SOAP');
  const soap = page.locator('.fm-soap-form');
  await expect(soap).toBeVisible();
  await expect(soap.getByLabel('HPHT', { exact: true })).toHaveCount(0);
  for (const [key, value] of Object.entries(current)) await soap.getByLabel(labels[key], { exact: true }).fill(String(value));
  await soap.getByLabel('Subjective (Anamnesis)').fill('Synthetic pediatric SOAP ' + tag);
  await soap.getByLabel('Objective (Pemeriksaan Fisik)').fill('Synthetic examination');
  await soap.getByLabel('Assessment (Analisis Klinis)').fill('Synthetic assessment');
  await soap.getByLabel('Plan (Terapi & Edukasi)').fill('Synthetic plan');
  await soap.getByLabel('Kode ICD-10 Utama*', { exact: true }).fill('Z00.1');
  await soap.getByLabel('Deskripsi Diagnosis ICD-10*', { exact: true }).fill('Synthetic pediatric examination');
  async function write(button, suffix) {
    await verifyIntegratedTarget(prisma);
    await expect(button).toBeEnabled();
    await button.click({ trial: true });
    const responsePromise = page.waitForResponse(r => new URL(r.url()).pathname.endsWith(suffix) && r.request().method() === 'POST');
    await button.click();
    const response = await responsePromise;
    assert.ok(response.ok(), 'Clinical action HTTP ' + response.status());
  }
  await write(soap.getByRole('button', { name: 'Simpan Draft RME (TTV + SOAP)', exact: true }), '/cln/encounters');
  await expect(page.getByText(/Catatan RME .* tersimpan/)).toBeVisible();
  const saved = await prisma.clnEncounter.findUniqueOrThrow({ where: { id: main.encounter.id }, include: { vitalSigns: true, diagnoses: true } });
  assert.equal(saved.status, 'IN_PROGRESS');
  assert.equal(saved.subjective, 'Synthetic pediatric SOAP ' + tag);
  assert.equal(saved.objective, 'Synthetic examination');
  assert.equal(saved.assessment, 'Synthetic assessment');
  assert.equal(saved.plan, 'Synthetic plan');
  assert.equal(saved.practitionerId, actor.id);
  assert.equal(saved.diagnoses.length, 1);
  assert.equal(saved.diagnoses[0].icd10Code, 'Z00.1');
  assert.equal(saved.vitalSigns.length, 1);
  for (const [key, value] of Object.entries(current)) assert.equal(Number(saved.vitalSigns[0][key]), value);
  assert.equal(saved.vitalSigns[0].recordedBy, actor.id);
  const actual = await projection(main);
  assert.equal(actual.context.encounterVersion, saved.updatedAt.toISOString());
  const latest = actual.pediatric.visits.find(v => v.id === saved.id).vitalSigns[0];
  for (const [key, value] of Object.entries(current)) assert.equal(Number(latest[key]), value);
  const metricValues = workspace.locator('.fm-ob-metrics');
  for (const [key, value] of Object.entries(current)) await expect(metricValues.getByText(String(value).replace('.', ',') + ' ' + unitFor(key), { exact: true })).toBeVisible();
  for (const text of Object.values(labels)) await expect(soap.getByLabel(text, { exact: true })).toHaveValue('');
  await expect(soap.locator('.fm-anthropometry').getByLabel('PB/TB (cm)', {exact:true})).toBeVisible();
  await expect(soap.locator('.fm-vitals').getByLabel('BB (kg)', {exact:true})).toHaveCount(0);
  pass('PED-05', 'four measurements saved by browser, database and UI readback');

  stage = 'longitudinal trends and signed history';
  await open('Pertumbuhan');
  const trends = workspace.getByRole('region', { name: 'Tren antropometri aktual' });
  for (const [key, value] of Object.entries(current)) {
    await trends.getByLabel('Parameter antropometri').selectOption(key);
    await expect(trends.getByText(String(historical[key]).replace('.', ',') + ' ' + unitFor(key), { exact: true })).toBeVisible();
    await expect(trends.getByText(String(value).replace('.', ',') + ' ' + unitFor(key), { exact: true })).toBeVisible();
    await expect(trends.locator('ol > li')).toHaveCount(2);
  }
  await expect(trends.getByText(/bukan kurva referensi/)).toBeVisible();
  pass('PED-06', 'actual chronological trends, unsigned prior visit excluded');
  await open('Riwayat Anak');
  await expect(workspace.locator('details')).toHaveCount(2);
  const history = workspace.locator('details').filter({ hasText: 'Kunjungan sebelumnya' });
  await history.locator('summary').click();
  await expect(history).toContainText('Ditandatangani');
  await expect(history.getByText('12,25 kg', { exact: true })).toBeVisible();
  pass('PED-07', 'signed longitudinal visit and measurement history');

  stage = 'patient switch and denied context';
  await selectVisit(other);
  await expect(workspace.locator('.fm-ob-metrics dd').filter({ hasText: /^—$/ })).toHaveCount(5);
  const different = await projection(other);
  assert.ok(!different.pediatric.visits.some(v => v.id === main.encounter.id || v.id === prior.encounter.id));
  await open('SOAP');
  for (const text of Object.values(labels)) await expect(page.locator('.fm-soap-form').getByLabel(text, { exact: true })).toHaveValue('');
  await denied(pathFor(main.patient.id, other.registration.id));
  await denied(pathFor(other.patient.id, main.registration.id));
  assert.equal(await prisma.clnVitalSign.count({ where: { encounterId: other.encounter.id } }), 0);
  pass('PED-09', 'patient switch, no leaked measurements and mismatched patient/registration denied');

  stage = 'standalone pediatric measurement and missing values';
  await soap.getByLabel('LK (cm)', { exact: true }).fill('45.3');
  await soap.getByLabel('LILA (cm)', { exact: true }).fill('13.2');
  await write(soap.getByRole('button', { name: 'Simpan Draft RME (TTV + SOAP)', exact: true }), '/cln/encounters');
  await expect(page.getByText(/Catatan RME .* tersimpan/)).toBeVisible();
  const partial = await prisma.clnVitalSign.findFirstOrThrow({ where: { encounterId: other.encounter.id } });
  assert.equal(Number(partial.headCircumferenceCm), 45.3);
  assert.equal(Number(partial.midUpperArmCircumferenceCm), 13.2);
  assert.equal(partial.weightKg, null);
  assert.equal(partial.heightCm, null);
  await expect(workspace.locator('.fm-ob-metrics').getByText('45,3 cm', { exact: true })).toBeVisible();
  pass('PED-05B', 'standalone pediatric measures persist; omitted values remain null');

  stage = 'specialty authorization';
  await denied(pathFor(foreign.registration.patientId, foreign.registrationId));
  await verifyIntegratedTarget(prisma);
  const invalidSpecialtyAction = await post('/cln/encounters', {
    registrationId: main.registration.id, pregnancyLink: { action: 'CREATE' },
  }, { 'If-Match': saved.updatedAt.toISOString(), 'Idempotency-Key': randomUUID() });
  assert.equal(invalidSpecialtyAction.status(), 403);
  const protectedRow = await prisma.clnEncounter.findUniqueOrThrow({ where: { id: main.encounter.id } });
  assert.equal(protectedRow.pregnancyEpisodeId, null);
  assert.equal(protectedRow.updatedAt.toISOString(), saved.updatedAt.toISOString());
  pass('PED-10', 'foreign obstetric context and unauthorized pregnancy action denied transactionally');

  stage = 'final sign and locked encounter';
  await selectVisit(main);
  await open('SOAP');
  await expect(page.locator('.fm-soap-form').getByLabel('Subjective (Anamnesis)')).toHaveValue('Synthetic pediatric SOAP ' + tag);
  await write(page.getByRole('button', { name: 'Final Sign & Kunci RME', exact: true }), '/cln/encounters/' + main.encounter.id + '/sign');
  const signed = await prisma.clnEncounter.findUniqueOrThrow({ where: { id: main.encounter.id } });
  assert.equal(signed.status, 'SIGNED');
  assert.equal(signed.signedBy, actor.id);
  assert.ok(signed.signedAt);
  assert.equal(await prisma.coreAuditLog.count({ where: { entityId: signed.id, action: 'ENCOUNTER_SIGN' } }), 1);
  assert.equal(await prisma.clnVitalSign.count({ where: { encounterId: signed.id } }), 1);
  await verifyIntegratedTarget(prisma);
  const locked = await post('/cln/encounters', { registrationId: main.registration.id, subjective: 'UAT rejected edit' },
    { 'If-Match': signed.updatedAt.toISOString(), 'Idempotency-Key': randomUUID() });
  assert.equal(locked.status(), 409);
  const unchanged = await prisma.clnEncounter.findUniqueOrThrow({ where: { id: signed.id } });
  assert.equal(unchanged.subjective, saved.subjective);
  assert.equal(unchanged.updatedAt.toISOString(), signed.updatedAt.toISOString());
  await open('Ringkasan');
  await expect(workspace.getByText(/RME telah dikunci/)).toBeVisible();
  await expect(workspace.getByText('Status RME: Ditandatangani', {exact:true})).toBeVisible();
  await expect(select.locator('option:checked')).toContainText('Status kunjungan:');
  await open('SOAP');
  const recorded = soap.getByRole('region', {name:'Antropometri tercatat'});
  for (const [key, value] of Object.entries(current)) await expect(recorded.getByText(String(value).replace('.', ',') + ' ' + unitFor(key), {exact:true})).toBeVisible();
  for (const text of Object.values(labels)) await expect(soap.getByLabel(text, {exact:true})).toHaveCount(0);
  await expect(soap.getByRole('button', {name:'Simpan Draft RME (TTV + SOAP)',exact:true})).toHaveCount(0);
  await expect(soap.getByText(/Z00.1.*Utama/)).toBeVisible();
  const ttvHistory = page.getByRole('region',{name:'Riwayat TTV'});
  for (const [key, value] of Object.entries(current)) await expect(ttvHistory.getByText(String(value).replace('.', ',') + ' ' + unitFor(key), {exact:true})).toBeVisible();
  await expect(page.getByText('Addendum setelah penandatanganan',{exact:true})).toBeVisible();
  assert.equal(await prisma.clnVitalSign.count({ where: { encounterId: signed.id } }), 1);
  pass('PED-08', 'draft readback, final sign, audit and locked write rejection');

  stage = 'postflight target and obstetric preservation';
  assert.deepEqual(await prisma.clnEncounter.findMany({ where: obScope, orderBy: { id: 'asc' }, select: { id: true, updatedAt: true, status: true, pregnancyEpisodeId: true } }), obBefore);
  assert.equal(await prisma.clnPregnancyEpisode.count(), pregBefore);
  assert.equal(await prisma.clnUltrasoundReport.count(), usgBefore);
  pass('PED-11A', 'existing obstetric encounter identities, versions and report counts unchanged');
  await verifyIntegratedTarget(prisma);
  pass('PED-12', 'integrated database identity, migrations and synthetic flags verified after writes');
  console.log('PASS integrated pediatric browser workflow; run existing obstetric browser regression separately for PED-11B');
}

try {
  await run();
} catch (error) {
  // No raw error/response/session content: authentication secrets must never appear in logs.
  const safe = error?.code && /^[A-Z0-9_]+$/.test(String(error.code)) ? ' (' + error.code + ')' : '';
  console.error('FAIL integrated pediatric UAT at ' + stage + safe);
  process.exitCode = 1;
} finally {
  await browser?.close();
  await prisma.$disconnect();
}
