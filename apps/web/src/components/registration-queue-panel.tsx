'use client';

import { clinicDateString } from '../lib/clinic-date';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ClinicBarcodeInput, PrintDocumentButton } from './clinic-print-controls';
import { outpatientTicket, printPatientIdentity } from '../lib/clinic-print-documents';
import { AppointmentReminders } from './appointment-reminders';
import { ClinicSessionManager } from './clinic-session-manager';
import { QueueCallDisplay } from './queue-call-display';
import { ServiceQueuePanel } from './service-queue-panel';
import { confirmQueueAdmission, fetchClinicSessions, type ClinicSession, type Station, type StationTicket } from '../lib/queue-flow-api';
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

import './registration-workspace.css';

const payerLabels: Record<PayerType, string> = { SELF_PAY: 'Umum / Mandiri', BPJS: 'BPJS Kesehatan', INSURANCE: 'Asuransi lain' };
const queueLabels: Record<QueueStatus, string> = { WAITING: 'Menunggu', CALLED: 'Dipanggil', IN_SERVICE: 'Sedang dilayani', DONE: 'Selesai', SKIPPED: 'Terlewat' };
const remaining = (s: ClinicSession) => Math.max(0, s.capacity - s._count.appointments - s._count.queues);
const queueStatus = (q: QueueItem) => q.registration.status === 'CANCELLED' ? 'Dibatalkan' : q.stage && !q.admittedAt ? 'Menunggu admisi' : queueLabels[q.status];
const tabs = [['intake', 'Pendaftaran'], ['queue', 'Antrean Poliklinik'], ['appointment', 'Janji Temu'], ['schedule', 'Jadwal dan Kuota']] as const;
type Tab = typeof tabs[number][0];
interface RegistrationQueuePanelProps {
  token: string;
  roleCode: string;
  units: ClinicUnit[];
}

export function RegistrationQueuePanel(props: RegistrationQueuePanelProps) {
  return <RegistrationWorkspace key={props.token + ':' + props.roleCode} {...props} />;
}
function RegistrationWorkspace({ token, roleCode, units }: RegistrationQueuePanelProps) {
  const polyclinics = useMemo(() => units.filter((u) => u.unitType === 'POLYCLINIC'), [units]);
  const todayStr = clinicDateString();

  const canRegister = roleCode === 'ADMIN' || roleCode === 'REGISTRATION';
  const [tab, setTab] = useState<Tab>(canRegister ? 'intake' : 'queue');
  const [mode, setMode] = useState<'walk' | 'booking'>('walk');
  const [lane, setLane] = useState<'ADM_BPJS' | 'ADM_UMUM'>('ADM_BPJS');
  const [query, setQuery] = useState('');
  const [searchRows, setSearchRows] = useState<PatientItem[] | null>(null);
  const [searchBusy, setSearchBusy] = useState(false);
  const searchVersion = useRef(0);
  const [selectedPatient, setSelectedPatient] = useState<PatientItem | null>(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [dataAvailable, setDataAvailable] = useState(false);
  const [childBusy, setChildBusy] = useState(false);
  const [stationRows, setStationRows] = useState<Record<'ADM_BPJS' | 'ADM_UMUM', StationTicket[] | null>>({ ADM_BPJS: null, ADM_UMUM: null });
  const [stationBusy, setStationBusy] = useState<Record<'ADM_BPJS' | 'ADM_UMUM', boolean>>({ ADM_BPJS: false, ADM_UMUM: false });
  const snapshot = useCallback((service: Station, rows: StationTicket[] | null) => {
    if (service === 'ADM_BPJS' || service === 'ADM_UMUM') setStationRows(current => ({...current, [service]: rows}));
  }, []);
  const stationChanged = useCallback((service: Station, busy: boolean) => {
    if (service === 'ADM_BPJS' || service === 'ADM_UMUM') setStationBusy(current => ({...current, [service]: busy}));
  }, []);
  const [queues, setQueues] = useState<QueueItem[]>([]);

  const [selectedPoliId, setSelectedPoliId] = useState('');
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

  const locked = submitting || childBusy || stationBusy.ADM_BPJS || stationBusy.ADM_UMUM;
  const mutation = useRef(false);
  const currentTicket = admissionTicket && (admissionTicket.service === 'ADM_BPJS' || admissionTicket.service === 'ADM_UMUM') &&
    stationRows[admissionTicket.service]?.some(t => t.id === admissionTicket.id && t.status === 'IN_SERVICE' && !t.registrationId) ? admissionTicket : null;
  const selectedSession = sessions.find(s => s.id === sessionId && s.polyclinic.id === selectedPoliId);
  const ready = Boolean(!locked && !loadingQueues && dataAvailable && selectedPatient?.isActive && currentTicket && identityVerified && selectedSession && remaining(selectedSession) > 0);
  useEffect(() => { if (!currentTicket) setIdentityVerified(false); }, [currentTicket]);
  useEffect(() => () => { searchVersion.current += 1; }, []);
  async function findPatient(e: React.FormEvent) {
    e.preventDefault();
    if (locked) return;
    const request = ++searchVersion.current;
    setSearchBusy(true); setSearchRows(null); setError(null);
    try { const rows = await searchPatients(token, query.trim()); if (request === searchVersion.current) setSearchRows(rows); }
    catch (err) { if (request === searchVersion.current) setError(err instanceof Error ? err.message : 'Pencarian pasien gagal.'); }
    finally { if (request === searchVersion.current) setSearchBusy(false); }
  }
  function selectPatient(row: PatientItem | null) {
    setSelectedPatient(row); setIdentityVerified(false); setSearchRows(null); setSuccessMsg(null);
  }

  const loadData = useCallback(async () => {
    const version = ++requestVersion.current;
    setLoadingQueues(true); setDataAvailable(false); setError(null);
    try {
      const [queueList, clinicSessions] = await Promise.all([
        fetchQueues(token, todayStr, filterPoliId || undefined),
        canRegister ? fetchClinicSessions(token, todayStr) : Promise.resolve([]),
      ]);
      if (version !== requestVersion.current) return;
      setQueues(queueList);
      setSessions(clinicSessions);
      setDataAvailable(true);
    } catch (err) {
      if (version === requestVersion.current) {
        setQueues([]);
        setSessions([]);
        setError(err instanceof Error ? err.message : 'Gagal memuat data registrasi & antrean');
      }
    } finally {
      if (version === requestVersion.current) setLoadingQueues(false);
    }
  }, [token, todayStr, filterPoliId, canRegister]);

  useEffect(() => {
    setSelectedPoliId((selected) => polyclinics.some((unit) => unit.id === selected) ? selected : '');
    setFilterPoliId((selected) => polyclinics.some((unit) => unit.id === selected) ? selected : '');
  }, [polyclinics]);

  useEffect(() => {
    void loadData();
    return () => { requestVersion.current += 1; };
  }, [loadData, reloadVersion]);

  async function scanPatient(id: string) {
    const request = ++searchVersion.current;
    selectPatient(null); setSearchBusy(true);
    try { const patient = await fetchPatient(token, id);
      if (!patient.isActive || patient.id !== id) throw new Error('Pasien tidak aktif atau identitas tidak sesuai.');
      if (request === searchVersion.current) selectPatient(patient);
    } finally { if (request === searchVersion.current) setSearchBusy(false); }
  }

  function reload() { setReloadVersion((version) => version + 1); }

  function chooseAdmission(ticket: StationTicket) {
    if (ticket.status !== 'IN_SERVICE' || ticket.registrationId) return;
    setAdmissionTicket(ticket);
    setIdentityVerified(false);
    setPayerType(ticket.service === 'ADM_BPJS' ? 'BPJS' : 'SELF_PAY');
  }

  async function handleAdmission(registrationId: string) {
    if (locked || mutation.current) return;
    mutation.current = true; setSubmitting(true); setError(null);
    try {
      await confirmQueueAdmission(token, registrationId);
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admisi gagal dikonfirmasi.');
    } finally { mutation.current = false; setSubmitting(false); }
  }

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedPatient || !selectedPoliId) {
      setError('Pilih pasien dan poliklinik tujuan terlebih dahulu');
      return;
    }

    if (!ready || !currentTicket || !selectedSession || mutation.current) {
      setError('Pilih sesi dokter dan nomor loket yang sedang dilayani, lalu verifikasi identitas pasien.');
      return;
    }
    mutation.current = true;
    setSubmitting(true);
    setError(null);
    setSuccessMsg(null);

    try {
      const latest = await fetchPatient(token, selectedPatient.id);
      if (latest.id !== selectedPatient.id || !latest.isActive) throw new Error('Pasien tidak aktif atau identitas tidak sesuai.');
      const created = await createRegistration(token, {
        patientId: selectedPatient.id,
        polyclinicId: selectedPoliId,
        clinicSessionId: sessionId,
        admissionTicketId: currentTicket.id,
        identityVerified,
        visitType,
        payerType,
        chiefComplaint: chiefComplaint.trim() || undefined,
      });

      setSuccessMsg(
        `Registrasi ${created.registrationNumber} berhasil — No. Antrean ${created.queue?.displayNumber ?? '-'}`,
      );
      setChiefComplaint('');
      setSelectedPatient(null);
      setTab('queue'); setFilterPoliId(''); setSessionFilter(''); setStatusFilter('');
      setAdmissionTicket(null);
      setIdentityVerified(false);
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mendaftarkan kunjungan');
    } finally {
      mutation.current = false;
      setSubmitting(false);
    }
  }

  async function handleComplete(id: string) {
    if (locked || mutation.current) return;
    mutation.current = true; setSubmitting(true); setError(null);
    try {
      await completeRegistration(token, id);
      setReloadVersion((version) => version + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menutup registrasi');
    } finally { mutation.current = false; setSubmitting(false); }
  }

  async function handleStatusChange(queueId: string, status: QueueStatus) {
    if (locked || mutation.current) return;
    mutation.current = true; setSubmitting(true); setError(null);
    try {
      await updateQueueStatus(token, queueId, status);
      setReloadVersion((version) => version + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status antrean');
    } finally { mutation.current = false; setSubmitting(false); }
  }

  const activeQueues = queues.filter(q => q.registration.status !== 'CANCELLED' && !['DONE','SKIPPED'].includes(q.status));
  const waiting = stationRows.ADM_BPJS && stationRows.ADM_UMUM ? [...stationRows.ADM_BPJS,...stationRows.ADM_UMUM].filter(t => ['WAITING','CALLED'].includes(t.status)).length : null;
  const visibleTabs = canRegister ? tabs : tabs.filter(([key]) => key === 'queue');
  const setActive = (next: Tab) => { if (!locked) { setTab(next); setError(null); } };
  const payerSelect = <label className="reg-field">Penjamin<select value={payerType} disabled={locked} onChange={e => {
    const chosen = e.target.value as PayerType; setPayerType(chosen);
    if (admissionTicket && admissionTicket.service !== (chosen === 'BPJS' ? 'ADM_BPJS' : 'ADM_UMUM')) { setAdmissionTicket(null); setIdentityVerified(false); }
  }}>{Object.entries(payerLabels).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label>;
  const poliSelect = <label className="reg-field">Poliklinik tujuan<select required value={selectedPoliId} disabled={locked} onChange={e => { setSelectedPoliId(e.target.value); setSessionId(''); }}><option value="">Pilih poliklinik</option>{polyclinics.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>;
  const patientPicker = <div className="reg-stack">
    <form className="reg-search" onSubmit={findPatient}><label className="reg-field">Cari pasien<input type="search" placeholder="Cari No. RM, NIK, nama, atau No. HP" value={query} disabled={locked} onChange={e => setQuery(e.target.value)} /></label><button type="submit" disabled={locked || searchBusy}>{searchBusy ? 'Mencari…' : 'Cari'}</button></form>
    <details><summary>Pindai stiker identitas pasien</summary><ClinicBarcodeInput label="Kode stiker pasien" types={['patient']} onLookup={({ id }) => scanPatient(id)} disabled={locked || searchBusy} /></details>
    {searchRows && <div role="region" aria-label="Hasil pencarian pasien" className="reg-results">{searchRows.length ? searchRows.map(row => <div key={row.id} className="reg-result"><div><strong>{row.fullName}</strong><small>{row.mrn} {row.isActive ? '' : ' · Nonaktif'}</small></div><button type="button" disabled={locked || !row.isActive} onClick={() => selectPatient(row)}>Pilih pasien</button></div>) : <p>Pasien tidak ditemukan. Tambahkan pasien melalui Master Pasien.</p>}<small>Maksimal 30 hasil pencarian.</small></div>}
    {selectedPatient ? <div className="reg-patient"><div><strong>{selectedPatient.fullName}</strong><p>{selectedPatient.mrn} · {selectedPatient.birthDate ? new Date(selectedPatient.birthDate).toLocaleDateString('id-ID',{timeZone:'UTC'}) : 'Tanggal lahir belum diketahui'}</p><span className="reg-badge">Aktif</span></div><div className="reg-actions"><PrintDocumentButton label="Cetak stiker pasien" makeDocument={() => printPatientIdentity(selectedPatient)} disabled={locked} /><button type="button" disabled={locked} onClick={() => selectPatient(null)}>Ganti pasien</button></div></div> : <p className="reg-muted">Belum ada pasien terpilih.</p>}
  </div>;
  return <section className="registration-workspace" aria-label="Pendaftaran dan Antrean">
    <div className="reg-heading"><div><h2>Pendaftaran dan Antrean</h2><p>{new Date(todayStr + 'T12:00:00Z').toLocaleDateString('id-ID',{dateStyle:'full',timeZone:'Asia/Jakarta'})} · Pelayanan rawat jalan</p></div><div className="reg-actions"><button type="button" disabled={locked || loadingQueues} onClick={reload}>Muat ulang data</button><QueueCallDisplay token={token} /></div></div>
    <div className="reg-metrics">
      {canRegister && <article><span>Menunggu loket</span><strong>{waiting ?? '—'}</strong><small>BPJS dan umum</small></article>}
      <article><span>Antrean poli aktif</span><strong>{dataAvailable ? activeQueues.length : '—'}</strong><small>{filterPoliId ? 'Poliklinik terpilih' : 'Dalam cakupan akses Anda'}</small></article>
      <article><span>Menunggu admisi</span><strong>{dataAvailable ? activeQueues.filter(q => q.stage && !q.admittedAt).length : '—'}</strong><small>{filterPoliId ? 'Poliklinik terpilih' : 'Perlu konfirmasi admisi'}</small></article>
      <article><span>Selesai di poli</span><strong>{dataAvailable ? queues.filter(q => q.status === 'DONE' && q.registration.status !== 'CANCELLED').length : '—'}</strong><small>{filterPoliId ? 'Poliklinik terpilih' : 'Antrean berstatus selesai'}</small></article>
    </div>
    {error && <p role="alert" className="reg-error">{error}</p>}{successMsg && <p role="status" className="reg-notice">{successMsg}</p>}
    <div className="reg-tabs" role="tablist" aria-label="Ruang kerja pendaftaran">{visibleTabs.map(([key,label],i) => <button key={key} id={'reg-tab-'+key} type="button" role="tab" aria-controls={'reg-panel-'+key} aria-selected={tab===key} tabIndex={tab===key?0:-1} disabled={locked} onClick={() => setActive(key)} onKeyDown={e => {
      const next = e.key==='ArrowRight'?(i+1)%visibleTabs.length:e.key==='ArrowLeft'?(i+visibleTabs.length-1)%visibleTabs.length:e.key==='Home'?0:e.key==='End'?visibleTabs.length-1:-1;
      if(next>=0&&!locked){ e.preventDefault();setActive(visibleTabs[next][0]);document.getElementById('reg-tab-'+visibleTabs[next][0])?.focus(); }
    }}>{label}</button>)}</div>
    {canRegister && <div role="tabpanel" id="reg-panel-intake" aria-labelledby="reg-tab-intake" hidden={tab!=='intake'} className="reg-workflow">
      <section className="reg-card"><div className="reg-card-head"><h3>Antrean Loket</h3><p>Pilih tiket yang sedang dilayani.</p></div><div className="reg-card-body">
        <div className="reg-segments" role="group" aria-label="Jenis loket">{(['ADM_BPJS','ADM_UMUM'] as const).map(item=><button key={item} type="button" aria-pressed={lane===item} disabled={locked} onClick={()=>setLane(item)}>{item==='ADM_BPJS'?'BPJS':'Umum / Asuransi'}</button>)}</div>
        {(['ADM_BPJS','ADM_UMUM'] as const).map(item=><div key={item} hidden={lane!==item}><ServiceQueuePanel token={token} service={item} onSelect={chooseAdmission} revision={reloadVersion} admissionWorkspace selectedTicketId={currentTicket?.id} disabled={submitting||childBusy||(locked&&!stationBusy[item])} onSnapshot={snapshot} onBusyChange={stationChanged}/></div>)}
      </div></section>
      <div className="reg-stack">
        {mode==='walk'&&<ol className="reg-steps" aria-label="Tahapan registrasi">{(['Kedatangan','Verifikasi','Penjamin dan poli','Registrasi']).map((label,i)=><li key={label}><span className={(i===0&&currentTicket||i===1&&identityVerified||i===2&&selectedSession&&remaining(selectedSession)>0)?'done':''}>{(i===0&&currentTicket||i===1&&identityVerified||i===2&&selectedSession&&remaining(selectedSession)>0)?'✓':i+1}</span>{label}</li>)}</ol>}
        <section className="reg-card"><div className="reg-card-head"><h3>Registrasi Kunjungan</h3><p>{currentTicket ? 'Nomor loket · '+currentTicket.displayNumber : 'Belum ada nomor loket terpilih'}</p></div><div className="reg-card-body reg-stack">
          <div className="reg-segments" role="group" aria-label="Cara kedatangan"><button type="button" aria-pressed={mode==='walk'} disabled={locked} onClick={()=>{setMode('walk');setIdentityVerified(false);}}>Datang langsung</button><button type="button" aria-pressed={mode==='booking'} disabled={locked} onClick={()=>{setMode('booking');setIdentityVerified(false);}}>Check-in booking</button></div>
          {mode==='walk' ? <><h4>Identitas Pasien</h4>{patientPicker}<form className="reg-stack" onSubmit={handleRegister}>
            <label className="reg-check"><input type="checkbox" checked={identityVerified} disabled={locked||!selectedPatient||!currentTicket} onChange={e=>setIdentityVerified(e.target.checked)} /><span>Identitas dan kehadiran pasien sudah diverifikasi</span></label>
            <h4 className="reg-divider">Penjamin dan Tujuan Layanan</h4>
            <div className="reg-fields">{payerSelect}<label className="reg-field">Jenis kunjungan<select value={visitType} disabled={locked} onChange={e=>setVisitType(e.target.value as VisitType)}><option value="NEW_VISIT">Kunjungan baru</option><option value="FOLLOW_UP">Kontrol / ulang</option><option value="REFERRAL">Rujukan</option></select></label>{poliSelect}
              <label className="reg-field">Sesi dokter<select required value={selectedSession?sessionId:''} disabled={locked||loadingQueues} onChange={e=>setSessionId(e.target.value)}><option value="">Pilih sesi dokter</option>{sessions.filter(s=>s.polyclinic.id===selectedPoliId).map(s=><option key={s.id} value={s.id} disabled={remaining(s)===0}>{s.startsAt}–{s.endsAt} · {s.practitioner.fullName} · {remaining(s)} tempat</option>)}</select></label>
              <label className="reg-field reg-wide">Keluhan utama<input value={chiefComplaint} disabled={locked} placeholder="Catatan singkat alasan kunjungan" onChange={e=>setChiefComplaint(e.target.value)} /></label></div>
            <p className={'reg-info '+(payerType==='BPJS'?'reg-warn':'')}>{payerType==='BPJS'?'Pemilihan BPJS tidak membuktikan kepesertaan atau penerbitan SEP. Selesaikan verifikasi melalui modul BPJS.':'Penjamin dicatat pada registrasi; penagihan mengikuti alur kasir.'}</p>
            <div className="reg-form-footer"><small>{ready?'Siap mendaftarkan kunjungan.':!currentTicket?'Pilih nomor loket yang sedang dilayani.':!selectedPatient?'Pilih pasien.':!identityVerified?'Verifikasi identitas dan kehadiran pasien.':'Pilih sesi dokter yang tersedia.'}</small><button type="submit" className="reg-primary" disabled={!ready}>{submitting?'Memproses…':'Daftarkan kunjungan & ambil antrean'}</button></div>
          </form></> : <ClinicSessionManager token={token} mode="booking" units={polyclinics} admissionTicket={currentTicket} disabled={submitting||stationBusy.ADM_BPJS||stationBusy.ADM_UMUM} onBusyChange={setChildBusy} onChange={used=>{if(used)setAdmissionTicket(null);setIdentityVerified(false);reload();}}/>}
        </div></section>
      </div>
    </div>}
    <section role="tabpanel" id="reg-panel-queue" aria-labelledby="reg-tab-queue" hidden={tab!=='queue'} className="reg-card reg-card-body">
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <h3 style={{ margin: 0 }}>Antrean Harian Poliklinik ({dataAvailable ? queues.filter(q => !statusFilter || queueStatus(q) === statusFilter).filter(q => !sessionFilter || (q.clinicSession?.startsAt + ' · ' + q.clinicSession?.practitioner.fullName) === sessionFilter).length : '—'})</h3>
        <select
          aria-label="Filter antrean berdasarkan poliklinik"
          value={filterPoliId}
          onChange={(e) => { setFilterPoliId(e.target.value); setSessionFilter(''); }}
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
      <label className="reg-field">Status antrean<select value={statusFilter} onChange={e => setStatusFilter(e.target.value)}><option value="">Semua status</option>{['Menunggu admisi', ...Object.values(queueLabels), 'Dibatalkan'].map(label => <option key={label}>{label}</option>)}</select></label>
      {loadingQueues ? (
        <p style={{ color: '#64748b' }}>Memuat antrean poli...</p>
      ) : (
        <div className="reg-table-scroll" role="region" tabIndex={0} aria-label="Tabel antrean poliklinik"><table className="reg-table">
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
            {queues.filter(q => (!statusFilter || queueStatus(q) === statusFilter) && (!sessionFilter || (q.clinicSession?.startsAt + ' · ' + q.clinicSession?.practitioner.fullName) === sessionFilter)).length === 0 ? (
              <tr>
                <td colSpan={7} style={{ padding: 12, color: '#64748b' }}>
                  {dataAvailable ? 'Tidak ada antrean sesuai filter.' : 'Data antrean belum tersedia.'}
                </td>
              </tr>
            ) : (
              queues.filter(q => !statusFilter || queueStatus(q) === statusFilter).filter((queue) => !sessionFilter ||
                `${queue.clinicSession?.startsAt} · ${queue.clinicSession?.practitioner.fullName}` === sessionFilter).map((q) => {
                const canCall = q.registration.status !== 'CANCELLED' && (!q.stage || (Boolean(q.admittedAt) &&
                  ((q.stage === 'TRIAGE' && roleCode === 'NURSE') || (q.stage === 'DOCTOR' && roleCode === 'DOCTOR'))));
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
                  <td style={{ padding: 8 }}>{payerLabels[q.registration.payerType]}</td>
                  <td style={{ padding: 8 }}>
                    <span className={'reg-badge ' + (queueStatus(q).startsWith('Menunggu') ? 'reg-warn' : '')}>{queueStatus(q)}</span>
                    {q.stage && <div>{q.stage === 'TRIAGE' ? 'Perawat' : 'Dokter'}</div>}
                  </td>
                  <td style={{ padding: 8, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {canRegister && q.registration.status !== 'CANCELLED' && (
                      <PrintDocumentButton label="Cetak struk poli" makeDocument={() => outpatientTicket(q)} />
                    )}
                    {q.stage && !q.admittedAt && canRegister && q.registration.status !== 'CANCELLED' && (
                      <button type="button" disabled={locked || loadingQueues} onClick={() => void handleAdmission(q.registration.id)}>Konfirmasi admisi</button>
                    )}
                    {q.stage && canCall && q.status === 'SKIPPED' && (
                      <button type="button" disabled={locked || loadingQueues} onClick={() => void handleStatusChange(q.id, 'WAITING')}>Antrekan ulang</button>
                    )}
                    {canCall && q.status === 'WAITING' && (
                      <button type="button" disabled={locked || loadingQueues} onClick={() => void handleStatusChange(q.id, 'CALLED')}>
                        Panggil
                      </button>
                    )}
                    {canCall && (q.status === 'CALLED' || (!q.stage && q.status === 'WAITING')) && (
                      <button type="button" disabled={locked || loadingQueues} onClick={() => void handleStatusChange(q.id, 'IN_SERVICE')}>
                        Layani
                      </button>
                    )}
                    {canRegister && q.registration.status === 'IN_PROGRESS' &&
                      q.registration.encounter?.signedAt && ['DONE', 'SKIPPED'].includes(q.status) && (
                        <button type="button" disabled={locked || loadingQueues} onClick={() => void handleComplete(q.registration.id)}>Tutup registrasi</button>
                      )}
                    {canCall && q.status === 'IN_SERVICE' && q.stage !== 'DOCTOR' && (
                      <button type="button" disabled={locked || loadingQueues} onClick={() => void handleStatusChange(q.id, 'DONE')}>
                        {q.stage === 'TRIAGE' ? 'Teruskan ke dokter' : 'Selesai'}
                      </button>
                    )}
                    {canCall && (q.status === 'WAITING' || q.status === 'CALLED') && (
                      <button type="button" disabled={locked || loadingQueues} onClick={() => void handleStatusChange(q.id, 'SKIPPED')}>
                        Lewati
                      </button>
                    )}
                  </td>
                </tr>
                );
              })
            )}
          </tbody>
        </table></div>
      )}

    </section>
    {canRegister && <div role="tabpanel" id="reg-panel-appointment" aria-labelledby="reg-tab-appointment" hidden={tab!=='appointment'} className="reg-stack">
      <section className="reg-card"><div className="reg-card-head"><h3>Pasien dan Tujuan Janji Temu</h3></div><div className="reg-card-body reg-stack">{tab==='appointment'&&patientPicker}<div className="reg-fields">{poliSelect}{payerSelect}</div></div></section>
      <AppointmentReminders token={token} patientId={selectedPatient?.id??''} polyclinicId={selectedPoliId} payerType={payerType} sessionRevision={reloadVersion} onChanged={reload} onBusyChange={setChildBusy} disabled={submitting||stationBusy.ADM_BPJS||stationBusy.ADM_UMUM}/>
    </div>}
    {canRegister && <div role="tabpanel" id="reg-panel-schedule" aria-labelledby="reg-tab-schedule" hidden={tab!=='schedule'} className="reg-stack">
      <section className="reg-card"><div className="reg-card-head"><h3>Jadwal Sesi Dokter dan Kuota</h3><p>{todayStr}</p></div><div className="reg-table-scroll" role="region" tabIndex={0} aria-label="Tabel jadwal sesi"><table className="reg-table"><thead><tr><th>Poliklinik</th><th>Dokter</th><th>Jam praktik</th><th>Terisi / kuota</th><th>Sisa tempat</th></tr></thead><tbody>{loadingQueues||!sessions.length?<tr><td colSpan={5}>{loadingQueues?'Memuat jadwal…':dataAvailable?'Belum ada sesi hari ini.':'Jadwal tidak tersedia.'}</td></tr>:sessions.map(s=><tr key={s.id}><td>{s.polyclinic.name}</td><td>{s.practitioner.fullName}</td><td>{s.startsAt}–{s.endsAt} WIB</td><td>{s._count.appointments+s._count.queues} / {s.capacity}<progress aria-label={'Kuota '+s.practitioner.fullName} max={Math.max(1,s.capacity)} value={Math.min(s.capacity,s._count.appointments+s._count.queues)}/></td><td><span className="reg-badge">{remaining(s)?remaining(s)+' tempat':'Kuota penuh'}</span></td></tr>)}</tbody></table></div></section>
      <section className="reg-card"><div className="reg-card-head"><h3>Tambah Sesi Dokter</h3></div><div className="reg-card-body"><ClinicSessionManager token={token} mode="schedule" units={polyclinics} admissionTicket={null} onChange={reload} disabled={submitting||stationBusy.ADM_BPJS||stationBusy.ADM_UMUM} onBusyChange={setChildBusy}/></div></section>
    </div>}
  </section>;
}
