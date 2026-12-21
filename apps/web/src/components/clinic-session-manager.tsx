'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { clinicDateString } from '../lib/clinic-date';
import { checkInBooking, createClinicSession, fetchClinicDoctors, type ClinicDoctor, type StationTicket } from '../lib/queue-flow-api';
import type { ClinicUnit } from '../lib/core-api';

export function ClinicSessionManager({ token, units, onChange, admissionTicket, mode = 'both', disabled = false, onBusyChange }: {
  token: string;
  units: ClinicUnit[];
  onChange: (usedTicket?: boolean) => void;
  admissionTicket: StationTicket | null;
  mode?: 'both' | 'booking' | 'schedule';
  disabled?: boolean;
  onBusyChange?: (busy: boolean) => void;
}) {
  const [date, setDate] = useState(clinicDateString);
  const [doctors, setDoctors] = useState<ClinicDoctor[]>([]);
  const [booking, setBooking] = useState('');
  const [identityChecked, setIdentityChecked] = useState(false);
  const [useAdmissionTicket, setUseAdmissionTicket] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (mode === 'booking') return;
    let active = true;
    void fetchClinicDoctors(token).then((rows) => { if (active) setDoctors(rows); }).catch((err: unknown) => {
      if (active) setError(err instanceof Error ? err.message : 'Daftar dokter tidak tersedia.');
    });
    return () => { active = false; };
  }, [token, mode]);
  useEffect(() => { setIdentityChecked(false); setUseAdmissionTicket(false); }, [admissionTicket?.id]);

  async function saveSession(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busyRef.current || disabled) return;
    const form = new FormData(event.currentTarget);
    busyRef.current = true; setBusy(true); onBusyChange?.(true);
    setError('');
    setMessage('');
    try {
      await createClinicSession(token, {
        polyclinicId: String(form.get('polyclinicId') ?? ''),
        practitionerId: String(form.get('practitionerId') ?? ''),
        sessionDate: date,
        startsAt: String(form.get('startsAt') ?? ''),
        endsAt: String(form.get('endsAt') ?? ''),
        capacity: Number(form.get('capacity')),
      });
      setMessage('Sesi dokter dan kuota tersimpan.');
      onChange();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sesi gagal disimpan.');
    } finally {
      busyRef.current = false; setBusy(false); onBusyChange?.(false);
    }
  }

  async function confirmBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busyRef.current || disabled || !identityChecked || !booking.trim() || (useAdmissionTicket && !admissionTicket)) return;
    busyRef.current = true; setBusy(true); onBusyChange?.(true);
    setError('');
    setMessage('');
    try {
      const registered = await checkInBooking(token, booking.trim(), useAdmissionTicket ? admissionTicket?.id : undefined);
      setBooking('');
      setIdentityChecked(false);
      setMessage(`${registered.registrationNumber} · Poli ${registered.queue?.displayNumber ?? '—'}. ` +
        (registered.queue?.admittedAt ? 'Pasien siap ke poli.' :
          registered.payerType === 'BPJS' ? 'Selesaikan verifikasi dan SEP bila belum tersedia.' : 'Periksa status admisi pasien.'));
      onChange(useAdmissionTicket && Boolean(admissionTicket));
      setUseAdmissionTicket(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Check-in gagal.');
    } finally {
      busyRef.current = false; setBusy(false); onBusyChange?.(false);
    }
  }

  const input = 'rounded border border-slate-300 p-2';
  return (
    <section className="reg-stack">
      {mode !== 'booking' && <div>
        <form onSubmit={saveSession}><fieldset className="reg-fields" disabled={busy || disabled}>
          <label className="grid gap-1">Tanggal sesi<input type="date" required min={clinicDateString()} value={date} onChange={(event) => setDate(event.target.value)} className={input} /></label>
          <label className="grid gap-1">Poliklinik<select required name="polyclinicId" className={input}>
            <option value="">Pilih poli</option>
            {units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name}</option>)}
          </select></label>
          <label className="grid gap-1">Dokter<select required name="practitionerId" className={input}>
            <option value="">Pilih dokter</option>
            {doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.fullName}</option>)}
          </select></label>
          <label className="grid gap-1">Mulai (WIB)<input type="time" required name="startsAt" className={input} /></label>
          <label className="grid gap-1">Selesai (WIB)<input type="time" required name="endsAt" className={input} /></label>
          <label className="grid gap-1">Kuota pasien<input type="number" required min={1} max={500} name="capacity" className={input} /></label>
          <button type="submit" disabled={busy || disabled} className="reg-primary rounded bg-slate-900 px-3 py-2 text-white disabled:opacity-50">Simpan sesi</button></fieldset>
        </form>
      </div>}
      {mode !== 'schedule' && <form onSubmit={confirmBooking} className="reg-stack">
        <label className="grid gap-1">
          Kode booking aplikasi klinik atau Mobile JKN yang sudah dicatat
          <input required disabled={busy || disabled} maxLength={64} value={booking} onChange={(event) => { setBooking(event.target.value); setIdentityChecked(false); }} className={input} />
        </label>
        <label className="flex items-center gap-2 self-center">
          <input type="checkbox" checked={identityChecked} disabled={busy || disabled} onChange={(event) => setIdentityChecked(event.target.checked)} /> Identitas dan kehadiran sudah diverifikasi
        </label>
        {admissionTicket && (
          <label className="flex items-center gap-2 self-center">
            <input type="checkbox" checked={useAdmissionTicket} disabled={busy || disabled} onChange={(event) => setUseAdmissionTicket(event.target.checked)} />
            Gunakan nomor loket {admissionTicket.displayNumber}
          </label>
        )}
        <button type="submit" className="reg-primary rounded bg-blue-800 px-3 py-2 text-white disabled:opacity-50" disabled={busy || disabled || !identityChecked || !booking.trim()}>Check-in booking</button>
      </form>}
      {mode === 'booking' && <p className="reg-muted">Gunakan kode booking yang sudah tercatat. Check-in tidak merupakan verifikasi kepesertaan atau SEP.</p>}
      {message && <p role="status" className="text-sm text-green-800">{message}</p>}
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
    </section>
  );
}
