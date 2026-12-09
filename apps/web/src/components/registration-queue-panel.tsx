'use client';

import { clinicDateString } from '../lib/clinic-date';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ClinicBarcodeInput, PrintDocumentButton } from './clinic-print-controls';
import { outpatientTicket, printPatientIdentity } from '../lib/clinic-print-documents';
import { AppointmentReminders } from './appointment-reminders';
import { ClinicSessionManager } from './clinic-session-manager';
import { QueueCallDisplay } from './queue-call-display';
import { ServiceQueuePanel } from './service-queue-panel';
import { confirmQueueAdmission, fetchClinicSessions, type ClinicSession, type StationTicket } from '../lib/queue-flow-api';
import { ClinicUnit } from '../lib/core-api';
import { PatientItem, fetchPatient, searchPatients } from '../lib/pat-api';
import {
  completeRegistration,
  createRegistration,
  fetchQueues,
  PayerType,
  QueueItem,
  QueueStatus,
  updateQueueStatus,
  VisitType,
} from '../lib/reg-api';

interface RegistrationQueuePanelProps {
  token: string;
  roleCode: string;
  units: ClinicUnit[];
}

export function RegistrationQueuePanel({ token, roleCode, units }: RegistrationQueuePanelProps) {
  const polyclinics = useMemo(() => units.filter((u) => u.unitType === 'POLYCLINIC'), [units]);
  const todayStr = clinicDateString();

  const [patients, setPatients] = useState<PatientItem[]>([]);
  const [queues, setQueues] = useState<QueueItem[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [selectedPoliId, setSelectedPoliId] = useState(polyclinics[0]?.id ?? '');
  const [visitType, setVisitType] = useState<VisitType>('NEW_VISIT');
  const [payerType, setPayerType] = useState<PayerType>('SELF_PAY');
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [filterPoliId, setFilterPoliId] = useState('');
  const [sessionFilter, setSessionFilter] = useState('');
  const [sessions, setSessions] = useState<ClinicSession[]>([]);
  const [sessionId, setSessionId] = useState('');
  const [admissionTicket, setAdmissionTicket] = useState<StationTicket | null>(null);
  const [identityVerified, setIdentityVerified] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [loadingQueues, setLoadingQueues] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [reloadVersion, setReloadVersion] = useState(0);
  const requestVersion = useRef(0);

  const canRegister = roleCode === 'ADMIN' || roleCode === 'REGISTRATION';
  const selectedPatient = patients.find((patient) => patient.id === selectedPatientId);

  const loadData = useCallback(async () => {
    const version = ++requestVersion.current;
    setLoadingQueues(true);
    try {
      const [patList, queueList, clinicSessions] = await Promise.all([
        canRegister ? searchPatients(token) : Promise.resolve([]),
        fetchQueues(token, todayStr, filterPoliId || undefined),
        canRegister ? fetchClinicSessions(token, todayStr) : Promise.resolve([]),
      ]);
      if (version !== requestVersion.current) return;
      setPatients(patList);
      setQueues(queueList);
      setSessions(clinicSessions);
      setSelectedPatientId((selected) => selected || patList[0]?.id || '');
    } catch (err) {
      if (version === requestVersion.current) {
        setPatients([]);
        setQueues([]);
        setSessions([]);
        setError(err instanceof Error ? err.message : 'Gagal memuat data registrasi & antrean');
      }
    } finally {
      if (version === requestVersion.current) setLoadingQueues(false);
    }
  }, [token, todayStr, filterPoliId, canRegister]);

  useEffect(() => {
    setSelectedPoliId((selected) => polyclinics.some((unit) => unit.id === selected) ? selected : (polyclinics[0]?.id ?? ''));
    setFilterPoliId((selected) => polyclinics.some((unit) => unit.id === selected) ? selected : '');
  }, [polyclinics]);

  useEffect(() => {
    void loadData();
    return () => { requestVersion.current += 1; };
  }, [loadData, reloadVersion]);

  async function scanPatient(id: string) {
    setSelectedPatientId('');
    setIdentityVerified(false);
    const patient = await fetchPatient(token, id);
    if (!patient.isActive) throw new Error('Pasien tidak aktif.');
    setPatients((current) => [patient, ...current.filter((item) => item.id !== patient.id)]);
    setSelectedPatientId(patient.id);
  }

  function reload() { setReloadVersion((version) => version + 1); }

  function chooseAdmission(ticket: StationTicket) {
    setAdmissionTicket(ticket);
    setIdentityVerified(false);
    setPayerType(ticket.service === 'ADM_BPJS' ? 'BPJS' : 'SELF_PAY');
  }

  async function handleAdmission(registrationId: string) {
    setError(null);
    try {
      await confirmQueueAdmission(token, registrationId);
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admisi gagal dikonfirmasi.');
    }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPatientId || !selectedPoliId) {
      setError('Pilih pasien dan poliklinik tujuan terlebih dahulu');
      return;
    }

    if (!sessionId || !admissionTicket || !identityVerified) {
      setError('Pilih sesi dokter dan nomor loket yang sedang dilayani, lalu verifikasi identitas pasien.');
      return;
    }
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const created = await createRegistration(token, {
        patientId: selectedPatientId,
        polyclinicId: selectedPoliId,
        clinicSessionId: sessionId,
        admissionTicketId: admissionTicket.id,
        identityVerified,
        visitType,
        payerType,
        chiefComplaint: chiefComplaint.trim() || undefined,
      });

      setSuccessMsg(
        `Registrasi ${created.registrationNumber} berhasil — No. Antrean ${created.queue?.displayNumber ?? '-'}`,
      );
      setChiefComplaint('');
      setAdmissionTicket(null);
      setIdentityVerified(false);
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mendaftarkan kunjungan');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleComplete(id: string) {
    setError(null);
    try {
      await completeRegistration(token, id);
      setReloadVersion((version) => version + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menutup registrasi');
    }
  }

  async function handleStatusChange(queueId: string, status: QueueStatus) {
    setError(null);
    try {
      await updateQueueStatus(token, queueId, status);
      setReloadVersion((version) => version + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status antrean');
    }
  }

  return (
    <section style={{ background: '#fff', padding: 20, borderRadius: 8, border: '1px solid #e2e8f0' }}>
      <h2 style={{ marginTop: 0 }}>Modul REG — Pendaftaran Kunjungan &amp; Antrean Poli ({todayStr})</h2>
      <QueueCallDisplay token={token} />
      {canRegister && (
        <>
          <ClinicSessionManager
            token={token} units={polyclinics} admissionTicket={admissionTicket}
            onChange={(usedTicket) => { if (usedTicket) setAdmissionTicket(null); reload(); }}
          />
          <ClinicBarcodeInput label="Pindai stiker identitas pasien" types={['patient']}
            onLookup={({ id }) => scanPatient(id)} disabled={submitting} />
          {selectedPatient?.isActive && (
            <PrintDocumentButton label="Cetak stiker pasien" makeDocument={() => printPatientIdentity(selectedPatient)} />
          )}
          <div className="grid gap-3 xl:grid-cols-2">
            <ServiceQueuePanel token={token} service="ADM_BPJS" onSelect={chooseAdmission} revision={reloadVersion} />
            <ServiceQueuePanel token={token} service="ADM_UMUM" onSelect={chooseAdmission} revision={reloadVersion} />
          </div>
        </>
      )}

      {canRegister && (
        <form
          onSubmit={handleRegister}
          style={{
            background: '#f8fafc',
            padding: 16,
            borderRadius: 8,
            border: '1px solid #e2e8f0',
            marginBottom: 20,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
            gap: 12,
          }}
        >
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span>Pasien (PAT)*</span>
            <select
              value={selectedPatientId}
              onChange={(e) => { setSelectedPatientId(e.target.value); setIdentityVerified(false); }}
              required
              style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
            >
              <option value="">-- Pilih Pasien --</option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.mrn} — {p.fullName}
                </option>
              ))}
            </select>
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span>Poliklinik Tujuan*</span>
            <select
              value={selectedPoliId}
              onChange={(e) => { setSelectedPoliId(e.target.value); setSessionId(''); }}
              required
              style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
            >
              <option value="">-- Pilih Poliklinik --</option>
              {polyclinics.map((poli) => (
                <option key={poli.id} value={poli.id}>
                  {poli.code} — {poli.name}
                </option>
              ))}
            </select>
          </label>

          <label className="grid gap-1">
            Sesi dokter
            <select value={sessionId} required onChange={(event) => setSessionId(event.target.value)} className="rounded border p-2">
              <option value="">Pilih sesi dokter</option>
              {sessions.filter((session) => session.polyclinic.id === selectedPoliId).map((session) => (
                <option key={session.id} value={session.id} disabled={session._count.appointments + session._count.queues >= session.capacity}>
                  {session.startsAt}–{session.endsAt} · {session.practitioner.fullName} · {Math.max(0, session.capacity - session._count.appointments - session._count.queues)} tempat
                </option>
              ))}
            </select>
          </label>
          <p className="self-end text-sm">Nomor loket: <strong>{admissionTicket?.displayNumber ?? 'Pilih nomor dari daftar loket'}</strong></p>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={identityVerified} onChange={(event) => setIdentityVerified(event.target.checked)} />
            Identitas dan kehadiran pasien sudah diverifikasi
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span>Jenis Kunjungan</span>
            <select
              value={visitType}
              onChange={(e) => setVisitType(e.target.value as VisitType)}
              style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
            >
              <option value="NEW_VISIT">Kunjungan Baru (NEW_VISIT)</option>
              <option value="FOLLOW_UP">Kontrol / Ulang (FOLLOW_UP)</option>
              <option value="REFERRAL">Rujukan (REFERRAL)</option>
            </select>
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span>Penjamin</span>
            <select
              value={payerType}
              onChange={(e) => {
                const chosen = e.target.value as PayerType;
                setPayerType(chosen);
                if (admissionTicket && admissionTicket.service !== (chosen === 'BPJS' ? 'ADM_BPJS' : 'ADM_UMUM')) {
                  setAdmissionTicket(null);
                }
              }}
              style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
            >
              <option value="SELF_PAY">Umum / Mandiri (SELF_PAY)</option>
              <option value="BPJS">BPJS Kesehatan (BPJS)</option>
              <option value="INSURANCE">Asuransi Lain (INSURANCE)</option>
            </select>
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, gridColumn: '1 / -1' }}>
            <span>Keluhan Utama</span>
            <input
              type="text"
              value={chiefComplaint}
              onChange={(e) => setChiefComplaint(e.target.value)}
              placeholder="Contoh: Kontrol kehamilan / demam 2 hari (dummy)"
              style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
            />
          </label>

          <div style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <button
              type="submit"
              disabled={submitting || !admissionTicket || !identityVerified || !sessionId}
              style={{
                padding: '9px 16px',
                borderRadius: 6,
                border: 'none',
                background: '#0f766e',
                color: '#fff',
                cursor: 'pointer',
              }}
            >
              {submitting ? 'Mendaftarkan...' : 'Daftarkan Kunjungan & Ambil Antrean'}
            </button>
            <button
              type="button"
              onClick={() => setReloadVersion((version) => version + 1)}
              style={{
                padding: '8px 12px',
                borderRadius: 6,
                border: '1px solid #cbd5e1',
                background: '#fff',
                cursor: 'pointer',
              }}
            >
              Muat Ulang Data
            </button>
            {successMsg && <span style={{ color: '#15803d', fontSize: 14 }}>{successMsg}</span>}
            {error && <span style={{ color: '#b91c1c', fontSize: 14 }}>{error}</span>}
          </div>
        </form>
      )}

      {canRegister && (
        <AppointmentReminders token={token} patientId={selectedPatientId} polyclinicId={selectedPoliId} payerType={payerType} sessionRevision={reloadVersion} />
      )}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <h3 style={{ margin: 0 }}>Antrean Harian Poliklinik ({queues.length})</h3>
        <select
          aria-label="Filter antrean berdasarkan poliklinik"
          value={filterPoliId}
          onChange={(e) => setFilterPoliId(e.target.value)}
          style={{ padding: 6, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
        >
          <option value="">Semua poli yang tersedia</option>
          {polyclinics.map((poli) => (
            <option key={poli.id} value={poli.id}>
              {poli.code} — {poli.name}
            </option>
          ))}
        </select>
      </div>

      <label className="my-2 flex flex-wrap items-center gap-2">
        Sesi antrean poli
        <select className="rounded border p-2" value={sessionFilter} onChange={(event) => setSessionFilter(event.target.value)}>
          <option value="">Semua sesi</option>
          {[...new Set(queues.flatMap((queue) => queue.clinicSession ?
            [`${queue.clinicSession.startsAt} · ${queue.clinicSession.practitioner.fullName}`] : []))].map((session) =>
            <option value={session} key={session}>{session}</option>)}
        </select>
      </label>
      {loadingQueues ? (
        <p style={{ color: '#64748b' }}>Memuat antrean poli...</p>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '1px solid #e2e8f0' }}>
              <th style={{ padding: 8 }}>No. Antrean</th>
              <th style={{ padding: 8 }}>No. Registrasi</th>
              <th style={{ padding: 8 }}>Poli</th>
              <th style={{ padding: 8 }}>Pasien</th>
              <th style={{ padding: 8 }}>Penjamin</th>
              <th style={{ padding: 8 }}>Status</th>
              <th style={{ padding: 8 }}>Aksi Antrean</th>
            </tr>
          </thead>
          <tbody>
            {queues.length === 0 ? (
              <tr>
                <td colSpan={7} style={{ padding: 12, color: '#64748b' }}>
                  Belum ada antrean kunjungan hari ini.
                </td>
              </tr>
            ) : (
              queues.filter((queue) => !sessionFilter ||
                `${queue.clinicSession?.startsAt} · ${queue.clinicSession?.practitioner.fullName}` === sessionFilter).map((q) => {
                const canCall = !q.stage || (Boolean(q.admittedAt) &&
                  ((q.stage === 'TRIAGE' && roleCode === 'NURSE') || (q.stage === 'DOCTOR' && roleCode === 'DOCTOR')));
                return (
                <tr key={q.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: 8 }}>
                    <strong>{q.displayNumber}</strong>
                  </td>
                  <td style={{ padding: 8 }}>
                    <code>{q.registration.registrationNumber}</code>
                  </td>
                  <td style={{ padding: 8 }}>
                    {q.polyclinic.name}
                    {q.clinicSession && <div className="text-xs">{q.clinicSession.startsAt} · {q.clinicSession.practitioner.fullName}</div>}
                  </td>
                  <td style={{ padding: 8 }}>
                    {q.registration.patient.fullName} (<code>{q.registration.patient.mrn}</code>)
                  </td>
                  <td style={{ padding: 8 }}>{q.registration.payerType}</td>
                  <td style={{ padding: 8 }}>
                    <code>{q.stage && !q.admittedAt ? 'Menunggu admisi' : q.status}</code>
                    {q.stage && <div>{q.stage === 'TRIAGE' ? 'Perawat' : 'Dokter'}</div>}
                  </td>
                  <td style={{ padding: 8, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {canRegister && q.registration.status !== 'CANCELLED' && (
                      <PrintDocumentButton label="Cetak struk poli" makeDocument={() => outpatientTicket(q)} />
                    )}
                    {q.stage && !q.admittedAt && canRegister && q.registration.status !== 'CANCELLED' && (
                      <button type="button" onClick={() => void handleAdmission(q.registration.id)}>Konfirmasi admisi</button>
                    )}
                    {q.stage && canCall && q.status === 'SKIPPED' && (
                      <button type="button" onClick={() => void handleStatusChange(q.id, 'WAITING')}>Antrekan ulang</button>
                    )}
                    {canCall && q.status === 'WAITING' && (
                      <button type="button" onClick={() => void handleStatusChange(q.id, 'CALLED')}>
                        Panggil
                      </button>
                    )}
                    {canCall && (q.status === 'CALLED' || (!q.stage && q.status === 'WAITING')) && (
                      <button type="button" onClick={() => void handleStatusChange(q.id, 'IN_SERVICE')}>
                        Layani
                      </button>
                    )}
                    {canRegister && q.registration.status === 'IN_PROGRESS' &&
                      q.registration.encounter?.signedAt && ['DONE', 'SKIPPED'].includes(q.status) && (
                        <button type="button" onClick={() => void handleComplete(q.registration.id)}>Tutup registrasi</button>
                      )}
                    {canCall && q.status === 'IN_SERVICE' && q.stage !== 'DOCTOR' && (
                      <button type="button" onClick={() => void handleStatusChange(q.id, 'DONE')}>
                        {q.stage === 'TRIAGE' ? 'Teruskan ke dokter' : 'Selesai'}
                      </button>
                    )}
                    {canCall && (q.status === 'WAITING' || q.status === 'CALLED') && (
                      <button type="button" onClick={() => void handleStatusChange(q.id, 'SKIPPED')}>
                        Lewati
                      </button>
                    )}
                  </td>
                </tr>
                );
              })
            )}
          </tbody>
        </table>
      )}
    </section>
  );
}
