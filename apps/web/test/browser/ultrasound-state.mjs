import { chromium, expect } from '@playwright/test';
import ts from 'typescript';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import postcss from 'postcss';
import tailwind from '@tailwindcss/postcss';

const web = path => fileURLToPath(new URL('../../' + path, import.meta.url));
function compile(component, sourcePath = 'src/components/' + component + '.tsx') {
  const source = readFileSync(web(sourcePath), 'utf8');
  return ts.transpileModule(source, { compilerOptions: {
    jsx: ts.JsxEmit.React, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true,
  } }).outputText;
}
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.route('**/*', route => route.abort());
  await page.route('http://localhost/', route => route.fulfill({ contentType: 'text/html', body: '<body></body>' }));
  await page.goto('http://localhost/');
  const from = web('src/app/globals.css');
  const css = await postcss([tailwind({ base: web('.') })]).process(readFileSync(from, 'utf8'), { from });
  await page.addStyleTag({ content: css.css });
  await page.addStyleTag({ path: web('src/app/dashboard/workspace.css') });
  page.on('pageerror', error => console.error(error.message));
  for (const lib of ['react', 'react-dom']) {
    await page.addScriptTag({ path: web('node_modules/' + lib + '/umd/' + lib + '.development.js') });
  }
  await page.evaluate(() => {
    window.exports = {};
    window.require = name => name === '../lib/master-api' ? { masterRequest: async () => null } : name === 'react-dom' ? ReactDOM : name === './ultrasound-gallery' ? window.exports : name === '../lib/who-growth-reference.json' ? {__esModule:true,default:{}} : name === '../lib/who-growth' || name === '../lib/who-growth-display' || name === './who-growth' || name === './pediatric-who-growth' || name === '../lib/pregnancy-trends' || name === './pregnancy-trends' || name === '../lib/pediatric-trends' || name === './pediatric-workspace' ? window.exports : name === 'react' ? React : name === './ui/button' ? { Button: 'button' } : name === './ui/badge' ? { Badge: 'span' } : name === 'lucide-react' ? { AlertTriangle: 'span', ShieldAlert: 'span', PanelLeft: 'span' } : {
      uploadUltrasound: async (scope,reportId,revision,file,examType,fetusId) => {
        window.mediaUploads.push([reportId,revision,file.type,examType,fetusId]);
        return { updatedAt:revision+'+' };
      },
      ultrasoundResource: async (_scope,id,imageId,official) => {
        if (imageId) {
          const canvas = document.createElement('canvas');
          canvas.width = 80;
          canvas.height = 48;
          return { blob: () => new Promise(resolve => canvas.toBlob(resolve)) };
        }
        const report = window.pregnancy.reports.find(r => r.diagnosticReport.id === id);
        if (official && report.diagnosticReport.status === 'DRAFT') throw Error('draft');
        return { json: async () => ({ report, official, clinic: { name:'Klinik Sintetis' } }) };
      },
      canAccess: (_, tab) => ['overview', 'patients', 'clinical', 'registration', 'pharmacy'].includes(tab),
      PatientContextProvider: ({ children }) => children,
      EncounterContextProvider: ({ children }) => children,
      fetchSpecialtyContext: async () => {
        await window.contextReady;
        return window.specialtyOverride ?? { specialty: 'OBGYN', pregnancy: window.pregnancy };
      },
      upsertEncounter: async (_, payload, revision) => {
        window.writes.push({ payload, revision });
        return { updatedAt: revision + '+' };
      },
    };
    window.writes = [];
  });
  await page.addScriptTag({ content: '(() => {' + compile('', 'src/lib/pregnancy-trends.ts') + '})();' });
  await page.addScriptTag({ content: '(() => {' + compile('', 'src/lib/pediatric-trends.ts') + '})();' });
  await page.addScriptTag({ content: '(() => {' + compile('', 'src/lib/who-growth.ts') + '})();' });
  await page.addScriptTag({ content: '(() => {' + compile('', 'src/lib/who-growth-display.ts') + '})();' });
  for (const component of ['pediatric-who-growth', 'clinical-patient-banner', 'obstetric-fields', 'pregnancy-trends', 'pediatric-workspace', 'ultrasound-gallery', 'pregnancy-workspace', 'dashboard-sidebar', 'patient-profile-layout']) {
    await page.addScriptTag({ content: '(() => {' + compile(component) + '})();' });
  }
  await page.evaluate(() => {
    const panel = document.createElement('section');
    panel.className = 'emr-profile-panel';
    document.body.style.margin = '0';
    document.body.className = 'clinical-workspace';
    const layout = document.body.appendChild(document.createElement('div'));
    layout.className = 'workspace-layout fm-clinical-shell';
    const modules = layout.appendChild(document.createElement('div'));
    modules.style.display = 'contents';
    ReactDOM.createRoot(modules).render(React.createElement(exports.DashboardSidebar, {
      activeTab: 'clinical', roleCode: 'DOCTOR', onSelectTab() {},
    }));
    layout.appendChild(document.createElement('main')).appendChild(panel);
    panel.parentElement.className = 'workspace-main';

    const patient = { id: 'p', fullName: 'Pasien Sintetis', mrn: 'SIM-01', gender: 'FEMALE' };
    const registration = { id: 'r', patient, status: 'IN_PROGRESS', payerType: 'SELF_PAY', date: '2026-12-22' };
    const banner = React.createElement(exports.ClinicalPatientBanner, {
      queue: { registration, polyclinic: { name: 'Obstetri' }, displayNumber: 'OB-01' },
      summary: { patient, registration, allergies: { records: [] } }, contextReady: true,
      encounter: { registration, registrationId: 'r', status: 'IN_PROGRESS' },
    });
    const root = ReactDOM.createRoot(panel);
    const report = id => ({
      id, examType: 'OBSTETRIC', indication: 'test', cervixLengthMm: 30,
      diagnosticReport: { id: 'diag-' + id, encounterId: 'visit', status: 'DRAFT', conclusion: id },
      measurements: [{ id: 'm1', fetusId: 'a', bpdMm: 40, hcMm: 100 }, { id: 'm2', fetusId: 'b', bpdMm: 41, hcMm: 101 }],
    });
    window.pregnancy = { status: 'ACTIVE', verificationStatus: 'VERIFIED', visits: [], fetuses: [{id:'a', fetusNumber:1}, {id:'b', fetusNumber:2}], reports: [report('one'), report('two')] };
    const props = { token: 'local', patientId: 'patient', registrationId: 'reg', encounterId: 'visit', revision: '1',
      editable: true, onSaving() {}, onSaved: saved => render({ revision: saved.updatedAt }) };
    window.render = patch => {
      Object.assign(props, patch);
      root.render(React.createElement(exports.PatientProfileLayout, { banner, tab: 'encounter', onTab() {} },
        React.createElement(exports.PregnancyWorkspace, { ...props, key: props.encounterId }),
        React.createElement('form', { className: 'fm-soap-panel' },
          React.createElement(exports.ObstetricFields, { linked: true, readOnly: false }))));
    };
    render({});
  });
  const select = page.getByRole('combobox', { name: 'Laporan USG tersimpan' });
  const form = page.getByRole('form', { name: 'Editor USG' });
  const conclusion = form.getByRole('textbox', { name: 'Kesimpulan', exact: true });
  const save = form.getByText('Simpan draft USG', { exact: true });
  const snapshot = () => form.evaluate(el => Object.fromEntries(new FormData(el)));
  const render = patch => page.evaluate(p => render(p), patch);
  const open = name => page.getByRole('navigation', { name: 'Bagian obstetri' })
    .getByRole('button', { name, exact: true }).click();
  for (const width of [390, 1024, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    const toggle = page.getByRole('button', { name: /navigasi modul/ });
    if (await toggle.getAttribute('aria-expanded') === 'true') await toggle.click();
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('navigation', { name: 'Navigasi Modul Dashboard' })).toBeVisible();
    if (width === 390) await toggle.click();
    for (const name of ['Ringkasan', 'Antenatal Care', 'USG Obstetri', 'SOAP', 'Riwayat Kehamilan']) {
      await open(name);
      await expect(page.getByText('Pasien Sintetis')).toBeVisible();
      assert.equal(await page.locator('.fm-soap-panel').isVisible(), name === 'SOAP');
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ' overflow at ' + width);
    }
  }
  await open('SOAP');
  assert.equal(await page.locator('.fm-soap-panel').evaluate(form =>
    exports.readObstetricFields(new FormData(form), { gravida: 2, para: 1, abortus: 0, fundalHeightCm: 20 })), undefined);
  console.log('PASS SOAP omits shared ANC fields');
  await open('USG Obstetri');
  const fetalTabs = form.getByRole('tab');
  const active = form.getByRole('tabpanel');
  await expect(fetalTabs).toHaveCount(2);
  await fetalTabs.last().click();
  for (const width of [390, 1024, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    const toggle = page.getByRole('button', { name: /navigasi modul/ });
    if ((await toggle.getAttribute('aria-expanded') === 'true') === (width === 390)) await toggle.click();
    const columns = await active.locator('.fm-ob-biometry').first().evaluate(el =>
      getComputedStyle(el).gridTemplateColumns.split(' ').length);
    assert.equal(columns, width === 390 ? 1 : width === 1024 ? 2 : 4, 'Biometry at ' + width);
    const bpd = active.getByLabel('BPD (mm)');
    await bpd.scrollIntoViewIfNeeded();
    await bpd.focus();
    await page.keyboard.press('Tab');
    await expect(active.getByLabel('HC (mm)', { exact: true })).toBeFocused();
    for (const locator of [toggle, page.locator('.emr-profile-header'), page.locator('.fm-ob-nav'), bpd, save]) {
      // On mobile the obstetric navigation scrolls with the form to leave space for USG input.
      if (width === 390 && await locator.evaluate(el => el.matches('.fm-ob-nav'))) {
        await expect(locator).toHaveCSS('position', 'static');
        continue;
      }
      await expect(locator).toBeInViewport();
      assert.ok(await locator.evaluate(el => {
        const rect = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2));
      }), 'Occluded ' + locator + ' at ' + width);
    }
  }
  console.log('PASS sticky module, patient, section navigation and keyboard access at three widths');
  await expect(page.locator('.emr-profile-header')).toHaveCSS('position', 'sticky');
  assert.ok((await page.locator('.emr-profile-header').boundingBox()).y <= 1);
  console.log('PASS sticky synthetic patient banner');
  console.log('PASS five sections at 390, 1024 and 1440 px');
  await open('Antenatal Care');
  await page.getByLabel('Keluhan ibu').fill('Synthetic ANC');
  await open('SOAP');
  await render({ blocked: true });
  await expect(page.getByText(/Memverifikasi akses klinis/)).toBeVisible();
  await render({ blocked: false, token: 'access' });
  await open('Antenatal Care');
  await expect(page.getByLabel('Keluhan ibu')).toHaveValue('Synthetic ANC');
  await page.getByText('Simpan ANC', { exact: true }).click();
  await expect.poll(() => page.evaluate(() => writes[0]?.payload.obstetricAssessment.maternalSymptoms)).toBe('Synthetic ANC');
  await open('USG Obstetri');
  console.log('PASS ANC retention across SOAP, access check and context reload');
  await page.evaluate(() => {
    window.writes = [];
    window.originalReports = pregnancy.reports;
    pregnancy.reports = [];
    render({ token: 'empty' });
  });
  await expect(select.locator('option')).toHaveCount(1);
  await form.getByLabel('Jenis pemeriksaan').fill('OBSTETRIC');
  await conclusion.fill('Synthetic ultrasound');
  await fetalTabs.first().click();
  await active.getByLabel('BPD (mm)').fill('40');
  await page.evaluate(() => {
    window.contextReady = new Promise(resolve => { window.releaseContext = resolve; });
  });
  await save.click();
  await expect(page.getByText(/Memuat konteks spesialistik/)).toBeVisible();
  await page.evaluate(() => {
    const saved = structuredClone(originalReports[0]);
    saved.diagnosticReport.conclusion = writes[0].payload.ultrasoundDraft.conclusion;
    pregnancy.reports = [saved];
    releaseContext();
  });
  await expect(select.locator('option')).toHaveCount(2);
  await select.selectOption('one');
  await expect(form).toHaveAttribute('data-report-id', 'one');
  await expect(conclusion).toHaveValue('Synthetic ultrasound');
  await conclusion.fill('Synthetic edited ultrasound');
  await save.click();
  await expect.poll(() => page.evaluate(() => writes[1]?.payload.ultrasoundDraft)).toMatchObject({
    reportId: 'diag-one', examType: 'OBSTETRIC', conclusion: 'Synthetic edited ultrasound',
  });
  console.log('PASS create, delayed context reload, select populated draft and edit');
  await page.evaluate(() => {
    pregnancy.reports = originalReports;
    window.writes = [];
    render({ token: 'fixtures' });
  });
  await expect(select.locator('option')).toHaveCount(3);
  await select.selectOption('one');
  await expect(conclusion).toHaveValue('one');
  const initial = await snapshot();
  assert.equal(initial.examType, 'OBSTETRIC');
  assert.equal(initial.abpdMm, '40');
  assert.equal(initial.bbpdMm, '41');
  console.log('PASS hydration');
  await conclusion.fill('edited');
  const bpd = active.getByLabel('BPD (mm)');
  await fetalTabs.first().click();
  await bpd.fill('42');
  await fetalTabs.first().press('ArrowRight');
  await expect(bpd).toHaveValue('41');
  await bpd.fill('43');
  await active.getByLabel('Presentasi').fill('Synthetic B');
  await expect(fetalTabs.last()).toContainText('3 dari 14 kolom terisi');
  await fetalTabs.last().press('Home');
  await expect(bpd).toHaveValue('42');
  await expect(active.getByLabel('Presentasi')).toHaveValue('');
  await expect(fetalTabs.first()).toContainText('2 dari 14 kolom terisi');
  await bpd.fill('-1');
  await fetalTabs.last().click();
  await save.click();
  await expect(bpd).toBeFocused();
  await bpd.fill('42');
  assert.equal(await page.evaluate(() => writes.length), 0);
  await open('Riwayat Kehamilan');
  await open('USG Obstetri');
  await render({ blocked: true });
  await expect(form).toBeAttached();
  await render({ blocked: false, token: 'refresh' });
  await expect(conclusion).toHaveValue('edited');
  await save.click({ trial: true });
  assert.deepEqual(await snapshot(), { ...initial, abpdMm: '42', bbpdMm: '43', bpresentation: 'Synthetic B', conclusion: 'edited' });
  console.log('PASS access check and refresh');
  await page.evaluate(() => { window.first = pregnancy.reports.shift(); render({ token: 'missing' }); });
  await expect(page.getByText('Laporan yang dipilih tidak tersedia.')).toBeVisible();
  await expect(form).toHaveCount(0);
  await page.evaluate(() => { pregnancy.reports.unshift(first); render({ token: 'restored' }); });
  await expect(conclusion).toHaveValue('edited');
  console.log('PASS missing report and restoration');
  await save.click();
  await expect.poll(() => page.evaluate(() => writes.length)).toBe(1);
  const draft = await page.evaluate(() => writes[0].payload.ultrasoundDraft);
  assert.equal(draft.reportId, 'diag-one');
  assert.equal(draft.examType, 'OBSTETRIC');
  assert.equal(draft.conclusion, 'edited');
  assert.deepEqual(draft.measurements.map(m => [m.fetusId,m.bpdMm,m.hcMm]), [['a',42,100],['b',43,101]]);
  assert.equal(draft.measurements[1].presentation, 'Synthetic B');
  console.log('PASS independent fetal edits and retained HC measurements');
  await select.selectOption('two');
  await expect(conclusion).toHaveValue('two');
  console.log('PASS report switch');
  page.once('dialog', d => d.accept());
  await form.getByText('Finalisasi laporan USG').click();
  await expect.poll(() => page.evaluate(() => writes[1]?.payload.finalizeUltrasoundId)).toBe('diag-two');
  await page.evaluate(() => { pregnancy.reports[1].diagnosticReport.status = 'FINAL'; render({ token: 'final' }); });
  await form.getByLabel('Alasan koreksi').fill('reason');
  await form.getByText('Simpan draft koreksi').click();
  await expect.poll(() => page.evaluate(() => writes[2]?.payload.ultrasoundDraft.supersedesId)).toBe('diag-two');
  console.log('PASS finalization and correction payload');
  await conclusion.fill('unsaved');
  await render({ revision: 'newer' });
  await expect(conclusion).toHaveValue('unsaved');
  await expect(form.getByText('Simpan draft koreksi')).toBeDisabled();
  console.log('PASS stale revision');
  await render({ encounterId: 'next', patientId: 'other', registrationId: 'next-reg' });
  await open('USG Obstetri');
  await expect(select).toHaveValue('');
  await expect(conclusion).toHaveValue('');
  await expect(select.locator('option')).toHaveCount(1);
  console.log('PASS encounter isolation');
  await expect(page.locator('.fm-usg-gallery:visible')).toHaveCount(0);
  await page.evaluate(() => {
    window.twins = pregnancy.fetuses;
    pregnancy.fetuses = [twins[1]];
    window.twinMeasurements = pregnancy.reports[0].measurements;
    pregnancy.reports[0].measurements = twinMeasurements.filter(m => m.fetusId === 'b');
    render({ token: 'single', encounterId: 'visit', patientId: 'patient', registrationId: 'reg' });
  });
  await open('USG Obstetri');
  await expect(fetalTabs).toHaveCount(1);
  await expect(fetalTabs.first()).toContainText('Janin 2');
  await select.selectOption('one');
  await expect(bpd).toHaveValue('41');
  await page.evaluate(() => {
    window.mediaUploads = [];
    pregnancy.imageLimit = 20;
    pregnancy.imageBytes = 10485760;
    pregnancy.reports[0].images = [];
  });
  const singleMedia = page.locator('.fm-usg-gallery:visible').first();
  await expect(singleMedia.locator('.fm-usg-grid input[type=file]')).toHaveCount(2);
  await expect(singleMedia.getByRole('combobox').first().locator('option')).toHaveText(['Temuan umum','Janin 2']);
  const fixture = {name:'Synthetic.png',mimeType:'image/png',buffer:Buffer.from('synthetic')};
  const picker = singleMedia.locator('.fm-usg-grid input[type=file]').first();
  const originalInput = await picker.elementHandle();
  await render({ blocked: true });
  await expect(page.getByText(/Memverifikasi akses klinis/)).toBeVisible();
  assert.ok(await originalInput.evaluate(input => input.isConnected));
  await picker.setInputFiles([fixture,fixture]);
  await expect(singleMedia.getByText(/Menunggu konfirmasi akses/i)).toBeVisible();
  assert.equal(await page.evaluate(() => mediaUploads.length), 0);
  await render({ blocked: false });
  await expect.poll(() => page.evaluate(() => mediaUploads.length)).toBe(2);
  await expect(singleMedia).toBeVisible();
  const batch = await page.evaluate(() => mediaUploads);
  assert.deepEqual(batch.map(row => [row[0],row[3],row[4]]),[['diag-one','4D','b'],['diag-one','4D','b']]);
  assert.equal(batch[1][1],batch[0][1]+'+');
  await expect(bpd).toHaveValue('41');
  await bpd.fill('44');
  await save.click();
  await expect.poll(() => page.evaluate(() => writes[3]?.payload.ultrasoundDraft.measurements.map(m => [m.fetusId, m.bpdMm])))
    .toEqual([['b', 44]]);
  await page.evaluate(() => { pregnancy.fetuses = twins; pregnancy.reports[0].measurements = twinMeasurements; });
  console.log('PASS single fetus retains recorded identity and saves one measurement');
  await page.evaluate(() => {
    pregnancy.imageBytes = 10485760;
    pregnancy.imageLimit = 20;
    const report = pregnancy.reports[0];
    Object.assign(report.diagnosticReport, { status:'DRAFT', encounter: { encounterNumber:'SYN-1',
      registration:{patient:{fullName:'Pasien Sintetis',mrn:'SIM-01'}} } });
    report.images = Array.from({length:12},(_,i)=>({id:'synthetic-' + i, fetusId:i<6?'a':'b', sortOrder:i+1,
      includeInPrint:i!==5, examType:'4D',caption:'Synthetic image '+i}));
    pregnancy.reports[1].images = [];
    render({ token: 'media' });
    window.print = () => { window.authorizedSheet = document.querySelector('.fm-usg-paper')?.dataset.official; };
  });
  await open('USG Obstetri');
  await select.selectOption('one');
  const gallery = page.locator('.fm-usg-gallery:visible').first();
  await expect(gallery.locator('article')).toHaveCount(12);
  await gallery.getByRole('button', { name: /^Janin 2/ }).click();
  await expect(gallery.locator('article')).toHaveCount(6);
  await expect(gallery.locator('article input[type=text],article input:not([type])').first()).toHaveValue('Synthetic image 6');
  await gallery.getByRole('button', { name: /^Temuan umum/ }).click();
  await expect(gallery.locator('article')).toHaveCount(0);
  await gallery.locator('button').first().click();
  const modal = page.locator('.fm-usg-modal');
  await expect(modal.locator('.fm-usg-watermark')).toContainText('DRAF');
  await expect(modal.locator('figure img')).toHaveCount(11);
  await expect(modal.getByText(/Cetak A4/)).toHaveCount(0);
  await modal.locator('header button').click();
  await page.evaluate(() => {
    Object.assign(pregnancy.reports[0].diagnosticReport, {status:'FINAL',verifiedAt:'2026-12-26T00:00:00Z',verifiedBy:{fullName:'Synthetic doctor'}});
    render({token:'final-media'});
  });
  await expect(gallery).toBeVisible();
  await expect(gallery.locator('input[type=file]')).toHaveCount(0);
  await gallery.locator('button').first().click();
  await expect(modal.locator('figure img')).toHaveCount(11);
  await modal.getByText(/Cetak A4/).click();
  await expect.poll(() => page.evaluate(() => window.authorizedSheet)).toBe('true');
  await page.emulateMedia({ media:'print' });
  await modal.locator('article').evaluate(el => el.setAttribute('data-official','true'));
  await expect(modal.locator('figure')).toHaveCount(11);
  const pair = modal.locator('.fm-usg-pair').first();
  await expect(pair).toHaveCSS('break-inside','avoid');
  assert.equal(await pair.evaluate(el => getComputedStyle(el).gridTemplateColumns.split(' ').length),2);
  const pdf = await page.pdf({preferCSSPageSize:true});
  const pages = pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length ?? 0;
  assert.ok(pages >= 2 && pages <= 5, 'unexpected page count '+pages);
  await page.emulateMedia({ media:'screen' });
  await modal.locator('header button').click();
  await render({ encounterId:'next', patientId:'other', registrationId:'next-reg' });
  console.log('PASS twin filtering, draft watermark, print authorization, selected images and A4 PDF',pages);
  // New EMR-05C read-only projection; no clinical writes in this test.
  const writesBeforeTrends = await page.evaluate(() => writes.length);
  await page.evaluate(() => {
    const at = '2026-12-22T00:00:00Z';
    pregnancy.id = 'episode-trends';
    pregnancy.truncated = true;
    pregnancy.visits = [{ id: 'visit-1', status: 'SIGNED', registration: { registrationDate: at },
      vitalSigns: [{ id: 'v1', recordedAt: at, measuredAt: null, systolicBp: 120 }],
      e02ClnFetalAssessmentEncounterId: [{ id: 'assess-b', fetusId: 'b', heartRateBpm: 141, notes: '  ' }, { id: 'assess-a', fetusId: 'a', heartRateBpm: 140 }], obstetricAssessment: { fundalHeightCm: 20, abortus: 0 },
    }];
    pregnancy.fetuses = [{ id: 'b', fetusNumber: 2 }, { id: 'a', fetusNumber: 1 }];
    const report = (id, status, superseded, a, b) => ({
      id, examAt: at, diagnosticReport: { id: 'diag-' + id, encounterId: 'next',
        status, superseded, verifiedAt: status === 'DRAFT' ? null : at },
      measurements: [{ id: id + 'b', fetusId: 'b', measuredAt: at, bpdMm: b },
        { id: id + 'a', fetusId: 'a', measuredAt: at, bpdMm: a }],
    });
    pregnancy.reports = [report('original', 'FINAL', true, 30, 31),
      report('corrected', 'CORRECTED', false, 42, 43), report('draft', 'DRAFT', false, 99, 99)];
    render({ token: 'trends' });
  });
  await open('Riwayat Kehamilan');
  const trends = page.getByRole('region', { name: 'Tren kehamilan aktual' });
  await expect(trends.getByText('120 mmHg', { exact: true })).toBeVisible();
  await expect(trends.getByText(/tren ini tidak lengkap/)).toBeVisible();
  await trends.getByRole('combobox', { name: 'Parameter tren ibu' }).selectOption('weightKg');
  await expect(trends.getByText('Tidak tercatat', { exact: true }).first()).toBeVisible();
  await trends.getByRole('combobox', { name: 'Parameter tren janin' }).selectOption('bpdMm');
  const values = trends.getByRole('list', { name: 'Observasi BPD' });
  await expect(values.getByRole('listitem')).toHaveCount(1);
  await expect(values).toContainText('42 mm');
  const fetusPicker = trends.getByRole('combobox', { name: 'Janin untuk tren' });
  await expect(fetusPicker.locator('option')).toHaveText(['Janin 1', 'Janin 2']);
  await expect(trends.getByText(/Skala batang 0–43 mm/)).toBeVisible();
  assert.ok(Math.abs(await values.locator('.fm-trend-track span').evaluate(el => parseFloat(el.style.width)) - 42 / 43 * 100) < 0.01);
  await trends.getByRole('combobox', { name: 'Janin untuk tren' }).selectOption('b');
  await expect(values).toContainText('43 mm');
  await expect(values).not.toContainText('42 mm');
  await expect(trends.getByText(/Skala batang 0–43 mm/)).toBeVisible();
  assert.equal(await values.locator('.fm-trend-track span').evaluate(el => el.style.width), '100%');
  const ancHistory = page.locator('.fm-ob-history').filter({ has: page.getByRole('heading', { name: 'Riwayat pemeriksaan antenatal' }) });
  await ancHistory.locator('summary').click();
  await expect(ancHistory.locator('.fm-ob-history-fetus h4')).toHaveText(['Janin 1', 'Janin 2']);
  await expect(ancHistory.locator('dd').filter({ hasText: /^0$/ })).toHaveCount(1);
  await expect(ancHistory.locator('.fm-ob-history-fetus').last().locator('dd').last()).toHaveText('—');
  const ultrasoundHistory = page.locator('.fm-ob-history').filter({ has: page.getByRole('heading', { name: 'Riwayat USG terstruktur' }) });
  await expect(ultrasoundHistory.locator('summary[data-status=FINAL]')).toContainText('Final · Digantikan');
  const corrected = ultrasoundHistory.locator('summary[data-status=CORRECTED]');
  await expect(corrected).toContainText('Koreksi final');
  await corrected.click();
  await expect(ultrasoundHistory.locator('details[open] .fm-ob-history-fetus h4')).toHaveText([/^Janin 1 ·/, /^Janin 2 ·/]);
  for (const width of [390, 1024, 1440]) {
    await page.setViewportSize({ width, height: 850 });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'trend overflow at ' + width);
  }
  await open('USG Obstetri');
  await expect(ultrasoundHistory.locator('details[open] .fm-usg-gallery')).toHaveCount(1);
  await expect(ultrasoundHistory.locator('details:not([open]) img')).toHaveCount(0);
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const patientHeader = page.locator('.emr-profile-header');
  await expect(patientHeader).toHaveCSS('position', 'sticky');
  await expect(patientHeader).toBeInViewport();
  await expect(page.getByText('Pasien Sintetis')).toBeInViewport();
  await expect(page.locator('.fm-ob-nav')).toBeInViewport();
  assert.equal(await page.evaluate(() => writes.length), writesBeforeTrends);
  console.log('PASS actual trend projection, twin separation, effective revision, responsive layout and report galleries');


  // EMR-06B: actual pediatric projection, shared SOAP and no new write controls.
  await page.evaluate(() => {
    const old = '2026-11-22T00:00:00Z', now = '2026-12-22T00:00:00Z';
    window.specialtyOverride = { specialty: 'PEDIATRIC', mode: 'PEDIATRIC_LINKED', pregnancy: null,
      pediatric: {currentEncounterId:'child', truncated:true, visits:[
        {id:'child',status:'IN_PROGRESS',registration:{registrationDate:now},vitalSigns:[
          {id:'v2',measuredAt:now,recordedAt:now,weightKg:8.5,heightCm:70,headCircumferenceCm:null,midUpperArmCircumferenceCm:0}],
          e02ClnPediatricAssessmentEncounterId:{assessmentType:'Synthetic pediatric',historySource:'Synthetic caregiver'}},
        {id:'older',status:'SIGNED',registration:{registrationDate:old},vitalSigns:[
          {id:'v1',measuredAt:null,recordedAt:old,weightKg:7.5,heightCm:67}],
          e02ClnPediatricAssessmentEncounterId:null}]}};
    render({encounterId:'child',patientId:'child-patient',registrationId:'child-registration',token:'child'});
  });
  await expect(page.getByRole('heading',{name:'Kesehatan anak'})).toBeVisible();
  await expect(page.getByText('Synthetic pediatric',{exact:true})).toBeVisible();
  const childNav = page.getByRole('navigation',{name:'Bagian spesialis anak'});
  const metrics = page.locator('.fm-pediatric .fm-ob-metrics dd').filter({hasText:/^0 cm$/});
  await expect(metrics).toBeVisible();
  await expect(page.locator('.fm-soap-panel')).toBeHidden();
  await childNav.getByRole('button',{name:'Pertumbuhan'}).click();
  const childTrends = page.getByRole('region',{name:'Tren antropometri aktual'});
  await expect(page.getByRole('region',{name:'Referensi pertumbuhan WHO'}).getByText(/belum diimpor dan divalidasi/)).toBeVisible();
  await expect(page.getByRole('group',{name:/Kurva referensi/})).toHaveCount(0);
  await expect(childTrends.getByText('7,5 kg',{exact:true})).toBeVisible();
  await expect(childTrends.getByText('8,5 kg',{exact:true})).toBeVisible();
  await expect(childTrends.getByText(/Waktu pencatatan/)).toBeVisible();
  await expect(childTrends.getByText(/Tren mungkin tidak lengkap/)).toBeVisible();
  await childTrends.getByLabel('Parameter antropometri').selectOption('headCircumferenceCm');
  await expect(childTrends.getByText(/Tidak tercatat/)).toHaveCount(2);
  await childNav.getByRole('button',{name:'Riwayat Anak'}).click();
  await expect(page.locator('.fm-pediatric details')).toHaveCount(2);
  await page.locator('.fm-pediatric details summary').last().click();
  await expect(page.locator('.fm-pediatric details').last()).toContainText('7,5 kg');
  for (const width of [390,1024,1440]) {
    await page.setViewportSize({width,height:850});
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'pediatric overflow at ' + width);
  }
  await childNav.getByRole('button',{name:'SOAP'}).click();
  await expect(page.locator('.fm-soap-panel')).toBeVisible();
  await render({blocked:true});
  await expect(page.getByRole('heading',{name:'Kesehatan anak'})).toHaveCount(0);
  await render({blocked:false,token:'child-renewed'});
  await expect(page.getByRole('heading',{name:'Kesehatan anak'})).toBeVisible();
  await render({encounterId:'other-child',patientId:'other-child',registrationId:'other-reg'});
  await expect(page.getByText('Konteks spesialis anak tidak sesuai. Muat ulang kunjungan.')).toBeVisible();
  await expect(page.getByRole('heading',{name:'Kesehatan anak'})).toHaveCount(0);
  await page.evaluate(() => {
    window.specialtyOverride={specialty:'GENERAL',pregnancy:null};
    render({token:'general'});
  });
  await expect(page.locator('.fm-soap-panel')).toBeVisible();
  await expect(page.getByRole('navigation',{name:'Bagian spesialis anak'})).toHaveCount(0);
  assert.equal(await page.evaluate(() => writes.length), writesBeforeTrends);
  console.log('PASS pediatric summary, trends, history, shared SOAP, access and encounter isolation');
  // Signed observations render as text, without hydrating writable form state.
  await page.evaluate(() => {
    const host = document.body.appendChild(document.createElement('div'));
    host.id = 'signed-pediatric-check'; host.className = 'fm-pediatric-soap';
    const latest = {id:'latest',recordedAt:'2026-12-22T17:00:00Z',weightKg:'13.50',heightCm:95,headCircumferenceCm:null,midUpperArmCircumferenceCm:0};
    const older = {id:'older',recordedAt:'2026-11-22T01:00:00Z',weightKg:99,headCircumferenceCm:48};
    ReactDOM.createRoot(host).render(React.createElement(React.Fragment, null,
      React.createElement(exports.PediatricRecordedVitals,{vital:latest}),
      React.createElement(exports.PediatricVitalHistory,{observations:[latest,older]})));
  });
  const signedChild = page.locator('#signed-pediatric-check');
  const readOnly = signedChild.getByRole('region',{name:'Antropometri tercatat'});
  await expect(readOnly.getByText('13,50 kg',{exact:true})).toBeVisible();
  await expect(readOnly.getByText('0 cm',{exact:true})).toBeVisible();
  await expect(readOnly.getByText('—',{exact:true})).toHaveCount(1);
  await expect(readOnly.getByText('99 kg',{exact:true})).toHaveCount(0);
  await expect(signedChild.locator('input,textarea,button')).toHaveCount(0);
  const vitalHistory = signedChild.getByRole('region',{name:'Riwayat TTV'});
  await vitalHistory.locator('summary').last().click();
  await expect(vitalHistory.getByText('99 kg',{exact:true})).toBeVisible();
  assert.equal(await page.evaluate(() => writes.length), writesBeforeTrends);
  console.log('PASS signed pediatric persisted values, missing vs zero and historical isolation');


} finally {
  await browser.close();
}
