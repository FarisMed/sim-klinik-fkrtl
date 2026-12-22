import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import { requireIntegratedUrl, verifyIntegratedTarget } from './integrated-target.mjs';
import { restrictNodeSockets } from './network.mjs';

const require = createRequire(import.meta.url);
const url = requireIntegratedUrl();
process.env.BPJS_BRIDGE_MODE = 'SANDBOX_MOCK';
process.env.SATUSEHAT_ENVIRONMENT = 'OFF';
process.env.INTEGRATION_WORKER_ENABLED = 'false';
restrictNodeSockets();
require('ts-node/register');
const { PrismaClient } = require('@prisma/client');
const { ClnService } = require('../../src/modules/cln/cln.service.ts');
const { AuditService } = require('../../src/modules/core/audit.service.ts');
const { UnitAccessService } = require('../../src/modules/core/unit-access.service.ts');
const { ConfigService } = require('@nestjs/config');
const { clinicDate } = require('../../src/clinic-date.ts');
const db = new PrismaClient({ datasourceUrl: url });
const audit = new AuditService(db);
const service = new ClnService(db, audit, new UnitAccessService(new ConfigService({ OUTPATIENT_ABAC_MODE: 'ENFORCE' }), db, audit));
const tag = randomUUID().slice(0, 8);
const write = async fn => { await verifyIntegratedTarget(db); return fn(); };
const pass = label => console.log('PASS ' + label);
const fails = async (label, fn, status) => { await assert.rejects(fn, e => e.getStatus?.() === status); pass(label); };


try {
  await verifyIntegratedTarget(db);
  const actor = await db.coreUser.findUniqueOrThrow({ where: { username: 'doctor@integrated-uat.example.invalid' } });
  assert.ok(actor.isDummy && actor.isActive);
  const assignment = await db.coreDoctorUnit.findFirstOrThrow({ where: { isActive: true, doctor: { staffProfile: { userId: actor.id }, specialty: { code: 'OBGYN' } } }, orderBy: { createdAt: 'desc' } });
  const registration = await write(() => db.$transaction(async tx => {
    const patient = await tx.patPatient.create({ data: { mrn: `CC-${tag}`, fullName: 'Synthetic concurrency and rollback', gender: 'FEMALE', isDummy: true } });
    return tx.regRegistration.create({ data: { registrationNumber: `CC-${tag}`, patientId: patient.id, polyclinicId: assignment.unitId, practitionerId: actor.id, registrationDate: clinicDate(), isDummy: true } });
  }));
  const save = (payload, version, key = randomUUID()) => write(() => service.upsertEncounter({ registrationId: registration.id, ...payload }, actor.id, 'DOCTOR', undefined, version, key));
  const initial = await save({ subjective: 'Synthetic baseline' });
  const version = initial.updatedAt.toISOString();
  const results = await Promise.allSettled([save({ subjective: 'Concurrent A' }, version), save({ subjective: 'Concurrent B' }, version)]);
  assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
  assert.equal(results.find(r => r.status === 'rejected').reason.getStatus(), 409);
  const current = await db.clnEncounter.findUniqueOrThrow({ where: { id: initial.id } });
  assert.equal(current.subjective, results.find(r => r.status === 'fulfilled').value.subjective);
  pass('optimistic concurrency: one winner, one HTTP 409, winning value persisted');
  await fails('stale version rejected', () => save({ subjective: 'Stale' }, version), 409);
  const key = randomUUID();
  const before = await db.clnEncounter.findUniqueOrThrow({ where: { id: initial.id } });
  const episodesBefore = await db.clnPregnancyEpisode.count({ where: { patientId: registration.patientId } });
  const auditBefore = await db.coreAuditLog.count({ where: { actorId: actor.id } });
  const originalRecord = audit.record.bind(audit);
  audit.record = async (input, tx) => {
    await originalRecord(input, tx);
    if (input.action === 'PREGNANCY_LINK') throw new Error('Synthetic injected audit failure');
  };
  try {
    await assert.rejects(save({ subjective: 'Must rollback', pregnancyLink: { action: 'CREATE' } }, before.updatedAt.toISOString(), key), /Synthetic injected audit failure/);
  } finally { audit.record = originalRecord; }
  assert.deepEqual(await db.clnEncounter.findUniqueOrThrow({ where: { id: initial.id } }), before);
  assert.equal(await db.clnPregnancyEpisode.count({ where: { patientId: registration.patientId } }), episodesBefore);
  assert.equal(await db.coreAuditLog.count({ where: { actorId: actor.id } }), auditBefore);
  assert.equal(await db.clnSaveReceipt.count({ where: { key } }), 0);
  pass('transaction rollback: encounter, episode, audit and receipt unchanged');
  const retried = await save({ subjective: 'Must rollback', pregnancyLink: { action: 'CREATE' } }, before.updatedAt.toISOString(), key);
  assert.ok(retried.pregnancyEpisodeId);
  assert.equal(await db.clnSaveReceipt.count({ where: { key } }), 1);
  pass('retry after rollback succeeds with same key');
} finally { await db.$disconnect(); }
