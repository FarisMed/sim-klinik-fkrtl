'use client';

import React, { useEffect, useRef, useState } from 'react';
import { masterRequest, type PrintProfile } from '../lib/master-api';
import { createPortal } from 'react-dom';
import { fetchSpecialtyContext, ultrasoundResource, type PregnancyData, type ReportPreview,
  type UltrasoundImage, type UltrasoundReport, type UltrasoundScope } from '../lib/cln-api';
import { orderedFetuses, reportStatusLabel } from '../lib/pregnancy-trends';

type Props = { scope: UltrasoundScope; pregnancy: PregnancyData; report: UltrasoundReport };
type Change = (image: UltrasoundImage, remove: boolean) => Promise<void>;
const date = (value?: string | null) => value ? new Date(value).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) + ' WIB' : '—';
const types = ['2D', '3D', '4D', 'DOPPLER', 'OTHER'];
function fetusName(data: PregnancyData, id: string | null) {
  if (!id) return 'Temuan umum';
  const fetus = data.fetuses.find(f => f.id === id);
  return fetus ? fetus.label || 'Janin ' + fetus.fetusNumber : 'Identitas janin di luar cakupan';
}
function groups({ pregnancy, report }: Props) {
  const ids = new Set(report.measurements.map(m => m.fetusId));
  return ['', ...orderedFetuses(pregnancy.fetuses).filter(f => ids.has(f.id)).map(f => f.id),
    ...Array.from(ids).filter(id => !pregnancy.fetuses.some(f => f.id === id))];
}

function Modal({ close, children }: { close: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return createPortal(<dialog ref={ref} className="fm-usg-modal" onCancel={close}>
    <header><button type="button" onClick={close}>Tutup</button></header>{children}
  </dialog>, document.body);
}

function ImageCard({ item, scope, report, change, disabled }: {
  item: UltrasoundImage; scope: UltrasoundScope; report: UltrasoundReport; change?: Change; disabled: boolean;
}) {
  const [src, setSrc] = useState('');
  const [failed, setFailed] = useState(false);
  const [large, setLarge] = useState(false);
  const [edit, setEdit] = useState(item);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const reportId = report.diagnosticReport.id;
  useEffect(() => {
    let active = true;
    let url = '';
    setSrc('');
    setFailed(false);
    setLarge(false);
    ultrasoundResource(scope, reportId, item.id).then(response => response.blob()).then(blob => {
      if (active) setSrc(url = URL.createObjectURL(blob));
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; if (url) URL.revokeObjectURL(url); };
  }, [scope.token, scope.patientId, scope.registrationId, reportId, item.id]);
  async function submit(remove: boolean) {
    if (disabled || !change || pending || (remove && !window.confirm('Keluarkan citra ini dari draft?'))) return;
    setPending(true);
    setError('');
    try { await change(edit, remove); }
    catch (err) { setError(err instanceof Error ? err.message : 'Gagal menyimpan citra.'); }
    finally { setPending(false); }
  }
  return <article>
    {src ? <button type="button" className="fm-usg-thumb" onClick={() => setLarge(true)}>
      <img src={src} alt={item.caption || 'Perbesar citra USG ' + item.sortOrder}/>
    </button> : <p role="status">{failed ? 'Citra tidak dapat dimuat.' : 'Memuat citra…'}</p>}
    {large && <Modal close={() => setLarge(false)}><img src={src} alt={item.caption || 'Citra USG'}/><p>{item.caption}</p></Modal>}
    {!change ? <p>{item.sortOrder} · {item.examType} · {item.caption || 'Tanpa keterangan'} {item.includeInPrint && ' · Dicetak'}</p>
      : <fieldset disabled={disabled || pending}>
        <label>Keterangan<input maxLength={300} value={edit.caption} onChange={e => setEdit({ ...edit, caption: e.target.value })}/></label>
        <label>Jenis<select value={edit.examType} onChange={e => setEdit({ ...edit, examType: e.target.value })}>{types.map(t => <option key={t}>{t}</option>)}</select></label>
        <label>Urutan<input type="number" min="1" max="9999" value={edit.sortOrder || ''} onChange={e => setEdit({ ...edit, sortOrder: Number(e.target.value) })}/></label>
        <label><input type="checkbox" checked={edit.includeInPrint} onChange={e => setEdit({ ...edit, includeInPrint: e.target.checked })}/> Sertakan dalam cetak</label>
        <button type="button" disabled={JSON.stringify(edit) === JSON.stringify(item) || !Number.isInteger(edit.sortOrder) || edit.sortOrder < 1 || edit.sortOrder > 9999}
          onClick={() => void submit(false)}>Simpan citra</button>
        <button type="button" className="fm-usg-remove" onClick={() => void submit(true)}>Hapus dari draft</button>
        <p role={error ? "alert" : "status"}>{error || (pending ? "Menyimpan..." : JSON.stringify(edit) !== JSON.stringify(item) ? "Perubahan belum disimpan" : "Tersimpan")}</p>
      </fieldset>}
  </article>;
}

export function UltrasoundGallery(props: Props & { disabled?: boolean; authorizationPending?: boolean; change?: Change;
  upload?: (files: File[], examType: string, fetusId: string) => Promise<void> }) {
  const { scope, pregnancy, report, change, upload, disabled = false, authorizationPending = false } = props;
  const [filter, setFilter] = useState('all');
  const [target, setTarget] = useState('');
  const [type, setType] = useState(/4D/i.test(report.examType) ? '4D' : '2D');
  const [modal, setModal] = useState(false);
  const [error, setError] = useState('');
  const binding = [scope.token, scope.patientId, scope.registrationId, report.diagnosticReport.encounterId,
    report.diagnosticReport.id].join('|');
  const [pending, setPending] = useState<{ binding: string; files: File[]; fetusId: string; examType: string }>();
  const sending = useRef(false);
  const currentBinding = useRef(binding);
  currentBinding.current = binding;
  useEffect(() => {
    if (!pending) return;
    if (pending.binding !== binding || !upload) {
      setPending(undefined);
      setError('Pilihan citra dibatalkan karena konteks atau izin berubah.');
      return;
    }
    if (authorizationPending || disabled || sending.current) return;
    sending.current = true;
    setPending(undefined);
    Promise.resolve(upload(pending.files, pending.examType, pending.fetusId))
      .catch(() => { if (currentBinding.current === binding) setError('Unggah citra gagal. Tinjau status laporan sebelum mencoba lagi.'); })
      .finally(() => { sending.current = false; });
  }, [pending, binding, upload, authorizationPending, disabled]);
  useEffect(() => () => { currentBinding.current = ''; }, []);
  const images = report.images ?? [];
  const ids = groups(props);
  const fourD = type === '4D' || /4D/i.test(report.examType) || images.some(i => i.examType === '4D');
  function send(files: FileList | null, id: string, kind: string) {
    if (!files?.length) return;
    const captured = Array.from(files);
    if (!upload || disabled || sending.current || pending) { setError('Unggah belum tersedia. Pilih ulang citra setelah proses selesai.'); return; }
    setError('');
    const batch = captured;
    if (batch.length + images.length > pregnancy.imageLimit) return setError('Jumlah citra melebihi batas laporan.');
    if (batch.some(file => !['image/png', 'image/jpeg'].includes(file.type) || !file.size || file.size > pregnancy.imageBytes))
      return setError('Gunakan JPEG atau PNG sesuai batas ukuran.');
    setPending({ binding, files: batch, examType: kind, fetusId: id });
  }
  return <section className="fm-usg-gallery" aria-label="Galeri USG">
    <div className="fm-usg-tools">
      <h4>Galeri USG · {images.length} citra</h4>
      <button type="button" disabled={disabled} onClick={() => setModal(true)}>Pratinjau laporan tersimpan</button>
    </div>
    <div className="fm-usg-filters" role="group" aria-label="Filter citra">
      {['all', ...ids].map(id => <button type="button" key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>
        {id === 'all' ? 'Semua' : fetusName(pregnancy,id)} <span>{id === 'all' ? images.length : images.filter(i => (i.fetusId ?? '') === id).length}</span>
      </button>)}
    </div>
    {upload && <fieldset disabled={disabled}>
      <div className="fm-usg-tools">
        <label>Tujuan unggah<select value={target} onChange={e => setTarget(e.target.value)}>
          {ids.map(id => <option key={id} value={id}>{fetusName(pregnancy,id)}</option>)}
        </select></label>
        <label>Pemeriksaan<select value={type} onChange={e => setType(e.target.value)}>{types.map(t => <option key={t}>{t}</option>)}</select></label>
      </div>
      <label className="fm-usg-drop" onDragOver={e => e.preventDefault()} onDrop={e => {
        e.preventDefault(); send(e.dataTransfer.files, target, type);
      }}>Pilih atau jatuhkan citra untuk {fetusName(pregnancy,target)} · JPEG/PNG hingga {pregnancy.imageBytes / 1048576} MB · {images.length}/{pregnancy.imageLimit}
        <input type="file" aria-label="Unggah Citra" multiple accept="image/png,image/jpeg" onChange={e => { send(e.target.files, target, type); e.target.value = ''; }}/>
      </label>
      {error && <p role="alert">{error}</p>}
    </fieldset>}
    {pending && <p role="status">Pilihan {pending.files.length} citra disimpan sementara. Menunggu konfirmasi akses.</p>}
    {!images.length && <p>Belum ada citra pada laporan ini.</p>}
    {ids.map(id => {
      const items = images.filter(i => (i.fetusId ?? '') === id);
      const slots = id && upload ? Math.max(0, 2 - items.filter(i => i.examType === '4D').length) : 0;
      if ((filter !== 'all' && filter !== id) || (!id && !items.length && filter === 'all')) return null;
      return <section key={id}>
        <h5>{fetusName(pregnancy,id)} · {items.length} citra</h5>
        {!!slots && fourD && <p>Dokumentasi 4D disarankan dua citra per janin. Laporan tetap dapat disimpan.</p>}
        <div className="fm-usg-grid">
          {items.map(item => <ImageCard key={item.id} item={item} report={report} scope={scope} change={change} disabled={disabled}/>)}
          {id && upload && !slots && <label className="fm-usg-add">Unggah Citra ?<input type="file" aria-label="Unggah Citra" disabled={disabled} multiple accept="image/jpeg,image/png" onChange={e => { send(e.target.files,id,type); e.target.value = ''; }}/></label>}
          {Array.from({ length: slots }, (_, index) => <label className="fm-usg-drop" key={index}>Tambah 4D · {3 - slots + index}
            <input type="file" aria-label="Unggah Citra" disabled={disabled} multiple accept="image/jpeg,image/png"
              onChange={e => { send(e.target.files,id,'4D'); e.target.value = ''; }}/>
          </label>)}
        </div>
      </section>;
    })}
    {modal && <ReportModal {...props} close={() => setModal(false)}/>}
  </section>;
}

function ReportModal({ scope, pregnancy, report, close }: Props & { close: () => void }) {
  const [branding,setBranding] = useState<PrintProfile | null>();
  useEffect(() => {
    setBranding(undefined);
    const abort = new AbortController();
    masterRequest<PrintProfile | null>(scope.token,'/master/print-profile','GET',undefined,abort.signal)
      .then(value => { if (!abort.signal.aborted) setBranding(value); }).catch(() => { if (!abort.signal.aborted) setError('Profil cetak gagal dimuat.'); });
    return () => abort.abort();
  },[scope.token]);
  const [data,setData] = useState<ReportPreview>();
  const [urls,setUrls] = useState<Record<string,string>>({});
  const [error,setError] = useState('');
  const [printing,setPrinting] = useState(false);
  const id = report.diagnosticReport.id;
  useEffect(() => {
    let live = true;
    setData(undefined);
    setUrls({});
    setError('');
    const loaded: Record<string,string> = {};
    async function load() {
      const res = await ultrasoundResource(scope,id);
      const view: ReportPreview = await res.json();
      if (view.report.diagnosticReport.id !== id) throw new Error('Laporan berubah.');
      if (!live) return;
      setData(view);
      for (const item of view.report.images.filter(i => i.includeInPrint)) {
        if (!live) return;
        const blob = await (await ultrasoundResource(scope,id,item.id)).blob();
        if (!live) return;
        const img = new Image();
        loaded[item.id] = img.src = URL.createObjectURL(blob);
        await img.decode();
      }
      if (live) setUrls(loaded);
    }
    load().catch(err => { if (live) setError(err.message); });
    return () => { live = false; Object.values(loaded).forEach(url => URL.revokeObjectURL(url)); };
  }, [scope.token,scope.registrationId,scope.patientId,id]);
  const sheet = useRef<HTMLElement>(null);
  async function print() {
    setPrinting(true);
    try {
      const approved: ReportPreview = await (await ultrasoundResource(scope,id,undefined,true)).json();
      if (!approved.official || approved.report.diagnosticReport.id !== id || !sheet.current) throw new Error('Cetak tidak diizinkan.');
      setData(approved);
      await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      const paper = sheet.current;
      if (!paper) return;
      await Promise.all(Array.from(paper.querySelectorAll('img'), image => image.decode()));
      await document.fonts.ready;
      if (sheet.current !== paper || paper.querySelectorAll('figure img').length !== approved.report.images.filter(i => i.includeInPrint).length)
        throw new Error('Citra laporan berubah. Buka kembali pratinjau.');
      paper.dataset.official = 'true';
      try { window.print(); } finally { delete paper.dataset.official; setPrinting(false); }
    } catch (err) { setError(err instanceof Error ? err.message : 'Cetak gagal.'); setPrinting(false); }
  }
  const r = data?.report;
  const d = r?.diagnosticReport;
  const patient = d?.encounter.registration.patient;
  useEffect(() => {
    if (!d) return;
    const root = document.documentElement;
    const reference = ['RM', patient?.mrn, '\u00b7', d.id].join(' ');
    root.style.setProperty('--usg-page-reference', JSON.stringify(reference));
    return () => { root.style.removeProperty('--usg-page-reference'); };
  }, [d?.id, patient?.mrn]);
  const measurements = r ? groups({scope,pregnancy,report:r}).slice(1).flatMap(id => r.measurements.filter(m => m.fetusId === id)) : [];
  const selected = r?.images.filter(i => i.includeInPrint) ?? [];
  const ready = branding !== undefined && selected.every(i => urls[i.id]);
  const final = d && ['FINAL','CORRECTED'].includes(d.status) && d.verifiedAt && d.verifiedBy && !d.superseded && !r?.measurementsTruncated;
  return <Modal close={close}>
    {error && <p role="alert">{error}</p>}
    {!r || !d || !data ? !error && <p>Memuat laporan…</p> : <>
      {final && <button type="button" disabled={!ready || printing || !!error || !data.clinic?.name} onClick={() => void print()}>Cetak A4 / Simpan PDF</button>}
      {!ready && !error && <p role="status">Memuat citra pilihan…</p>}
      <article className="fm-usg-paper" ref={sheet}>
        {!final && <strong className="fm-usg-watermark">{d.superseded ? 'DIGANTIKAN' : 'DRAF'}</strong>}
        <div className="fm-usg-letterhead">
          {branding?.logo && /^data:image\/(png|jpeg);base64,/.test(branding.logo) && <img src={branding.logo} alt="Logo klinik"/>}
          <div><h2>{data.clinic?.name || 'Profil klinik belum tersedia'}</h2><p>{data.clinic?.address}</p></div>
        </div>
        <h3 className="fm-usg-title">LAPORAN PEMERIKSAAN USG<br/>OBSTETRI</h3><p className="fm-usg-report-status">{reportStatusLabel(d)}</p><div className="fm-usg-identity">
        <p>{patient?.fullName} · RM {patient?.mrn} · Lahir {patient?.birthDate?.slice(0,10) || '—'}</p>
        <p>Kunjungan {d.encounter.encounterNumber} · {date(r.examAt)} · {r.examType}</p>
        <p>Dokter {d.encounter.practitioner?.fullName} · SIP {d.encounter.practitioner?.sipNumber || '—'}</p>
        <p>Versi {d.id}{d.supersedesId && ' · Koreksi atas ' + d.supersedesId}</p>
        </div>
        {data.dating && <p>Dating disetujui · {data.dating.method} · {data.dating.referenceDate.slice(0,10)} · {data.dating.gestationalAgeDays ?? '—'} hari pada tanggal acuan · HPL {data.dating.estimatedDueDate?.slice(0,10)}</p>}
        <h4>Temuan umum</h4>
        <p>Indikasi {r.indication || '—'} · Pendekatan {r.approach || '—'} · Serviks (mm) {r.cervixLengthMm ?? '—'}</p>
        <p>Uterus {r.uterusFindings || '—'} · Adneksa {r.adnexaFindings || '—'}</p>
        <p>Jumlah janin {r.fetalCount ?? '—'} · Korionisitas {r.chorionicity || '—'} · Amnionisitas {r.amnionicity || '—'}</p>
        <h4>Biometri janin</h4>
        <table className="fm-usg-biometry"><thead><tr><th>Parameter</th><th>Satuan</th>{measurements.map(m => <th key={m.id}>{fetusName(pregnancy,m.fetusId)}</th>)}</tr></thead>
          <tbody>{([['bpdMm','BPD (mm)'],['hcMm','HC (mm)'],['acMm','AC (mm)'],['flMm','FL (mm)'],['crlMm','CRL (mm)'],['efwGrams','Estimasi berat (g)'],['gestationalAgeDays','Usia gestasi (hari)'],['heartRateBpm','DJJ (bpm)']] as const).map(([field,label]) =>
            <tr key={field}><th>{label.replace(/ \([^)]+\)/,'')}</th><td>{/\(([^)]+)\)/.exec(label)?.[1] ?? '\u2014'}</td>{measurements.map(m => <td key={m.id}>{m[field] ?? '\u2014'}</td>)}</tr>)}</tbody>
        </table>
        {measurements.map(m => <section key={m.id}><h4>Temuan {fetusName(pregnancy,m.fetusId)}</h4>
          <p>Presentasi {m.presentation || '\u2014'} · Plasenta {m.placentaLocation || '\u2014'} · Ketuban {m.amnioticFluidMethod || '\u2014'} {m.amnioticFluidCm ?? '\u2014'} cm</p>
          <p>Formula EFW {m.efwFormula || '\u2014'} · Versi {m.efwFormulaVersion || '\u2014'} · Diukur {date(m.measuredAt)}</p>
        </section>)}
        {r.measurementsTruncated && <p>Data biometrik melebihi cakupan pratinjau.</p>}
        <h4>Kesimpulan</h4><p>{d.conclusion || '—'}</p>
        {d.verifiedBy && <p>Verifikator {d.verifiedBy.fullName} · SIP {d.verifiedBy.sipNumber || '—'} · {date(d.verifiedAt)}</p>}
        {!!selected.length && <h4>DOKUMENTASI CITRA USG</h4>}
        {groups({scope,pregnancy,report:r}).map(group => {
          const items = selected.filter(i => (i.fetusId ?? '') === group).slice().sort((a,b) => a.sortOrder - b.sortOrder);
          return items.length ? <section className="fm-usg-documentation" key={group}><p className="fm-usg-doc-id">{patient?.fullName} · RM {patient?.mrn} · {d.id}</p><h4>{fetusName(pregnancy,group)}</h4>
            {items.map((item,index) => index % 2 === 0 && <div className="fm-usg-pair" key={item.id}>
              {items.slice(index,index+2).map(i => <figure key={i.id}>
                {urls[i.id] && <img src={urls[i.id]} alt={i.caption || i.examType}/>}
                <figcaption>{fetusName(pregnancy,group)} · {i.examType} · {i.caption}</figcaption>
              </figure>)}
            </div>)}
          </section> : null;
        })}
        <footer className="fm-usg-reference">RM {patient?.mrn} · Dokumen {d.id}{d.supersedesId && ' · Koreksi atas ' + d.supersedesId}</footer>
      </article>
    </>}
  </Modal>;
}

// Historical reports can contain hundreds of images across visits. Retrieve
// protected bytes only while the corresponding disclosure is expanded.
export function HistoryGallery(props: Props) {
  const anchor = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    const details = anchor.current?.closest('details');
    if (!details) return;
    const sync = () => setExpanded(details.open);
    sync();
    details.addEventListener('toggle', sync);
    return () => details.removeEventListener('toggle', sync);
  }, []);
  return <div ref={anchor}>{expanded && <UltrasoundGallery {...props}/>}</div>;
}

export function UltrasoundDocuments({ scope, encounterId, revision }: { scope: UltrasoundScope; encounterId: string; revision: string }) {
  const [data,setData] = useState<PregnancyData | null>();
  const [failed,setFailed] = useState(false);
  useEffect(() => {
    setData(undefined);
    setFailed(false);
    const controller = new AbortController();
    fetchSpecialtyContext(scope.token,scope.patientId,scope.registrationId,encounterId,revision,controller.signal)
      .then(result => { if (!controller.signal.aborted) setData(result.pregnancy); })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [scope.token,scope.patientId,scope.registrationId,encounterId,revision]);
  if (failed) return <p role="alert">Dokumen USG tidak dapat dimuat.</p>;
  if (data === undefined) return <p role="status">Memuat dokumen USG…</p>;
  if (!data?.reports.length) return <p>Belum ada laporan USG dalam cakupan akses.</p>;
  return <>{data.truncated && <p>Riwayat dibatasi sesuai cakupan kunjungan.</p>}{data.reports.map(r => <details key={r.id}><summary>{date(r.examAt)} · {reportStatusLabel(r.diagnosticReport)} · {r.diagnosticReport.id} · {r.images?.length ?? 0} citra</summary>
    <HistoryGallery scope={scope} pregnancy={data} report={r}/>
  </details>)}</>;
}
