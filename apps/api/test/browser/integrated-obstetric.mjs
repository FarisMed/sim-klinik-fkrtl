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
  const actor = await db.coreUser.findUniqueOrThrow({ where: { username: 'doctor@integrated-uat.example.invalid' } });
  assert.ok(actor.isDummy);
  const unit = await write(() => db.$transaction(async tx => {
    const unit = await tx.coreClinicUnit.create({ data: { code: 'OB-UAT-' + tag, name: 'Synthetic Obstetric UAT', unitType: 'POLYCLINIC' } });
    const profession = await tx.coreProfession.upsert({ where: { code: 'UAT-DOCTOR' }, update: {}, create: { code: 'UAT-DOCTOR', name: 'Synthetic doctor', category: 'MEDICAL' } });
    const specialty = await tx.coreSpecialty.upsert({ where: { code: 'OBGYN' }, update: {}, create: { code: 'OBGYN', name: 'Synthetic obstetrics', professionId: profession.id } });
    const staff = await tx.coreStaffProfile.upsert({ where: { userId: actor.id }, update: {}, create: { userId: actor.id, fullName: 'Synthetic doctor', profession: 'DOCTOR', professionId: profession.id } });
    const doctor = await tx.coreDoctor.upsert({ where: { staffProfileId: staff.id }, update: { specialtyId: specialty.id, doctorType: 'SPECIALIST', practiceStatus: 'ACTIVE', isActive: true }, create: { staffProfileId: staff.id, specialtyId: specialty.id, code: 'OB-UAT-' + tag, doctorType: 'SPECIALIST', practiceStatus: 'ACTIVE' } });
    await tx.coreDoctorUnit.create({ data: { doctorId: doctor.id, unitId: unit.id, startDate: clinicDate(), createdById: actor.id } });
    await tx.coreUnitAssignment.create({ data: { userId: actor.id, roleCode: 'DOCTOR', unitId: unit.id, startsAt: new Date(Date.now() - 60000) } });
    return unit;
  }));
  for (const count of [1, 2]) {
    const registration = await write(() => db.$transaction(async tx => {
      const patient = await tx.patPatient.create({ data: { mrn: `OB-${tag}-${count}`, fullName: `Synthetic Obstetric UAT ${count}`, gender: 'FEMALE', isDummy: true } });
      return tx.regRegistration.create({ data: { registrationNumber: `OB-${tag}-${count}`, patientId: patient.id, polyclinicId: unit.id, practitionerId: actor.id, registrationDate: clinicDate(), isDummy: true } });
    }));
    let encounter;
    const save = async (payload, key = randomUUID(), version = encounter?.updatedAt.toISOString()) => {
      encounter = await write(() => service.upsertEncounter({ registrationId: registration.id, ...payload }, actor.id, 'DOCTOR', undefined, version, key));
      return encounter;
    };
    const context = () => service.getSpecialtyContext(registration.patientId, registration.id, actor.id, 'DOCTOR');
    await save({ subjective: 'Synthetic ANC', diagnoses: [{ icd10Code: 'Z34.9', icd10Name: 'Synthetic supervision', diagnosisType: 'PRIMARY' }] });
    assert.equal((await context()).specialty, 'OBGYN'); pass('specialty assignment');
    const key = randomUUID(), version = encounter.updatedAt.toISOString();
    await save({ pregnancyLink: { action: 'CREATE' } }, key, version);
    const episode = (await context()).pregnancy.id;
    await save({ pregnancyLink: { action: 'CREATE' } }, key, version);
    assert.equal((await context()).pregnancy.id, episode); pass('episode link and idempotent replay');
    await fails('patient isolation', () => service.getSpecialtyContext(randomUUID(), registration.id, actor.id, 'DOCTOR'), 404);
    await save({ pregnancyDating: { method: 'HPHT', referenceDate: clinicDate().toISOString().slice(0, 10), gestationalAgeDays: 140, notes: 'Synthetic verification' } });
    const dating = (await context()).pregnancy.dating.id;
    await save({ pregnancyDating: { method: 'ULTRASOUND', referenceDate: clinicDate().toISOString().slice(0, 10), gestationalAgeDays: 141, notes: 'Synthetic revision', supersedesId: dating } });
    assert.equal(await db.clnPregnancyDating.count({ where: { pregnancyEpisodeId: episode, isCurrent: true } }), 1); pass('single current approved dating');
    await save({ fetusCount: count, obstetricAssessment: { gravida: 1, fundalHeightCm: 20, maternalSymptoms: 'Synthetic', counseling: 'Synthetic' } });
    const fetuses = (await context()).pregnancy.fetuses;
    assert.equal(fetuses.length, count);
    for (const [index, fetus] of fetuses.entries()) await save({ fetalAssessment: { fetusId: fetus.id, heartRateBpm: 140 + index } });
    pass(`${count} fetal assessments`);
    const measurements = fetuses.map((fetus, index) => ({ fetusId: fetus.id, bpdMm: 40 + index, efwGrams: 300 + index * 20 }));
    await save({ ultrasoundDraft: { examType: 'OBSTETRIC', conclusion: 'Synthetic draft', measurements } });
    const report = (await context()).pregnancy.reports[0];
    assert.equal(report.measurements.length, count);
    await save({ ultrasoundDraft: { reportId: report.diagnosticReport.id, examType: 'OBSTETRIC', conclusion: 'Synthetic edited', measurements } });
    await fails('unfinished draft blocks encounter signing', () => write(() => service.signEncounter(encounter.id, actor.id, 'DOCTOR', undefined, encounter.updatedAt.toISOString())), 409);
    await save({ finalizeUltrasoundId: report.diagnosticReport.id });
    await fails('final report immutable', () => save({ ultrasoundDraft: { reportId: report.diagnosticReport.id, examType: 'OBSTETRIC', measurements } }), 409);
    await save({ ultrasoundDraft: { supersedesId: report.diagnosticReport.id, correctionReason: 'Synthetic correction', examType: 'OBSTETRIC', conclusion: 'Synthetic corrected', measurements } });
    const correction = (await context()).pregnancy.reports.find(r => r.diagnosticReport.supersedesId === report.diagnosticReport.id);
    await save({ finalizeUltrasoundId: correction.diagnosticReport.id });
    assert.equal(await db.coreAuditLog.count({ where: { entityId: correction.diagnosticReport.id, action: 'ULTRASOUND_FINALIZE' } }), 1); pass('audited correction');
    const signed = await write(() => service.signEncounter(encounter.id, actor.id, 'DOCTOR', undefined, encounter.updatedAt.toISOString()));
    assert.equal(signed.status, 'SIGNED');
    assert.ok((await context()).pregnancy.reports.some(r => r.diagnosticReport.status === 'CORRECTED')); pass('final encounter history');
  }
} finally { await db.$disconnect(); }
