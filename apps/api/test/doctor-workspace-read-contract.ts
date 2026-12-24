import * as assert from 'node:assert/strict';
import { test } from 'node:test';
import { clinicDate } from '../src/clinic-date';
import { RegService } from '../src/modules/reg/reg.service';

const today = clinicDate();
const specialty = { id: 'specialty', code: 'GENERAL', name: 'Umum', isActive: true };
const room = { id: 'room', code: 'R1', name: 'Ruang 1', organizationId: 'org' };
const schedule = {
  locationId: room.id, isActive: true, dayOfWeek: today.getUTCDay() || 7,
  effectiveFrom: today, effectiveUntil: null,
  startTime: new Date('1970-01-01T08:00:00Z'), endTime: new Date('1970-01-01T10:00:00Z'),
};
const baseSession = {
  id: 'session', practitionerId: 'actor', polyclinicId: 'unit',
  polyclinic: { id: 'unit', name: 'Poli', organizationId: 'org' },
  sessionDate: today, startsAt: '08:00', endsAt: '10:00', sessionStatus: 'PLANNED',
  capacity: 10, openedAt: null, closedAt: null, doctorId: 'doctor',
  doctorUnitId: null, exceptionId: null, scheduleId: null as string | null,
  locationId: null as string | null, schedule: null as typeof schedule | null,
};

function fixture(options: {
  sessions?: (typeof baseSession)[]; activeSpecialty?: boolean;
  denied?: boolean; missingDoctor?: boolean; ambiguous?: boolean; wrongSchedule?: boolean;
  wrongLocationUnit?: boolean; wrongOrganization?: boolean;
} = {}) {
  const sessions = options.sessions ?? [{ ...baseSession, locationId: room.id }];
  let locationQueries = 0;
  const tx = {
    $queryRaw: async () => [],
    coreUser: { findFirst: async ({ where }: any) => {
      assert.equal(where.id, 'actor');
      assert.equal(where.role.code, 'DOCTOR');
      return options.missingDoctor ? null : { staffProfile: { doctor: {
        id: 'doctor', specialty: { ...specialty, isActive: options.activeSpecialty !== false },
      } } };
    } },
    regClinicSession: {
      findMany: async ({ where }: any) => {
        assert.equal(where.practitionerId, 'actor');
        assert.deepEqual(where.polyclinic, { id: 'unit' });
        return sessions;
      },
      findFirst: async () => null,
    },
    coreDoctorUnit: { findMany: async () => options.ambiguous ? [{ id: 'assignment' }, { id: 'other' }] : [{ id: 'assignment' }] },
    coreDoctorSchedule: { findUnique: async () => ({ doctorUnitId: options.wrongSchedule ? 'other' : 'assignment' }) },
    coreUnitLocation: { findMany: async ({ where }: any) => {
      locationQueries++;
      assert.deepEqual(where.location, { isActive: true });
      assert.equal(where.isActive, true);
      assert.deepEqual(where.startDate, { lte: today });
      return [{ unitId: options.wrongLocationUnit ? 'other' : 'unit', location: {
        ...room, organizationId: options.wrongOrganization ? 'other' : 'org',
      } }];
    } },
    regQueue: { findMany: async () => [], findFirst: async () => null },
    regAppointment: { count: async () => 0 },
    regClinicSessionPause: { findMany: async () => [] },
  };
  const access = {
    enforced: () => true,
    unitScope: () => ({ id: 'unit' }),
    assertUnit: async () => { if (options.denied) throw new Error('unit denied'); },
  };
  const service = new RegService({ $transaction: (run: any) => run(tx) } as any, {} as any, access as any);
  return { service, locationQueries: () => locationQueries };
}

test('doctor workspace metadata contract', async t => {
  const previous = process.env.DOCTOR_WORKSPACE_MODE;
  process.env.DOCTOR_WORKSPACE_MODE = 'ENFORCE';
  try {
    await t.test('canonical specialty and explicit location preserve legacy snapshot', async () => {
      const { service, locationQueries } = fixture();
      const data = await service.doctorWorkspace('actor');
      assert.deepEqual(data.specialty, { id: specialty.id, code: specialty.code, name: specialty.name });
      assert.deepEqual(data.sessions[0], {
        id: 'session', polyclinic: { id: 'unit', name: 'Poli' }, sessionDate: today,
        startsAt: '08:00', endsAt: '10:00', status: 'PLANNED', capacity: 10,
        openedAt: null, closedAt: null, location: { id: room.id, code: room.code, name: room.name },
      });
      assert.equal(data.selectedSessionId, 'session');
      assert.deepEqual(data.clinicDate, today);
      assert.ok(data.serverTime instanceof Date);
      assert.deepEqual(data.selected?.counts, { total: 0, ready: 0, preliminary: 0, called: 0, examining: 0, finished: 0, skipped: 0, reconcile: 0 });
      assert.deepEqual(data.selected?.allowedActions, ['OPEN']);
      assert.equal(locationQueries(), 1);
    });
    await t.test('linked applicable schedule supplies location', async () => {
      const { service } = fixture({ sessions: [{ ...baseSession, scheduleId: 'schedule', schedule }] });
      assert.equal((await service.doctorWorkspace('actor')).sessions[0].location?.id, room.id);
    });
    await t.test('missing or inactive metadata remains null; unlinked schedules are never guessed', async () => {
      const { service, locationQueries } = fixture({ activeSpecialty: false, sessions: [baseSession] });
      const data = await service.doctorWorkspace('actor');
      assert.equal(data.specialty, null);
      assert.equal(data.sessions[0].location, null);
      assert.equal(locationQueries(), 0);
    });
    await t.test('inapplicable schedule and unrelated location mappings are excluded', async () => {
      const expired = fixture({ sessions: [{ ...baseSession, scheduleId: 'schedule', schedule: { ...schedule, isActive: false } }] });
      assert.equal((await expired.service.doctorWorkspace('actor')).sessions[0].location, null);
      for (const options of [{ wrongLocationUnit: true }, { wrongOrganization: true }]) {
        assert.equal((await fixture(options).service.doctorWorkspace('actor')).sessions[0].location, null);
      }
    });
    await t.test('multiple sessions require explicit selection and ambiguous assignment or schedule fails closed', async () => {
      const multi = fixture({ sessions: [baseSession, { ...baseSession, id: 'second' }] });
      assert.equal((await multi.service.doctorWorkspace('actor')).selectedSessionId, null);
      await assert.rejects(fixture({ ambiguous: true }).service.doctorWorkspace('actor'), { status: 409 });
      await assert.rejects(fixture({ wrongSchedule: true, sessions: [{ ...baseSession, scheduleId: 'schedule', schedule }] }).service.doctorWorkspace('actor'), { status: 409 });
    });
    await t.test('unauthorized actor, unit and foreign session are rejected before location lookup', async () => {
      const missing = fixture({ missingDoctor: true });
      await assert.rejects(missing.service.doctorWorkspace('actor'), { status: 403 });
      const denied = fixture({ denied: true });
      await assert.rejects(denied.service.doctorWorkspace('actor'), /unit denied/);
      const foreign = fixture({ sessions: [{ ...baseSession, practitionerId: 'other' }] });
      await assert.rejects(foreign.service.doctorWorkspace('actor'), { status: 404 });
      assert.equal(missing.locationQueries() + denied.locationQueries() + foreign.locationQueries(), 0);
    });
    await t.test('feature flag OFF preserves disabled endpoint', async () => {
      process.env.DOCTOR_WORKSPACE_MODE = 'OFF';
      await assert.rejects(fixture().service.doctorWorkspace('actor'), { status: 404 });
    });
  } finally {
    if (previous === undefined) delete process.env.DOCTOR_WORKSPACE_MODE;
    else process.env.DOCTOR_WORKSPACE_MODE = previous;
  }
});
