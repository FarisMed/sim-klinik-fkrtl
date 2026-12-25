import { sendSessionCommand, type CommandResult, type DoctorWorkspace, type PauseReason, type PracticeAction, type SessionCommand } from './doctor-workspace-api';

export interface CommandContext {
  actorId: string;
  sessionId: string;
  unitId: string;
}
export interface CommandEntry {
  context: CommandContext;
  command: SessionCommand;
  phase: 'pending' | 'uncertain';
}
export function sameContext(a: CommandContext, b: CommandContext): boolean {
  return a.actorId === b.actorId && a.sessionId === b.sessionId && a.unitId === b.unitId;
}
export function contextFor(actorId: string, data: DoctorWorkspace): CommandContext | null {
  const session = data.sessions.find(item => item.id === data.selectedSessionId);
  return session && data.selected ? { actorId, sessionId: session.id, unitId: session.polyclinic.id } : null;
}
export function actionAvailable(data: DoctorWorkspace, action: PracticeAction): boolean {
  return !!data.selectedSessionId && !!data.selected?.allowedActions.includes(action) &&
    (action !== 'CALL_NEXT' || !!data.selected.next?.queueId);
}
export function createCommand(data: DoctorWorkspace, action: PracticeAction, reason?: PauseReason, uuid = () => crypto.randomUUID()): SessionCommand | null {
  if (!actionAvailable(data, action)) return null;
  const requestId = uuid();
  if (action === 'CALL_NEXT') return { requestId, action, expectedQueueId: data.selected!.next!.queueId };
  if (action === 'PAUSE') return reason ? { requestId, action, reason } : { requestId, action };
  return { requestId, action };
}

// One unresolved logical command per doctor. Storage is tab-scoped and contains
// only command/context identifiers, never tokens or patient names.
const entries = new Map<string, CommandEntry>();
const listeners = new Set<() => void>();
const revisions = new Map<string, number>();
export const commandRevision = (actorId: string) => revisions.get(actorId) ?? 0;
function notify(actorId: string) {
  revisions.set(actorId, commandRevision(actorId) + 1);
  listeners.forEach(listener => listener());
}
const key = (actorId: string) => 'farismed:practice-command:' + actorId;

export function subscribeCommands(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function currentCommand(actorId: string): CommandEntry | null {
  return entries.get(actorId) ?? null;
}
export function restoreCommand(actorId: string): void {
  if (entries.has(actorId)) return;
  try {
    const raw = sessionStorage.getItem(key(actorId));
    if (!raw) return;
    const entry: CommandEntry = JSON.parse(raw);
    if (entry.context.actorId !== actorId) return;
    entries.set(actorId, { ...entry, phase: 'uncertain' });
    notify(actorId);
  } catch { /* Storage may be unavailable; in-memory protection still applies. */ }
}
function publish(actorId: string, entry: CommandEntry | null) {
  if (entry) entries.set(actorId, entry);
  else entries.delete(actorId);
  try {
    if (entry) sessionStorage.setItem(key(actorId), JSON.stringify(entry));
    else sessionStorage.removeItem(key(actorId));
  } catch { /* Keep the in-memory command identity. */ }
  notify(actorId);
}

export async function executeCommand(
  token: string, context: CommandContext, command: SessionCommand, retry = false,
  send = sendSessionCommand,
): Promise<CommandResult | null> {
  const existing = currentCommand(context.actorId);
  if (retry) {
    if (!existing || existing.phase !== 'uncertain' || !sameContext(existing.context, context) ||
        existing.command.requestId !== command.requestId) return null;
    // Replay the saved payload verbatim, even if the current queue has changed.
    command = existing.command;
  } else if (existing) return null;
  publish(context.actorId, { context, command, phase: 'pending' });
  let result: CommandResult;
  try { result = await send(token, context.sessionId, command); }
  catch { result = { kind: 'uncertain' }; }
  // A rejection on a retry cannot establish whether the original request committed.
  const unresolved = result.kind === 'uncertain' || (retry && result.kind !== 'success');
  publish(context.actorId, unresolved ? { context, command, phase: 'uncertain' } : null);
  return result;
}
