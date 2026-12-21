'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import { fetchClinicSessions, type ClinicSession } from '../lib/queue-flow-api';
import { AppointmentItem, cancelBookedAppointment, createAppointment, fetchAppointments, PayerType } from '../lib/reg-api';

interface AppointmentRemindersProps {
  token: string;
  patientId: string;
  polyclinicId: string;
  payerType: PayerType;
  sessionRevision: number;
  onChanged?: () => void;
  onBusyChange?: (busy: boolean) => void;
  disabled?: boolean;
}

export function AppointmentReminders({ token, patientId, polyclinicId, payerType, sessionRevision, onChanged, onBusyChange, disabled = false }: AppointmentRemindersProps) {
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta' }).format(new Date());
  const [date, setDate] = useState(today);
  const [sessions, setSessions] = useState<ClinicSession[]>([]);
  const [sessionId, setSessionId] = useState('');
  const [source, setSource] = useState<'ONLINE' | 'MOBILE_JKN'>('ONLINE');
  const [externalCode, setExternalCode] = useState('');
  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [permission, setPermission] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [revision, setRevision] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true); setAppointments([]); setSessions([]); setPermission(false);
    void Promise.all([fetchAppointments(token, date), fetchClinicSessions(token, date)]).then(([rows, clinicSessions]) => {
      if (active) {
        setAppointments(rows);
        setSessions(clinicSessions); setLoading(false);
      }
    }).catch(() => {
      if (active) { setError('Gagal memuat janji temu'); setLoading(false); }
    });
    return () => { active = false; };
  }, [token, date, revision, sessionRevision]);

  const selectedSession = sessions.find((session) => session.id === sessionId && session.polyclinic.id === polyclinicId);
  const booked = appointments.filter((item) => item.status === 'BOOKED' && item.scheduledDate.slice(0, 10) === date);
  const selected = booked.find((item) => item.id === selectedId);
  const reminderDate = selected
    ? new Date(selected.scheduledDate).toLocaleDateString('id-ID', { dateStyle: 'long', timeZone: 'UTC' })
    : '';
  const message = selected
    ? `Halo, ini pengingat janji temu Anda pada ${reminderDate}${selected.scheduledTime ? ` pukul ${selected.scheduledTime} WIB` : ''}. Silakan hubungi klinik bila perlu menjadwalkan ulang. Terima kasih.`
    : '';

  async function saveAppointment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current || disabled || loading || !patientId || !selectedSession || selectedSession._count.appointments+selectedSession._count.queues>=selectedSession.capacity || (source === 'MOBILE_JKN' && payerType !== 'BPJS')) return;
    savingRef.current = true; setSaving(true); onBusyChange?.(true);
    setError('');
    setFeedback('');
    try {
      const appointment = await createAppointment(token, {
        patientId, polyclinicId, scheduledDate: date, clinicSessionId: selectedSession.id, payerType,
        bookingSource: source, externalBookingCode: source === 'MOBILE_JKN' ? externalCode.trim() : undefined,
      });
      setSelectedId(appointment.id);
      setPermission(false);
      setRevision((value) => value + 1);
      onChanged?.();
      setFeedback(`Janji temu tersimpan. Kode check-in: ${appointment.externalBookingCode ?? appointment.appointmentCode}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat janji temu');
    } finally {
      savingRef.current = false; setSaving(false); onBusyChange?.(false);
    }
  }

  async function releaseBooking() {
    if (!selected || savingRef.current || disabled || loading || !window.confirm(`Batalkan booking ${selected.appointmentCode} dan lepaskan kuota sesinya?`)) return;
    savingRef.current = true; setSaving(true); onBusyChange?.(true);
    setError('');
    setFeedback('');
    try {
      await cancelBookedAppointment(token, selected.id);
      setSelectedId('');
      setRevision((current) => current + 1);
      onChanged?.();
      setFeedback('Booking dibatalkan dan kuota tersedia kembali.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking gagal dibatalkan.');
    } finally {
      savingRef.current = false; setSaving(false); onBusyChange?.(false);
    }
  }

  async function copyReminder() {
    if (!permission || !message) return;
    setFeedback('');
    setError('');
    try {
      await navigator.clipboard.writeText(message);
      setFeedback('Draf disalin. Buka WhatsApp dan periksa kontak tujuan sebelum mengirim.');
    } catch {
      setError('Draf tidak dapat disalin otomatis. Pilih dan salin teks dari pratinjau.');
    }
  }

  return (
    <section className="reg-card reg-card-body reg-stack">
      <h3>Janji Temu dan Pengingat WhatsApp</h3><div className="reg-table-scroll" role="region" tabIndex={0} aria-label="Tabel janji temu"><table className="reg-table"><thead><tr><th>Kode booking</th><th>Pasien</th><th>Poliklinik</th><th>Status</th></tr></thead><tbody>{loading||!appointments.length?<tr><td colSpan={4}>{loading?'Memuat janji temu…':'Belum ada janji temu yang ditampilkan.'}</td></tr>:appointments.map(a=><tr key={a.id}><td>{a.externalBookingCode??a.appointmentCode}</td><td>{a.patient.fullName} · {a.patient.mrn}</td><td>{a.polyclinic.name}</td><td>{({BOOKED:'Terjadwal',CHECKED_IN:'Sudah check-in',CANCELLED:'Dibatalkan',EXPIRED:'Kedaluwarsa'} as Record<string,string>)[a.status]??'Status belum dikenali'}</td></tr>)}</tbody></table></div>
      <form onSubmit={saveAppointment} className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1">
          Tanggal janji temu
          <input type="date" required min={today} value={date} disabled={saving || disabled} onChange={(event) => {
            setDate(event.target.value || today);
            setSelectedId('');
            setSessionId('');
            setPermission(false);
            setFeedback('');
            setError('');
          }} className="rounded border p-2" />
        </label>
        <label className="flex flex-col gap-1">
          Sesi dokter
          <select required value={selectedSession ? sessionId : ''} disabled={saving} onChange={(event) => setSessionId(event.target.value)} className="rounded border p-2">
            <option value="">Pilih sesi</option>
            {sessions.filter((session) => session.polyclinic.id === polyclinicId).map((session) => (
              <option key={session.id} value={session.id}>
                {session.startsAt}–{session.endsAt} · {session.practitioner.fullName} · {Math.max(0, session.capacity - session._count.appointments - session._count.queues)} tempat
              </option>
            ))}
          </select>
        </label>
        <label className="flex flex-col gap-1">
          Sumber booking
          <select value={source} onChange={(event) => setSource(event.target.value === 'MOBILE_JKN' ? 'MOBILE_JKN' : 'ONLINE')} className="rounded border p-2">
            <option value="ONLINE">Booking aplikasi klinik</option>
            <option value="MOBILE_JKN" disabled={payerType !== 'BPJS'}>Catat booking Mobile JKN</option>
          </select>
        </label>
        {source === 'MOBILE_JKN' && (
          <label className="flex flex-col gap-1">
            Kode booking dari Mobile JKN
            <input required maxLength={64} value={externalCode} onChange={(event) => setExternalCode(event.target.value)} className="rounded border p-2" />
          </label>
        )}
        <button type="submit" disabled={saving || disabled || loading || !patientId || !selectedSession || (source === 'MOBILE_JKN' && payerType !== 'BPJS')} className="reg-primary rounded bg-slate-900 px-3 py-2 text-white disabled:opacity-50">
          Simpan janji temu
        </button>
      </form>
      <p className="text-sm text-slate-600">Janji temu memakai pasien, poli, dan penjamin yang dipilih di atas.</p>
      <label className="flex flex-col gap-1">
        Janji temu untuk pengingat
        <select value={selectedId} onChange={(event) => {
          setSelectedId(event.target.value);
          setPermission(false);
          setFeedback('');
          setError('');
        }} className="rounded border p-2">
          <option value="">Pilih janji temu</option>
          {booked.map((item) => (
            <option key={item.id} value={item.id}>
              {item.externalBookingCode ?? item.appointmentCode} · {item.patient.fullName} ({item.patient.mrn}) · {item.polyclinic.name}
            </option>
          ))}
        </select>
      </label>
      {selected && (
        <div className="space-y-2">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={permission} onChange={(event) => setPermission(event.target.checked)} />
            Pasien telah menyetujui pengingat melalui WhatsApp.
          </label>
          {permission && <textarea aria-label="Pratinjau draf WhatsApp" readOnly value={message} rows={3} className="w-full rounded border p-2" />}
          <button type="button" disabled={!permission} onClick={copyReminder} className="rounded border px-3 py-2 disabled:opacity-50">
            Salin draf pengingat
          </button>
          <button type="button" disabled={saving} onClick={() => void releaseBooking()} className="ml-2 rounded border px-3 py-2 disabled:opacity-50">
            Batalkan booking
          </button>
        </div>
      )}
      {feedback && <p role="status">{feedback}</p>}
      {error && <p role="alert" className="text-red-700">{error}</p>}
    </section>
  );
}
