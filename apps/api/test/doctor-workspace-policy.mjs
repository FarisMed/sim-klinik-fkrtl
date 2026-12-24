import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classifyQueue, transitionAllowed, validDoctorReadyTimes } from '../src/modules/reg/doctor-workspace-policy.ts';

const base = { registrationStatus: 'REGISTERED', stage: 'DOCTOR', status: 'WAITING',
  admitted: true, ready: true, triaged: true, validSep: true, contextValid: true, signed: false, encounterStatus: null };
const category = overrides => classifyQueue({ ...base, ...overrides });
const clear = { active: false, unfinished: false, otherSession: false, inconsistentPause: false };
const allowed = (status, action, blockers = {}) => transitionAllowed(status, action, { ...clear, ...blockers });

test('only admitted, triaged, eligible assigned doctor queue is ready', () => {
  assert.equal(category({}), 'ready');
  for (const key of ['admitted','ready','triaged','validSep','contextValid']) assert.equal(category({ [key]: false }), 'reconcile');
  assert.equal(category({ stage: 'TRIAGE' }), 'preliminary');
  assert.equal(category({ stage: null }), 'reconcile');
});
test('cancelled excluded and invalid/completed unsigned records do not become ready', () => {
  assert.equal(category({ registrationStatus: 'CANCELLED' }), 'excluded');
  assert.equal(category({ registrationStatus: 'COMPLETED' }), 'reconcile');
  assert.equal(category({ registrationStatus: 'COMPLETED', status: 'DONE' }), 'reconcile');
  assert.equal(category({ status: 'DONE', signed: true, encounterStatus: 'IN_PROGRESS' }), 'reconcile');
});
test('stage doctor distinguishes calls, service, skipped and signed completion', () => {
  assert.equal(category({ status: 'CALLED' }), 'called');
  assert.equal(category({ status: 'IN_SERVICE' }), 'examining');
  assert.equal(category({ status: 'SKIPPED' }), 'skipped');
  assert.equal(category({ stage: 'TRIAGE', status: 'SKIPPED' }), 'preliminary');
  for (const encounterStatus of ['SIGNED','AMENDED']) {
    assert.equal(category({ registrationStatus: 'IN_PROGRESS', status: 'DONE', signed: true, encounterStatus }), 'finished');
    assert.equal(category({ registrationStatus: 'COMPLETED', status: 'DONE', signed: true, encounterStatus }), 'finished');
    assert.equal(category({ status: 'WAITING', signed: true, encounterStatus }), 'reconcile');
  }
});
test('repeated pauses/resumes belong to one OPEN session; no restart from closed', () => {
  assert.equal(allowed('PLANNED','OPEN'), true);
  assert.equal(allowed('OPEN','PAUSE'), true);
  assert.equal(allowed('PAUSED','RESUME'), true);
  assert.equal(allowed('OPEN','PAUSE'), true);
  assert.equal(allowed('OPEN','CLOSE'), true);
  for (const status of ['CLOSED','CANCELLED',null]) {
    for (const action of ['OPEN','PAUSE','RESUME','CLOSE','CALL_NEXT']) assert.equal(allowed(status,action), false);
  }
  assert.equal(allowed('OPEN','OPEN'), false);
  assert.equal(allowed('PAUSED','OPEN'), false);
  assert.equal(allowed('PAUSED','CLOSE'), false);
});
test('an active call/exam or another unclosed session blocks conflicting mutations', () => {
  for (const action of ['PAUSE','CLOSE','CALL_NEXT']) assert.equal(allowed('OPEN',action,{active:true}), false);
  assert.equal(allowed('PLANNED','OPEN',{active:true}), false);
  assert.equal(allowed('PLANNED','OPEN',{otherSession:true}), false);
  assert.equal(allowed('PAUSED','RESUME',{active:true}), false);
  assert.equal(allowed('OPEN','CALL_NEXT',{otherSession:true}), false);
  assert.equal(allowed('OPEN','PAUSE',{inconsistentPause:true}), false);
});
test('queued work blocks closing, not pausing; PAUSED blocks calling', () => {
  assert.equal(allowed('OPEN','CLOSE',{unfinished:true}), false);
  assert.equal(allowed('OPEN','PAUSE',{unfinished:true}), true);
  assert.equal(allowed('PAUSED','CALL_NEXT'), false);
  assert.equal(allowed('PAUSED','RESUME',{unfinished:true}), true);
});

test('ready timestamps must follow admission, triage, readiness and not be in the future', () => {
  const admittedAt = new Date(1000), triagedAt = new Date(2000), readyAt = new Date(3000), now = new Date(4000);
  assert.equal(validDoctorReadyTimes({ admittedAt, triagedAt, readyAt }, now), true);
  assert.equal(validDoctorReadyTimes({ admittedAt, triagedAt, readyAt: new Date(5000) }, now), false);
  assert.equal(validDoctorReadyTimes({ admittedAt, triagedAt: new Date(500), readyAt }, now), false);
  assert.equal(validDoctorReadyTimes({ admittedAt, triagedAt, readyAt: null }, now), false);
});
