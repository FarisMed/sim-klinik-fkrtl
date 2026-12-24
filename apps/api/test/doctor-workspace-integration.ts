/**
 * Candidate DB integration gate. Requires a NEW disposable local database named
 * sim_klinik_dash_cln_test, with marker comment dash-cln-disposable-test.
 * Does not create/drop databases, change existing credentials or contact integrations.
 * Synthetic fixture is intentionally retained for inspection; discard the DB separately.
 */
import * as assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../src/prisma/prisma.service';
import { AuditService } from '../src/modules/core/audit.service';
import { UnitAccessService } from '../src/modules/core/unit-access.service';
import { RegService } from '../src/modules/reg/reg.service';
import { ClnService } from '../src/modules/cln/cln.service';
import { clinicDate } from '../src/clinic-date';
import type { SessionAction } from '../src/modules/reg/doctor-workspace-policy';

const target = 'sim_klinik_dash_cln_test';
const raw = process.env.DATABASE_URL;
if (!raw || process.env.DASH_CLN_DISPOSABLE_TEST !== '1') throw new Error('Dedicated disposable DASH-CLN test database required.');
const url = new URL(raw);
if (url.protocol !== 'postgresql:' || url.hostname !== '127.0.0.1' || url.pathname !== '/' + target ||
    url.search !== '?schema=public' || url.port !== '55432' || process.env.NODE_ENV === 'production') {
  throw new Error('Unsafe database target.');
}
process.env.DOCTOR_WORKSPACE_MODE = 'ENFORCE';
process.env.OUTPATIENT_ABAC_MODE = 'ENFORCE';
const prisma = new PrismaService();
const audit = new AuditService(prisma);
const access = new UnitAccessService(new ConfigService(), prisma, audit);
const reg = new RegService(prisma, audit, access);
const cln = new ClnService(prisma, audit, access);
const day = clinicDate();
const prefix = 'DASH' + randomUUID().replace(/-/g, '').slice(0, 12);

async function main() {
  const [identity] = await prisma.$queryRaw<{ verified: boolean }[]>`
    SELECT current_database() = 'sim_klinik_dash_cln_test' AND current_schema() = 'public'
      AND shobj_description(oid, 'pg_database') = 'dash-cln-disposable-test' AS verified
    FROM pg_database WHERE datname = current_database()`;
  assert.equal(identity?.verified, true, 'database identity marker');
  assert.equal(await prisma.coreUser.count(), 0, 'database must have no pre-existing users');
  assert.equal(await prisma.patPatient.count(), 0, 'database must have no pre-existing patients');
  assert.equal(await prisma.regRegistration.count(), 0, 'database must have no pre-existing registrations');
  const role = await prisma.coreRole.upsert({ where: { code: 'DOCTOR' }, create: { code: 'DOCTOR', name: 'Dokter' }, update: {} });
  const profession = await prisma.coreProfession.create({ data: { code: prefix, name: 'Synthetic profession', category: 'MEDICAL' } });
  const specialty = await prisma.coreSpecialty.create({ data: { code: prefix, name: 'Synthetic specialty', professionId: profession.id } });
  const unit = await prisma.coreClinicUnit.create({ data: { code: prefix, name: 'Synthetic clinic', unitType: 'POLYCLINIC' } });
  async function doctor(label: string) {
    const user = await prisma.coreUser.create({
      data: { username: prefix + label, fullName: 'Synthetic doctor ' + label, roleId: role.id, passwordHash: 'NON-LOGIN-FIXTURE', isDummy: true },
    });
    const profile = await prisma.coreStaffProfile.create({ data: { userId: user.id, fullName: user.fullName, profession: 'DOCTOR', professionId: profession.id } });
    const doctor = await prisma.coreDoctor.create({ data: { staffProfileId: profile.id, specialtyId: specialty.id,
      code: prefix + label, doctorType: 'GENERAL', practiceStatus: 'ACTIVE' } });
    const assignment = await prisma.coreDoctorUnit.create({ data: { doctorId: doctor.id, unitId: unit.id, startDate: day,createdById: user.id,  } });
    const grant = await prisma.coreUnitAssignment.create({ data: { userId: user.id, roleCode: 'DOCTOR', unitId: unit.id, startsAt: new Date(Date.now() - 60_000) } });
    return { user, doctor, assignment, grant }; 
  }
  const a = await doctor('A');
  const b = await doctor('B');
  const actorId = a.user.id;
  async function session(startsAt: string, endsAt: string) {
    return prisma.regClinicSession.create({ data: { practitionerId: actorId, polyclinicId: unit.id,
      sessionDate: day, startsAt, endsAt, capacity: 10, sessionStatus: 'PLANNED', doctorId: a.doctor.id, doctorUnitId: a.assignment.id } });
  }
  const s = await session('08:00','12:00');
  const second = await session('13:00','17:00');
  const cmd = (action: SessionAction, expectedQueueId?: string, requestId = randomUUID()) =>
    reg.doctorSessionCommand(s.id, action, { requestId, expectedQueueId }, actorId);
  const state = async () => {
    const result = await reg.doctorWorkspace(actorId, s.id);
    assert.ok(result.selected);
    return result.selected;
  };
  assert.equal((await reg.doctorWorkspace(actorId)).selected, null, 'ambiguous session selection');
  assert.equal((await reg.doctorWorkspace(b.user.id)).sessions.length, 0, 'same-unit doctor cannot read other sessions');
  await assert.rejects(() => reg.doctorWorkspace(b.user.id, s.id));
  const initial = await state();
  assert.equal(initial.counts.ready, 0);
  assert.equal(initial.allowedActions.includes('OPEN'), true);
  const openId = randomUUID();
  await cmd('OPEN', undefined, openId);
  const opened = await prisma.regClinicSession.findUniqueOrThrow({ where: { id: s.id } });
  assert.ok(opened.openedAt);
  assert.equal((await cmd('OPEN', undefined, openId)).replayed, true);
  await assert.rejects(() => reg.doctorSessionCommand(second.id, 'OPEN', { requestId: randomUUID() }, actorId));
  await assert.rejects(() => cmd('PAUSE', undefined, openId), 'request ID cannot change command');
  async function ready(index: number) {
    const patient = await prisma.patPatient.create({ data: { mrn: prefix + index, fullName: 'Synthetic patient ' + index, gender: 'UNKNOWN', isDummy: true } });
    const at = new Date(Date.now() - 60_000 + index);
    const r = await prisma.regRegistration.create({ data: { patientId: patient.id, practitionerId: actorId, polyclinicId: unit.id,
      registrationDate: day, registrationNumber: prefix + index, status: 'IN_PROGRESS', isDummy: true,
      queue: { create: { clinicSessionId: s.id, polyclinicId: unit.id, queueDate: day, queueNumber: index,
        displayNumber: 'D-' + index, stage: 'DOCTOR', status: 'WAITING', admittedAt: at, readyAt: at, triagedAt: at } } }, include: { queue: true } });
    assert.ok(r.queue);
    return { r, q: r.queue };
  }
  const p1 = await ready(1);
  const p2 = await ready(2);
  assert.equal((await state()).counts.ready, 2);
  assert.equal((await state()).next?.queueId, p1.q.id);
  await cmd('PAUSE');
  assert.equal((await state()).counts.ready, 2);
  await assert.rejects(() => cmd('CALL_NEXT', p1.q.id));
  await cmd('RESUME');
  await cmd('PAUSE');
  await cmd('RESUME');
  const resumed = await prisma.regClinicSession.findUniqueOrThrow({ where: { id: s.id } });
  assert.equal(resumed.openedAt?.getTime(), opened.openedAt.getTime());
  assert.equal(await prisma.regClinicSessionPause.count({ where: { sessionId: s.id, resumedAt: { not: null } } }), 2);
  await assert.rejects(() => cmd('CLOSE'), 'remaining patients prevent close');
  await assert.rejects(() => cmd('CALL_NEXT', p2.q.id), 'stale/wrong candidate rejected');
  await assert.rejects(() => reg.updateQueueStatus(p2.q.id, { status: 'CALLED' }, actorId), 'old direct call route cannot bypass FIFO');
  const ids = [randomUUID(), randomUUID()];
  const calls = await Promise.allSettled(ids.map(id => cmd('CALL_NEXT', p1.q.id, id)));
  assert.equal(calls.filter(c => c.status === 'fulfilled').length, 1);
  const rejected = calls.find(c => c.status === 'rejected');
  assert.equal(rejected?.status === 'rejected' && rejected.reason?.getStatus?.(), 409);
  const winner = ids[calls.findIndex(c => c.status === 'fulfilled')];
  assert.equal((await cmd('CALL_NEXT', p1.q.id, winner)).replayed, true);
  assert.equal((await state()).counts.called, 1);
  await assert.rejects(() => cmd('PAUSE'), 'called patient prevents pause');
  await assert.rejects(() => reg.updateQueueStatus(p1.q.id, { status: 'IN_SERVICE' }, b.user.id));
  await reg.updateQueueStatus(p1.q.id, { status: 'IN_SERVICE' }, actorId);
  assert.equal((await state()).activeVisit?.registrationId, p1.r.id);
  await assert.rejects(() => cmd('PAUSE'), 'active exam prevents pause');
  await assert.rejects(() => reg.updateQueueStatus(p1.q.id, { status: 'SKIPPED' }, actorId));
  async function sign(registrationId: string, queueId: string) {
    const e = await prisma.clnEncounter.create({ data: { registrationId, practitionerId: actorId, encounterNumber: prefix + registrationId,
      diagnoses: { create: { icd10Code: 'Z00.0', icd10Name: 'Synthetic diagnosis', diagnosisType: 'PRIMARY' } } } });
    await cln.signEncounter(e.id, actorId, 'DOCTOR', undefined, e.updatedAt.toISOString());
    assert.equal((await prisma.regQueue.findUniqueOrThrow({ where: { id: queueId } })).status, 'DONE');
    assert.equal(await prisma.regServiceTicket.count({ where: { registrationId, service: 'CASHIER' } }), 1, 'exactly one existing cashier ticket');
  }
  await sign(p1.r.id, p1.q.id);
  assert.equal((await state()).counts.finished, 1);
  await cmd('PAUSE');
  assert.equal((await state()).counts.ready, 1);
  await cmd('RESUME');
  assert.equal(await prisma.regClinicSessionPause.count({ where: { sessionId: s.id } }), 3);
  await cmd('CALL_NEXT', p2.q.id);
  await reg.updateQueueStatus(p2.q.id, { status: 'SKIPPED' }, actorId);
  assert.equal((await state()).counts.skipped, 1);
  await assert.rejects(() => cmd('CLOSE'));
  await reg.updateQueueStatus(p2.q.id, { status: 'WAITING' }, actorId);
  await cmd('CALL_NEXT', p2.q.id);
  await reg.updateQueueStatus(p2.q.id, { status: 'IN_SERVICE' }, actorId);
  await sign(p2.r.id, p2.q.id);
  await cmd('CLOSE');
  assert.equal((await prisma.regClinicSession.findUniqueOrThrow({ where: { id: s.id } })).sessionStatus, 'CLOSED');
  assert.equal((await state()).counts.finished, 2);
  await assert.rejects(() => cmd('OPEN'));
  assert.equal(await prisma.regClinicSessionPause.count({ where: { sessionId: s.id, resumedAt: null } }), 0);
  await prisma.coreUnitAssignment.update({ where: { id: a.grant.id }, data: { revokedAt: new Date() } });
  await assert.rejects(() => reg.doctorWorkspace(actorId, s.id));
  process.env.DOCTOR_WORKSPACE_MODE = 'OFF';
  await assert.rejects(() => reg.doctorWorkspace(actorId));
  console.log('DASH-CLN database integration PASS (synthetic fixtures retained in disposable database)');
}
main().catch(error => { console.error(error instanceof Error ? error.message : 'DASH-CLN integration failed'); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
