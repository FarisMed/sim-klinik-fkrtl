'use client';

import React, { useState } from 'react';
import { maternalMetrics, fetalMetrics, maternalSeries, fetalSeries, recordedNumber, orderedFetuses, trendScaleMax, fetalScaleMax,
  type Pregnancy, type MaternalMetric, type FetalMetric, type TrendPoint } from '../lib/pregnancy-trends';

const visitLabels: Record<string, string> = {
  SIGNED: 'Ditandatangani', AMENDED: 'Diamendemen', IN_PROGRESS: 'Dalam pelayanan',
  DRAFT: 'Draf', FINAL: 'Final', CORRECTED: 'Koreksi final',
};
function formatDate(point: TrendPoint) {
  if (!point.at) return 'Waktu tidak tercatat';
  return new Date(point.at).toLocaleString('id-ID', {
    day: 'numeric', month: 'short', year: 'numeric',
    ...(point.dateOnly ? { timeZone: 'UTC' } : { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit' }),
  });
}

/** Ordered observations, not a clinical reference curve. No interpolation or inferred values. */
function TrendSeries({ points, label, unit, scaleMax }: { points: TrendPoint[]; label: string; unit: string; scaleMax?: number }) {
  const max = scaleMax ?? trendScaleMax(points);
  const hasDatedValues = points.some(point => point.at && recordedNumber(point.value) !== null);
  return <section className="fm-trend-series" aria-label={label + ' · tren tercatat'}>
    <h4>{label} ({unit})</h4>
    {!points.length ? <p className="fm-trend-empty">Belum ada pengukuran dalam cakupan ini.</p> : <>
      {hasDatedValues && <p className="fm-trend-note">Skala batang 0–{max} {unit}{scaleMax != null ? ' (semua janin pada episode ini)' : ''}. Urutan waktu, jarak waktu tidak berskala.</p>}
      <ol className="fm-trend-list" aria-label={'Observasi ' + label}>
        {points.map(point => {
          const value = recordedNumber(point.value);
          return <li key={point.id} className="fm-trend-row">
            <div><strong>{formatDate(point)}</strong>
              <small>{point.source} · {visitLabels[point.status] ?? (point.status || 'Status tidak tercatat')}</small>
              {point.gestationalAgeDays != null && <small>Usia saat ukur tercatat: {Math.floor(point.gestationalAgeDays / 7)} minggu {point.gestationalAgeDays % 7} hari</small>}
              {point.formula && <small>Formula/versi EFW: {point.formula}</small>}
            </div>
            <div className="fm-trend-value">
              {value !== null ? <strong>{point.value} {unit}</strong> : <span className="fm-missing">— <small className="fm-missing-label">Tidak tercatat</small></span>}
              {value !== null && point.at && <div className="fm-trend-track" aria-hidden="true">
                <span style={{ width: (max > 0 ? value / max * 100 : 0) + '%' }}/>
              </div>}
            </div>
          </li>;
        })}
      </ol>
    </>}
  </section>;
}

export function PregnancyTrends({ pregnancy }: { pregnancy: Pregnancy }) {
  const [maternal, setMaternal] = useState<MaternalMetric>('systolicBp');
  const [fetal, setFetal] = useState<FetalMetric>('efwGrams');
  const [fetusId, setFetusId] = useState(() => orderedFetuses(pregnancy.fetuses)[0]?.id ?? '');
  const mother = maternalMetrics.find(metric => metric.key === maternal)!;
  const baby = fetalMetrics.find(metric => metric.key === fetal)!;
  const selected = pregnancy.fetuses.find(fetus => fetus.id === fetusId);
  return <section className="fm-ob-card fm-pregnancy-trends rounded-xl border border-border bg-card p-4" aria-label="Tren kehamilan aktual">
    <h3>Tren kehamilan aktual</h3>
    <p className="fm-trend-note">Nilai tersimpan pada episode ini. TTV terakhir per kunjungan; bukan kurva referensi atau penilaian klinis.</p>
    {(pregnancy.truncated || pregnancy.reports.some(report => report.measurementsTruncated)) &&
      <p role="status" className="text-amber-800">Sebagian riwayat tidak ditampilkan; tren ini tidak lengkap.</p>}
    <div className="fm-trend-panels">
      <div className="fm-trend-panel">
        <h4>Ibu</h4>
        <label>Parameter ibu<select aria-label="Parameter tren ibu" value={maternal} onChange={event => setMaternal(event.target.value as MaternalMetric)}>
          {maternalMetrics.map(metric => <option key={metric.key} value={metric.key}>{metric.label} ({metric.unit})</option>)}
        </select></label>
        <TrendSeries points={maternalSeries(pregnancy, maternal)} label={mother.label} unit={mother.unit}/>
      </div>
      <div className="fm-trend-panel">
        <h4>Janin</h4>
        <label>Identitas janin<select aria-label="Janin untuk tren" value={fetusId} onChange={event => setFetusId(event.target.value)}>
          {!selected && <option value={fetusId}>Pilih janin yang tersedia</option>}
          {orderedFetuses(pregnancy.fetuses).map(fetus => <option key={fetus.id} value={fetus.id}>{'Janin ' + fetus.fetusNumber}{fetus.label ? ' · ' + fetus.label : ''}</option>)}
        </select></label>
        <label>Parameter janin<select aria-label="Parameter tren janin" value={fetal} onChange={event => setFetal(event.target.value as FetalMetric)}>
          {fetalMetrics.map(metric => <option key={metric.key} value={metric.key}>{metric.label} ({metric.unit})</option>)}
        </select></label>
        <p className="fm-trend-note">Biometri USG hanya dari laporan terverifikasi yang belum digantikan koreksi final.</p>
        {selected ? <TrendSeries points={fetalSeries(pregnancy, selected.id, fetal)} label={baby.label} unit={baby.unit} scaleMax={fetalScaleMax(pregnancy, fetal)}/> :
          <p>Pilih identitas janin untuk melihat pengukuran.</p>}
      </div>
    </div>
  </section>;
}

/** No current-patient data, no document persistence, no upload or print action. */
export function UltrasoundPreviewDemo() {
  return <details className="fm-ob-card rounded-xl border border-border bg-card p-4 fm-usg-demo">
    <summary className="cursor-pointer font-medium">Pratinjau laporan dan galeri USG (simulasi)</summary>
    <p><strong>DEMO · Data sintetis, bukan dokumen pasien.</strong> Penyimpanan gambar dan cetak resmi belum tersedia.</p>
    <div className="fm-trend-panels">
      <section className="fm-trend-panel" aria-label="Contoh laporan sintetis">
        <h4>Contoh format laporan</h4>
        <dl><dt>Identitas</dt><dd>DEMO-001</dd><dt>Status</dt><dd>Simulasi — tidak disahkan</dd>
          <dt>Temuan dan biometri</dt><dd>Belum diisi (contoh format)</dd><dt>Kesimpulan</dt><dd>Contoh format, tanpa interpretasi klinis</dd></dl>
      </section>
      <section className="fm-trend-panel" aria-label="Contoh galeri sintetis">
        <h4>Contoh format galeri</h4>
        <div className="fm-demo-gallery">
          {['Slot citra 1', 'Slot citra 2'].map(slot => <div key={slot}><strong>{slot}</strong><span>Placeholder · tidak memuat citra USG</span></div>)}
        </div>
      </section>
    </div>
  </details>;
}
