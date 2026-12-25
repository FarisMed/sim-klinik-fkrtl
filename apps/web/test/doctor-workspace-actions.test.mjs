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
const { sendSessionCommand, fetchDoctorWorkspace } = require('../src/lib/doctor-workspace-api.ts');
const { actionAvailable, createCommand, contextFor, sameContext, currentCommand, commandRevision, executeCommand, restoreCommand } = require('../src/lib/doctor-workspace-commands.ts');
const { PracticeControls, DoctorWorkspaceView } = require('../src/components/doctor-workspace-overview.tsx');
const ctx = { actorId: 'doctor', sessionId: 'session', unitId: 'unit' };
const data = {
  specialty: null, clinicDate: '2026-12-24T00:00:00Z', serverTime: '2026-12-24T01:00:00Z',
  sessions: [{ id: 'session', polyclinic: { id: 'unit', name: 'Poli' }, status: 'OPEN', startsAt: '08:00', endsAt: '10:00', location: null }],
  selectedSessionId: 'session', selected: { allowedActions: ['OPEN', 'CALL_NEXT', 'PAUSE', 'RESUME', 'CLOSE'], next: { queueId: 'queue' } },
};
const uuid = () => '00000000-0000-4000-8000-000000000001';
const receipt = (command, replayed = false) => ({ kind: 'success', receipt: {
  requestId: command.requestId, sessionId: 'session', action: command.action,
  queueId: command.expectedQueueId ?? null, replayed,
} });
const labels = { OPEN: 'Mulai Praktik', CALL_NEXT: 'Panggil Pasien Berikutnya', PAUSE: 'Jeda Pelayanan', RESUME: 'Lanjutkan Praktik', CLOSE: 'Akhiri Praktik' };
const render = (workspace, entry = null, context = ctx) => renderToStaticMarkup(React.createElement(PracticeControls, {
  data: workspace, controls: { context, entry, message: '', onAction() {}, onRetry() {} },
}));
const button = (html, label) => html.match(new RegExp('<button[^>]*>' + label + '</button>'))?.[0];

test('all five commands serialize only actual DTO fields and validate receipt', async () => {
  const oldFetch = globalThis.fetch;
  try {
    for (const action of Object.keys(labels)) {
      const command = createCommand(data, action, action === 'PAUSE' ? 'REST' : undefined, uuid);
      globalThis.fetch = async (url, init) => {
        assert.match(url, new RegExp('/reg/doctor-workspace/sessions/session/commands/' + action + '$'));
        assert.equal(init.method, 'POST');
        assert.equal(init.headers.Authorization, 'Bearer synthetic');
        const expected = action === 'PAUSE' ? { requestId: uuid(), reason: 'REST' } :
          action === 'CALL_NEXT' ? { requestId: uuid(), expectedQueueId: 'queue' } : { requestId: uuid() };
        assert.deepEqual(JSON.parse(init.body), expected);
        return Response.json(receipt(command).receipt);
      };
      assert.deepEqual(await sendSessionCommand('synthetic', 'session', command), receipt(command));
    }
    assert.deepEqual(createCommand(data, 'PAUSE', undefined, uuid), { action: 'PAUSE', requestId: uuid() });
  } finally { globalThis.fetch = oldFetch; }
});
test('only backend allowed actions are enabled, and call requires server candidate', () => {
  for (const action of Object.keys(labels)) {
    const workspace = { ...data, selected: { ...data.selected, allowedActions: [action] } };
    const html = render(workspace);
    for (const [other, label] of Object.entries(labels)) {
      assert.ok(button(html, label));
      assert.equal(/\sdisabled(?:=|\s|>)/.test(button(html, label)), other !== action);
    }
    if (action === 'PAUSE') {
      assert.match(html, /Alasan jeda \(opsional\)/);
      for (const reason of ['REST', 'EMERGENCY', 'OTHER']) assert.ok(html.includes('value="' + reason + '"'));
    }
  }
  const noCandidate = { ...data, selected: { ...data.selected, next: null } };
  assert.equal(actionAvailable(noCandidate, 'CALL_NEXT'), false);
  assert.equal(createCommand(noCandidate, 'CALL_NEXT', undefined, uuid), null);
  assert.match(button(render(noCandidate), labels.CALL_NEXT), /\sdisabled(?:=|\s|>)/);
});
test('close confirmation is explicit and cancellation is available in source', () => {
  const source = readFileSync(new URL('../src/components/doctor-workspace-overview.tsx', import.meta.url), 'utf8');
  assert.match(source, /if \(action === 'CLOSE'\) setConfirmClose\(true\)/);
  assert.match(source, /confirmClose && available\('CLOSE'\)/);
  assert.match(source, /onAction\('CLOSE'\).*Ya, akhiri praktik/);
  assert.match(source, /setConfirmClose\(false\)\}>Batal/);
  assert.doesNotMatch(render(data), /Ya, akhiri praktik/);
});
test('pending submission is synchronous and duplicate/concurrent action is rejected', async () => {
  const context = { ...ctx, actorId: 'duplicate-test' };
  const command = createCommand(data, 'OPEN', undefined, uuid);
  let release;
  let requests = 0;
  const send = async () => { requests++; return new Promise(resolve => { release = resolve; }); };
  const pending = executeCommand('token', context, command, false, send);
  assert.equal(currentCommand(context.actorId).phase, 'pending');
  for (const label of Object.values(labels)) assert.match(button(render(data, currentCommand(context.actorId), context), label), /\sdisabled(?:=|\s|>)/);
  assert.equal(await executeCommand('token', context, createCommand(data, 'CLOSE', undefined, uuid), false, send), null);
  assert.equal(requests, 1);
  release(receipt(command));
  assert.deepEqual(await pending, receipt(command));
  assert.equal(currentCommand(context.actorId), null);
  assert.equal(commandRevision(context.actorId), 2);
});
test('uncertain retry uses exact original payload, blocks cross-doctor/unit/session replay', async () => {
  const context = { ...ctx, actorId: 'retry-test' };
  const command = createCommand(data, 'CALL_NEXT', undefined, uuid);
  const uncertain = await executeCommand('token', context, command, false, async () => ({ kind: 'uncertain' }));
  assert.equal(uncertain.kind, 'uncertain');
  assert.match(render(data, currentCommand(context.actorId), context), /Coba kembali tindakan/);
  for (const wrong of [{ ...context, actorId: 'other' }, { ...context, unitId: 'other' }, { ...context, sessionId: 'other' }]) {
    assert.equal(sameContext(context, wrong), false);
    assert.equal(await executeCommand('token', wrong, command, true, () => { throw Error('must not send'); }), null);
  }
  assert.equal(await executeCommand('token', context, { ...command, requestId: 'new' }, true), null);
  const denied = await executeCommand('token', context, command, true, async () => ({ kind: 'denied' }));
  assert.equal(denied.kind, 'denied');
  assert.equal(currentCommand(context.actorId).phase, 'uncertain');
  const result = await executeCommand('token', context, { ...command, expectedQueueId: 'changed' }, true, async (token, id, payload) => {
    assert.deepEqual(payload, command);
    return receipt(command, true);
  });
  assert.equal(result.receipt.replayed, true);
  assert.equal(currentCommand(context.actorId), null);
});
test('HTTP conflicts and invalid states are definitive; network/server/bad receipt are uncertain', async () => {
  const oldFetch = globalThis.fetch;
  const command = createCommand(data, 'RESUME', undefined, uuid);
  try {
    for (const [status, kind] of [[400, 'invalid'], [401, 'denied'], [403, 'denied'], [404, 'unavailable'], [409, 'conflict'], [500, 'uncertain']]) {
      globalThis.fetch = async () => new Response(null, { status });
      assert.deepEqual(await sendSessionCommand('token', 'session', command), { kind });
    }
    globalThis.fetch = async () => Response.json({ ...receipt(command).receipt, sessionId: 'wrong' });
    assert.deepEqual(await sendSessionCommand('token', 'session', command), { kind: 'uncertain' });
    globalThis.fetch = async () => { throw Error('network'); };
    assert.deepEqual(await sendSessionCommand('token', 'session', command), { kind: 'uncertain' });
  } finally { globalThis.fetch = oldFetch; }
});
test('restore pending command after reload as uncertain in same actor context', async () => {
  const context = { ...ctx, actorId: 'restored' };
  const command = createCommand(data, 'PAUSE', 'EMERGENCY', uuid);
  const prior = globalThis.sessionStorage;
  globalThis.sessionStorage = { getItem: () => JSON.stringify({ context, command, phase: 'pending' }), removeItem() {}, setItem() {} };
  try {
    restoreCommand(context.actorId);
    assert.equal(currentCommand(context.actorId).phase, 'uncertain');
    assert.deepEqual(currentCommand(context.actorId).command, command);
    await executeCommand('token', context, command, true, async () => receipt(command, true));
  } finally { globalThis.sessionStorage = prior; }
});
test('refresh and context guards use command revisions, exact session and abort stale reads', () => {
  assert.deepEqual(contextFor('doctor', data), ctx);
  assert.equal(contextFor('doctor', { ...data, selectedSessionId: 'other' }), null);
  const source = readFileSync(new URL('../src/components/doctor-workspace-overview.tsx', import.meta.url), 'utf8');
  assert.match(source, /fetchDoctorWorkspace\(token, request.sessionId, controller.signal\)/);
  assert.match(source, /if \(!controller.signal.aborted\)/);
  assert.match(source, /result.commandVersion === commandVersion/);
  assert.match(source, /commandRevision\(actorId\) !== commandVersion/);
  assert.match(source, /latest.current.actorId !== actorId/);
  assert.match(source, /sessionId: context.sessionId, revision: request.revision \+ 1/);
  assert.match(source, /Tindakan berhasil, tetapi data terbaru gagal dimuat/);
});
test('feature OFF retains legacy view without mutation controls', async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () => Response.json({ message: 'Workspace dokter belum diaktifkan.' }, { status: 404 });
    const state = await fetchDoctorWorkspace('token');
    const html = renderToStaticMarkup(React.createElement(DoctorWorkspaceView, { state, fullName: 'Doctor', legacy: React.createElement('p', null, 'Legacy'), onReload() {}, onSelect() {} }));
    assert.match(html, /Legacy/);
    assert.doesNotMatch(html, /Mulai Praktik/);
  } finally { globalThis.fetch = original; }
});
