import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { requireIntegratedUrl, verifyIntegratedTarget } from './integrated-target.mjs';

const require = createRequire(import.meta.url);
const { PrismaClient } = require('@prisma/client');
const { chromium, expect } = require('../../../web/node_modules/@playwright/test');
const prisma = new PrismaClient({ datasourceUrl: requireIntegratedUrl() });
const password = process.env.UAT_INTEGRATED_DOCTOR_PASSWORD;
if (!password) throw new Error('Dedicated synthetic doctor credential required');
const actor = await prisma.coreUser.findUniqueOrThrow({ where: { username: 'doctor@integrated-uat.example.invalid' } });
assert.ok(actor.isDummy && actor.isActive);
assert.ok(await require('bcryptjs').compare(password, actor.passwordHash), 'Stored synthetic doctor credential does not match the UAT account');
const tag = randomUUID().slice(0, 8);
const date = new Date(new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta' }).format(new Date()) + 'T00:00:00Z');
let browser;
try {
  await verifyIntegratedTarget(prisma);
  const assignment = await prisma.coreDoctorUnit.findFirstOrThrow({ where: { isActive: true, doctor: { staffProfile: { userId: actor.id }, specialty: { code: 'OBGYN' } } }, orderBy: { createdAt: 'desc' } });
  const visits = await prisma.$transaction(async tx => {
    const result = [];
    const maximum = await tx.regQueue.aggregate({ where: { polyclinicId: assignment.unitId, queueDate: date }, _max: { queueNumber: true } });
    for (const count of [1, 2]) {
      const patient = await tx.patPatient.create({ data: { mrn: `UI-${tag}-${count}`, fullName: `Synthetic Browser Obstetric ${count}`, gender: 'FEMALE', isDummy: true } });
      const registration = await tx.regRegistration.create({ data: { registrationNumber: `UI-${tag}-${count}`, patientId: patient.id, polyclinicId: assignment.unitId, practitionerId: actor.id, registrationDate: date, isDummy: true, status: 'IN_PROGRESS', queue: { create: { polyclinicId: assignment.unitId, queueDate: date, queueNumber: (maximum._max.queueNumber ?? 0) + count, displayNumber: `OB-${tag}-${count}`, status: 'IN_SERVICE' } } } });
      await tx.clnEncounter.create({ data: { registrationId: registration.id, encounterNumber: `UI-${tag}-${count}`, practitionerId: actor.id, isDummy: true, status: 'IN_PROGRESS', subjective: 'Synthetic browser ANC', diagnoses: { create: { icd10Code: 'Z34.9', icd10Name: 'Synthetic supervision', diagnosisType: 'PRIMARY' } } } });
      result.push({ registration, count });
    }
    return result;
  });
  browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ serviceWorkers: 'block' });
  const allowed = new Set(['http://localhost:3000', 'http://localhost:4000']);
  await context.route('**/*', route => allowed.has(new URL(route.request().url()).origin) ? route.continue() : route.abort());
  await context.routeWebSocket(/.*/, socket => socket.close());
  const page = await context.newPage();
  const apiStatuses = [];
  const apiRequests = [];
  const browserErrors = [];
  const safeError = value => String(value)
    .replace(/https?:\/\/[^\s"']+/gi, '[url]')
    .replace(/\b(?:bearer\s+)?[a-z0-9_-]{24,}\b/gi, '[redacted]')
    .slice(0, 500);
  page.on('response', response => {
    if (new URL(response.url()).port === '4000') apiStatuses.push({ method: response.request().method(), path: new URL(response.url()).pathname, status: response.status() });
  });
  page.on('request', request => {
    const url = new URL(request.url());
    if (url.port === '4000') apiRequests.push({ method: request.method(), path: url.pathname });
  });
  page.on('console', message => {
    if (message.type() === 'error') browserErrors.push({ source: 'console', message: safeError(message.text()) });
  });
  page.on('pageerror', error => browserErrors.push({ source: 'page', message: safeError(error.message) }));
  let validatedSessionRole = null;
  const sessionCookieMetadata = async () => (await context.cookies('http://localhost:4000'))
    .filter(cookie => cookie.name === 'sim_klinik_refresh')
    .map(({ name, domain, path, httpOnly, secure, sameSite, expires }) => ({ name, domain, path, httpOnly, secure, sameSite, expires }));
  const evidence = async stage => {
    const state = await page.evaluate(() => ({
      url: `${location.origin}${location.pathname}`,
      title: document.title,
      headings: [...document.querySelectorAll('h1,h2,h3')].filter(el => el.getClientRects().length).map(el => el.innerText.trim()),
      navigation: [...document.querySelectorAll('nav')].filter(el => el.getClientRects().length).flatMap(nav => [...nav.querySelectorAll('a,button,[role=button]')].map(el => el.innerText.trim()).filter(Boolean)),
      loginFormPresent: Boolean(document.querySelector('input[type=password]')),
    }));
    console.log(`UAT_DIAGNOSTIC ${JSON.stringify({ stage, ...state, validatedSessionRole, refreshCookie: await sessionCookieMetadata(), apiStatuses: [...apiStatuses], browserErrors: [...browserErrors] })}`);
  };
  const clickWrite = async (button, endpoint = '/cln/encounters', registrationId = null) => {
    await verifyIntegratedTarget(prisma);
    const beforeRequests = apiRequests.length;
    const beforeStatuses = apiStatuses.length;
    const state = await button.evaluate(element => {
      const form = element.form;
      return {
        enabled: !element.disabled,
        text: element.innerText.trim(),
        formValidation: form ? [...form.querySelectorAll(':invalid')].map(field => ({ label: field.labels?.[0]?.innerText?.trim() ?? field.getAttribute('aria-label') ?? field.name ?? field.tagName, message: field.validationMessage })).filter(item => item.message) : [],
      };
    });
    let clickResult;
    let responseResult;
    let trialError;
    const captureFormState = async stage => {
      const values = await button.evaluate(element => ({
        selected: document.getElementById('pregnancy-ultrasound-report').value,
        editor: element.form.dataset.reportId,
        examTypePresent: Boolean(element.form.elements.examType.value),
        conclusionPresent: Boolean(element.form.elements.conclusion.value),
        bpdPresent: [...element.form.querySelectorAll('[name$="bpdMm"]')].map(input => Boolean(input.value)),
      }));
      console.log(`UAT_FORM_STATE ${JSON.stringify({ stage, button: state.text, values })}`);
    };
    if (state.text === 'Simpan draft USG') await captureFormState('before actionability trial');
    if (!state.enabled) {
      clickResult = { status: 'rejected', reason: new Error('Clinical action button is disabled') };
      responseResult = { status: 'not-started' };
    } else {
      try {
        await button.click({ trial: true });
        if (state.text === 'Simpan draft USG') await captureFormState('after actionability trial');
      } catch (error) {
        trialError = error;
        clickResult = { status: 'rejected', reason: error };
        responseResult = { status: 'not-started' };
      }
    }
    if (state.enabled && !trialError) {
      if (state.text === 'Simpan draft USG') await captureFormState('immediately before submission');
      const responsePromise = page.waitForResponse(r => new URL(r.url()).pathname.endsWith(endpoint) && r.request().method() === 'POST')
        .then(value => ({ status: 'fulfilled', value }), reason => ({ status: 'rejected', reason }));
      const clickPromise = button.click()
        .then(() => ({ status: 'fulfilled' }), reason => ({ status: 'rejected', reason }));
      [clickResult, responseResult] = await Promise.all([clickPromise, responsePromise]);
    }
    if (clickResult.status !== 'fulfilled' || responseResult.status !== 'fulfilled') {
      const persisted = registrationId ? await prisma.clnEncounter.findUnique({ where: { registrationId }, select: { pregnancyEpisodeId: true, updatedAt: true } }) : null;
      const reason = clickResult.status !== 'fulfilled' ? clickResult.reason : responseResult.reason;
      console.error(`UAT_WRITE_DIAGNOSTIC ${JSON.stringify({ enabled: state.enabled, actionabilityTrial: trialError ? 'failed' : 'passed', trialError: trialError ? safeError(trialError.message) : undefined, text: state.text, formValidation: state.formValidation, request: apiRequests.slice(beforeRequests), response: apiStatuses.slice(beforeStatuses), persisted, click: clickResult.status, responseWait: responseResult.status, error: reason ? safeError(reason.message) : undefined })}`);
      throw reason ?? new Error('Clinical write response was not observed');
    }
    const saved = responseResult.value;
    assert.ok(saved.ok(), `Clinical write failed: HTTP ${saved.status()} ${endpoint}`);
  };
  await page.goto('http://localhost:3000');
  await page.getByLabel('Nama pengguna atau surel').fill(actor.username);
  await page.getByLabel('Kata sandi', { exact: true }).fill(password);
  await verifyIntegratedTarget(prisma);
  const loginResponse = page.waitForResponse(r => new URL(r.url()).pathname.endsWith('/core/auth/login') && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Masuk', exact: true }).click();
  const login = await loginResponse;
  assert.ok(login.ok(), `Synthetic login failed: HTTP ${login.status()}`);
  validatedSessionRole = (await login.json()).user?.roleCode ?? null;
  await evidence('after login');
  await page.getByRole('link', { name: 'Buka Dashboard', exact: true }).click();
  await evidence('after dashboard click');
  try {
    await page.getByRole('navigation', { name: 'Navigasi Modul Dashboard' }).getByRole('button', { name: /04-CLN Rekam Medis/ }).click();
  } catch (error) {
    await evidence('doctor navigation timeout');
    const screenshot = join(tmpdir(), `integrated-obstetric-failure-${tag}.png`);
    await page.screenshot({ path: screenshot, fullPage: true });
    console.error(`UAT diagnostic screenshot saved outside repository: ${screenshot}`);
    throw error;
  }
  for (const { registration, count } of visits) {
    await page.getByRole('combobox', { name: /Pilih Kunjungan/ }).selectOption(registration.id);
    await clickWrite(page.getByRole('button', { name: 'Buat dan hubungkan episode baru' }), '/cln/encounters', registration.id);
    const workspace = page.getByRole('region', { name: 'Workspace kehamilan' });
    await workspace.getByLabel('Tanggal referensi').fill(date.toISOString().slice(0, 10));
    await workspace.getByLabel('Usia gestasi pada referensi (hari)').fill('140');
    await workspace.getByLabel('Dasar verifikasi / alasan revisi').fill('Synthetic browser verification');
    await clickWrite(workspace.getByRole('button', { name: 'Verifikasi dan setujui dating' }));
    const openSection = name => workspace.getByRole('navigation', { name: 'Bagian obstetri' })
      .getByRole('button', { name, exact: true }).click();
    await openSection('Antenatal Care');
    await workspace.getByLabel('Jumlah janin', { exact: true }).fill(String(count));
    await clickWrite(workspace.getByRole('button', { name: 'Simpan jumlah janin' }));
    await workspace.getByLabel('Keluhan ibu').fill('Synthetic browser ANC');
    await clickWrite(workspace.getByRole('button', { name: 'Simpan ANC' }));
    for (let index = 0; index < count; index++) {
      await workspace.getByRole('spinbutton', { name: 'DJJ (bpm)', exact: true }).nth(index).fill(String(140 + index));
      await clickWrite(workspace.getByRole('button', { name: 'Simpan asesmen janin' }).nth(index));
    }
    await openSection('USG Obstetri');
    await workspace.getByLabel('Jenis pemeriksaan').fill('OBSTETRIC');
    const editor = workspace.getByRole('form', { name: 'Editor USG' });
    const conclusion = editor.getByRole('textbox', { name: 'Kesimpulan', exact: true });
    await conclusion.fill('Synthetic ultrasound');
    for (let index = 0; index < count; index++) await workspace.getByLabel('BPD (mm)', { exact: true }).nth(index).fill(String(40 + index));
    await clickWrite(workspace.getByRole('button', { name: 'Simpan draft USG' }));
    const reportSelect = workspace.getByRole('combobox', { name: 'Laporan USG tersimpan', exact: true });
    await expect(reportSelect.locator('option')).toHaveCount(2);
    const reportId = await reportSelect.locator('option').nth(1).getAttribute('value');
    assert.ok(reportId, 'Persisted ultrasound draft option must have a report ID');
    const persistedUltrasound = await prisma.clnUltrasoundReport.findUniqueOrThrow({ where: { id: reportId }, select: { id: true, diagnosticReport: { select: { id: true, encounterId: true, status: true } } } });
    assert.equal(persistedUltrasound.id, reportId);
    const persistedDraft = persistedUltrasound.diagnosticReport;
    assert.equal(persistedDraft.encounterId, (await prisma.clnEncounter.findUniqueOrThrow({ where: { registrationId: registration.id }, select: { id: true } })).id);
    assert.equal(persistedDraft.status, 'DRAFT');
    let beforeEdit;
    try {
      await reportSelect.selectOption({ value: reportId });
      await expect(reportSelect).toHaveValue(reportId);
      await expect(editor).toHaveAttribute('data-report-id', reportId);
      await expect(conclusion).toHaveValue('Synthetic ultrasound');
      beforeEdit = await editor.evaluate(form => Object.fromEntries(new FormData(form)));
      await expect(editor.getByLabel('Jenis pemeriksaan', { exact: true })).toHaveValue('OBSTETRIC');
      await expect(editor.getByLabel('BPD (mm)', { exact: true })).toHaveCount(count);
      for (let index = 0; index < count; index++) {
        await expect(editor.getByLabel('BPD (mm)', { exact: true }).nth(index)).toHaveValue(String(40 + index));
      }
      await conclusion.fill('Synthetic edited ultrasound');
    } catch (error) {
      const state = await page.evaluate(() => {
        const select = document.getElementById('pregnancy-ultrasound-report');
        const form = document.querySelector('form[aria-label="Editor USG"]');
        const messages = ['Memuat konteks spesialistik', 'Konteks spesialistik tidak dapat dimuat',
          'Laporan yang dipilih tidak tersedia', 'Kunjungan berubah', 'Hanya baca', 'Akses klinis dikunci'];
        return {
          selected: select?.value ?? null,
          available: [...(select?.options ?? [])].filter(o => o.value && !o.disabled).map(o => o.value),
          editorId: form?.dataset.reportId ?? null,
          visible: Boolean(form?.getClientRects().length),
          messages: messages.filter(text => document.body.innerText.includes(text)),
        };
      }).catch(() => ({ unavailable: true }));
      const screenshot = join(tmpdir(), `uat-editor-${tag}.png`);
      const captured = await page.screenshot({
        path: screenshot, fullPage: true,
        style: '* { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; background-image: none !important } img, svg, canvas, iframe, video { visibility: hidden !important }',
      }).then(() => screenshot, () => null);
      console.error('UAT_EDITOR_DIAGNOSTIC', JSON.stringify({ reportId, ...state, screenshot: captured,
        gets: apiStatuses.filter(r => r.method === 'GET' && r.path.startsWith('/api/v1/cln/')).slice(-10) }));
      throw error;
    }
    await expect(reportSelect).toHaveValue(reportId);
    assert.deepEqual(await editor.evaluate(form => Object.fromEntries(new FormData(form))), {
      ...beforeEdit, conclusion: 'Synthetic edited ultrasound',
    });
    await clickWrite(workspace.getByRole('button', { name: 'Simpan draft USG' }));
    const editedUltrasound = await prisma.clnUltrasoundReport.findUniqueOrThrow({ where: { id: reportId }, include: { e02ClnFetalBiometryUltrasoundReportId: true } });
    assert.equal(editedUltrasound.examType, 'OBSTETRIC');
    const editedDiagnostic = await prisma.clnDiagnosticReport.findUniqueOrThrow({ where: { id: persistedDraft.id }, select: { conclusion: true, status: true } });
    assert.equal(editedDiagnostic.conclusion, 'Synthetic edited ultrasound');
    assert.equal(editedDiagnostic.status, 'DRAFT');
    assert.equal(editedUltrasound.e02ClnFetalBiometryUltrasoundReportId.length, count);
    for (const measurement of editedUltrasound.e02ClnFetalBiometryUltrasoundReportId) {
      const prefix = measurement.fetusId;
      assert.ok(measurement.bpdMm !== null);
      assert.ok(Object.hasOwn(beforeEdit, prefix + 'bpdMm'));
      for (const [name, value] of Object.entries(beforeEdit)) {
        if (name.startsWith(prefix)) assert.equal(String(measurement[name.slice(prefix.length)] ?? ''), value);
      }
    }
    page.once('dialog', dialog => dialog.accept());
    await clickWrite(workspace.getByRole('button', { name: 'Finalisasi laporan USG' }));
    const expectFinalizedEditor = async (scanId, status, savedConclusion) => {
      await expect(reportSelect).toHaveValue(scanId);
      await expect(editor).toHaveAttribute('data-report-id', scanId);
      const selected = reportSelect.locator('option:checked');
      await expect(selected).toHaveAttribute('value', scanId);
      const statusLabel = status === 'FINAL' ? 'Final' : 'Koreksi final';
      await expect(selected).toHaveText(new RegExp('· ' + statusLabel + '$'));
      await expect(conclusion).toHaveValue(savedConclusion);
      // Native options can be hidden. Match the summary by exam time, status and saved content.
      const examTime = (await selected.textContent()).split(' · ')[0];
      const summary = workspace.locator('details').filter({ hasText: savedConclusion }).locator('summary');
      await expect(summary).toBeVisible();
      await expect(summary).toHaveAttribute('data-status', status);
      await expect(summary).toHaveText(
        examTime + ' · USG Obstetri · ' + statusLabel,
      );
      await expect(editor.getByRole('button', { name: 'Simpan draft USG', exact: true })).toHaveCount(0);
      await expect(editor.getByRole('button', { name: 'Simpan draft koreksi' })).toBeVisible();
    };
    await expectFinalizedEditor(reportId, 'FINAL', 'Synthetic edited ultrasound');
    const persisted = await prisma.clnEncounter.findUniqueOrThrow({ where: { registrationId: registration.id } });
    assert.equal(await prisma.clnDiagnosticReport.count({ where: { encounterId: persisted.id, reportType: 'OBSTETRIC_ULTRASOUND' } }), 1);
    const readReport = id => prisma.clnDiagnosticReport.findUniqueOrThrow({
      where: { id },
      include: { e02ClnUltrasoundReportDiagnosticReportId: {
        include: { e02ClnFetalBiometryUltrasoundReportId: { orderBy: { fetusId: 'asc' } } },
      } },
    });
    const checkBiometry = (record, scanId) => {
      assert.equal(record.encounterId, persisted.id);
      assert.ok(record.verifiedAt);
      const scan = record.e02ClnUltrasoundReportDiagnosticReportId;
      assert.equal(scan.id, scanId);
      assert.equal(scan.examType, 'OBSTETRIC');
      const rows = scan.e02ClnFetalBiometryUltrasoundReportId;
      assert.equal(rows.length, count);
      assert.equal(new Set(rows.map(row => row.fetusId)).size, count);
      for (const row of rows) assert.equal(String(row.bpdMm), beforeEdit[row.fetusId + 'bpdMm']);
    };
    const report = await readReport(persistedDraft.id);
    assert.equal(report.status, 'FINAL');
    assert.equal(report.conclusion, 'Synthetic edited ultrasound');
    checkBiometry(report, reportId);
    await expect(workspace.getByLabel('Alasan koreksi')).toBeVisible();
    await workspace.getByLabel('Alasan koreksi').fill('Synthetic browser audited correction');
    await conclusion.fill('Synthetic corrected ultrasound');
    await clickWrite(workspace.getByRole('button', { name: 'Simpan draft koreksi' }));
    const correction = await prisma.clnDiagnosticReport.findFirstOrThrow({ where: { encounterId: persisted.id, supersedesId: report.id }, select: { id: true, status: true } });
    assert.equal(correction.status, 'DRAFT');
    const correctionScan = await prisma.clnUltrasoundReport.findUniqueOrThrow({
      where: { diagnosticReportId: correction.id }, select: { id: true },
    });
    await reportSelect.selectOption({ value: correctionScan.id });
    await expect(editor).toHaveAttribute('data-report-id', correctionScan.id);
    await expect(conclusion).toHaveValue('Synthetic corrected ultrasound');
    page.once('dialog', dialog => dialog.accept());
    await clickWrite(workspace.getByRole('button', { name: 'Finalisasi laporan USG' }));
    await expectFinalizedEditor(correctionScan.id, 'CORRECTED', 'Synthetic corrected ultrasound');
    const finalizedCorrection = await readReport(correction.id);
    assert.equal(finalizedCorrection.status, 'CORRECTED');
    assert.equal(finalizedCorrection.source, 'Synthetic browser audited correction');
    assert.equal(finalizedCorrection.supersedesId, report.id);
    assert.equal(finalizedCorrection.conclusion, 'Synthetic corrected ultrasound');
    checkBiometry(finalizedCorrection, correctionScan.id);
    assert.deepEqual(await readReport(report.id), report);
    assert.equal(await prisma.coreAuditLog.count({ where: { entityId: correction.id, action: 'ULTRASOUND_CORRECTION_DRAFT' } }), 1);
    assert.equal(await prisma.coreAuditLog.count({ where: { entityId: correction.id, action: 'ULTRASOUND_FINALIZE' } }), 1);
    assert.equal(await prisma.clnDiagnosticReport.count({ where: { encounterId: persisted.id, reportType: 'OBSTETRIC_ULTRASOUND' } }), 2);
    await openSection('Riwayat Kehamilan');
    await expect(workspace.locator('summary[data-status=CORRECTED]')).toContainText('Koreksi final');
    await expect(workspace.locator('summary[data-status=FINAL][data-superseded=true]')).toContainText('Final · Digantikan');
    const trends = workspace.getByRole('region', { name: 'Tren kehamilan aktual' });
    await trends.getByRole('combobox', { name: 'Parameter tren janin' }).selectOption('bpdMm');
    const trendRows = trends.getByRole('list', { name: 'Observasi BPD' }).getByRole('listitem');
    const fetusSelect = trends.getByRole('combobox', { name: 'Janin untuk tren' });
    await expect(fetusSelect.locator('option')).toHaveCount(count);
    for (let index = 0; index < count; index++) {
      await fetusSelect.selectOption({ index });
      await expect(trendRows).toHaveCount(1); // Corrected final replaces original, not a second measurement.
      await expect(trendRows).toContainText(String(40 + index) + ' mm');
      await expect(trendRows).toContainText('Koreksi final');
      await expect(trends.getByText(new RegExp('Skala batang 0–' + (39 + count) + ' mm'))).toBeVisible();
    }
    await trends.getByRole('combobox', { name: 'Parameter tren janin' }).selectOption('efwGrams');
    await expect(trends.getByRole('list', { name: 'Observasi EFW tercatat' })).toContainText('Tidak tercatat');
    console.log('PASS actual saved trends and effective revision: ' + count + ' fetus');

    await openSection('SOAP');
    await expect(page.locator('.fm-soap-panel')).toBeVisible();
    console.log(`PASS browser ${count === 1 ? 'singleton' : 'twin'} workflow and audited correction`);
  }
} finally { await browser?.close(); await prisma.$disconnect(); }
