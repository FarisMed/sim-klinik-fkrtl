'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AppointmentReminders } from './appointment-reminders';
import { ClinicUnit } from '../lib/core-api';
import { PatientItem, searchPatients } from '../lib/pat-api';
import {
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
  const polyclinics = units.filter((u) => u.unitType === 'POLYCLINIC');
  const todayStr = new Date().toISOString().slice(0, 10);

  const [patients, setPatients] = useState<PatientItem[]>([]);
  const [queues, setQueues] = useState<QueueItem[]>([]);
  const [selectedPatientId, setSelectedPatientId] = useState('');
  const [selectedPoliId, setSelectedPoliId] = useState(polyclinics[0]?.id ?? '');
  const [visitType, setVisitType] = useState<VisitType>('NEW_VISIT');
  const [payerType, setPayerType] = useState<PayerType>('SELF_PAY');
  const [bpjsSepNumber, setBpjsSepNumber] = useState('');
  const [chiefComplaint, setChiefComplaint] = useState('');
  const [filterPoliId, setFilterPoliId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loadingQueues, setLoadingQueues] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const canRegister = roleCode === 'ADMIN' || roleCode === 'REGISTRATION';

  const loadData = useCallback(async () => {
    setLoadingQueues(true);
    try {
      const [patList, queueList] = await Promise.all([
        searchPatients(token),
        fetchQueues(token, todayStr, filterPoliId || undefined),
      ]);
      setPatients(patList);
      setQueues(queueList);
      if (!selectedPatientId && patList.length > 0) {
        setSelectedPatientId(patList[0].id);
      }
      if (!selectedPoliId && polyclinics.length > 0) {
        setSelectedPoliId(polyclinics[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data registrasi & antrean');
    } finally {
      setLoadingQueues(false);
    }
  }, [token, todayStr, filterPoliId, polyclinics, selectedPatientId, selectedPoliId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPatientId || !selectedPoliId) {
      setError('Pilih pasien dan poliklinik tujuan terlebih dahulu');
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const created = await createRegistration(token, {
        patientId: selectedPatientId,
        polyclinicId: selectedPoliId,
        visitType,
        payerType,
        bpjsSepNumber: payerType === 'BPJS' && bpjsSepNumber.trim() ? bpjsSepNumber.trim() : undefined,
        chiefComplaint: chiefComplaint.trim() || undefined,
      });

      setSuccessMsg(
        `Registrasi ${created.registrationNumber} berhasil — No. Antrean ${created.queue?.displayNumber ?? '-'}`,
      );
      setChiefComplaint('');
      setBpjsSepNumber('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mendaftarkan kunjungan');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStatusChange(queueId: string, status: QueueStatus) {
    setError(null);
    try {
      await updateQueueStatus(token, queueId, status);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status antrean');
    }
  }

  return (
    <section style={{ background: '#fff', padding: 20, borderRadius: 8, border: '1px solid #e2e8f0' }}>
      <h2 style={{ marginTop: 0 }}>Modul REG — Pendaftaran Kunjungan &amp; Antrean Poli ({todayStr})</h2>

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
              onChange={(e) => setSelectedPatientId(e.target.value)}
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
              onChange={(e) => setSelectedPoliId(e.target.value)}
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
              onChange={(e) => setPayerType(e.target.value as PayerType)}
              style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
            >
              <option value="SELF_PAY">Umum / Mandiri (SELF_PAY)</option>
              <option value="BPJS">BPJS Kesehatan (BPJS)</option>
              <option value="INSURANCE">Asuransi Lain (INSURANCE)</option>
            </select>
          </label>

          {payerType === 'BPJS' && (
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span>No. SEP Dummy (Opsional)</span>
              <input
                type="text"
                value={bpjsSepNumber}
                onChange={(e) => setBpjsSepNumber(e.target.value)}
                placeholder="0001R0011226V000001"
                style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
              />
            </label>
          )}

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
              disabled={submitting}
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
              onClick={() => void loadData()}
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
        <AppointmentReminders token={token} patientId={selectedPatientId} polyclinicId={selectedPoliId} payerType={payerType} />
      )}

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <h3 style={{ margin: 0 }}>Antrean Harian Poliklinik ({queues.length})</h3>
        <select
          value={filterPoliId}
          onChange={(e) => setFilterPoliId(e.target.value)}
          style={{ padding: 6, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
        >
          <option value="">Semua Poliklinik</option>
          {polyclinics.map((poli) => (
            <option key={poli.id} value={poli.id}>
              {poli.code} — {poli.name}
            </option>
          ))}
        </select>
      </div>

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
              queues.map((q) => (
                <tr key={q.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: 8 }}>
                    <strong>{q.displayNumber}</strong>
                  </td>
                  <td style={{ padding: 8 }}>
                    <code>{q.registration.registrationNumber}</code>
                  </td>
                  <td style={{ padding: 8 }}>{q.polyclinic.name}</td>
                  <td style={{ padding: 8 }}>
                    {q.registration.patient.fullName} (<code>{q.registration.patient.mrn}</code>)
                  </td>
                  <td style={{ padding: 8 }}>{q.registration.payerType}</td>
                  <td style={{ padding: 8 }}>
                    <code>{q.status}</code>
                  </td>
                  <td style={{ padding: 8, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {q.status === 'WAITING' && (
                      <button type="button" onClick={() => void handleStatusChange(q.id, 'CALLED')}>
                        Panggil
                      </button>
                    )}
                    {(q.status === 'WAITING' || q.status === 'CALLED') && (
                      <button type="button" onClick={() => void handleStatusChange(q.id, 'IN_SERVICE')}>
                        Layani
                      </button>
                    )}
                    {q.status === 'IN_SERVICE' && (
                      <button type="button" onClick={() => void handleStatusChange(q.id, 'DONE')}>
                        Selesai
                      </button>
                    )}
                    {(q.status === 'WAITING' || q.status === 'CALLED') && (
                      <button type="button" onClick={() => void handleStatusChange(q.id, 'SKIPPED')}>
                        Lewati
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      )}
    </section>
  );
}
