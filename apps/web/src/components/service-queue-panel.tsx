'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  classifyPharmacyTicket, fetchStationTickets, issueAdmissionTicket, stationNames, updateStationTicket,
  type Station, type StationAction, type StationTicket,
} from '../lib/queue-flow-api';
import { clinicDateString } from '../lib/clinic-date';
import { ClinicBarcodeInput, PrintDocumentButton } from './clinic-print-controls';
import { stationSlip } from '../lib/clinic-print-documents';
import { QueueCallDisplay } from './queue-call-display';

const button = 'rounded border border-slate-300 px-3 py-2 text-sm disabled:opacity-50';

const actionNames: Record<StationAction, string> = {
  CALLED: 'Panggil', IN_SERVICE: 'Layani', SKIPPED: 'Lewati', WAITING: 'Antrekan ulang',
};

const statusNames: Record<StationTicket['status'], string> = {
  WAITING: 'Menunggu', CALLED: 'Dipanggil', IN_SERVICE: 'Sedang dilayani',
  SKIPPED: 'Terlewat', DONE: 'Selesai', CANCELLED: 'Dibatalkan',
};

export function ServiceQueuePanel({
  token, service, revision = 0, onSelect, onChanged, admissionWorkspace = false, selectedTicketId, disabled = false, onSnapshot, onBusyChange,
}: {
  token: string;
  service: Station;
  revision?: number;
  onSelect?: (ticket: StationTicket) => void;
  onChanged?: () => Promise<void>;
  admissionWorkspace?: boolean;
  selectedTicketId?: string;
  disabled?: boolean;
  onSnapshot?: (service: Station, tickets: StationTicket[] | null) => void;
  onBusyChange?: (service: Station, busy: boolean) => void;
}) {
  const [tickets, setTickets] = useState<StationTicket[]>([]);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [issued, setIssued] = useState<StationTicket | null>(null);
  const [matched, setMatched] = useState<string | null>(null);
  const loadVersion = useRef(0);
  const active = useRef(false);
  const pendingIssue = useRef<string | null>(null);
  const mutation = useRef(false);
  const isAdmission = service === 'ADM_BPJS' || service === 'ADM_UMUM';
  const [laneFilter, setLaneFilter] = useState('');

  const load = useCallback(async () => {
    const version = ++loadVersion.current;
    try {
      const rows = await fetchStationTickets(token, service);
      if (active.current && version === loadVersion.current) { setTickets(rows); setError(''); onSnapshot?.(service, rows); }
    } catch (err) {
      if (active.current && version === loadVersion.current) {
        setTickets([]); onSnapshot?.(service, null);
        setError(err instanceof Error ? err.message : 'Daftar antrean tidak tersedia.');
      }
    } finally {
      if (active.current && version === loadVersion.current) setLoading(false);
    }
  }, [token, service, onSnapshot]);

  useEffect(() => {
    active.current = true;
    void load();
    const timer = window.setInterval(() => { if (!mutation.current) void load(); }, 8000);
    return () => { active.current = false; loadVersion.current += 1; window.clearInterval(timer); };
  }, [load, revision]);

  async function run(action: () => Promise<void>) {
    if (mutation.current || disabled) return;
    mutation.current = true;
    setBusy(true); onBusyChange?.(service, true);
    setError('');
    try {
      await action();
      await load();
      if (onChanged) await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Antrean gagal diperbarui.');
    } finally {
      mutation.current = false;
      setBusy(false); onBusyChange?.(service, false);
    }
  }

  function issue() {
    if (service !== 'ADM_BPJS' && service !== 'ADM_UMUM') return;
    void run(async () => {
      pendingIssue.current ??= crypto.randomUUID();
      const ticket = await issueAdmissionTicket(token, service, pendingIssue.current);
      pendingIssue.current = null;
      setIssued(ticket);
    });
  }

  const visible = tickets.filter((ticket) =>
    (!matched || ticket.id === matched) && (!laneFilter || (ticket.lane ?? 'UNASSIGNED') === laneFilter));
  const scanTypes = isAdmission ? ['ticket'] as const : service === 'PHARMACY' ? ['prescription', 'visit'] as const : ['visit'] as const;

  return (
    <section className={admissionWorkspace ? 'reg-station' : 'my-3 space-y-3 rounded-lg border border-slate-200 bg-white p-4'}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-semibold">Antrean {stationNames[service]}</h3>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={button} disabled={busy || disabled} onClick={() => void load()}>Segarkan</button>
          {!admissionWorkspace && <QueueCallDisplay token={token} />}
          {isAdmission && <button type="button" disabled={busy || disabled} className={button} onClick={issue}>Ambil nomor {stationNames[service]}</button>}
        </div>
      </div>
      {issued && (
        <div className="flex flex-wrap items-center gap-2">
          <p role="status" className="font-semibold text-green-800">Nomor loket {issued.displayNumber}</p>
          <PrintDocumentButton label="Cetak tiket loket" makeDocument={() => stationSlip(issued)} />
        </div>
      )}
      <ClinicBarcodeInput label={isAdmission ? 'Pindai tiket loket' : 'Pindai struk antrean'} types={[...scanTypes]} disabled={busy || disabled}
        onLookup={async ({ type, id }) => {
          setMatched(null);
          const rows = await fetchStationTickets(token, service);
          setTickets(rows); onSnapshot?.(service, rows);
          const match = rows.find((ticket) => type === 'ticket' ? ticket.id === id :
            type === 'prescription' ? ticket.prescriptionId === id : ticket.registrationId === id);
          if (!match) throw new Error('Tidak ada tiket aktif pada layanan ini.');
          setLaneFilter('');
          setMatched(match.id);
        }} />
      {matched && <button type="button" className={button} onClick={() => setMatched(null)}>Tampilkan semua tiket</button>}
      {service === 'PHARMACY' && (
        <label className="flex flex-wrap items-center gap-2 text-sm">
          Jalur farmasi
          <select className="rounded border p-2" value={laneFilter} onChange={(event) => setLaneFilter(event.target.value)}>
            <option value="">Semua</option>
            <option value="UNASSIGNED">Belum diklasifikasikan</option>
            <option value="NON_COMPOUND">Non-racikan</option>
            <option value="COMPOUND">Racikan</option>
          </select>
        </label>
      )}
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      {loading && <p role="status" className="text-sm">Memuat antrean…</p>}
      {!loading && !visible.length && !error && <p className="text-sm text-slate-600">Belum ada antrean aktif.</p>}
      <ul className={admissionWorkspace ? 'reg-ticket-list' : 'divide-y divide-slate-200'}>
        {visible.map((ticket) => {
          const laneLocked = !['WAITING', 'SKIPPED'].includes(ticket.status);
          const actions: StationAction[] = {
            WAITING: ['CALLED', 'SKIPPED'],
            CALLED: ['IN_SERVICE', 'SKIPPED'],
            IN_SERVICE: ticket.registrationId && isAdmission ? [] : ['SKIPPED'],
            SKIPPED: ['WAITING'],
            DONE: [],
            CANCELLED: [],
          }[ticket.status] as StationAction[];
          return (
            <li key={ticket.id} className={admissionWorkspace ? 'reg-ticket-row' + (ticket.id === selectedTicketId ? ' reg-selected' : '') : 'flex flex-wrap items-center justify-between gap-2 py-2'}>
              <div className="text-sm">
                <strong>{ticket.displayNumber}</strong>{admissionWorkspace ? <span className="reg-badge">{statusNames[ticket.status]}</span> : <> · {statusNames[ticket.status]}</>}
                {ticket.ticketDate.slice(0, 10) !== clinicDateString() && <div>Tanggal tiket {ticket.ticketDate.slice(0, 10)}</div>}
                {ticket.registration && <div>{ticket.registration.registrationNumber}</div>}
                {ticket.prescription && <div>Resep {ticket.prescription.prescriptionNumber}</div>}
              </div>
              <div className="flex flex-wrap gap-2">
                {service === 'PHARMACY' && (
                  <label className="flex items-center gap-2 text-sm">
                    Jalur {ticket.displayNumber}
                    <select value={ticket.lane ?? ''} disabled={busy || laneLocked} className={button} onChange={(event) => {
                      const lane = event.target.value;
                      if (lane === 'COMPOUND' || lane === 'NON_COMPOUND') {
                        void run(async () => { await classifyPharmacyTicket(token, ticket.id, lane); });
                      }
                    }}>
                      <option value="">Pilih jalur</option>
                      <option value="NON_COMPOUND">Non-racikan</option>
                      <option value="COMPOUND">Racikan</option>
                    </select>
                  </label>
                )}
                <PrintDocumentButton label={`Cetak tiket ${ticket.displayNumber}`} makeDocument={() => stationSlip(ticket)} />
                {actions.map((status) => (
                  <button key={status} type="button" className={button} disabled={busy || disabled || (status === 'CALLED' && service === 'PHARMACY' && !ticket.lane)} onClick={() => {
                    void run(async () => {
                      const updated = await updateStationTicket(token, ticket.id, status);
                      if (status === 'IN_SERVICE' && !updated.registrationId) {
                        if (admissionWorkspace) { const rows = tickets.map(row => row.id === updated.id ? updated : row); setTickets(rows); onSnapshot?.(service, rows); }
                        onSelect?.(updated);
                      }
                    });
                  }}>{actionNames[status]}</button>
                ))}
                {onSelect && isAdmission && ticket.status === 'IN_SERVICE' && !ticket.registrationId && (
                  <button type="button" className={button} disabled={busy || disabled} aria-pressed={ticket.id === selectedTicketId} onClick={() => onSelect(ticket)}>{ticket.id === selectedTicketId ? 'Nomor dipilih' : 'Pakai nomor'}</button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
