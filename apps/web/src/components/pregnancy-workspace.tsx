'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Badge } from './ui/badge';
import { HistoryGallery, UltrasoundGallery } from './ultrasound-gallery';
import { PregnancyTrends } from './pregnancy-trends';
import { PediatricWorkspace } from './pediatric-workspace';
import { displayRecorded as display, orderedFetuses, orderByFetusNumber, reportStatusLabel } from '../lib/pregnancy-trends';
import { Button } from './ui/button';
import { fetchSpecialtyContext, uploadUltrasound, upsertEncounter, type SpecialtyContext, type EncounterItem, type UpsertEncounterPayload, type UltrasoundDraftInput } from '../lib/cln-api';

type Props = { readOnlyReason?: string; onDirty?: (dirty: boolean) => void; onLinked?: (linked: boolean) => void; onPediatric?: (pediatric: boolean) => void; blocked: boolean; token: string; patientId: string; registrationId: string; encounterId: string; revision: string; editable: boolean; onSaved: (encounter: EncounterItem) => void; onSaving: (saving: boolean) => void };
type Loaded = { contextKey: string; token: string; result?: SpecialtyContext; error?: boolean };

const date = (value: string | null) => value ? new Date(value).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—';
const instant = (value: string | null) => value ? new Date(value).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Jakarta' }) : '—';
const labels: Record<string, string> = {
  ACTIVE: 'Aktif', VERIFIED: 'Terverifikasi', UNVERIFIED: 'Belum terverifikasi',
  COMPLETED: 'Selesai', CLOSED: 'Ditutup', CANCELLED: 'Dibatalkan', PENDING: 'Menunggu',
  DRAFT: 'Draf', FINAL: 'Final', CORRECTED: 'Dikoreksi', PRELIMINARY: 'Sementara',
  ULTRASOUND: 'USG', CLINICAL: 'Klinis', HPHT: 'HPHT',
};
const localized = (code: string) => labels[code] ?? code;
const card = 'fm-ob-card rounded-xl border border-border bg-card p-4';
function Field({ label, value }: { label: string; value?: string | number | null }) {
  return <div className="min-w-0"><dt className="text-xs text-slate-600">{label}</dt><dd className={'mt-1 break-words font-medium text-slate-900' + (display(value) === '—' ? ' fm-missing' : '')}>{display(value)}</dd></div>;
}

export function PregnancyWorkspace({ readOnlyReason, onDirty, onLinked, onPediatric, blocked, token, patientId, registrationId, encounterId, revision, editable, onSaved, onSaving }: Props) {
  const uploadContext = useRef({ blocked, token, patientId, registrationId, encounterId, reportId: '' });
  uploadContext.current = { blocked, token, patientId, registrationId, encounterId, reportId: '' };
  const contextKey = [patientId, registrationId, encounterId, revision].join('|');
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState<{ done: number; total: number }>();
  const [mediaStatus, setMediaStatus] = useState('');
  const [selectedReport, setSelectedReport] = useState('');
  // The workspace is keyed by patient, registration and encounter. Keep edits
  // above the editor so temporary access checks and context loads cannot erase them.
  const [changes, setChanges] = useState<{revision: string; fields: Record<string, string>} | null>(null);
  const [section, setSection] = useState('Ringkasan');
  const [drafts, setDrafts] = useState<Record<string, { revision: string; fields: Record<string,string> }>>({});
  const dirty = !!changes || Object.keys(drafts).length > 0;
  useEffect(() => { onDirty?.(dirty); }, [dirty, onDirty]);
  useEffect(() => {
    if (loaded?.contextKey === contextKey && loaded.result) onLinked?.(!!loaded.result.pregnancy);
  }, [loaded, contextKey, onLinked]);
  useEffect(() => {
    if (loaded?.contextKey === contextKey && loaded.token === token && loaded.result) {
      const p = loaded.result.pediatric;
      onPediatric?.(loaded.result.specialty === 'PEDIATRIC' && loaded.result.mode === 'PEDIATRIC_LINKED' &&
        !!p && p.currentEncounterId === encounterId && p.visits.some(visit => visit.id === encounterId));
    }
  }, [loaded, contextKey, token, encounterId, onPediatric]);
  function input(group: string, name: string, initial: unknown) {
    return {
      name, value: drafts[group]?.fields[name] ?? String(initial ?? ''),
      onChange(event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) {
        const value = event.target.value;
        setDrafts(prev => ({ ...prev, [group]: {
          revision: prev[group]?.revision ?? revision,
          fields: { ...prev[group]?.fields, [name]: value },
        } }));
      },
    };
  }
  const [episodeId, setEpisodeId] = useState('');
  const save = async (payload: Omit<UpsertEncounterPayload, 'registrationId'>) => {
    if (blocked || !editable || busy) return;
    const group = payload.pregnancyDating ? 'dating' : payload.obstetricAssessment ? 'anc'
      : payload.fetalAssessment?.fetusId ?? (payload.fetusCount !== undefined ? 'count' : '');
    if (group && drafts[group] && drafts[group].revision !== revision) return;
    setBusy(true);
    onSaving(true);
    setError('');
    try {
      const saved = await upsertEncounter(token, { registrationId, ...payload }, revision, crypto.randomUUID());
      if (payload.ultrasoundDraft) setChanges(null);
      if (payload.ultrasoundImage) setMediaStatus(payload.ultrasoundImage.action === 'REMOVE' ? 'Citra dikeluarkan dari draft.' : 'Perubahan citra tersimpan.');
      if (group) setDrafts(prev => {
        const next = { ...prev };
        delete next[group];
        return next;
      });
      onSaved(saved);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Gagal menyimpan');
    } finally {
      setBusy(false);
      onSaving(false);
    }
  };
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setLoaded(null);
    fetchSpecialtyContext(token, patientId, registrationId, encounterId, revision, controller.signal)
      .then(result => { if (active) setLoaded({ contextKey, token, result }); })
      .catch(() => { if (active) setLoaded({ contextKey, token, error: true }); });
    return () => { active = false; controller.abort(); };
  }, [token, patientId, registrationId, encounterId, revision, contextKey, attempt]);
  const current = loaded?.contextKey === contextKey && loaded.token === token ? loaded : null;
  if (blocked && !current?.result) return <p className="fm-ob-wait" data-section={section} role="status">Memverifikasi akses klinis…</p>;
  if (!current) return <p data-section={section} role="status" className={card + " fm-ob-wait"}>Memuat konteks spesialistik…</p>;
  if (current.error) return <div className={card} role="alert">Konteks spesialistik tidak dapat dimuat.
    <button type="button" className="ml-2 underline" onClick={() => { setLoaded(null); setAttempt(a => a + 1); }}>Coba lagi</button>
  </div>;
  if (current.result?.specialty === 'PEDIATRIC') {
    const pediatric = current.result.pediatric;
    if (!pediatric || current.result.mode !== 'PEDIATRIC_LINKED' || pediatric.currentEncounterId !== encounterId ||
        !pediatric.visits.some(visit => visit.id === encounterId)) {
      return <p role="alert" className="fm-ob-wait" data-section={section}>Konteks spesialis anak tidak sesuai. Muat ulang kunjungan.</p>;
    }
    return <PediatricWorkspace data={pediatric} section={section} onSection={setSection}/>;
  }
  const pregnancy = current.result?.pregnancy;
  if (!current.result || current.result.specialty !== 'OBGYN') return null;
  if (!pregnancy) return editable ? <section className={card} aria-label="Hubungkan episode kehamilan">
    <h2 className="mb-3 font-semibold">Episode kehamilan</h2>
    <label className="block">Episode aktif
      <select className="ml-2 border rounded p-2" value={episodeId} onChange={e => setEpisodeId(e.target.value)}>
        <option value="">Pilih episode</option>
        {current.result.episodes.map(e => <option key={e.id} value={e.id}>Episode {date(e.estimatedStartDate ?? e.createdAt)}</option>)}
      </select>
    </label>
    <button type="button" disabled={busy || !episodeId} className="border rounded p-2 mr-2" onClick={() => void save({ pregnancyLink: { action: 'SELECT', episodeId } })}>Hubungkan episode</button>
    <button type="button" disabled={busy} className="border rounded p-2" onClick={() => void save({ pregnancyLink: { action: 'CREATE' } })}>Buat dan hubungkan episode baru</button>
    {error && <p role="alert">{error}</p>}
  </section> : null;
  const reports = pregnancy.reports.filter(r => r.diagnosticReport.encounterId === encounterId);
  const selected = reports.find(r => r.id === selectedReport);
  uploadContext.current.reportId = selected?.diagnosticReport.id ?? '';
  const scope = { token, patientId, registrationId };
  const draftImages = editable && selected?.diagnosticReport.status === 'DRAFT';
  const mediaBlocked = blocked || busy || dirty || !editable;
  async function upload(files: File[], examType: string, fetusId: string) {
    if (!selected || mediaBlocked || !draftImages) return;
    let saved: EncounterItem | undefined;
    let count = 0;
    setBusy(true);
    onSaving(true);
    setError('');
    try {
      for (const file of files) {
        const live = uploadContext.current;
        if (live.blocked || live.token !== token || live.patientId !== patientId ||
            live.registrationId !== registrationId || live.encounterId !== encounterId ||
            live.reportId !== selected.diagnosticReport.id) throw new Error('Unggah dihentikan karena akses atau konteks berubah.');
        setProgress({ done: count, total: files.length });
        setMediaStatus('Mengunggah citra ' + (count + 1) + ' dari ' + files.length + '...');
        saved = await uploadUltrasound(scope, selected.diagnosticReport.id, saved?.updatedAt ?? revision, file, examType, fetusId);
        count++;
      }
      setMediaStatus(count + ' citra tersimpan.');
    } catch (err) {
      setMediaStatus(count + ' dari ' + files.length + ' citra tersimpan.');
      setError(err instanceof Error ? err.message : 'Unggah gagal. Muat ulang laporan.');
    } finally {
      setProgress(undefined);
      if (saved) onSaved(saved);
      setBusy(false);
      onSaving(false);
    }
  }
  const stale = changes !== null && changes.revision !== revision;
  const staleGroups = Object.keys(drafts).filter(group => drafts[group].revision !== revision);
  const visit = pregnancy.visits.find(v => v.id === encounterId);
  const anc = visit?.obstetricAssessment;
  const maternalVitals = visit?.vitalSigns[0];
  const ancTextFields = [
    ['maternalSymptoms', 'Keluhan ibu'], ['fetalMovement', 'Gerak janin'], ['leopoldFindings', 'Leopold'],
    ['edema', 'Edema'], ['obstetricExam', 'Pemeriksaan obstetri'], ['dangerSigns', 'Tanda bahaya'], ['counseling', 'Konseling'],
  ] as const;
  const dating = pregnancy.dating;
  const sections = ['Ringkasan', 'Antenatal Care', 'USG Obstetri', 'SOAP', 'Riwayat Kehamilan'];
  const days = dating?.gestationalAgeDays;
  const pendingSections = [
    drafts.dating && 'Penetapan usia',
    Object.keys(drafts).some(key => key !== 'dating') && 'ANC',
    changes && 'USG',
  ].filter(Boolean);
  return <section aria-label="Workspace kehamilan" className="fm-ob" data-section={section}>
    {blocked && <p role="status">Memverifikasi akses klinis. Pilihan citra menunggu konfirmasi akses.</p>}
    <header className="fm-ob-dashboard">
      <div className="flex flex-wrap items-center gap-2">
        <h2>Kehamilan</h2><span className="text-muted-foreground">Data tersimpan</span>
        <Badge variant={pregnancy.status === 'ACTIVE' ? 'clinical-saved' : 'clinical-locked'}>{localized(pregnancy.status)}</Badge>
        <Badge variant="clinical-locked">{localized(pregnancy.verificationStatus)}</Badge>
        {!editable && <span>Hanya baca{readOnlyReason && ' · ' + readOnlyReason}</span>}
        {dirty && <span role="status">{pendingSections.join(', ')} belum disimpan</span>}
      </div>
      <dl aria-label="Data kehamilan tersimpan" className="fm-ob-metrics">
        <Field label="Usia pada referensi" value={days == null ? null : Math.floor(days / 7) + ' minggu ' + days % 7 + ' hari'}/>
        <Field label="Referensi disetujui" value={dating ? date(dating.referenceDate) + ' · ' + localized(dating.method) : null}/>
        <Field label="HPHT" value={date(dating?.hpht ?? null)}/>
        <Field label="HPL" value={date(dating?.estimatedDueDate ?? null)}/>
        <Field label="Janin tercatat" value={pregnancy.fetuses.length}/>
        <Field label="G / P / A" value={[anc?.gravida, anc?.para, anc?.abortus].map(display).join(' / ')}/>
      </dl>
    </header>
    <nav aria-label="Bagian obstetri" className="fm-ob-nav">
      {sections.map(item => <button key={item} type="button" aria-pressed={section === item}
        onClick={() => setSection(item)}>{item}</button>)}
    </nav>
    {error && <p role="alert" className="text-clinical-error">{error}</p>}
    {staleGroups.length > 0 && <div role="alert">Versi kunjungan berubah. Tinjau isian ANC dan penetapan usia sebelum memuat ulang.
      <Button type="button" variant="outline" onClick={() => setDrafts(prev =>
        Object.fromEntries(Object.entries(prev).filter(([key]) => !staleGroups.includes(key))))}>Buang isian kedaluwarsa</Button>
    </div>}
    <div hidden={section !== 'Ringkasan'} className={card}>
      <h3>Penetapan usia kehamilan</h3>
      {editable && <form className="mb-4 grid gap-3 md:grid-cols-2" key={revision} onSubmit={event => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        void save({ pregnancyDating: {
          method: String(data.get('method')), referenceDate: String(data.get('referenceDate')),
          gestationalAgeDays: Number(data.get('gestationalAgeDays')), notes: String(data.get('notes')),
          supersedesId: pregnancy.dating?.id,
        } });
      }}>
        <label>Metode <select {...input('dating', 'method', pregnancy.dating?.method ?? 'HPHT')} required className="block border rounded p-2" >
          <option value="HPHT">HPHT</option><option value="ULTRASOUND">USG</option><option value="CLINICAL">Klinis</option>
        </select></label>
        <label>Tanggal referensi <input {...input('dating', 'referenceDate', pregnancy.dating?.referenceDate.slice(0,10))} type="date" required className="block border rounded p-2" /></label>
        <label>Usia gestasi pada referensi (hari) <input {...input('dating', 'gestationalAgeDays', pregnancy.dating?.gestationalAgeDays ?? undefined)} type="number" min="0" max="315" required className="block border rounded p-2" /></label>
        <label>Dasar verifikasi / alasan revisi <textarea {...input('dating', 'notes', '')} required maxLength={2000} className="block w-full border rounded p-2"/></label>
        <div className="fm-clinical-actions">
          {drafts['dating'] && <span>{staleGroups.includes('dating') ? 'Versi berubah' : 'Belum disimpan'}</span>}
          <Button type="submit" disabled={busy || staleGroups.includes('dating')}>{pregnancy.dating ? 'Setujui revisi dating' : 'Verifikasi dan setujui dating'}</Button>
        </div>
      </form>}
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Field label="HPHT" value={date(pregnancy.dating?.hpht ?? null)}/>
        <Field label="Metode penetapan" value={dating && localized(dating.method)}/>
        <Field label="Tanggal referensi" value={date(pregnancy.dating?.referenceDate ?? null)}/>
        <Field label="Awal episode" value={date(pregnancy.estimatedStartDate)}/>
        {pregnancy.endDate && <Field label="Akhir episode" value={date(pregnancy.endDate)}/>}
      </dl>
      {!pregnancy.dating && <p className="mt-3 text-slate-600">Penetapan usia kehamilan yang disetujui belum tersedia dalam cakupan ini.</p>}
      {pregnancy.truncated && <p role="status" className="mt-3 text-amber-800">Sebagian riwayat tidak ditampilkan karena batas hasil.</p>}
    </div>
    <div hidden={section !== 'Antenatal Care'} className={card}><h3 className="mb-3 font-semibold">Asesmen antenatal</h3>
      {!editable && anc && <dl>
        <Field label="TFU (cm)" value={anc.fundalHeightCm}/>
        {ancTextFields.map(([field,label]) => <Field key={field} label={label} value={anc[field]}/>)}
      </dl>}
      {maternalVitals && <dl className="grid gap-3 grid-cols-2 md:grid-cols-4 mb-4">
        <Field label="Tekanan darah (mmHg)" value={maternalVitals.systolicBp != null && maternalVitals.diastolicBp != null ? maternalVitals.systolicBp + '/' + maternalVitals.diastolicBp : null}/>
        <Field label="Berat badan (kg)" value={maternalVitals.weightKg}/>
        <Field label="Nadi (bpm)" value={maternalVitals.heartRate}/>
        <Field label="Waktu observasi" value={instant(maternalVitals.recordedAt)}/>
      </dl>}
      {editable && <form key={revision} className="fm-anc grid gap-3 md:grid-cols-2" onSubmit={event => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const number = (name: string) => data.get(name) === '' ? null : Number(data.get(name));
        void save({ obstetricAssessment: {
          gravida: number('gravida'), para: number('para'), abortus: number('abortus'), fundalHeightCm: number('fundalHeightCm'),
          ...Object.fromEntries(ancTextFields.map(([field]) => [field, String(data.get(field))])),
        } });
      }}>
        <h4 className="col-span-full">Riwayat obstetri dan tinggi fundus</h4>
        {(['gravida', 'para', 'abortus', 'fundalHeightCm'] as const).map(field => <label key={field}>{({ gravida: 'Gravida', para: 'Para', abortus: 'Abortus', fundalHeightCm: 'TFU (cm)' })[field]}
          <input {...input('anc', field, anc?.[field])} type="number" min="0" max={field === 'fundalHeightCm' ? 9999.99 : 999} step={field === 'fundalHeightCm' ? '0.01' : '1'}  className="block w-full rounded-md border border-input bg-background p-2"/>
        </label>)}
        <h4 className="col-span-full">Keluhan dan pemeriksaan ibu</h4>
        {ancTextFields.map(([field, label]) => <label key={field}>{label}<textarea {...input('anc', field, anc?.[field])}  maxLength={4000} className="block w-full rounded-md border border-input bg-background p-2"/></label>)}
        <div className="fm-clinical-actions">
          {drafts['anc'] && <span>{staleGroups.includes('anc') ? 'Versi berubah' : 'Belum disimpan'}</span>}
          <Button type="submit" disabled={busy || staleGroups.includes('anc')}>Simpan ANC</Button>
        </div>
      </form>}
    </div>
    <div hidden={section !== 'Antenatal Care'} className={card}><h3 className="mb-3 font-semibold">Identitas dan asesmen janin</h3>
      {editable && <form className="flex flex-wrap gap-3 items-end mb-3" onSubmit={event => {
        event.preventDefault();
        void save({ fetusCount: Number(new FormData(event.currentTarget).get('fetusCount')) });
      }}>
        <label>Jumlah janin<input {...input('count', 'fetusCount', Math.max(1, pregnancy.fetuses.length))} type="number" required min={Math.max(1, pregnancy.fetuses.length)} max={10}  className="block rounded-md border border-input bg-background p-2"/></label>
        <div className="fm-clinical-actions">
          {drafts['count'] && <span>{staleGroups.includes('count') ? 'Versi berubah' : 'Belum disimpan'}</span>}
          <Button type="submit" disabled={busy || staleGroups.includes('count')}>Simpan jumlah janin</Button>
        </div>
      </form>}
      {orderedFetuses(pregnancy.fetuses).map(fetus => {
        const assessment = visit?.e02ClnFetalAssessmentEncounterId.find(a => a.fetusId === fetus.id);
        return <div key={fetus.id} className="border-t border-border py-3">
          <h4 className="font-medium mb-2">{fetus.label ?? 'Janin ' + fetus.fetusNumber}</h4>
          {editable ? <form key={revision} className="grid gap-3 md:grid-cols-2" onSubmit={event => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            void save({ fetalAssessment: { fetusId: fetus.id, heartRateBpm: data.get('heartRateBpm') === '' ? undefined : Number(data.get('heartRateBpm')),
              presentation: String(data.get('presentation')), movement: String(data.get('movement')), notes: String(data.get('notes')) } });
          }}>
            <label>DJJ (bpm)<input {...input(fetus.id, 'heartRateBpm', assessment?.heartRateBpm ?? '')} type="number" min="0" max="300"  className="block w-full rounded-md border border-input p-2"/></label>
            {(['presentation', 'movement', 'notes'] as const).map(field => <label key={field}>{({ presentation: 'Presentasi', movement: 'Gerakan', notes: 'Catatan' })[field]}
              <input {...input(fetus.id, field, assessment?.[field])} maxLength={field === 'notes' ? 2000 : 1000}  className="block w-full rounded-md border border-input p-2"/>
            </label>)}
            <div className="fm-clinical-actions">
              {drafts[fetus.id] && <span>{staleGroups.includes(fetus.id) ? 'Versi berubah' : 'Belum disimpan'}</span>}
              <Button type="submit" disabled={busy || staleGroups.includes(fetus.id)}>Simpan asesmen janin</Button>
            </div>
          </form> : <dl className="grid grid-cols-2 gap-3"><Field label="DJJ" value={assessment?.heartRateBpm}/><Field label="Presentasi" value={assessment?.presentation}/><Field label="Gerakan" value={assessment?.movement}/><Field label="Catatan" value={assessment?.notes}/></dl>}
        </div>;
      })}
    </div>
    {section === 'Riwayat Kehamilan' && <PregnancyTrends key={pregnancy.id} pregnancy={pregnancy}/>}
    <div hidden={section !== 'Riwayat Kehamilan'} className={card + ' fm-ob-history'}><h3 className="mb-3 font-semibold">Riwayat pemeriksaan antenatal</h3>
      {!pregnancy.visits.some(v => v.obstetricAssessment || v.e02ClnFetalAssessmentEncounterId.length) && <p>Belum ada catatan ANC dalam cakupan ini.</p>}
      {pregnancy.visits.filter(v => v.obstetricAssessment || v.e02ClnFetalAssessmentEncounterId.length).map(v => {
        const a = v.obstetricAssessment;
        return <details key={v.id} className="border-t py-3"><summary className="cursor-pointer font-medium">{date(v.registration.registrationDate)} · {v.id === encounterId ? 'Kunjungan ini' : 'Kunjungan sebelumnya'} · {v.e02ClnFetalAssessmentEncounterId.length} asesmen janin</summary>
          {a && <dl className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3">
            <Field label="Gravida" value={a.gravida}/><Field label="Para" value={a.para}/><Field label="Abortus" value={a.abortus}/>
            <Field label="Usia tercatat (minggu)" value={a.gestationalAgeWeeks}/><Field label="Hari tambahan" value={a.gestationalAgeDays}/>
            <Field label="TFU (cm)" value={a.fundalHeightCm}/><Field label="DJJ (bpm)" value={a.fetalHeartRateBpm}/>
            <Field label="Gerak janin" value={a.fetalMovement}/><Field label="Keluhan ibu" value={a.maternalSymptoms}/>
            <Field label="Leopold" value={a.leopoldFindings}/><Field label="Edema" value={a.edema}/><Field label="Pemeriksaan" value={a.obstetricExam}/>
            <Field label="Tanda bahaya tercatat" value={a.dangerSigns}/><Field label="Konseling" value={a.counseling}/>
          </dl>}
          {orderByFetusNumber(v.e02ClnFetalAssessmentEncounterId, pregnancy.fetuses).map(item => {
            const fetus = pregnancy.fetuses.find(f => f.id === item.fetusId);
            return <div key={item.id} className="fm-ob-history-fetus">
              <h4>{fetus?.label ?? (fetus ? 'Janin ' + fetus.fetusNumber : 'Janin di luar cakupan')}</h4>
              <dl><Field label="DJJ (bpm)" value={item.heartRateBpm}/><Field label="Presentasi" value={item.presentation}/>
                <Field label="Gerakan" value={item.movement}/><Field label="Catatan" value={item.notes}/></dl>
            </div>;
          })}
        </details>;
      })}
    </div>
    <div hidden={section !== 'USG Obstetri'} className={card}><h3 className="mb-3 font-semibold">USG obstetri terstruktur</h3>
      {editable && <div className="space-y-4">
        <div className="fm-report-picker"><div>
        <label htmlFor="pregnancy-ultrasound-report">Laporan</label><select id="pregnancy-ultrasound-report" aria-label="Laporan USG tersimpan" className="block rounded-md border border-input bg-background p-2" value={selectedReport} disabled={busy} onChange={event => {
          if (changes && !window.confirm('Buang perubahan USG yang belum disimpan?')) return;
          setChanges(null);
          setMediaStatus('');
          setSelectedReport(event.target.value);
        }}>
          <option value="">Draft baru</option>
          {selectedReport && !selected && <option value={selectedReport} disabled>Laporan tidak tersedia</option>}
          {reports.map(r =>
            <option key={r.id} value={r.id}>{instant(r.examAt)} · {reportStatusLabel(r.diagnosticReport)}</option>)}
        </select></div>
        {selected && <Badge variant={selected.diagnosticReport.superseded ? 'clinical-locked' : selected.diagnosticReport.status === 'FINAL' ? 'clinical-signed' : selected.diagnosticReport.status === 'CORRECTED' ? 'clinical-amended' : 'clinical-draft'}>
          {reportStatusLabel(selected.diagnosticReport)}
        </Badge>}</div>
        {stale && <p role="alert">Kunjungan berubah. Tinjau perubahan sebelum memuat ulang.
          <button type="button" onClick={() => setChanges(null)}>Buang perubahan dan muat ulang</button>
        </p>}
        {selectedReport && !selected ? <p role="alert">Laporan yang dipilih tidak tersedia.</p> :
          <UltrasoundEditor key={selectedReport || 'new-draft'} pregnancy={pregnancy} report={selected}
            edits={changes?.fields} busy={blocked || busy || stale} save={save}
            onEdit={(name, value) => setChanges(previous => ({
              revision: previous?.revision ?? revision, fields: { ...previous?.fields, [name]: value },
            }))}/>}

      </div>}
    </div>
    {section === 'USG Obstetri' && <div className={card}>
      {mediaStatus && <p role="status">{mediaStatus}</p>}
      {progress && <progress className="w-full accent-primary" aria-label="Citra tersimpan" value={progress.done} max={progress.total}/>}
      {!selected ? <p>Simpan draft lalu pilih laporan tersimpan untuk membuka galeri dan pratinjau.</p> : <>
        {dirty && <p>Simpan perubahan klinis sebelum mengubah galeri. Pratinjau memakai laporan tersimpan.</p>}
        <UltrasoundGallery key={selected.id + revision} scope={scope} pregnancy={pregnancy} report={selected}
          authorizationPending={blocked} disabled={busy} upload={draftImages && !dirty ? upload : undefined}
          change={draftImages && !dirty ? async (image, remove) => {
            const { id, fetusId, ...fields } = image;
            await save({ ultrasoundImage: { ...fields, action: remove ? 'REMOVE' : 'EDIT', documentId: id,
              patientId, reportId: selected.diagnosticReport.id, fetusId: fetusId ?? undefined } });
          } : undefined}/>
      </>}
    </div>}
    <div hidden={section !== 'USG Obstetri' && section !== 'Riwayat Kehamilan'} className={card + ' fm-ob-history'}>
      <h3>Riwayat USG terstruktur</h3>
      {!pregnancy.reports.length && <p>Belum ada laporan USG dalam cakupan ini.</p>}
      {pregnancy.reports.map(r => <details key={r.id} className="border-t py-3">
        <summary className="cursor-pointer font-medium" data-status={r.diagnosticReport.status} data-superseded={r.diagnosticReport.superseded === true}>{instant(r.examAt)} · {r.diagnosticReport.title} · {reportStatusLabel(r.diagnosticReport)}{r.diagnosticReport.supersedesId && r.diagnosticReport.status !== 'CORRECTED' ? ' (koreksi)' : ''}</summary>
        <p>Versi {r.diagnosticReport.id} &middot; {r.images?.length ?? 0} citra</p>
        <HistoryGallery scope={scope} pregnancy={pregnancy} report={r}/>
        <dl className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-3">
          <Field label="Jenis pemeriksaan" value={r.examType}/><Field label="Indikasi" value={r.indication}/><Field label="Pendekatan" value={r.approach}/>
          <Field label="Uterus" value={r.uterusFindings}/><Field label="Adneksa" value={r.adnexaFindings}/><Field label="Panjang serviks (mm)" value={r.cervixLengthMm}/>
          <Field label="Jumlah janin tercatat" value={r.fetalCount}/><Field label="Korionisitas" value={r.chorionicity}/><Field label="Amnionisitas" value={r.amnionicity}/>
          {r.diagnosticReport.supersedesId && <Field label="Koreksi atas laporan" value={instant(pregnancy.reports.find(old => old.diagnosticReport.id === r.diagnosticReport.supersedesId)?.examAt ?? null)}/>}
          <Field label="Kesimpulan tercatat" value={r.diagnosticReport.conclusion}/>
        </dl>
        {orderByFetusNumber(r.measurements, pregnancy.fetuses).map(m => <div key={m.id} className="fm-ob-history-fetus rounded-lg border border-slate-200">
          <h4 className="mb-2 font-semibold">{pregnancy.fetuses.find(f => f.id === m.fetusId)?.label ||
            (pregnancy.fetuses.find(f => f.id === m.fetusId) ? 'Janin ' + pregnancy.fetuses.find(f => f.id === m.fetusId)!.fetusNumber : 'Identitas janin di luar batas tampilan')} · {instant(m.measuredAt)}</h4>
          <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Field label="BPD (mm)" value={m.bpdMm}/><Field label="HC (mm)" value={m.hcMm}/><Field label="AC (mm)" value={m.acMm}/>
            <Field label="FL (mm)" value={m.flMm}/><Field label="CRL (mm)" value={m.crlMm}/><Field label="EFW (g)" value={m.efwGrams}/>
            <Field label="Formula EFW" value={m.efwFormula}/><Field label="Versi formula" value={m.efwFormulaVersion}/>
            <Field label="Usia pengukuran (hari)" value={m.gestationalAgeDays}/><Field label="DJJ (bpm)" value={m.heartRateBpm}/>
            <Field label="Presentasi" value={m.presentation}/><Field label="Plasenta" value={m.placentaLocation}/>
            <Field label="Metode pengukuran air ketuban" value={m.amnioticFluidMethod}/><Field label="Air ketuban (cm)" value={m.amnioticFluidCm}/>
          </dl></div>)}
        {r.measurementsTruncated && <p className="mt-2 text-amber-800">Sebagian biometrik tidak ditampilkan.</p>}
      </details>)}
      <p className="mt-3 text-xs text-slate-600">Nilai ditampilkan sebagaimana tercatat. Tidak ada perhitungan atau penilaian klinis otomatis.</p>
    </div>
  </section>;
}

function UltrasoundEditor({ pregnancy, report, edits, onEdit, busy, save }: {
  pregnancy: NonNullable<SpecialtyContext['pregnancy']>;
  report?: NonNullable<SpecialtyContext['pregnancy']>['reports'][number];
  edits?: Record<string, string>;
  onEdit: (name: string, value: string) => void;
  busy: boolean;
  save: (payload: Omit<UpsertEncounterPayload, 'registrationId'>) => Promise<void>;
}) {
  const fieldProps = (name: string, initial: unknown) => ({
    name,
    value: edits?.[name] ?? String(initial ?? ''),
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => onEdit(name, event.target.value),
  });
  const draft = report?.diagnosticReport.status === 'DRAFT';
  const textFields = [
    ['examType', 'Jenis pemeriksaan'], ['indication', 'Indikasi'], ['approach', 'Pendekatan'],
    ['uterusFindings', 'Uterus'], ['adnexaFindings', 'Adneksa'], ['chorionicity', 'Korionisitas'], ['amnionicity', 'Amnionisitas'],
  ] as const;
  const groups = [
    {
      title: 'Biometri janin',
      numbers: [
        ['bpdMm', 'BPD (mm)'], ['hcMm', 'HC (mm)'], ['acMm', 'AC (mm)'], ['flMm', 'FL (mm)'],
        ['crlMm', 'CRL (mm)'], ['efwGrams', 'EFW (g)'],
        ['gestationalAgeDays', 'Usia gestasi (hari)'], ['heartRateBpm', 'DJJ (bpm)'],
      ],
      texts: [],
    },
    {
      title: 'Cairan ketuban, presentasi dan plasenta',
      numbers: [['amnioticFluidCm', 'Air ketuban (cm)']],
      texts: [['amnioticFluidMethod', 'Metode air ketuban'], ['presentation', 'Presentasi'], ['placentaLocation', 'Plasenta']],
    },
    {
      title: 'Formula estimasi berat janin',
      numbers: [],
      texts: [['efwFormula', 'Formula EFW'], ['efwFormulaVersion', 'Versi formula']],
    },
  ] as const;
  const numericFields = groups.flatMap(group => [...group.numbers]);
  const measurementTextFields = groups.flatMap(group => [...group.texts]);
  const fields = [...numericFields, ...measurementTextFields];
  const prefix = React.useId();
  const [selectedId, setSelectedId] = useState<string>();
  const fetuses = orderedFetuses(pregnancy.fetuses).map(fetus => {
    const measurement = report?.measurements.find(m => m.fetusId === fetus.id);
    const filled = fields.filter(([field]) => fieldProps(fetus.id + field, measurement?.[field]).value.trim()).length;
    return { ...fetus, measurement, filled, name: fetus.label?.trim() || 'Janin ' + fetus.fetusNumber };
  });
  const activeId = fetuses.find(fetus => fetus.id === selectedId)?.id ?? fetuses[0]?.id;

  function navigateTabs(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    const count = fetuses.length;
    const destinations: Record<string, number> = {
      ArrowLeft: (index + count - 1) % count, ArrowRight: (index + 1) % count, Home: 0, End: count - 1,
    };
    const next = fetuses[destinations[event.key]];
    if (!next) return;
    event.preventDefault();
    setSelectedId(next.id);
    document.getElementById(prefix + '-tab-' + next.id)?.focus();
  }

  const inputClass = 'block w-full rounded-md border border-input bg-background p-2';
  return <form aria-label="Editor USG" data-report-id={report?.id ?? ''} className="fm-usg-editor space-y-3" onSubmit={event => {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    const number = (name: string) => data.get(name) === '' ? null : Number(data.get(name));
    const payload: UltrasoundDraftInput = {
      reportId: draft ? report?.diagnosticReport.id : undefined,
      supersedesId: report && !draft ? report.diagnosticReport.id : undefined,
      correctionReason: report && !draft ? String(data.get('correctionReason')) : undefined,
      examType: String(data.get('examType')),
      ...Object.fromEntries(textFields.slice(1).map(([field]) => [field, String(data.get(field))])),
      cervixLengthMm: number('cervixLengthMm'),
      conclusion: String(data.get('conclusion')),
      measurements: pregnancy.fetuses.map(fetus => ({
        fetusId: fetus.id,
        ...Object.fromEntries(numericFields.map(([field]) => [field, number(fetus.id + field)])),
        ...Object.fromEntries(measurementTextFields.map(([field]) => [field, String(data.get(fetus.id + field))])),
      })),
    };
    void save({ ultrasoundDraft: payload });
  }}>
    <h4>Temuan umum</h4>
    <div className="fm-usg-general grid gap-3 md:grid-cols-2">
      {textFields.map(([field, label]) => <label key={field}>{label}<input {...fieldProps(field, report?.[field])} required={field === 'examType'} maxLength={field === 'examType' ? 100 : 4000} className={inputClass}/></label>)}
      <label>Panjang serviks (mm)<input {...fieldProps('cervixLengthMm', report?.cervixLengthMm)} type="number" min="0" max="999" step="0.0001" className={inputClass}/></label>
    </div>
    {fetuses.length > 0 && <div className="fm-usg-fetuses">
      <div role="tablist" aria-label="Pemeriksaan janin">
        {fetuses.map(({ id, name, filled }, index) => <button key={id} id={prefix + '-tab-' + id}
          type="button" role="tab" aria-selected={id === activeId} aria-controls={prefix + '-panel-' + id}
          tabIndex={id === activeId ? 0 : -1} onClick={() => setSelectedId(id)}
          onKeyDown={event => navigateTabs(event, index)}>
          {name}<span>{filled} dari {fields.length} kolom terisi</span>
        </button>)}
      </div>
      {/* Keep inactive controls in FormData and reveal the first invalid input on submit. */}
      {fetuses.map(({ id, measurement }) => <div key={id} role="tabpanel" id={prefix + '-panel-' + id}
        aria-labelledby={prefix + '-tab-' + id} hidden={id !== activeId}
        onInvalidCapture={event => {
          const input = event.target;
          if (id === activeId || !(input instanceof HTMLInputElement) || input.form?.querySelector('input:invalid, textarea:invalid, select:invalid') !== input) return;
          event.preventDefault();
          setSelectedId(id);
          requestAnimationFrame(() => {
            input.focus();
            input.scrollIntoView({ block: 'center' });
            input.reportValidity();
          });
        }}>
        {groups.map(group => <fieldset key={group.title}>
          <legend>{group.title}</legend>
          <div className="fm-ob-biometry">
            {group.numbers.map(([field, label]) => <label key={field}>{label}
              <input {...fieldProps(id + field, measurement?.[field])} type="number" min="0"
                max={field === 'gestationalAgeDays' ? 315 : field === 'heartRateBpm' ? 300 : 999999}
                step={field === 'gestationalAgeDays' || field === 'heartRateBpm' ? 1 : 0.0001} className={inputClass}/>
            </label>)}
            {group.texts.map(([field, label]) => <label key={field}>{label}
              <input {...fieldProps(id + field, measurement?.[field])} maxLength={1000} className={inputClass}/>
            </label>)}
          </div>
        </fieldset>)}
      </div>)}
    </div>}
    <h4>Kesimpulan dan pengesahan</h4>
    <label>Kesimpulan<textarea {...fieldProps('conclusion', report?.diagnosticReport.conclusion)} maxLength={4000} className={inputClass}/></label>
    {report && !draft && <label>Alasan koreksi<textarea {...fieldProps('correctionReason', '')} required maxLength={2000} className={inputClass}/></label>}
    <div className="fm-clinical-actions">
      {edits && <span>USG belum disimpan</span>}
      {draft && report && (edits || !report.diagnosticReport.conclusion?.trim()) &&
        <span>Simpan draf dengan kesimpulan untuk finalisasi.</span>}
      <Button type="submit" disabled={busy}>{report && !draft ? 'Simpan draft koreksi' : 'Simpan draft USG'}</Button>
      {draft && report && <Button type="button" variant="outline" disabled={busy || !!edits || !report.diagnosticReport.conclusion?.trim()} onClick={() => {
        if (window.confirm('Finalisasi laporan USG yang telah tersimpan?')) void save({ finalizeUltrasoundId: report.diagnosticReport.id });
      }}>Finalisasi laporan USG</Button>}
    </div>
  </form>;
}
