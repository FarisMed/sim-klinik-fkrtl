import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import ts from 'typescript';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const require = createRequire(import.meta.url);
for (const ext of ['.ts', '.tsx']) {
  require.extensions[ext] = (module, file) => {
    const { outputText } = ts.transpileModule(readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 },
      fileName: file,
    });
    module._compile(outputText, file);
  };
}
const { DoctorWorkspaceView } = require('../src/components/doctor-workspace-overview.tsx');
const { fetchDoctorWorkspace } = require('../src/lib/doctor-workspace-api.ts');
const { canAccess } = require('../src/lib/dashboard-access.ts');
const session = {
  id: 'session', polyclinic: { id: 'unit', name: 'Poli Sintetis' }, sessionDate: '2026-12-24T00:00:00Z',
  startsAt: '08:00', endsAt: '10:00', status: 'OPEN', capacity: 10,
  openedAt: '2026-12-24T01:00:00Z', closedAt: null,
  location: { id: 'room', code: 'R1', name: 'Ruang Sintetis' },
};
const row = {
  queueId: 'queue', registrationId: 'registration', patientId: 'patient', patientName: 'Pasien Sintetis',
  encounterId: 'encounter', displayNumber: 'A001', category: 'examining', status: 'IN_SERVICE',
  readyAt: null, calledAt: null, serviceStartAt: null,
};
const snapshot = {
  counts: { total: 1, ready: 0, preliminary: 0, called: 0, examining: 1, finished: 0, skipped: 0, reconcile: 0 },
  bookings: 0, queue: [row], next: null, activeVisit: row,
  blockers: { active: true, unfinished: true, otherSession: false, inconsistentPause: false },
  allowedActions: [], allowedQueueActions: ['CONTINUE_EXAM'], pauseCount: 0, elapsedMs: 0, pausedMs: 0, practiceMs: 0,
};
const data = {
  specialty: { id: 'specialty', code: 'GENERAL', name: 'Umum' },
  clinicDate: '2026-12-24T00:00:00Z', serverTime: '2026-12-24T01:00:00Z',
  sessions: [session], selectedSessionId: 'session', selected: snapshot,
};
const render = state => renderToStaticMarkup(React.createElement(DoctorWorkspaceView, {
  state, fullName: 'Dokter Sintetis', onSelect() {}, onReload() {}, legacy: React.createElement('p', null, 'Legacy'),
}));

test('renders authorized session, specialty, location, patient and disabled controls', () => {
  const html = render({ kind: 'ready', data });
  for (const label of ['Dokter Sintetis', 'Umum', 'Poli Sintetis', 'Ruang Sintetis', 'A001', 'Pasien Sintetis', 'Sedang diperiksa', 'Encounter tersedia']) assert.ok(html.includes(label), label);
  for (const label of ['Mulai Praktik', 'Panggil Pasien Berikutnya', 'Jeda Pelayanan', 'Lanjutkan Praktik', 'Akhiri Praktik']) {
    assert.match(html, new RegExp('<button[^>]*disabled[^>]*>' + label + '</button>'));
  }
  assert.doesNotMatch(html, /registrationId|patientId|encounterId/);
});
test('renders null metadata, empty queue, and no active visit', () => {
  const html = render({ kind: 'ready', data: { ...data, specialty: null, sessions: [{ ...session, location: null }],
    selected: { ...snapshot, counts: { ...snapshot.counts, total: 0, examining: 0 }, queue: [], activeVisit: null } } });
  for (const label of ['Spesialisasi belum tersedia', 'Lokasi praktik belum tersedia', 'Belum ada antrean pasien', 'Tidak ada pemeriksaan aktif']) assert.ok(html.includes(label), label);
  assert.doesNotMatch(html, /Pasien Sintetis/);
});
test('empty schedule and multiple unselected sessions do not display stale patients', () => {
  const empty = render({ kind: 'ready', data: { ...data, sessions: [], selectedSessionId: null, selected: null } });
  assert.match(empty, /Belum ada sesi praktik/);
  const unselected = render({ kind: 'ready', data: { ...data, sessions: [session, { ...session, id: 'second' }], selectedSessionId: null, selected: null } });
  assert.match(unselected, /Pilih sesi praktik/);
  assert.doesNotMatch(empty + unselected, /Pasien Sintetis/);
});
test('loading, denied, unavailable, conflict, error and disabled rendering', () => {
  for (const [kind, expected] of [['loading', 'Memuat ruang kerja'], ['denied', 'ditolak'], ['unavailable', 'tidak tersedia'], ['conflict', 'direkonsiliasi'], ['error', 'Gagal memuat'], ['disabled', 'Legacy']]) {
    const html = render({ kind });
    assert.ok(html.includes(expected), kind);
    assert.doesNotMatch(html, /Pasien Sintetis/);
  }
});
test('GET client passes exact selected session, bearer, no cache and handles failures', async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async (url, init) => {
      assert.match(url, /\/reg\/doctor-workspace\?sessionId=session$/);
      assert.equal(init.method, 'GET'); assert.equal(init.cache, 'no-store');
      assert.equal(init.headers.Authorization, 'Bearer synthetic');
      return Response.json(data);
    };
    assert.deepEqual(await fetchDoctorWorkspace('synthetic', 'session'), { kind: 'ready', data });
    for (const [status, message, kind] of [[404, 'Workspace dokter belum diaktifkan.', 'disabled'], [404, 'Sesi dokter tidak tersedia.', 'unavailable'], [403, '', 'denied'], [401, '', 'denied'], [409, '', 'conflict'], [500, '', 'error']]) {
      globalThis.fetch = async () => Response.json({ message }, { status });
      assert.deepEqual(await fetchDoctorWorkspace('synthetic'), { kind });
    }
    globalThis.fetch = async () => Response.json(data);
    assert.deepEqual(await fetchDoctorWorkspace('synthetic', 'foreign'), { kind: 'unavailable' });
    globalThis.fetch = async () => { throw Error('network'); };
    assert.deepEqual(await fetchDoctorWorkspace('synthetic'), { kind: 'error' });
  } finally { globalThis.fetch = original; }
});
test('doctor-only overview branch and existing role navigation', () => {
  const page = readFileSync(new URL('../src/app/dashboard/page.tsx', import.meta.url), 'utf8');
  assert.match(page, /roleCode === 'DOCTOR' \? <DoctorWorkspaceOverview/);
  assert.match(page, /roleCode === 'ADMIN' \? <AdminOverview/);
  assert.match(page, /activeTab === 'clinical'.*<ClinicalEmrPanel/);
  assert.equal(canAccess('DOCTOR', 'clinical'), true);
  assert.equal(canAccess('NURSE', 'clinical'), true);
  assert.equal(canAccess('ADMIN', 'clinical'), false);
  assert.equal(canAccess('CASHIER', 'clinical'), false);
});
