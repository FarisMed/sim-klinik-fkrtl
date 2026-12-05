'use client';

import { FormEvent, useEffect, useState } from 'react';
import { AppointmentItem, createAppointment, fetchAppointments, PayerType } from '../lib/reg-api';

interface AppointmentRemindersProps {
  token: string;
  patientId: string;
  polyclinicId: string;
  payerType: PayerType;
}

export function AppointmentReminders({ token, patientId, polyclinicId, payerType }: AppointmentRemindersProps) {
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta' }).format(new Date());
  const [date, setDate] = useState(today);
  const [time, setTime] = useState('');
  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [permission, setPermission] = useState(false);
  const [saving, setSaving] = useState(false);
  const [revision, setRevision] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    void fetchAppointments(token, date).then((rows) => {
      if (active) setAppointments(rows);
    }).catch(() => {
      if (active) setError('Gagal memuat janji temu');
    });
    return () => { active = false; };
  }, [token, date, revision]);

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
    setSaving(true);
    setError('');
    setFeedback('');
    try {
      const appointment = await createAppointment(token, {
        patientId, polyclinicId, scheduledDate: date, scheduledTime: time || undefined, payerType,
      });
      setSelectedId(appointment.id);
      setPermission(false);
      setRevision((value) => value + 1);
      setFeedback('Janji temu tersimpan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat janji temu');
    } finally {
      setSaving(false);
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
    <section className="my-4 space-y-3 rounded-lg border border-slate-300 p-4">
      <h3 className="font-semibold">Janji Temu dan Pengingat WhatsApp</h3>
      <form onSubmit={saveAppointment} className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1">
          Tanggal janji temu
          <input type="date" required min={today} value={date} disabled={saving} onChange={(event) => {
            setDate(event.target.value || today);
            setSelectedId('');
            setPermission(false);
            setFeedback('');
            setError('');
          }} className="rounded border p-2" />
        </label>
        <label className="flex flex-col gap-1">
          Jam (WIB)
          <input type="time" value={time} disabled={saving} onChange={(event) => setTime(event.target.value)} className="rounded border p-2" />
        </label>
        <button type="submit" disabled={saving || !patientId || !polyclinicId} className="rounded bg-slate-900 px-3 py-2 text-white disabled:opacity-50">
          Simpan janji temu
        </button>
      </form>
      <p className="text-sm text-slate-600">Janji temu baru memakai pasien, poli, dan penjamin yang dipilih pada formulir pendaftaran di atas.</p>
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
              {item.appointmentCode} · {item.patient.fullName} ({item.patient.mrn}) · {item.polyclinic.name}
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
        </div>
      )}
      {feedback && <p role="status">{feedback}</p>}
      {error && <p role="alert" className="text-red-700">{error}</p>}
    </section>
  );
}
