'use client';

import React, { useEffect, useState } from 'react';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './ui/table';
import { fetchDoctorWorkspace, type DoctorQueueRow, type PracticeAction, type PracticeStatus, type QueueCategory, type WorkspaceResult } from '../lib/doctor-workspace-api';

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

export function DoctorWorkspaceView({ state, fullName, onSelect, onReload, legacy }: {
  state: ViewState; fullName: string; onSelect: (id?: string) => void; onReload: () => void; legacy: React.ReactNode;
}) {
  if (state.kind === 'disabled') return <>{legacy}</>;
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
      {state.kind !== 'loading' && <Button className="mt-3" variant="outline" onClick={() => onSelect()}>Muat ulang</Button>}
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
        <Button variant="outline" onClick={onReload}>Muat ulang</Button>
      </CardContent>
    </Card>
    <Card>
      <CardHeader><CardTitle>Jadwal praktik hari ini</CardTitle></CardHeader>
      <CardContent className="grid gap-3">
        {data.sessions.length === 0 ? <p role="status">Belum ada sesi praktik hari ini. Hubungi petugas pendaftaran.</p> :
          <div className="grid gap-2 sm:grid-cols-2">
            {data.sessions.map(item => <button key={item.id} type="button" aria-pressed={item.id === data.selectedSessionId}
              className="rounded-lg border border-border p-3 text-left hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring aria-pressed:border-primary aria-pressed:bg-muted"
              onClick={() => onSelect(item.id)}>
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
    <Card>
      <CardHeader><CardTitle>Kontrol praktik</CardTitle></CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-2">
          {actions.map(([action, label]) => <Button key={action} disabled variant={action === 'CLOSE' ? 'destructive' : snapshot?.allowedActions.includes(action) ? 'default' : 'outline'}>{label}</Button>)}
        </div>
        <p className="mt-2 text-muted-foreground text-fm-small">Kontrol pelayanan belum tersedia pada tahap tinjauan ini.</p>
      </CardContent>
    </Card>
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

export function DoctorWorkspaceOverview({ token, fullName, legacy, revision }: { token: string; fullName: string; legacy: React.ReactNode; revision: number }) {
  const [request, setRequest] = useState<{ sessionId?: string; revision: number }>({ revision: 0 });
  const [result, setResult] = useState<{ token: string; request: typeof request; revision: number; state: WorkspaceResult } | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void fetchDoctorWorkspace(token, request.sessionId, controller.signal).then(state => {
      if (!controller.signal.aborted) setResult({ token, request, revision, state });
    });
    return () => controller.abort();
  }, [token, request, revision]);
  const state: ViewState = result?.token === token && result.request === request && result.revision === revision ? result.state : { kind: 'loading' };
  const select = (sessionId?: string) => setRequest(previous => ({ sessionId, revision: previous.revision + 1 }));
  return <DoctorWorkspaceView state={state} fullName={fullName} onSelect={select}
    onReload={() => select(state.kind === 'ready' ? state.data.selectedSessionId ?? undefined : undefined)} legacy={legacy} />;
}
