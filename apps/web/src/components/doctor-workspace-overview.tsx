'use client';

import React, { useEffect, useState, useRef, useSyncExternalStore } from 'react';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { fetchDoctorWorkspace, type DoctorQueueRow, type PracticeAction, type PracticeStatus, type QueueCategory, type WorkspaceResult, type PauseReason, type CommandResult } from '../lib/doctor-workspace-api';

import { actionAvailable, commandRevision, contextFor, createCommand, currentCommand, executeCommand, restoreCommand, sameContext, subscribeCommands, type CommandContext, type CommandEntry } from '../lib/doctor-workspace-commands';

type Controls = {
  entry: CommandEntry | null;
  context: CommandContext | null;
  message: string;
  onAction: (action: PracticeAction, reason?: PauseReason) => void;
  onRetry: () => void;
};

type ViewState = WorkspaceResult | { kind: 'loading' };
const statusLabels: Record<PracticeStatus, string> = {
  PLANNED: 'Terjadwal', OPEN: 'Praktik berlangsung', PAUSED: 'Pelayanan dijeda',
  CLOSED: 'Praktik selesai', CANCELLED: 'Dibatalkan',
};
const categoryLabels: Record<QueueCategory, string> = {
  preliminary: 'Proses awal', ready: 'Siap dilayani', called: 'Dipanggil',
  examining: 'Sedang diperiksa', finished: 'Selesai dokter', skipped: 'Terlewat',
};
const queueStatusLabels = {
  WAITING: 'Menunggu', CALLED: 'Dipanggil', IN_SERVICE: 'Dalam pelayanan', DONE: 'Selesai', SKIPPED: 'Terlewat',
};
const actions: [PracticeAction, string][] = [
  ['OPEN', 'Mulai Praktik'], ['CALL_NEXT', 'Panggil Pasien Berikutnya'], ['PAUSE', 'Jeda Pelayanan'],
  ['RESUME', 'Lanjutkan Praktik'], ['CLOSE', 'Akhiri Praktik'],
];
const dateFormat = new Intl.DateTimeFormat('id-ID', { dateStyle: 'full', timeZone: 'Asia/Jakarta' });
const timeFormat = new Intl.DateTimeFormat('id-ID', { timeStyle: 'short', timeZone: 'Asia/Jakarta' });

function PatientSummary({ row }: { row: DoctorQueueRow }) {
  return <div className="space-y-1">
    <p className="font-semibold break-words">{row.displayNumber} · {row.patientName}</p>
    <Badge variant="secondary">{categoryLabels[row.category]}</Badge>
    <p className="text-muted-foreground text-fm-small">{row.encounterId ? 'Encounter tersedia' : 'Encounter belum tersedia'}</p>
  </div>;
}

export function PracticeControls({ data, controls }: { data: import('../lib/doctor-workspace-api').DoctorWorkspace; controls?: Controls }) {
  const [reason, setReason] = useState<PauseReason | ''>('');
  const [confirmClose, setConfirmClose] = useState(false);
  const entry = controls?.entry;
  const matching = !!entry && !!controls?.context && sameContext(entry.context, controls.context);
  const available = (action: PracticeAction) => !!controls && !entry && actionAvailable(data, action);
  return <Card>
    <CardHeader><CardTitle>Kontrol praktik</CardTitle></CardHeader>
    <CardContent className="grid gap-3">
      <div className="flex flex-wrap gap-2">
        {actions.map(([action, label]) => <Button key={action} type="button" disabled={!available(action)}
          variant={action === 'CLOSE' ? 'destructive' : available(action) ? 'default' : 'outline'}
          onClick={() => {
            if (action === 'CLOSE') setConfirmClose(true);
            else { setConfirmClose(false); controls?.onAction(action, action === 'PAUSE' ? reason || undefined : undefined); }
          }}>{label}</Button>)}
      </div>
      {available('PAUSE') && <label className="grid gap-1 max-w-sm">
        <span>Alasan jeda (opsional)</span>
        <select className="rounded-lg border border-border bg-background p-2" value={reason} onChange={event => setReason(event.target.value as PauseReason | '')}>
          <option value="">Tanpa alasan</option><option value="REST">Istirahat</option>
          <option value="EMERGENCY">Keperluan darurat</option><option value="OTHER">Lainnya</option>
        </select>
      </label>}
      {confirmClose && available('CLOSE') && <div className="rounded-lg border border-border p-3" role="group" aria-label="Konfirmasi akhiri praktik">
        <p>Yakin ingin mengakhiri sesi praktik yang dipilih?</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Button type="button" variant="destructive" onClick={() => { setConfirmClose(false); controls?.onAction('CLOSE'); }}>Ya, akhiri praktik</Button>
          <Button type="button" variant="outline" onClick={() => setConfirmClose(false)}>Batal</Button>
        </div>
      </div>}
      {entry?.phase === 'pending' && <p role="status">Memproses tindakan praktik…</p>}
      {entry?.phase === 'uncertain' && <div role="alert">
        <p>Hasil tindakan belum pasti. {matching ? 'Coba kembali tindakan yang sama. Hubungi petugas bila hasil tetap belum pasti.' : 'Pilih kembali sesi dan unit asal untuk mencoba kembali.'}</p>
        {matching && <Button type="button" variant="outline" onClick={controls?.onRetry}>Coba kembali tindakan</Button>}
      </div>}
      {controls?.message && <p role="status">{controls.message}</p>}
      {!entry && !data.selected?.allowedActions.length && <p className="text-muted-foreground">Tidak ada tindakan praktik yang tersedia pada kondisi saat ini.</p>}
    </CardContent>
  </Card>;
}

export function DoctorWorkspaceView({ state, fullName, onSelect, onReload, legacy, controls }: {
  state: ViewState; fullName: string; onSelect: (id?: string) => void; onReload: () => void; legacy: React.ReactNode; controls?: Controls;
}) {
  if (state.kind === 'disabled') return <>{controls?.message && <p role="status">{controls.message}</p>}{controls?.entry?.phase === 'uncertain' && <p role="alert">Hasil tindakan belum pasti. Hubungi petugas sebelum melanjutkan pelayanan.</p>}{legacy}</>;
  if (state.kind !== 'ready') {
    const messages = {
      loading: 'Memuat ruang kerja dokter…',
      denied: 'Akses ruang kerja dokter ditolak. Periksa sesi masuk dan penugasan unit.',
      unavailable: 'Sesi praktik tidak tersedia.',
      conflict: 'Data sesi atau penugasan perlu direkonsiliasi. Hubungi petugas pendaftaran.',
      error: 'Gagal memuat ruang kerja dokter.',
    };
    return <Card><CardHeader><CardTitle>Ruang kerja dokter</CardTitle></CardHeader><CardContent>
      <p role={state.kind === 'loading' ? 'status' : 'alert'}>{messages[state.kind]}</p>
      {controls?.message && <p role="status">{controls.message}</p>}{controls?.entry?.phase === 'pending' && <p role="status">Memproses tindakan praktik…</p>}{controls?.entry?.phase === 'uncertain' && <p role="alert">Hasil tindakan belum pasti. Muat ulang sesi asal untuk mencoba kembali.</p>}{state.kind !== 'loading' && <Button className="mt-3" variant="outline" onClick={onReload}>Muat ulang</Button>}
    </CardContent></Card>;
  }
  const { data } = state;
  const session = data.sessions.find(s => s.id === data.selectedSessionId);
  const snapshot = data.selected;
  return <section className="grid min-w-0 gap-4" style={{ fontFamily: 'Geist, var(--farismed-font-sans)' }} aria-label="Ruang kerja dokter">
    <Card>
      <CardContent className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-fm-h2 font-semibold">{fullName}</h3>
          <p className="text-muted-foreground">{data.specialty?.name ?? 'Spesialisasi belum tersedia'}</p>
          <p>{dateFormat.format(new Date(data.clinicDate))} · WIB</p>
          <p className="text-muted-foreground">{session?.polyclinic.name ?? 'Unit praktik belum dipilih'}</p>
        </div>
        <Button variant="outline" disabled={controls?.entry?.phase === 'pending'} onClick={onReload}>Muat ulang</Button>
      </CardContent>
    </Card>
    <Card>
      <CardHeader><CardTitle>Jadwal praktik hari ini</CardTitle></CardHeader>
      <CardContent className="grid gap-3">
        {data.sessions.length === 0 ? <p role="status">Belum ada sesi praktik hari ini. Hubungi petugas pendaftaran.</p> :
          <div className="grid gap-2 sm:grid-cols-2">
            {data.sessions.map(item => <button key={item.id} type="button" aria-pressed={item.id === data.selectedSessionId}
              className="rounded-lg border border-border p-3 text-left hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-primary aria-pressed:bg-muted"
              disabled={controls?.entry?.phase === 'pending'} onClick={() => onSelect(item.id)}>
              <span className="block font-semibold">{item.polyclinic.name}</span>
              <span className="block">{item.startsAt} – {item.endsAt} WIB</span>
              <span className="block text-muted-foreground">{item.location?.name ?? 'Lokasi praktik belum tersedia'}</span>
              <Badge variant={item.status === 'OPEN' ? 'default' : 'secondary'}>{item.status ? statusLabels[item.status] : 'Perlu rekonsiliasi'}</Badge>
              {item.id === data.selectedSessionId && <span className="ml-2 text-fm-small">Dipilih</span>}
            </button>)}
          </div>}
        {data.sessions.length > 0 && !session && <p role="status">Pilih sesi praktik untuk melihat antrean dan pemeriksaan.</p>}
      </CardContent>
    </Card>
    <PracticeControls key={data.selectedSessionId ?? 'none'} data={data} controls={controls} />
    {session && snapshot && <>
      <div className="grid gap-3 grid-cols-2 xl:grid-cols-4">
        {[
          ['Menunggu (status antrean)', snapshot.queue.filter(row => row.status === 'WAITING').length],
          ['Siap dilayani', snapshot.counts.ready],
          ['Sedang diperiksa', snapshot.counts.examining],
          ['Selesai dokter', snapshot.counts.finished],
        ].map(([label, value]) => <Card key={label} size="sm"><CardContent>
          <p className="text-muted-foreground">{label}</p><p className="text-2xl font-semibold tabular-nums">{value}</p>
        </CardContent></Card>)}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card><CardHeader><CardTitle>Pemeriksaan aktif</CardTitle></CardHeader><CardContent>
          {snapshot.activeVisit ? <PatientSummary row={snapshot.activeVisit} /> : <p role="status">Tidak ada pemeriksaan aktif yang tersedia.</p>}
          {snapshot.blockers.active && !snapshot.activeVisit && <p role="status" className="text-muted-foreground">Konteks pelayanan aktif memerlukan pemeriksaan petugas.</p>}
        </CardContent></Card>
        <Card><CardHeader><CardTitle>Pasien berikutnya</CardTitle></CardHeader><CardContent>
          {snapshot.next ? <PatientSummary row={snapshot.next} /> : <p role="status">Belum ada pasien siap dilayani.</p>}
        </CardContent></Card>
      </div>
      <Card><CardHeader><CardTitle>Antrean sesi praktik</CardTitle></CardHeader><CardContent className="grid gap-3">
        <p className="text-muted-foreground">Total {snapshot.counts.total} · Proses awal {snapshot.counts.preliminary} · Dipanggil {snapshot.counts.called} · Terlewat {snapshot.counts.skipped} · Booking {snapshot.bookings}</p>
        {snapshot.counts.reconcile > 0 && <p role="status">Perlu rekonsiliasi: {snapshot.counts.reconcile} antrean.</p>}
        {snapshot.queue.length === 0 ? <p role="status">{snapshot.counts.reconcile ? 'Tidak ada rincian antrean yang dapat ditampilkan.' : 'Belum ada antrean pasien.'}</p> :
          <Table aria-label="Antrean pasien sesi terpilih"><TableHeader><TableRow>
            <TableHead>Nomor</TableHead><TableHead>Pasien</TableHead><TableHead>Tahap</TableHead><TableHead>Status antrean</TableHead><TableHead>Encounter</TableHead>
          </TableRow></TableHeader><TableBody>{snapshot.queue.map(row => <TableRow key={row.queueId}>
            <TableCell className="font-semibold">{row.displayNumber}</TableCell><TableCell>{row.patientName}</TableCell>
            <TableCell><Badge variant="secondary">{categoryLabels[row.category]}</Badge></TableCell>
            <TableCell>{queueStatusLabels[row.status]}</TableCell><TableCell>{row.encounterId ? 'Tersedia' : 'Belum tersedia'}</TableCell>
          </TableRow>)}</TableBody></Table>}
        <p className="text-fm-small text-muted-foreground">Penjamin dan status rekam medis rinci belum tersedia dalam ringkasan ini. Data diperbarui {timeFormat.format(new Date(data.serverTime))} WIB.</p>
      </CardContent></Card>
    </>}
  </section>;
}

const resultMessages: Record<CommandResult['kind'], string> = {
  success: 'Tindakan berhasil. Memuat data terbaru.',
  denied: 'Akses tindakan ditolak.',
  unavailable: 'Sesi atau fitur praktik tidak tersedia.',
  conflict: 'Kondisi sesi berubah atau tindakan bertentangan. Muat ulang data.',
  invalid: 'Tindakan atau parameter tidak valid.',
  uncertain: 'Hasil tindakan belum pasti. Gunakan percobaan ulang yang sama.',
};

export function DoctorWorkspaceOverview({ token, actorId, fullName, legacy, revision }: { token: string; actorId: string; fullName: string; legacy: React.ReactNode; revision: number }) {
  const [request, setRequest] = useState<{ sessionId?: string; revision: number }>({ revision: 0 });
  const [result, setResult] = useState<{ token: string; actorId: string; request: typeof request; revision: number; commandVersion: number; state: WorkspaceResult } | null>(null);
  const [notice, setNotice] = useState<{ context: CommandContext; kind: CommandResult['kind'] } | null>(null);
  const commandVersion = useSyncExternalStore(subscribeCommands, () => commandRevision(actorId), () => 0);
  const entry = currentCommand(actorId);
  useEffect(() => restoreCommand(actorId), [actorId]);
  useEffect(() => {
    if (entry?.phase === 'pending') return;
    const controller = new AbortController();
    void fetchDoctorWorkspace(token, request.sessionId, controller.signal).then(state => {
      if (!controller.signal.aborted) setResult({ token, actorId, request, revision, commandVersion, state });
    });
    return () => controller.abort();
  }, [token, actorId, request, revision, commandVersion, entry?.phase]);
  const state: ViewState = result?.token === token && result.actorId === actorId && result.request === request &&
    result.revision === revision && result.commandVersion === commandVersion ? result.state : { kind: 'loading' };
  const context = state.kind === 'ready' ? contextFor(actorId, state.data) : null;
  const latest = useRef({ token, actorId, context, request, revision });
  latest.current = { token, actorId, context, request, revision };
  const select = (sessionId?: string) => {
    if (currentCommand(actorId)?.phase === 'pending') return;
    if (sessionId !== request.sessionId && sessionId !== context?.sessionId) setNotice(null);
    setRequest(previous => ({ sessionId, revision: previous.revision + 1 }));
  };
  async function submit(action?: PracticeAction, reason?: PauseReason) {
    if (!context || state.kind !== 'ready' || commandRevision(actorId) !== commandVersion ||
        latest.current.token !== token || latest.current.actorId !== actorId || latest.current.request !== request ||
        latest.current.revision !== revision || !latest.current.context || !sameContext(context, latest.current.context)) return;
    const captured = latest.current;
    // Pin the selected session before refreshing; auto-selection must not move a command to another session.
    const command = action ? createCommand(state.data, action, reason) : entry?.command;
    if (!command) return;
    const pinnedRequest = { sessionId: context.sessionId, revision: request.revision + 1 };
    const pending = executeCommand(token, context, command, !action);
    setRequest(pinnedRequest);
    const outcome = await pending;
    if (!outcome || latest.current.actorId !== actorId || latest.current.token !== captured.token ||
        (latest.current.request !== captured.request && latest.current.request !== pinnedRequest) || latest.current.revision !== captured.revision) return;
    setNotice({ context, kind: outcome.kind });
    // The command revision triggers an authoritative GET for the pinned session.
  }
  const visibleNotice = notice && notice.context.actorId === actorId &&
    (context ? sameContext(notice.context, context) : request.sessionId === notice.context.sessionId) ? notice : null;
  const message = visibleNotice ? visibleNotice.kind === 'success' && state.kind === 'ready'
    ? 'Tindakan berhasil. Data terbaru telah dimuat.'
    : visibleNotice.kind === 'success' && state.kind !== 'loading'
      ? 'Tindakan berhasil, tetapi data terbaru gagal dimuat. Muat ulang sesi.'
      : resultMessages[visibleNotice.kind] : '';
  return <DoctorWorkspaceView state={state} fullName={fullName} onSelect={select}
    onReload={() => select(context?.sessionId ?? request.sessionId)} legacy={legacy}
    controls={{ entry, context, message, onAction: (action, reason) => void submit(action, reason), onRetry: () => void submit() }} />;
}