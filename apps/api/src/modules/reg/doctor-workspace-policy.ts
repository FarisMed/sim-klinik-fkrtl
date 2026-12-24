export type PracticeStatus = 'PLANNED' | 'OPEN' | 'PAUSED' | 'CLOSED' | 'CANCELLED';
export type SessionAction = 'OPEN' | 'PAUSE' | 'RESUME' | 'CLOSE' | 'CALL_NEXT';
export type QueueCategory = 'ready' | 'preliminary' | 'called' | 'examining' | 'finished' | 'skipped' | 'reconcile' | 'excluded';

export interface QueueFacts {
  registrationStatus: string;
  stage: string | null;
  status: string;
  admitted: boolean;
  ready: boolean;
  triaged: boolean;
  validSep: boolean;
  contextValid: boolean;
  signed: boolean;
  encounterStatus: string | null;
}

export function classifyQueue(q: QueueFacts): QueueCategory {
  if (q.registrationStatus === 'CANCELLED') return 'excluded';
  if (!q.contextValid) return 'reconcile';
  const signedFinal = q.signed && ['SIGNED', 'AMENDED'].includes(q.encounterStatus ?? '');
  if (q.stage === 'DOCTOR' && q.status === 'DONE') return signedFinal && ['IN_PROGRESS', 'COMPLETED'].includes(q.registrationStatus) ? 'finished' : 'reconcile';
  if (!['REGISTERED', 'IN_PROGRESS'].includes(q.registrationStatus) || signedFinal || q.signed || (q.encounterStatus !== null && q.encounterStatus !== 'IN_PROGRESS')) return 'reconcile';
  if (q.stage === 'TRIAGE') return ['WAITING', 'CALLED', 'IN_SERVICE', 'SKIPPED'].includes(q.status) ? 'preliminary' : 'reconcile';
  if (q.stage !== 'DOCTOR') return 'reconcile';
  if (q.status === 'SKIPPED') return 'skipped';
  if (!q.admitted || !q.ready || !q.triaged || !q.validSep) return 'reconcile';
  if (q.status === 'WAITING') return 'ready';
  if (q.status === 'CALLED') return 'called';
  if (q.status === 'IN_SERVICE') return 'examining';
  return 'reconcile';
}

export function transitionAllowed(status: PracticeStatus | null, action: SessionAction, blockers: {
  active: boolean; unfinished: boolean; otherSession: boolean; inconsistentPause: boolean;
}): boolean {
  if (!status || blockers.otherSession || blockers.inconsistentPause) return false;
  if (action === 'OPEN') return status === 'PLANNED' && !blockers.active;
  if (action === 'PAUSE') return status === 'OPEN' && !blockers.active;
  if (action === 'RESUME') return status === 'PAUSED' && !blockers.active;
  if (action === 'CLOSE') return status === 'OPEN' && !blockers.active && !blockers.unfinished;
  return status === 'OPEN' && !blockers.active;
}

export function validDoctorReadyTimes(q: { admittedAt: Date | null; triagedAt: Date | null; readyAt: Date | null }, now = new Date()): boolean {
  return !!q.admittedAt && !!q.triagedAt && !!q.readyAt &&
    q.admittedAt.getTime() <= q.triagedAt.getTime() &&
    q.triagedAt.getTime() <= q.readyAt.getTime() &&
    q.readyAt.getTime() <= now.getTime();
}
