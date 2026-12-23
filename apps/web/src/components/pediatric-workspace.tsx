'use client';

import React, { useState } from 'react';
import { PediatricWhoGrowth } from './pediatric-who-growth';
import type { PediatricContext, VitalSignItem } from '../lib/cln-api';
import { pediatricMetrics, pediatricDisplay, recordedMeasurement, currentPediatricVisit,
  observationTime, pediatricSeries, pediatricScaleMax, type PediatricMetric } from '../lib/pediatric-trends';

const sections = ['Ringkasan', 'SOAP', 'Pertumbuhan', 'Riwayat Anak'];
const labels: Record<string,string> = { IN_PROGRESS: 'Dalam pelayanan', SIGNED: 'Ditandatangani', AMENDED: 'Diamendemen' };
const card = 'fm-ob-card rounded-xl border border-border bg-card p-4';

function date(value: string | null, dateOnly = false) {
  if (!value || !Number.isFinite(Date.parse(value))) return '—';
  return new Date(value).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric',
    ...(dateOnly ? { timeZone: 'UTC' } : { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' }) });
}
function Field({label,value}: {label: string; value: unknown}) {
  const text = pediatricDisplay(value);
  return <div className="min-w-0"><dt>{label}</dt><dd className={text === '—' ? 'fm-missing' : ''}>{text}</dd></div>;
}
function measurement(value: unknown, unit: string) {
  return recordedMeasurement(value, unit);
}
const assessmentFields = [
  ['assessmentType','Jenis asesmen'], ['historySource','Sumber anamnesis'], ['elimination','Eliminasi'],
  ['sleepHistory','Riwayat tidur'], ['activity','Aktivitas'], ['schoolHistory','Riwayat sekolah'],
  ['neonatalFeeding','Pemberian makan neonatal'], ['neonatalJaundice','Ikterus neonatal'],
  ['neonatalScreening','Skrining neonatal'], ['notes','Catatan'],
] as const;

export function PediatricWorkspace({data,section,onSection}: {data: PediatricContext; section: string; onSection: (section: string) => void}) {
  const [metric,setMetric] = useState<PediatricMetric>('weightKg');
  const selectedSection = sections.includes(section) ? section : 'Ringkasan';
  const current = currentPediatricVisit(data);
  if (!current) return <p role="alert" className="fm-ob-wait">Kunjungan anak tidak tersedia.</p>;
  const vital = current.vitalSigns[0];
  const time = observationTime(vital);
  const definition = pediatricMetrics.find(item => item.key === metric) ?? pediatricMetrics[0];
  const points = pediatricSeries(data, definition.key);
  const scale = pediatricScaleMax(points);
  const hasDated = points.some(point => point.at && point.value !== null);
  const assessment = current.e02ClnPediatricAssessmentEncounterId;
  return <section aria-label="Workspace spesialis anak" className="fm-ob fm-pediatric" data-section={selectedSection}>
    <header className="fm-ob-dashboard">
      <div className="flex flex-wrap items-center gap-2"><h2>Kesehatan anak</h2>
        <span className="text-muted-foreground">Status RME: {labels[current.status] ?? current.status}</span></div>
      <dl className="fm-ob-metrics" aria-label="Antropometri kunjungan aktif">
        {pediatricMetrics.map(item => <Field key={item.key} label={item.label} value={measurement(vital?.[item.key], item.unit)}/>)}
        <Field label="Waktu pengukuran / pencatatan" value={time.at ? date(time.at) + ' · ' + time.source : null}/>
        <Field label="Tanggal kunjungan" value={date(current.registration.registrationDate,true)}/>
      </dl>
      <p className="fm-trend-note">TTV terakhir pada kunjungan ini; tidak ada klasifikasi pertumbuhan otomatis.</p>
    </header>
    <nav aria-label="Bagian spesialis anak" className="fm-ob-nav">
      {sections.map(item => <button type="button" key={item} aria-pressed={selectedSection === item} onClick={() => onSection(item)}>{item}</button>)}
    </nav>
    {selectedSection === 'Ringkasan' && <div className={card}>
      <h3>Asesmen anak tercatat</h3>
      {assessment ? <dl>{assessmentFields.map(([field,label]) => <Field key={field} label={label} value={assessment[field]}/>)}</dl>
        : <p>Belum ada asesmen anak dalam kunjungan ini.</p>}
      <p className="fm-trend-note">{current.status === 'SIGNED' || current.status === 'AMENDED' ? 'RME telah dikunci. Catatan dan pengukuran tersimpan hanya dapat dibaca; catatan tambahan melalui addendum sesuai hak akses.' : 'Asesmen terstruktur hanya baca. Catatan klinis dan TTV dapat dicatat melalui SOAP sesuai hak akses.'}</p>
    </div>}
    {selectedSection === 'Pertumbuhan' && <><PediatricWhoGrowth data={data}/><section aria-label="Tren antropometri aktual" className={card}>
      <h3>Tren antropometri aktual</h3>
      <p className="fm-trend-note">Observasi terakhir per kunjungan dalam cakupan dokter dan poli ini; bukan kurva referensi, Z-score atau penilaian klinis.</p>
      {data.truncated && <p role="status" className="text-amber-800">Riwayat dibatasi hingga 50 kunjungan terdahulu. Tren mungkin tidak lengkap.</p>}
      <label>Parameter antropometri<select value={metric} onChange={event => setMetric(event.target.value as PediatricMetric)}>
        {pediatricMetrics.map(item => <option key={item.key} value={item.key}>{item.label} ({item.unit})</option>)}
      </select></label>
      <h4>{definition.label} ({definition.unit})</h4>
      {hasDated && <p className="fm-trend-note">Skala batang 0–{recordedMeasurement(scale)} {definition.unit}. Urutan waktu, jarak waktu tidak berskala.</p>}
      <ol className="fm-trend-list" aria-label={'Observasi ' + definition.label}>
        {points.map(point => <li key={point.id} className="fm-trend-row"><div>
          <strong>{point.at ? date(point.at) : date(point.visitDate,true)}</strong>
          <small>{point.at ? point.source : 'Tanggal kunjungan · waktu ukur/pencatatan tidak tersedia'} · {labels[point.status] ?? point.status}</small>
          {point.method && <small>Metode tercatat: {point.method}</small>}
        </div><div className="fm-trend-value">
          {point.value === null ? <span className="fm-missing">— Tidak tercatat</span> : <strong>{recordedMeasurement(point.raw, definition.unit)}</strong>}
          {point.value !== null && point.at && <div className="fm-trend-track" aria-hidden="true"><span style={{width: (scale > 0 ? point.value/scale*100 : 0) + '%'}}/></div>}
        </div></li>)}
      </ol>
    </section></>}
    {selectedSection === 'Riwayat Anak' && <div className={card + ' fm-ob-history'}>
      <h3>Riwayat kunjungan anak</h3>
      <p className="fm-trend-note">Kunjungan ini dan kunjungan sebelumnya yang ditandatangani dalam cakupan dokter/poli yang sama.{data.truncated ? ' Riwayat dibatasi 50 kunjungan terdahulu.' : ''}</p>
      {data.visits.map(visit => {
        const v = visit.vitalSigns[0];
        const a = visit.e02ClnPediatricAssessmentEncounterId;
        return <details key={visit.id}><summary>{date(visit.registration.registrationDate,true)} · {visit.id === data.currentEncounterId ? 'Kunjungan ini' : 'Kunjungan sebelumnya'} · {labels[visit.status] ?? visit.status}</summary>
          <dl>{pediatricMetrics.map(item => <Field key={item.key} label={item.label} value={measurement(v?.[item.key],item.unit)}/>)}
            <Field label="Metode panjang / tinggi" value={v?.heightMeasurementMethod}/><Field label="Metode berat badan" value={v?.weightMeasurementMethod}/>
            {a && assessmentFields.map(([field,label]) => <Field key={field} label={label} value={a[field]}/>)}</dl>
          {!a && <p className="fm-trend-note">Asesmen anak tidak tercatat pada kunjungan ini.</p>}
        </details>;
      })}
    </div>}
  </section>;
}

const vitalMetrics = [
  { key: 'systolicBp', label: 'Sistolik', unit: 'mmHg' },
  { key: 'diastolicBp', label: 'Diastolik', unit: 'mmHg' },
  { key: 'heartRate', label: 'Nadi', unit: 'x/mnt' },
  { key: 'respiratory', label: 'Napas', unit: 'x/mnt' },
  { key: 'temperatureC', label: 'Suhu', unit: '°C' },
  { key: 'spo2', label: 'SpO2', unit: '%' },
] as const;

function RecordedFields({vital, metrics}: {vital: VitalSignItem | undefined; metrics: readonly {key: keyof VitalSignItem; label: string; unit: string}[]}) {
  return <dl className="fm-recorded-grid">{metrics.map(item =>
    <Field key={item.key} label={item.label} value={recordedMeasurement(vital?.[item.key], item.unit)}/>)}</dl>;
}

// Display the latest whole persisted observation, not a composite of older values.
export function PediatricRecordedVitals({vital}: {vital?: VitalSignItem}) {
  return <>
    <section className="fm-vitals fm-recorded-vitals" aria-label="Tanda vital tercatat">
      <strong>Tanda vital dan triase tercatat</strong>
      <p className="fm-trend-note">{vital ? 'Pencatatan terakhir · ' + date(vital.recordedAt) : 'Belum ada TTV tersimpan.'}</p>
      <RecordedFields vital={vital} metrics={vitalMetrics}/>
    </section>
    <section className="fm-anthropometry fm-recorded-vitals" aria-label="Antropometri tercatat">
      <strong>Antropometri tercatat</strong>
      <p className="fm-trend-note">Hanya baca · RME dikunci. — berarti tidak tercatat.</p>
      <RecordedFields vital={vital} metrics={pediatricMetrics}/>
    </section>
  </>;
}

export function PediatricVitalHistory({observations}: {observations: VitalSignItem[]}) {
  return <section aria-label="Riwayat TTV" className="fm-ped-vital-history">
    <h3>Riwayat TTV</h3>
    {!observations.length ? <p>Belum ada TTV tersimpan.</p> : observations.map(v =>
      <details key={v.id} open={observations.length === 1}>
        <summary>{date(v.recordedAt)} · Waktu pencatatan</summary>
        <RecordedFields vital={v} metrics={vitalMetrics}/>
        <h4>Antropometri</h4>
        <RecordedFields vital={v} metrics={pediatricMetrics}/>
      </details>)}
  </section>;
}
