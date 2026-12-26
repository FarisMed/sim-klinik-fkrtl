'use client';

import { clinicDateString, CLINIC_TIME_ZONE } from '../lib/clinic-date';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useClinicalSummary } from './clinical-context';
import { PatientProfileLayout, type ProfileTab } from './patient-profile-layout';
import { ClinicalPatientBanner } from './clinical-patient-banner';
import { PediatricRecordedVitals, PediatricVitalHistory } from './pediatric-workspace';
import { registrationStatusLabel, diagnosisTypeLabel } from '../lib/pediatric-trends';
import { UltrasoundDocuments } from './ultrasound-gallery';
import { PregnancyWorkspace } from './pregnancy-workspace';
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
  fetchClinicalSummary,
  isClinicalAccessDenied,
  isClinicalTransient,
} from '../lib/cln-api';

interface ClinicalEmrPanelProps {
  token: string;
  roleCode: string;
  userId: string;
  medicines: MedicineItem[];
  onDraftStateChange?: (dirty:boolean)=>void;
}

export function ClinicalEmrPanel({ token, roleCode, userId, medicines,onDraftStateChange }: ClinicalEmrPanelProps) {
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
  const [measuredAt, setMeasuredAt] = useState('');
  const [heightMethod, setHeightMethod] = useState<'' | 'RECUMBENT_LENGTH' | 'STANDING_HEIGHT'>('');
  const [weightKg, setWeightKg] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [headCircumferenceCm, setHeadCircumferenceCm] = useState('');
  const [midUpperArmCircumferenceCm, setMidUpperArmCircumferenceCm] = useState('');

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
  const saveLock=useRef(false);
  const saveAttempt=useRef<{payload:string;key:string;version?:string}|null>(null);
  const formRef=useRef<HTMLFormElement>(null);
  const dialogRef=useRef<HTMLDialogElement>(null);
  const [nextVisit,setNextVisit]=useState<string|null>(null);
  const [accessLocked,setAccessLocked]=useState(false);
  const [accessChecking,setAccessChecking]=useState(false);
  const [connectionUnavailable,setConnectionUnavailable]=useState(false);
  const accessGeneration=useRef(0);
  const queueGeneration=useRef(0);
  const [summaryRevision,setSummaryRevision]=useState(0);
  const [obDirty, setObDirty] = useState(false);
  const [linked, setLinked] = useState(false);
  const [pediatric, setPediatric] = useState(false);
  const dirty=obDirty||unsavedClinical||pendingPrescription||Boolean(addendumReason||addendumNote);
  useEffect(()=>{onDraftStateChange?.(dirty||saving||sendingPrescription);},[dirty,saving,sendingPrescription,onDraftStateChange]);
  function requestVisit(id:string){
    if(saveLock.current||saving||sendingPrescription||id===selectedRegId)return;
    if(dirty){setNextVisit(id);return;}
    setSelectedRegId(id);
  }
  useEffect(()=>{
    const dialog=dialogRef.current;
    if(nextVisit!==null&&!dialog?.open)dialog?.showModal();
    if(nextVisit===null&&dialog?.open)dialog.close();
  },[nextVisit]);
  useEffect(()=>{
    if(!dirty&&!saving&&!sendingPrescription)return;
    const warn=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};
    window.addEventListener('beforeunload',warn);
    return()=>window.removeEventListener('beforeunload',warn);
  },[dirty,saving,sendingPrescription]);
  function clearVitals(){setMeasuredAt('');setHeightMethod('');setSystolicBp('');setDiastolicBp('');setHeartRate('');setRespiratory('');setTemperatureC('');setSpo2('');setWeightKg('');setHeightCm('');setHeadCircumferenceCm('');setMidUpperArmCircumferenceCm('');}
  function lockAccess(){
    accessGeneration.current++;queueGeneration.current++;
    setAccessLocked(true);setEncounter(null);setLoadedRegistrationId('');setQueues([]);setSelectedRegId('');
    setSubjective('');setObjective('');setAssessment('');setPlan('');setIcd10Code('');setIcd10Name('');setProcedureName('');setProcedurePrice('');
    clearVitals();setUnsavedClinical(false);setPendingPrescription(false);setAddendumReason('');setAddendumNote('');setTicketResult(null);setNextVisit(null);saveAttempt.current=null;
  }

  const selectedQueue = queues.find((q) => q.registration.id === selectedRegId) ?? null;
  const [profileTab,setProfileTab] = useState<ProfileTab>('encounter');
  const summary = useClinicalSummary(token, selectedQueue?.registration.patient.id ?? '', selectedRegId, String(summaryRevision));
  const summaryReady = !accessLocked && summary.status === 'ready' && !!summary.data;
  const patientId=selectedQueue?.registration.patient.id ?? '';
  const tokenRef=useRef(token);tokenRef.current=token;
  const activeContext=useRef('');activeContext.current=selectedRegId+'|'+patientId;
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
    const generation=++queueGeneration.current;
    setLoading(true);
    try {
      const list = (await fetchQueues(token, todayStr)).filter((item) => !item.stage ||
        (roleCode === 'NURSE' ? item.stage === 'TRIAGE' : item.stage === 'DOCTOR'));
      if(generation!==queueGeneration.current)return;
      setQueues(list);
      setSelectedRegId((id) => list.some(({ registration }) => registration.id === id)
        ? id : '');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar kunjungan poli');
    } finally {
      if(generation===queueGeneration.current)setLoading(false);
    }
  }, [token, todayStr, roleCode]);

  useEffect(() => {
    void loadQueues();
    return()=>{queueGeneration.current++;};
  }, [loadQueues]);

  useEffect(() => {
    accessGeneration.current++;
    setAccessChecking(false);setConnectionUnavailable(false);saveAttempt.current=null;setNextVisit(null);
    setLinked(false);
    setPediatric(false);
    setObDirty(false);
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
    const controller=new AbortController();
    setError(null);
    setSystolicBp('');
    setDiastolicBp('');
    setHeartRate('');
    setRespiratory('');
    setTemperatureC('');
    setSpo2('');
    setWeightKg('');
    setHeightCm('');
    setHeadCircumferenceCm('');
    setMidUpperArmCircumferenceCm('');

    void fetchEncounterByRegistration(tokenRef.current, selectedRegId,controller.signal).then((data) => {
      if (!active) return;
      if (data && (data.registrationId !== selectedRegId || data.registration.patient.id!==patientId)) throw new Error('Konteks encounter tidak cocok.');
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
    return () => { active = false;controller.abort(); };
  }, [selectedRegId, patientId]);

  useEffect(()=>{
    if(!selectedRegId||!patientId)return;
    let controller:AbortController|undefined;
    let retry:ReturnType<typeof setTimeout>|undefined;
    let failures=0;
    const check=async()=>{
      if(controller)return;
      const generation=accessGeneration.current;
      const request=new AbortController();controller=request;setAccessChecking(true);
      try{
        await fetchClinicalSummary(tokenRef.current,patientId,selectedRegId,request.signal);
        if(!request.signal.aborted&&generation===accessGeneration.current){failures=0;setConnectionUnavailable(false);if(retry)clearTimeout(retry);}
      }catch(error){
        if(!request.signal.aborted&&generation===accessGeneration.current){
          if(isClinicalAccessDenied(error))lockAccess();
          else {
            setConnectionUnavailable(true);failures++;
            if(retry)clearTimeout(retry);
            retry=setTimeout(check,Math.min(30000,1000*2**Math.min(failures-1,5)));
          }
        }
      }
      finally{if(!request.signal.aborted&&generation===accessGeneration.current)setAccessChecking(false);controller=undefined;}
    };
    window.addEventListener('focus',check);
    const interval=window.setInterval(check,30000);
    return()=>{window.removeEventListener('focus',check);window.clearInterval(interval);if(retry)clearTimeout(retry);controller?.abort();};
  },[selectedRegId,patientId]);
  useEffect(()=>{
    if(summary.accessDenied&&!accessLocked)lockAccess();
  },[summary.accessDenied,accessLocked]);
  const writesBlocked=accessChecking||connectionUnavailable||Boolean(summary.unavailable);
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
    await saveDraft(e.currentTarget);
  }
  async function saveDraft(formElement:HTMLFormElement):Promise<boolean>{
    if(saveLock.current||saving||sendingPrescription||writesBlocked)return false;
    if (!selectedRegId) {
      setError('Pilih kunjungan pasien terlebih dahulu');
      return false;
    }

    if (!summaryReady || loadedRegistrationId !== selectedRegId || !canRecord) return false;
    const diagnosisChanged=icd10Code!==(encounter?.diagnoses[0]?.icd10Code??'')||icd10Name!==(encounter?.diagnoses[0]?.icd10Name??'');
    const procedureChanged=procedureName!==(encounter?.procedures[0]?.procedureName??'')||procedurePrice!==String(encounter?.procedures[0]?.unitPrice??'');
    if((diagnosisChanged&&encounter?.diagnoses.length)||(procedureChanged&&encounter?.procedures.length)){
      setError('Koreksi diagnosis atau tindakan existing belum tersedia. Data lama dipertahankan.');return false;
    }
    if(diagnosisChanged&&(!icd10Code.trim()||!icd10Name.trim())){setError('Lengkapi kode dan nama diagnosis');return false;}
    if(procedureChanged&&(!procedureName.trim()||!procedurePrice.trim())){setError('Lengkapi tindakan dan tarif');return false;}
    if (pediatric && measuredAt && !(weightKg || heightCm || headCircumferenceCm || midUpperArmCircumferenceCm)) {
      setError('Waktu ukur memerlukan pengukuran antropometri.'); return false;
    }
    if (pediatric && heightMethod && !heightCm) {
      setError('Metode panjang/tinggi memerlukan nilai panjang/tinggi.'); return false;
    }
    const form=new FormData(formElement);
    const context=activeContext.current,generation=accessGeneration.current;
    saveLock.current=true;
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
          measuredAt: pediatric && measuredAt ? measuredAt + (measuredAt.length === 16 ? ':00' : '') + '+07:00' : undefined,
          heightMeasurementMethod: pediatric && heightMethod ? heightMethod : undefined,
          headCircumferenceCm: pediatric && headCircumferenceCm ? Number(headCircumferenceCm) : undefined,
          midUpperArmCircumferenceCm: pediatric && midUpperArmCircumferenceCm ? Number(midUpperArmCircumferenceCm) : undefined,
        },
      };
      if (canEditDoctorSections) {
        const obstetricAssessment = pediatric ? undefined : readObstetricFields(form, encounter?.obstetricAssessment);
        Object.assign(payload, {
          obstetricAssessment,
          subjective,
          objective,
          assessment,
          plan,
          diagnoses:
            diagnosisChanged && icd10Code.trim() && icd10Name.trim()
              ? [{ icd10Code: icd10Code.trim(), icd10Name: icd10Name.trim(), diagnosisType: 'PRIMARY' as const }]
              : undefined,
          procedures: procedureChanged && procedureName.trim()
            ? [
                {
                  icd9cmCode: '89.03',
                  procedureName: procedureName.trim(),
                  quantity: 1,
                  unitPrice: Number(procedurePrice || 0),
                },
              ]
            : undefined,
        });
      }

      if(payload.vitalSign&&!Object.values(payload.vitalSign).some(v=>v!==undefined))delete payload.vitalSign;
      await fetchClinicalSummary(tokenRef.current,patientId,selectedRegId,new AbortController().signal);
      if(generation!==accessGeneration.current||context!==activeContext.current)return false;
      const fingerprint=JSON.stringify(payload);
      if(saveAttempt.current?.payload!==fingerprint)saveAttempt.current={payload:fingerprint,key:crypto.randomUUID(),version:encounter?.updatedAt};
      const saved = await upsertEncounter(tokenRef.current,payload,saveAttempt.current.version,saveAttempt.current.key);
      if(generation!==accessGeneration.current||context!==activeContext.current)return false;
      if(saved.registrationId!==selectedRegId||saved.registration.patient.id!==patientId||(encounter&&saved.id!==encounter.id))throw new Error('Respons simpan tidak sesuai konteks');
      saveAttempt.current=null;clearVitals();
      setEncounter(saved);
      setUnsavedClinical(false);
      setSuccessMsg(`Catatan RME ${saved.encounterNumber} tersimpan (${saved.status})`);
      return true;
    } catch (err) {
      if(generation===accessGeneration.current&&context===activeContext.current){
        if(isClinicalAccessDenied(err))lockAccess();
        else {
          if(isClinicalTransient(err)&&!saveAttempt.current)setConnectionUnavailable(true);
          setError(err instanceof Error ? err.message : 'Gagal menyimpan RME');
        }
      }
      return false;
    } finally {
      saveLock.current=false;setSaving(false);
    }
  }

  async function handleFinalSign() {
    if (obDirty || writesBlocked || !summaryReady || !encounter || !canSign || !canRecord || saving || unsavedClinical || pendingPrescription || sendingPrescription) return;
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const signed = await signEncounter(token, encounter.id, encounter.updatedAt);
      setEncounter(signed);
      setSuccessMsg(`RME ${signed.encounterNumber} telah ditandatangani dan dikunci.`);
      await loadQueues();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menandatangani RME');
    } finally {
      setSaving(false);
    }
  }

  async function handleAddendum(e: React.FormEvent) {
    e.preventDefault();
    if (writesBlocked || !summaryReady || !encounter || saving) return;
    setSaving(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const updated = await createEncounterAddendum(token, encounter.id, addendumReason, addendumNote);
      setEncounter(updated);
      setAddendumReason('');
      setAddendumNote('');
      setSuccessMsg(`Addendum ditambahkan ke ${updated.encounterNumber} (status RME: Diamendemen).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan addendum');
    } finally {
      setSaving(false);
    }
  }

  if(accessLocked)return <section role="alert"><h2>Akses klinis dikunci</h2><p>Hak akses tidak dapat diverifikasi. Buka kembali modul setelah memperoleh akses.</p></section>;
  const isLocked = encounter?.status === 'SIGNED' || encounter?.status === 'AMENDED';

  const unavailable = saving ? 'Sedang menyimpan' : sendingPrescription ? 'Resep sedang dikirim'
    : accessChecking ? 'Akses sedang diperiksa' : writesBlocked ? 'Koneksi klinis belum tersedia'
    : !canRecord ? 'Mulai pelayanan pada antrean ini' : loadedRegistrationId !== selectedRegId ? 'Kunjungan sedang dimuat' : '';
  const signReason = unavailable || (pendingPrescription ? 'Kirim atau hapus resep tertunda'
    : unsavedClinical ? 'Simpan perubahan SOAP dan TTV' : obDirty ? 'Simpan perubahan obstetri' : '');
  return (
    <section className="emr-profile-panel" style={{ background: '#fff', padding: 20, borderRadius: 8, border: '1px solid #e2e8f0' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <h3 className="m-0">Kunjungan hari ini</h3>
        <button
          type="button"
          disabled={saving || sendingPrescription || dirty}
          onClick={() => {setSummaryRevision(v=>v+1);void loadQueues();}}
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

      <ClinicBarcodeInput label="Pindai struk poli" types={['visit']} disabled={saving || sendingPrescription || nextVisit!==null}
        onLookup={({ id }) => {
          const item = queues.find((queue) => queue.registration.id === id);
          if (!item || item.registration.status === 'CANCELLED' || (item.stage && !item.admittedAt)) {
            throw new Error('Kunjungan belum tersedia untuk tahap pelayanan ini. Segarkan antrean dan periksa poli atau admisi.');
          }
          requestVisit(id);
        }} />

      <div style={{ marginBottom: 16 }}>
        <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <span>Pilih Kunjungan / Antrean Hari Ini ({todayStr})</span>
          <select
            value={selectedRegId}
            disabled={saving || sendingPrescription || nextVisit!==null}
            onChange={(e) => requestVisit(e.target.value)}
            style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
          >
            <option value="">-- Pilih Kunjungan Pasien --</option>
            {queues.map((q) => (
              <option key={q.registration.id} value={q.registration.id}>
                [{q.displayNumber}] {q.registration.registrationNumber} — {q.registration.patient.fullName} (
                {q.registration.patient.mrn}) | {q.polyclinic.name} [Status kunjungan: {registrationStatusLabel(q.registration.status)}]
              </option>
            ))}
          </select>
        </label>
      </div>

      <dialog ref={dialogRef} aria-label="Perubahan belum disimpan" onCancel={()=>setNextVisit(null)} className="rounded-lg border p-4 max-w-lg">
        <h3>Perubahan belum disimpan</h3>
        <p>{obDirty ? 'Kembali dan simpan perubahan obstetri sebelum berpindah pasien.' : 'Simpan draft SOAP/TTV sebelum berpindah. Resep dan addendum tidak dikirim otomatis.'}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={obDirty||saving||pendingPrescription||Boolean(addendumReason||addendumNote)} onClick={async()=>{const target=nextVisit; if(formRef.current?.reportValidity()&&await saveDraft(formRef.current)&&target!==null){setNextVisit(null);setSelectedRegId(target);}else setNextVisit(null);}}>Simpan &amp; Pindah</button>
          <button type="button" disabled={saving||sendingPrescription} onClick={()=>{if(nextVisit!==null){setSelectedRegId(nextVisit);setNextVisit(null);}}}>Buang Perubahan</button>
          <button type="button" disabled={saving} onClick={()=>setNextVisit(null)}>Batal</button>
        </div>
      </dialog>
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
      {(connectionUnavailable||summary.unavailable)&&<p role="status" style={{background:'#fff4d5',color:'#713f12',padding:12}}>Koneksi terputus — draft dipertahankan di memori. Jangan tutup halaman. Validasi ulang koneksi sedang dilakukan.</p>}
      {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
      {(unsavedClinical || pendingPrescription || addendumReason || addendumNote) && (
        <p role="status" className="mb-3 text-sm text-amber-800">Simpan catatan, kirim atau kosongkan resep, dan selesaikan addendum sebelum berpindah pasien.</p>
      )}

      {(loading && !selectedQueue) || (selectedQueue && loadedRegistrationId !== selectedRegId && !error) ? (
        <p style={{ color: '#64748b' }}>Memuat data RME...</p>
      ) : (
        selectedQueue && summaryReady && summary.data && loadedRegistrationId === selectedRegId && (!encounter || (encounter.registration.patient.id===patientId&&encounter.registrationId===selectedRegId)) && (
          <PatientProfileLayout key={patientId+'|'+selectedRegId} summary={summary.data} encounter={encounter} tab={profileTab} onTab={setProfileTab}
            documents={profileTab === 'documents' && roleCode === 'DOCTOR' && encounter && !writesBlocked ?
              <UltrasoundDocuments key={encounter.id + encounter.updatedAt} scope={{ token, patientId, registrationId: selectedRegId }}
                encounterId={encounter.id} revision={encounter.updatedAt}/> : undefined}
            locked={saving || sendingPrescription || dirty}
            banner={<ClinicalPatientBanner queue={selectedQueue} encounter={encounter} contextReady={true} summary={summary.data}/>}>
            {roleCode === 'DOCTOR' && canSign && encounter && (
              <PregnancyWorkspace key={[patientId, selectedRegId, encounter.id].join("|")} blocked={writesBlocked} readOnlyReason={isLocked ? 'RME telah ditandatangani' : unavailable || (unsavedClinical ? 'Simpan perubahan SOAP dan TTV' : pendingPrescription ? 'Selesaikan resep tertunda' : '')} onDirty={setObDirty} onLinked={setLinked} onPediatric={setPediatric} token={token} patientId={patientId} registrationId={selectedRegId}
                encounterId={encounter.id} revision={encounter.updatedAt} editable={encounter.status === 'IN_PROGRESS' && canRecord && !saving && !unsavedClinical && !sendingPrescription && !pendingPrescription} onSaved={setEncounter} onSaving={setSaving} />
            )}
            <div className={pediatric ? "fm-soap-panel fm-pediatric-soap" : "fm-soap-panel"}>
            {obDirty && <p role="status">Simpan perubahan obstetri sebelum menandatangani RME.</p>}
            <form
              className="fm-soap-form" ref={formRef}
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
              {pediatric && isLocked ? <PediatricRecordedVitals vital={encounter?.vitalSigns[0]}/> : <>
              <div className="fm-vitals">
                <strong>Tanda vital dan triase</strong>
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
                  {!pediatric && <>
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
                  </>}
                </div>
              </div>
              {pediatric && <div className="fm-anthropometry">
                <strong>Antropometri · pengukuran baru</strong>
                <div className="fm-anthropometry-inputs">
                  <label>Waktu ukur (WIB)<input type="datetime-local" value={measuredAt} disabled={isLocked || saving || !canEditClinical}
                    onChange={e=>setMeasuredAt(e.target.value)}/></label>
                  <label>Posisi pengukuran panjang/tinggi<select value={heightMethod} disabled={isLocked || saving || !canEditClinical}
                    onChange={e=>setHeightMethod(e.target.value as typeof heightMethod)}>
                    <option value="">Belum tercatat</option><option value="RECUMBENT_LENGTH">Telentang (panjang badan)</option>
                    <option value="STANDING_HEIGHT">Berdiri (tinggi badan)</option></select></label>
                </div>
                <p className="fm-trend-note">Waktu ukur dan posisi harus sesuai pengukuran aktual; jangan mengisi berdasarkan perkiraan.</p>
                <p className="fm-trend-note">Isi hanya nilai yang diukur untuk pencatatan baru. Hasil tersimpan tersedia pada Riwayat TTV.</p>
                <div className="fm-anthropometry-inputs">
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
                    <span>PB/TB (cm)</span>
                    <input
                      type="number"
                      step="0.1"
                      disabled={isLocked || saving || !canEditClinical}
                      value={heightCm}
                      onChange={(e) => setHeightCm(e.target.value)}
                      style={{ padding: 6, borderRadius: 4, border: '1px solid #cbd5e1', background: '#fff' }}
                    />
                  </label>

                    <label style={{ display: 'flex', flexDirection: 'column', fontSize: 13 }}>
                      <span>LK (cm)</span>
                      <input type="number" min="0.01" max="999.99" step="0.01"
                        disabled={isLocked || saving || !canEditClinical} value={headCircumferenceCm}
                        onChange={e => setHeadCircumferenceCm(e.target.value)} />
                    </label>
                    <label style={{ display: 'flex', flexDirection: 'column', fontSize: 13 }}>
                      <span>LILA (cm)</span>
                      <input type="number" min="0.01" max="999.99" step="0.01"
                        disabled={isLocked || saving || !canEditClinical} value={midUpperArmCircumferenceCm}
                        onChange={e => setMidUpperArmCircumferenceCm(e.target.value)} />
                    </label>
                </div>
              </div>}
              </>}

              {!pediatric && loadedRegistrationId === selectedRegId && (
                <ObstetricFields
                  key={selectedRegId}
                  linked={linked}
                  assessment={encounter?.obstetricAssessment}
                  readOnly={!canEditDoctorSections || isLocked}
                />
              )}

              {canEditDoctorSections && (
                <>
                  <div className="fm-soap-notes">
                    <strong>Catatan klinis · SOAP</strong>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 240px), 1fr))',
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
                      placeholder="Keluhan utama dan riwayat penyakit sekarang"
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

                  <div className="fm-diagnosis">
                    <strong>Diagnosis ICD-10 dan tindakan</strong>
                    {Boolean(encounter?.diagnoses.length||encounter?.procedures.length)&&<p>Diagnosis atau tindakan yang sudah tercatat hanya dapat dibaca.</p>}
                    {encounter?.diagnoses.map(d=><p key={d.id}>{d.icd10Code} · {d.icd10Name} · {diagnosisTypeLabel(d.diagnosisType)}</p>)}
                    {encounter?.procedures.map(p=><p key={p.id}>{p.icd9cmCode} · {p.procedureName} · {p.quantity}</p>)}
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
                      disabled={isLocked || saving || !canEditClinical || Boolean(encounter?.diagnoses.length)}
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
                      disabled={isLocked || saving || !canEditClinical || Boolean(encounter?.diagnoses.length)}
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
                      disabled={isLocked || saving || !canEditClinical || Boolean(encounter?.procedures.length)}
                      value={procedureName}
                      onChange={(e) => setProcedureName(e.target.value)}
                      style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
                    />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                    <span>Tarif Tindakan (Rp)</span>
                    <input
                      type="number"
                      disabled={isLocked || saving || !canEditClinical || Boolean(encounter?.procedures.length)}
                      value={procedurePrice}
                      onChange={(e) => setProcedurePrice(e.target.value)}
                      style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
                    />
                  </label>
                </div>
                  </div>
                </>
              )}

              {(!isLocked || unsavedClinical || saving || successMsg || error) && <div className="fm-clinical-actions">
                {unsavedClinical && <span role="status">TTV / SOAP belum disimpan</span>}
                {unavailable && (!isLocked || saving) && <span>{unavailable}</span>}
                {!isLocked && canEditClinical && (
                  <button
                    type="submit"
                    disabled={saving || sendingPrescription || writesBlocked || !canRecord || loadedRegistrationId !== selectedRegId}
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
              </div>}
            </form>

            {pediatric ? <PediatricVitalHistory observations={encounter?.vitalSigns ?? []}/> : <section aria-label="Riwayat TTV" className="mt-3 rounded border p-3"><h3>Riwayat TTV</h3>
              {encounter?.vitalSigns.length ? <ul>{encounter.vitalSigns.map(v=><li key={v.id}>{new Date(v.recordedAt).toLocaleString('id-ID')} · TD {v.systolicBp??'–'}/{v.diastolicBp??'–'} · Nadi {v.heartRate??'–'} · Suhu {v.temperatureC??'–'} · SpO2 {v.spo2??'–'}</li>)}</ul>:<p>Belum ada TTV tersimpan.</p>}
            </section>}
            {encounter?.status === 'IN_PROGRESS' && canSign && (
              <div className="mt-4 space-y-3">
                <EncounterPrescriptionForm
                  key={encounter.id}
                  token={token}
                  encounterId={encounter.id}
                  medicines={medicines}
                  disabled={saving || unsavedClinical || writesBlocked}
                  onPendingChange={setPendingPrescription}
                  onBusyChange={setSendingPrescription}
                />
                <button
                  type="button"
                  disabled={saving || sendingPrescription || pendingPrescription || unsavedClinical || obDirty || writesBlocked || !canRecord}
                  onClick={() => void handleFinalSign()}
                  className="rounded-md bg-green-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                >
                  Final Sign &amp; Kunci RME
                </button>
                {signReason && <p className="text-sm text-muted-foreground">{signReason} sebelum mengunci RME.</p>}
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
                className="fm-addendum"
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
                <strong>Addendum setelah penandatanganan</strong>
                <p className="fm-trend-note">Catatan tambahan tidak mengubah catatan asli yang telah ditandatangani.</p>
                <input
                  type="text"
                  required
                  aria-label="Alasan addendum"
                  placeholder="Alasan penambahan addendum..."
                  value={addendumReason}
                  onChange={(e) => setAddendumReason(e.target.value)}
                  style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
                />
                <textarea
                  rows={2}
                  required
                  aria-label="Isi addendum"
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
            </div>
          </PatientProfileLayout>
        )
      )}
    </section>
  );
}
