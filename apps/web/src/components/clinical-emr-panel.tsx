'use client';

import { clinicDateString, CLINIC_TIME_ZONE } from '../lib/clinic-date';
import React, { useCallback, useEffect, useState } from 'react';
import { useClinicalSummary } from './clinical-context';
import { PatientProfileLayout, type ProfileTab } from './patient-profile-layout';
import { ClinicalPatientBanner } from './clinical-patient-banner';
import { ObstetricFields, readObstetricFields } from './obstetric-fields';
import { fetchQueues, QueueItem, type QueueStatus, updateQueueStatus } from '../lib/reg-api';
import type { MedicineItem } from '../lib/pha-api';
import { pharmacySlip } from '../lib/clinic-print-documents';
import { ClinicBarcodeInput, PrintDocumentButton } from './clinic-print-controls';
import { EncounterPrescriptionForm } from './encounter-prescription-form';
import {
  createEncounterAddendum,
  EncounterItem,
  fetchEncounterByRegistration,
  fetchEncounterPharmacyTickets,
  type EncounterPharmacyTicket,
  signEncounter,
  UpsertEncounterPayload,
  upsertEncounter,
} from '../lib/cln-api';

interface ClinicalEmrPanelProps {
  token: string;
  roleCode: string;
  userId: string;
  medicines: MedicineItem[];
}

export function ClinicalEmrPanel({ token, roleCode, userId, medicines }: ClinicalEmrPanelProps) {
  const todayStr = clinicDateString();
  const canEditClinical = roleCode === 'DOCTOR' || roleCode === 'NURSE';
  const canEditDoctorSections = roleCode === 'DOCTOR';

  const [queues, setQueues] = useState<QueueItem[]>([]);
  const [selectedRegId, setSelectedRegId] = useState('');
  const [encounter, setEncounter] = useState<EncounterItem | null>(null);
  const [ticketResult, setTicketResult] = useState<{ encounterId: string; tickets: EncounterPharmacyTicket[]; error?: string } | null>(null);
  const canSign = roleCode === 'DOCTOR' && encounter?.practitioner?.id === userId;
  const [loadedRegistrationId, setLoadedRegistrationId] = useState('');
  const [unsavedClinical, setUnsavedClinical] = useState(false);
  const [pendingPrescription, setPendingPrescription] = useState(false);
  const [sendingPrescription, setSendingPrescription] = useState(false);

  // TTV / Vital Signs (Asesmen Perawat)
  const [systolicBp, setSystolicBp] = useState('');
  const [diastolicBp, setDiastolicBp] = useState('');
  const [heartRate, setHeartRate] = useState('');
  const [respiratory, setRespiratory] = useState('');
  const [temperatureC, setTemperatureC] = useState('');
  const [spo2, setSpo2] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [heightCm, setHeightCm] = useState('');

  // SOAP & Diagnosis / Tindakan (Dokter)
  const [subjective, setSubjective] = useState('');
  const [objective, setObjective] = useState('');
  const [assessment, setAssessment] = useState('');
  const [plan, setPlan] = useState('');
  const [icd10Code, setIcd10Code] = useState('');
  const [icd10Name, setIcd10Name] = useState('');
  const [procedureName, setProcedureName] = useState('');
  const [procedurePrice, setProcedurePrice] = useState('');

  // Addendum pasca-sign
  const [addendumReason, setAddendumReason] = useState('');
  const [addendumNote, setAddendumNote] = useState('');

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const selectedQueue = queues.find((q) => q.registration.id === selectedRegId) ?? null;
  const [profileTab,setProfileTab] = useState<ProfileTab>('encounter');
  const summary = useClinicalSummary(token, selectedQueue?.registration.patient.id ?? '', selectedRegId, '');
  const summaryReady = summary.status === 'ready' && !!summary.data;
  const canRecord = Boolean(selectedQueue && (!selectedQueue.stage || selectedQueue.status === 'IN_SERVICE'));

  async function changeSelectedQueue(status: QueueStatus) {
    if (!selectedQueue || saving) return;
    setSaving(true);
    setError(null);
    try {
      await updateQueueStatus(token, selectedQueue.id, status);
      await loadQueues();
      if (status === 'DONE' && selectedQueue.stage === 'TRIAGE') {
        setSelectedRegId('');
        setSuccessMsg('Pasien diteruskan ke antrean dokter.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Antrean tidak dapat diperbarui.');
    } finally {
      setSaving(false);
    }
  }

  const loadQueues = useCallback(async () => {
    setLoading(true);
    try {
      const list = (await fetchQueues(token, todayStr)).filter((item) => !item.stage ||
        (roleCode === 'NURSE' ? item.stage === 'TRIAGE' : item.stage === 'DOCTOR'));
      setQueues(list);
      setSelectedRegId((id) => list.some(({ registration }) => registration.id === id)
        ? id : '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar kunjungan poli');
    } finally {
      setLoading(false);
    }
  }, [token, todayStr, roleCode]);

  useEffect(() => {
    void loadQueues();
  }, [loadQueues]);

  useEffect(() => {
    setProfileTab('encounter');
    setLoadedRegistrationId('');
    setSuccessMsg(null);
    setAddendumReason('');
    setAddendumNote('');
    setTicketResult(null);
    setUnsavedClinical(false);
    setPendingPrescription(false);
    setEncounter(null);
    if (!selectedRegId) return;
    let active = true;
    setError(null);
    setSystolicBp('');
    setDiastolicBp('');
    setHeartRate('');
    setRespiratory('');
    setTemperatureC('');
    setSpo2('');
    setWeightKg('');
    setHeightCm('');

    void fetchEncounterByRegistration(token, selectedRegId).then((data) => {
      if (!active) return;
      if (data && data.registrationId !== selectedRegId) throw new Error('Konteks encounter tidak cocok.');
      setEncounter(data);
      setSubjective(data?.subjective ?? '');
      setObjective(data?.objective ?? '');
      setAssessment(data?.assessment ?? '');
      setPlan(data?.plan ?? '');
      setIcd10Code(data?.diagnoses[0]?.icd10Code ?? '');
      setIcd10Name(data?.diagnoses[0]?.icd10Name ?? '');
      setProcedureName(data?.procedures[0]?.procedureName ?? '');
      setProcedurePrice(String(data?.procedures[0]?.unitPrice ?? ''));
      setLoadedRegistrationId(selectedRegId);
    }).catch((err: unknown) => {
      if (active) setError(err instanceof Error ? err.message : 'Gagal memuat encounter');
    });
    return () => { active = false; };
  }, [selectedRegId, token]);

  const printableEncounterId = canSign && selectedQueue && loadedRegistrationId === selectedRegId && encounter?.signedAt
    ? encounter.id : null;

  useEffect(() => {
    if (!printableEncounterId) return;
    let active = true;
    void fetchEncounterPharmacyTickets(token, printableEncounterId).then((tickets) => {
      if (active) setTicketResult({ encounterId: printableEncounterId, tickets });
    }).catch(() => {
      if (active) setTicketResult({ encounterId: printableEncounterId, tickets: [], error: 'Tiket farmasi tidak dapat dimuat.' });
    });
    return () => { active = false; };
  }, [printableEncounterId, token]);

  async function handleSaveEncounter(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!selectedRegId) {
      setError('Pilih kunjungan pasien terlebih dahulu');
      return;
    }

    if (!summaryReady || loadedRegistrationId !== selectedRegId || !canRecord) return;
    if (canEditDoctorSections && ((encounter?.diagnoses.length ?? 0) > 1 || (encounter?.procedures.length ?? 0) > 1)) {
      setError('Encounter memiliki beberapa diagnosis atau tindakan. Editor saat ini belum mendukung penyuntingan multi-entri; penyimpanan diblokir untuk melindungi data.');
      return;
    }
    const form = new FormData(e.currentTarget);
    setSaving(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const payload: UpsertEncounterPayload = {
        registrationId: selectedRegId,
        vitalSign: {
          systolicBp: systolicBp ? Number(systolicBp) : undefined,
          diastolicBp: diastolicBp ? Number(diastolicBp) : undefined,
          heartRate: heartRate ? Number(heartRate) : undefined,
          respiratory: respiratory ? Number(respiratory) : undefined,
          temperatureC: temperatureC ? Number(temperatureC) : undefined,
          spo2: spo2 ? Number(spo2) : undefined,
          weightKg: weightKg ? Number(weightKg) : undefined,
          heightCm: heightCm ? Number(heightCm) : undefined,
        },
      };
      if (canEditDoctorSections) {
        const obstetricAssessment = readObstetricFields(form, encounter?.obstetricAssessment);
        Object.assign(payload, {
          obstetricAssessment,
          subjective,
          objective,
          assessment,
          plan,
          diagnoses:
            icd10Code.trim() && icd10Name.trim()
              ? [{ icd10Code: icd10Code.trim(), icd10Name: icd10Name.trim(), diagnosisType: 'PRIMARY' as const }]
              : [],
          procedures: procedureName.trim()
            ? [
                {
                  icd9cmCode: '89.03',
                  procedureName: procedureName.trim(),
                  quantity: 1,
                  unitPrice: Number(procedurePrice || 0),
                },
              ]
            : [],
        });
      }

      const saved = await upsertEncounter(token, payload, encounter?.updatedAt);

      setEncounter(saved);
      setUnsavedClinical(false);
      setSuccessMsg(`Catatan RME ${saved.encounterNumber} tersimpan (${saved.status})`);
      await loadQueues();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan RME');
    } finally {
      setSaving(false);
    }
  }

  async function handleFinalSign() {
    if (!summaryReady || !encounter || !canSign || !canRecord || saving || unsavedClinical || pendingPrescription || sendingPrescription) return;
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const signed = await signEncounter(token, encounter.id, encounter.updatedAt);
      setEncounter(signed);
      setSuccessMsg(`RME ${signed.encounterNumber} telah ditandatangani (SIGNED) dan dikunci.`);
      await loadQueues();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menandatangani RME');
    } finally {
      setSaving(false);
    }
  }

  async function handleAddendum(e: React.FormEvent) {
    e.preventDefault();
    if (!summaryReady || !encounter) return;
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const updated = await createEncounterAddendum(token, encounter.id, addendumReason, addendumNote);
      setEncounter(updated);
      setAddendumReason('');
      setAddendumNote('');
      setSuccessMsg(`Addendum ditambahkan ke ${updated.encounterNumber} (Status: AMENDED).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan addendum');
    } finally {
      setSaving(false);
    }
  }

  const isLocked = encounter?.status === 'SIGNED' || encounter?.status === 'AMENDED';

  return (
    <section className="emr-profile-panel" style={{ background: '#fff', padding: 20, borderRadius: 8, border: '1px solid #e2e8f0' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <h2 style={{ margin: 0 }}>Modul CLN — Rekam Medis Elektronik / SOAP &amp; TTV (Dummy)</h2>
        <button
          type="button"
          disabled={saving || sendingPrescription || unsavedClinical || pendingPrescription || Boolean(addendumReason || addendumNote)}
          onClick={() => void loadQueues()}
          style={{
            padding: '6px 12px',
            borderRadius: 6,
            border: '1px solid #cbd5e1',
            background: '#fff',
            cursor: 'pointer',
          }}
        >
          Segarkan Kunjungan
        </button>
      </div>

      <ClinicBarcodeInput label="Pindai struk poli" types={['visit']} disabled={saving || sendingPrescription || unsavedClinical || pendingPrescription || Boolean(addendumReason || addendumNote)}
        onLookup={({ id }) => {
          const item = queues.find((queue) => queue.registration.id === id);
          if (!item || item.registration.status === 'CANCELLED' || (item.stage && !item.admittedAt)) {
            throw new Error('Kunjungan belum tersedia untuk tahap pelayanan ini. Segarkan antrean dan periksa poli atau admisi.');
          }
          setSelectedRegId(id);
        }} />

      <div style={{ marginBottom: 16 }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span>Pilih Kunjungan / Antrean Hari Ini ({todayStr})</span>
          <select
            value={selectedRegId}
            disabled={saving || sendingPrescription || unsavedClinical || pendingPrescription || Boolean(addendumReason || addendumNote)}
            onChange={(e) => setSelectedRegId(e.target.value)}
            style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
          >
            <option value="">-- Pilih Kunjungan Pasien --</option>
            {queues.map((q) => (
              <option key={q.registration.id} value={q.registration.id}>
                [{q.displayNumber}] {q.registration.registrationNumber} — {q.registration.patient.fullName} (
                {q.registration.patient.mrn}) | {q.polyclinic.name} [{q.registration.status}]
              </option>
            ))}
          </select>
        </label>
      </div>

      {selectedQueue?.stage && selectedQueue.admittedAt && (
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">
          <strong>{selectedQueue.stage === 'TRIAGE' ? 'Antrean perawat' : 'Antrean dokter'} · {selectedQueue.displayNumber}</strong>
          {selectedQueue.status === 'WAITING' && <button type="button" disabled={saving} className="rounded border px-3 py-2" onClick={() => void changeSelectedQueue('CALLED')}>Panggil</button>}
          {selectedQueue.status === 'CALLED' && <button type="button" disabled={saving} className="rounded border px-3 py-2" onClick={() => void changeSelectedQueue('IN_SERVICE')}>Mulai pelayanan</button>}
          {selectedQueue.status === 'CALLED' && <button type="button" disabled={saving} className="rounded border px-3 py-2" onClick={() => void changeSelectedQueue('SKIPPED')}>Lewati</button>}
          {selectedQueue.status === 'SKIPPED' && <button type="button" disabled={saving} className="rounded border px-3 py-2" onClick={() => void changeSelectedQueue('WAITING')}>Antrekan ulang</button>}
          {selectedQueue.stage === 'TRIAGE' && selectedQueue.status === 'IN_SERVICE' &&
            <button type="button" disabled={saving || unsavedClinical || !canRecord} className="rounded border px-3 py-2" onClick={() => void changeSelectedQueue('DONE')}>Teruskan ke dokter</button>}
        </div>
      )}
      {selectedQueue && !summaryReady && <p role={summary.status==='error'?'alert':'status'}>{summary.error || 'Memuat konteks klinis pasien...'}</p>}
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      {(unsavedClinical || pendingPrescription || addendumReason || addendumNote) && (
        <p role="status" className="mb-3 text-sm text-amber-800">Simpan catatan, kirim atau kosongkan resep, dan selesaikan addendum sebelum berpindah pasien.</p>
      )}

      {loading || (selectedQueue && loadedRegistrationId !== selectedRegId && !error) ? (
        <p style={{ color: '#64748b' }}>Memuat data RME...</p>
      ) : (
        selectedQueue && summaryReady && summary.data && loadedRegistrationId === selectedRegId && (
          <PatientProfileLayout summary={summary.data} encounter={encounter} tab={profileTab} onTab={setProfileTab}
            locked={saving || sendingPrescription || unsavedClinical || pendingPrescription || Boolean(addendumReason || addendumNote)}
            banner={<ClinicalPatientBanner queue={selectedQueue} encounter={encounter} contextReady={true} summary={summary.data}/>}>
            <form
              onSubmit={handleSaveEncounter}
              onChange={() => setUnsavedClinical(true)}
              style={{
                background: '#f8fafc',
                padding: 16,
                borderRadius: 8,
                border: '1px solid #e2e8f0',
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
              }}
            >
              <div>
                <strong>1. Tanda-Tanda Vital (TTV / Triase Perawat)</strong>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
                    gap: 8,
                    marginTop: 8,
                  }}
                >
                  <label style={{ display: 'flex', flexDirection: 'column', fontSize: 13 }}>
                    <span>Sistolik (mmHg)</span>
                    <input
                      type="number"
                      disabled={isLocked || saving || !canEditClinical}
                      value={systolicBp}
                      onChange={(e) => setSystolicBp(e.target.value)}
                      style={{ padding: 6, borderRadius: 4, border: '1px solid #cbd5e1', background: '#fff' }}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', fontSize: 13 }}>
                    <span>Diastolik (mmHg)</span>
                    <input
                      type="number"
                      disabled={isLocked || saving || !canEditClinical}
                      value={diastolicBp}
                      onChange={(e) => setDiastolicBp(e.target.value)}
                      style={{ padding: 6, borderRadius: 4, border: '1px solid #cbd5e1', background: '#fff' }}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', fontSize: 13 }}>
                    <span>Nadi (x/mnt)</span>
                    <input
                      type="number"
                      disabled={isLocked || saving || !canEditClinical}
                      value={heartRate}
                      onChange={(e) => setHeartRate(e.target.value)}
                      style={{ padding: 6, borderRadius: 4, border: '1px solid #cbd5e1', background: '#fff' }}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', fontSize: 13 }}>
                    <span>Napas (x/mnt)</span>
                    <input
                      type="number"
                      disabled={isLocked || saving || !canEditClinical}
                      value={respiratory}
                      onChange={(e) => setRespiratory(e.target.value)}
                      style={{ padding: 6, borderRadius: 4, border: '1px solid #cbd5e1', background: '#fff' }}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', fontSize: 13 }}>
                    <span>Suhu (°C)</span>
                    <input
                      type="number"
                      step="0.1"
                      disabled={isLocked || saving || !canEditClinical}
                      value={temperatureC}
                      onChange={(e) => setTemperatureC(e.target.value)}
                      style={{ padding: 6, borderRadius: 4, border: '1px solid #cbd5e1', background: '#fff' }}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', fontSize: 13 }}>
                    <span>SpO2 (%)</span>
                    <input
                      type="number"
                      disabled={isLocked || saving || !canEditClinical}
                      value={spo2}
                      onChange={(e) => setSpo2(e.target.value)}
                      style={{ padding: 6, borderRadius: 4, border: '1px solid #cbd5e1', background: '#fff' }}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', fontSize: 13 }}>
                    <span>BB (kg)</span>
                    <input
                      type="number"
                      step="0.1"
                      disabled={isLocked || saving || !canEditClinical}
                      value={weightKg}
                      onChange={(e) => setWeightKg(e.target.value)}
                      style={{ padding: 6, borderRadius: 4, border: '1px solid #cbd5e1', background: '#fff' }}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', fontSize: 13 }}>
                    <span>TB (cm)</span>
                    <input
                      type="number"
                      step="0.1"
                      disabled={isLocked || saving || !canEditClinical}
                      value={heightCm}
                      onChange={(e) => setHeightCm(e.target.value)}
                      style={{ padding: 6, borderRadius: 4, border: '1px solid #cbd5e1', background: '#fff' }}
                    />
                  </label>
                </div>
              </div>

              {loadedRegistrationId === selectedRegId && (
                <ObstetricFields
                  key={selectedRegId}
                  assessment={encounter?.obstetricAssessment}
                  readOnly={!canEditDoctorSections || isLocked}
                />
              )}

              {canEditDoctorSections && (
                <>
                  <div>
                    <strong>2. Catatan Klinis Terstruktur (SOAP)</strong>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
                    gap: 10,
                    marginTop: 8,
                  }}
                >
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span>Subjective (Anamnesis)</span>
                    <textarea
                      rows={2}
                      disabled={isLocked || saving || !canEditClinical}
                      value={subjective}
                      onChange={(e) => setSubjective(e.target.value)}
                      placeholder="Keluhan utama, riwayat penyakit sekarang (dummy)..."
                      style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span>Objective (Pemeriksaan Fisik)</span>
                    <textarea
                      rows={2}
                      disabled={isLocked || saving || !canEditClinical}
                      value={objective}
                      onChange={(e) => setObjective(e.target.value)}
                      placeholder="Status generalis, lokalis, temuan fisik..."
                      style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span>Assessment (Analisis Klinis)</span>
                    <textarea
                      rows={2}
                      disabled={isLocked || saving || !canEditClinical}
                      value={assessment}
                      onChange={(e) => setAssessment(e.target.value)}
                      placeholder="Diagnosis kerja / banding..."
                      style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span>Plan (Terapi &amp; Edukasi)</span>
                    <textarea
                      rows={2}
                      disabled={isLocked || saving || !canEditClinical}
                      value={plan}
                      onChange={(e) => setPlan(e.target.value)}
                      placeholder="Rencana terapi, resep obat, kontrol ulang..."
                      style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
                    />
                  </label>
                </div>
              </div>

                  <div>
                    <strong>3. Diagnosis ICD-10 &amp; Tindakan Layanan</strong>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                    gap: 10,
                    marginTop: 8,
                  }}
                >
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span>Kode ICD-10 Utama*</span>
                    <input
                      type="text"
                      disabled={isLocked || saving || !canEditClinical}
                      value={icd10Code}
                      onChange={(e) => setIcd10Code(e.target.value)}
                      placeholder="J06.9"
                      style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span>Deskripsi Diagnosis ICD-10*</span>
                    <input
                      type="text"
                      disabled={isLocked || saving || !canEditClinical}
                      value={icd10Name}
                      onChange={(e) => setIcd10Name(e.target.value)}
                      placeholder="Acute upper respiratory infection"
                      style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span>Tindakan / Jasa Poli</span>
                    <input
                      type="text"
                      disabled={isLocked || saving || !canEditClinical}
                      value={procedureName}
                      onChange={(e) => setProcedureName(e.target.value)}
                      style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span>Tarif Tindakan (Rp)</span>
                    <input
                      type="number"
                      disabled={isLocked || saving || !canEditClinical}
                      value={procedurePrice}
                      onChange={(e) => setProcedurePrice(e.target.value)}
                      style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
                    />
                  </label>
                </div>
                  </div>
                </>
              )}

              <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                {!isLocked && canEditClinical && (
                  <button
                    type="submit"
                    disabled={saving || sendingPrescription || !canRecord || loadedRegistrationId !== selectedRegId}
                    style={{
                      padding: '9px 16px',
                      borderRadius: 6,
                      border: 'none',
                      background: '#1d4ed8',
                      color: '#fff',
                      cursor: 'pointer',
                    }}
                  >
                    {saving
                      ? 'Menyimpan...'
                      : canEditDoctorSections
                        ? 'Simpan Draft RME (TTV + SOAP)'
                        : 'Simpan TTV Perawat'}
                  </button>
                )}
                {successMsg && <span style={{ color: '#15803d', fontSize: 14 }}>{successMsg}</span>}
                {error && <span style={{ color: '#b91c1c', fontSize: 14 }}>{error}</span>}
              </div>
            </form>

            {encounter?.status === 'IN_PROGRESS' && canSign && (
              <div className="mt-4 space-y-3">
                <EncounterPrescriptionForm
                  key={encounter.id}
                  token={token}
                  encounterId={encounter.id}
                  medicines={medicines}
                  disabled={saving || unsavedClinical}
                  onPendingChange={setPendingPrescription}
                  onBusyChange={setSendingPrescription}
                />
                <button
                  type="button"
                  disabled={saving || sendingPrescription || pendingPrescription || unsavedClinical || !canRecord}
                  onClick={() => void handleFinalSign()}
                  className="rounded-md bg-green-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  Final Sign &amp; Kunci RME
                </button>
                {pendingPrescription && <p className="text-sm text-slate-600">Kirim e-resep atau hapus item yang belum dikirim sebelum mengunci RME.</p>}
              </div>
            )}

            {printableEncounterId && ticketResult && ticketResult.encounterId === printableEncounterId && (
              <div className="my-3 flex flex-wrap gap-2">
                {ticketResult.error && <p role="alert" className="text-sm text-red-800">{ticketResult.error}</p>}
                {ticketResult.tickets.map((ticket) => (
                  <PrintDocumentButton key={ticket.id} label={`Cetak tiket farmasi ${ticket.serviceTicket?.displayNumber ?? ''}`}
                    makeDocument={() => pharmacySlip(ticket)} />
                ))}
              </div>
            )}

            {isLocked && encounter && canSign && (
              <form
                onSubmit={handleAddendum}
                style={{
                  marginTop: 16,
                  padding: 14,
                  background: '#fffbeb',
                  border: '1px solid #fde68a',
                  borderRadius: 8,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <strong>Catatan Addendum (Koreksi Append-Only Pasca-Sign)</strong>
                <input
                  type="text"
                  required
                  placeholder="Alasan penambahan addendum..."
                  value={addendumReason}
                  onChange={(e) => setAddendumReason(e.target.value)}
                  style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
                />
                <textarea
                  rows={2}
                  required
                  placeholder="Isi catatan klinis tambahan..."
                  value={addendumNote}
                  onChange={(e) => setAddendumNote(e.target.value)}
                  style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
                />
                <div>
                  <button
                    type="submit"
                    disabled={saving}
                    style={{
                      padding: '8px 14px',
                      borderRadius: 6,
                      border: 'none',
                      background: '#b45309',
                      color: '#fff',
                      cursor: 'pointer',
                    }}
                  >
                    Simpan Addendum
                  </button>
                </div>
                {encounter.addendums.length > 0 && (
                  <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
                    {encounter.addendums.map((a) => (
                      <li key={a.id}>
                        <strong>{a.reason}:</strong> {a.addendumNote} (
                        {new Date(a.createdAt).toLocaleString('id-ID', { timeZone: CLINIC_TIME_ZONE })})
                      </li>
                    ))}
                  </ul>
                )}
              </form>
            )}
          </PatientProfileLayout>
        )
      )}
    </section>
  );
}
