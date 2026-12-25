import type { QueueStatus } from './reg-api';

export type PracticeStatus = 'PLANNED' | 'OPEN' | 'PAUSED' | 'CLOSED' | 'CANCELLED';
export type PracticeAction = 'OPEN' | 'CALL_NEXT' | 'PAUSE' | 'RESUME' | 'CLOSE';
export type QueueCategory = 'ready' | 'preliminary' | 'called' | 'examining' | 'finished' | 'skipped';
export interface WorkspaceMetadata { id: string; code: string; name: string }
export interface PracticeSession {
  id: string;
  polyclinic: { id: string; name: string };
  sessionDate: string;
  startsAt: string;
  endsAt: string;
  status: PracticeStatus | null;
  capacity: number;
  openedAt: string | null;
  closedAt: string | null;
  location: WorkspaceMetadata | null;
}
export interface DoctorQueueRow {
  queueId: string;
  registrationId: string;
  patientId: string;
  patientName: string;
  encounterId: string | null;
  displayNumber: string;
  status: QueueStatus;
  category: QueueCategory;
  readyAt: string | null;
  calledAt: string | null;
  serviceStartAt: string | null;
}
export interface PracticeSnapshot {
  counts: Record<QueueCategory | 'total' | 'reconcile', number>;
  bookings: number;
  queue: DoctorQueueRow[];
  next: DoctorQueueRow | null;
  activeVisit: DoctorQueueRow | null;
  blockers: { active: boolean; unfinished: boolean; otherSession: boolean; inconsistentPause: boolean };
  allowedActions: PracticeAction[];
  allowedQueueActions: ('START_EXAM' | 'SKIP' | 'CONTINUE_EXAM' | 'REQUEUE')[];
  pauseCount: number;
  elapsedMs: number;
  pausedMs: number;
  practiceMs: number;
}
export interface DoctorWorkspace {
  specialty: WorkspaceMetadata | null;
  clinicDate: string;
  serverTime: string;
  sessions: PracticeSession[];
  selectedSessionId: string | null;
  selected: PracticeSnapshot | null;
}
export type WorkspaceResult =
  | { kind: 'ready'; data: DoctorWorkspace }
  | { kind: 'disabled' | 'denied' | 'unavailable' | 'conflict' | 'error' };

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export async function fetchDoctorWorkspace(token: string, sessionId?: string, signal?: AbortSignal): Promise<WorkspaceResult> {
  const query = sessionId ? '?' + new URLSearchParams({ sessionId }) : '';
  try {
    const response = await fetch(API_BASE + '/reg/doctor-workspace' + query, {
      method: 'GET', headers: { Authorization: 'Bearer ' + token }, cache: 'no-store', signal,
    });
    if (response.status === 401 || response.status === 403) return { kind: 'denied' };
    if (response.status === 409) return { kind: 'conflict' };
    if (response.status === 404) {
      const body = await response.json().catch(() => null);
      return { kind: body?.message === 'Workspace dokter belum diaktifkan.' ? 'disabled' : 'unavailable' };
    }
    if (!response.ok) return { kind: 'error' };
    const data: DoctorWorkspace = await response.json();
    if (!Array.isArray(data.sessions) || !data.clinicDate ||
        (data.selectedSessionId !== null && !data.sessions.some(s => s.id === data.selectedSessionId)) ||
        (!!data.selected !== !!data.selectedSessionId) ||
        (sessionId && data.selectedSessionId !== sessionId)) return { kind: 'unavailable' };
    return { kind: 'ready', data };
  } catch {
    return { kind: 'error' };
  }
}

export type PauseReason = 'REST' | 'EMERGENCY' | 'OTHER';
export type SessionCommand = {
  requestId: string;
} & ({ action: 'CALL_NEXT'; expectedQueueId: string } |
     { action: 'PAUSE'; reason?: PauseReason } |
     { action: 'OPEN' | 'RESUME' | 'CLOSE' });
export interface SessionCommandReceipt {
  requestId: string;
  sessionId: string;
  action: PracticeAction;
  queueId: string | null;
  replayed: boolean;
}
export type CommandResult =
  | { kind: 'success'; receipt: SessionCommandReceipt }
  | { kind: 'denied' | 'unavailable' | 'conflict' | 'invalid' | 'uncertain' };

export async function sendSessionCommand(token: string, sessionId: string, command: SessionCommand): Promise<CommandResult> {
  const { action, ...body } = command;
  try {
    const response = await fetch(API_BASE + '/reg/doctor-workspace/sessions/' + encodeURIComponent(sessionId) + '/commands/' + action, {
      method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(body), cache: 'no-store', signal: AbortSignal.timeout(30000),
    });
    if (response.status === 401 || response.status === 403) return { kind: 'denied' };
    if (response.status === 404) return { kind: 'unavailable' };
    if (response.status === 409) return { kind: 'conflict' };
    if (response.status === 400 || response.status === 422) return { kind: 'invalid' };
    // A server error or unreadable receipt may follow a committed transaction.
    if (!response.ok) return { kind: 'uncertain' };
    const receipt: SessionCommandReceipt = await response.json();
    if (receipt.requestId !== command.requestId || receipt.sessionId !== sessionId ||
        receipt.action !== action || typeof receipt.replayed !== 'boolean' ||
        receipt.queueId !== (command.action === 'CALL_NEXT' ? command.expectedQueueId : null)) {
      return { kind: 'uncertain' };
    }
    return { kind: 'success', receipt };
  } catch {
    return { kind: 'uncertain' };
  }
}
