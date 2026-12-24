import { ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Prisma, RegClinicSession, RegQueue } from '@prisma/client';
import type { UnitAccessService } from '../core/unit-access.service';
import { clinicDate } from '../../clinic-date';
import { lockQueueKey } from './queue-flow';

// One conservative transaction lock for lifecycle-related writers, acquired
// BEFORE existing visit/queue/session locks. Disabled by default.
export function doctorWorkspaceEnabled(): boolean {
  const mode = process.env.DOCTOR_WORKSPACE_MODE?.trim() || 'OFF';
  if (mode !== 'OFF' && mode !== 'ENFORCE') throw new Error('DOCTOR_WORKSPACE_MODE harus OFF atau ENFORCE.');
  return mode === 'ENFORCE';
}
export async function lockDoctorWorkspace(tx: Prisma.TransactionClient): Promise<void> {
  if (doctorWorkspaceEnabled()) await lockQueueKey(tx, 'REG:DOCTOR-WORKSPACE:LIFECYCLE:v1');
}

export function requireDoctorWorkspace(unitAccess: UnitAccessService): void {
  if (!doctorWorkspaceEnabled()) throw new NotFoundException('Workspace dokter belum diaktifkan.');
  if (!unitAccess.enforced()) throw new ForbiddenException('Penugasan unit wajib ditegakkan untuk workspace dokter.');
}

export async function requireWorkspaceDoctorProfile(tx: Prisma.TransactionClient, unitAccess: UnitAccessService, actorId: string) {
  requireDoctorWorkspace(unitAccess);
  const actor = await tx.coreUser.findFirst({
    where: { id: actorId, isActive: true, role: { code: 'DOCTOR', isActive: true }, staffProfile: {
      isActive: true, doctor: { isActive: true, practiceStatus: 'ACTIVE' },
    } }, select: { id: true, staffProfile: { select: { doctor: { select: { id: true, specialty: { select: { id: true, code: true, name: true, isActive: true } } } } } } },
  });
  const doctor = actor?.staffProfile?.doctor;
  if (!doctor) throw new ForbiddenException('Pemetaan dokter aktif belum tersedia.');
  return doctor;
}

export async function assertWorkspaceDoctor(tx: Prisma.TransactionClient, unitAccess: UnitAccessService, actorId: string) {
  return (await requireWorkspaceDoctorProfile(tx, unitAccess, actorId)).id;
}

export async function assertWorkspaceSession(
  tx: Prisma.TransactionClient, unitAccess: UnitAccessService, actorId: string, session: RegClinicSession,
  today = clinicDate(),
) {
  const doctorId = await assertWorkspaceDoctor(tx, unitAccess, actorId);
  if (session.practitionerId !== actorId) throw new NotFoundException('Sesi dokter tidak tersedia.');
  await unitAccess.assertUnit(tx, { sub: actorId, role: 'DOCTOR' }, session.polyclinicId);
  if (session.sessionDate.getTime() !== today.getTime()) throw new ConflictException('Sesi bukan untuk hari layanan ini.');
  if (session.doctorId && session.doctorId !== doctorId) throw new ConflictException('Pemetaan dokter sesi tidak konsisten.');
  const assignments = await tx.coreDoctorUnit.findMany({
    where: { doctorId, unitId: session.polyclinicId, isActive: true,
      ...(session.doctorUnitId ? { id: session.doctorUnitId } : {}),
      startDate: { lte: today }, OR: [{ endDate: null }, { endDate: { gte: today } }],
    }, select: { id: true }, take: 2,
  });
  if (assignments.length === 0) throw new ForbiddenException('Penugasan praktik dokter pada poli belum valid.');
  if (assignments.length !== 1) throw new ConflictException('Penugasan praktik dokter ambigu.');
  // Actual session remains authoritative. Exception-linked sessions need a
  // specific verified replacement/exception contract before the cutover.
  if (session.exceptionId) throw new ConflictException('Sesi pengecualian jadwal perlu rekonsiliasi.');
  if (session.scheduleId) {
    const schedule = await tx.coreDoctorSchedule.findUnique({ where: { id: session.scheduleId }, select: { doctorUnitId: true } });
    if (!schedule || schedule.doctorUnitId !== assignments[0].id) throw new ConflictException('Pemetaan jadwal sesi tidak konsisten.');
  }
}

export async function assertDoctorQueueContext(
  tx: Prisma.TransactionClient, unitAccess: UnitAccessService, actorId: string,
  queue: RegQueue | null, registration: { practitionerId: string | null; polyclinicId: string; registrationDate: Date; encounter?: { practitionerId: string | null } | null },
) {
  if (!doctorWorkspaceEnabled()) return;
  requireDoctorWorkspace(unitAccess);
  if (!queue?.clinicSessionId || queue.stage !== 'DOCTOR') throw new ConflictException('Antrean belum terhubung ke sesi dokter.');
  const session = await tx.regClinicSession.findUnique({ where: { id: queue.clinicSessionId } });
  if (!session) throw new ConflictException('Sesi tidak tersedia.');
  await assertWorkspaceSession(tx, unitAccess, actorId, session);
  if (session.sessionStatus !== 'OPEN' || !session.openedAt || session.openedById !== actorId || session.closedAt ||
      registration.practitionerId !== actorId || (registration.encounter?.practitionerId && registration.encounter.practitionerId !== actorId) ||
      queue.polyclinicId !== session.polyclinicId || registration.polyclinicId !== session.polyclinicId ||
      queue.queueDate.getTime() !== session.sessionDate.getTime() || registration.registrationDate.getTime() !== session.sessionDate.getTime()) {
    throw new ConflictException('Konteks sesi atau kunjungan tidak valid untuk pelayanan.');
  }
  if (await tx.regClinicSession.findFirst({
    where: { practitionerId: actorId, id: { not: session.id }, sessionStatus: { in: ['OPEN', 'PAUSED'] } },
    select: { id: true },
  })) throw new ConflictException('Terdapat sesi praktik lain yang belum selesai.');
  if (await tx.regQueue.findFirst({
    where: { id: { not: queue.id }, status: { in: ['CALLED', 'IN_SERVICE'] }, registration: { status: { not: 'CANCELLED' } },
      OR: [
        { stage: 'DOCTOR', clinicSession: { practitionerId: actorId } },
        { AND: [{ OR: [{ stage: 'DOCTOR' }, { stage: null }] },
          { registration: { OR: [
            { practitionerId: actorId }, { encounter: { practitionerId: actorId } },
          ] } }] },
      ] },
    select: { id: true },
  })) throw new ConflictException('Terdapat panggilan atau pemeriksaan aktif lainnya.');
  if (await tx.regClinicSessionPause.findFirst({ where: { sessionId: session.id, resumedAt: null }, select: { id: true } })) {
    throw new ConflictException('Sesi memiliki jeda yang belum selesai.');
  }
}
