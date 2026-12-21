'use client';

import { type FormEvent, type KeyboardEvent, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { ClinicBarcodeInput, PrintDocumentButton } from './clinic-print-controls';
import { PatientProfileForm } from './patient-profile-form';
import { PatientRelations } from './patient-relations';
import { printPatientIdentity } from '../lib/clinic-print-documents';
import { fetchPatient, searchPatients, type PatientDetail, type PatientItem } from '../lib/pat-api';
import './patient-panel.css';

type Tab = 'overview' | 'identity' | 'contact' | 'coverage' | 'person' | 'clinical' | 'visits';
const tabLabels: Record<Tab, string> = {
  overview: 'Ringkasan', identity: 'Identitas dan Demografi', contact: 'Kontak dan Alamat',
  coverage: 'Penjamin', person: 'Penanggung Jawab', clinical: 'Klinis dan Status', visits: 'Riwayat Kunjungan',
};
const genderLabels: Record<string, string> = { FEMALE: 'Perempuan', MALE: 'Laki-laki', UNKNOWN: 'Tidak diketahui', UNDETERMINED: 'Belum dapat ditentukan' };
const bloodLabel = (value?: string | null) => value === 'UNKNOWN' ? 'Tidak diketahui' : value || '—';
const rhesusLabel = (value?: string | null) => value === 'POSITIVE' ? 'Positif' : value === 'NEGATIVE' ? 'Negatif' : value === 'UNKNOWN' ? 'Tidak diketahui' : value || '—';
const identityLabels: Record<string, string> = { NIK: 'NIK', BPJS_CARD: 'Nomor kartu BPJS', SATUSEHAT_IHS: 'ID IHS SATUSEHAT', PASSPORT: 'Paspor', INSURANCE: 'Asuransi', OTHER: 'Identitas lain' };
const maritalLabels: Record<string, string> = { SINGLE: 'Belum menikah', MARRIED: 'Menikah', DIVORCED: 'Cerai hidup', WIDOWED: 'Cerai mati', UNKNOWN: 'Tidak diketahui' };
function formatDate(value?: string | null) {
  if (!value) return 'Belum diketahui';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Belum diketahui' : date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
}
function age(value?: string | null) {
  if (!value || !/^\d{4}-\d{2}-\d{2}/.test(value)) return '';
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta' }).format(new Date());
  const years = Number(today.slice(0, 4)) - Number(value.slice(0, 4)) - (today.slice(5) < value.slice(5, 10) ? 1 : 0);
  return years >= 0 && !Number.isNaN(years) ? years + ' tahun' : '';
}
function patientStatus(patient: PatientItem | PatientDetail) {
  return (patient as PatientDetail).patientStatus === 'DECEASED' ? 'Meninggal' : patient.isActive ? 'Aktif' : 'Nonaktif';
}
function StatusBadge({ patient }: { patient: PatientItem | PatientDetail }) {
  return <span className={'patient-badge' + (patientStatus(patient) === 'Aktif' ? '' : ' patient-badge-neutral')}>{patientStatus(patient)}</span>;
}
function Avatar({ name }: { name: string }) {
  return <span className="patient-avatar" aria-hidden="true">{name.trim().split(/\s+/).slice(0, 2).map(word => word[0]?.toUpperCase()).join('')}</span>;
}
function Values({ items }: { items: Array<[string, ReactNode]> }) {
  return <dl className="patient-values">{items.map(([label, value], index) => <div key={label + ':' + index}><dt>{label}</dt><dd>{value === null || value === undefined || value === '' ? '—' : value}</dd></div>)}</dl>;
}
function Card({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return <section className="patient-card"><div className="patient-card-head"><h3>{title}</h3>{action}</div><div className="patient-card-body">{children}</div></section>;
}
function mask(value?: string | null) {
  return value ? '•••• ' + value.slice(-4) : '—';
}

export function PatientPanel(props: { token: string; roleCode: string }) {
  return <PatientWorkspace key={props.token + ':' + props.roleCode} {...props} />;
}

function PatientWorkspace({ token, roleCode }: { token: string; roleCode: string }) {
  const canManage = roleCode === 'ADMIN' || roleCode === 'REGISTRATION';
  const canSeeBlood = canManage || roleCode === 'DOCTOR' || roleCode === 'NURSE';
  const canSeeAllergies = canSeeBlood || roleCode === 'PHARMACY';
  const tabs: Tab[] = canManage ? ['overview', 'identity', 'contact', 'coverage', 'person', 'clinical', 'visits'] : canSeeAllergies ? ['overview', 'clinical', 'visits'] : ['overview', 'visits'];
  const [patients, setPatients] = useState<PatientItem[]>([]);
  const [query, setQuery] = useState('');
  const [submittedQuery, setSubmittedQuery] = useState('');
  const [filter, setFilter] = useState('ALL');
  const [detail, setDetail] = useState<PatientDetail>();
  const [tab, setTab] = useState<Tab>('overview');
  const [loading, setLoading] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [listError, setListError] = useState('');
  const [detailError, setDetailError] = useState('');
  const [notice, setNotice] = useState('');
  const [editor, setEditor] = useState<{ patient?: PatientDetail }>();
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [relationSaving, setRelationSaving] = useState(false);
  const listRequest = useRef(0);
  const detailRequest = useRef(0);
  const mounted = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const opened = Boolean(editor);

  const loadPatients = useCallback(async (value = '') => {
    const request = ++listRequest.current;
    setLoading(true); setListError('');
    try {
      const rows = await searchPatients(token, value);
      if (mounted.current && request === listRequest.current) setPatients(rows);
    } catch (error) {
      if (mounted.current && request === listRequest.current) {
        setPatients([]); setListError(error instanceof Error ? error.message : 'Gagal memuat pasien.');
      }
    } finally {
      if (mounted.current && request === listRequest.current) setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    mounted.current = true;
    setDetail(undefined);
    setEditor(undefined);
    setPatients([]);
    setQuery(''); setSubmittedQuery(''); setFilter('ALL');
    setNotice(''); setDetailError('');
    void loadPatients();
    return () => { mounted.current = false; listRequest.current += 1; detailRequest.current += 1; };
  }, [loadPatients, roleCode]);

  useEffect(() => {
    if (opened && dialog.current && !dialog.current.open) dialog.current.showModal();
    if (!opened && dialog.current?.open) dialog.current.close();
  }, [opened]);
  const detailId = detail?.id;
  useEffect(() => { if (detailId && !opened) heading.current?.focus(); }, [detailId, opened]);

  async function openPatient(id: string, refresh = false) {
    const request = ++detailRequest.current;
    setLoadingDetail(true); setDetailError('');
    if (!refresh) { setDetail(undefined); setTab('overview'); setNotice(''); }
    try {
      const patient = await fetchPatient(token, id);
      if (patient.id !== id) throw new Error('Identitas pasien tidak sesuai.');
      if (mounted.current && request === detailRequest.current) setDetail(patient);
    } catch (error) {
      if (mounted.current && request === detailRequest.current) {
        setDetail(undefined); setDetailError(error instanceof Error ? error.message : 'Gagal memuat detail pasien.');
      }
    } finally {
      if (mounted.current && request === detailRequest.current) setLoadingDetail(false);
    }
  }
  function closePatient() {
    detailRequest.current += 1;
    setDetail(undefined); setLoadingDetail(false); setNotice(''); setDetailError(''); setTab('overview');
    requestAnimationFrame(() => heading.current?.focus());
  }
  function startEditor(button: HTMLButtonElement, patient?: PatientDetail) {
    trigger.current = button;
    setNotice(''); setDirty(false); setEditor({ patient });
  }
  function closeEditor() {
    if (saving) return;
    if (dirty && !window.confirm('Perubahan belum disimpan. Batalkan perubahan?')) return;
    setDirty(false); setEditor(undefined);
  }
  async function saved(id: string, mrn: string) {
    await openPatient(id, detail?.id === id);
    if (!mounted.current) return;
    setNotice('Data pasien ' + mrn + ' tersimpan.');
    setDirty(false); setEditor(undefined);
    await loadPatients(submittedQuery);
  }
  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmittedQuery(query.trim()); setDetailError(''); setNotice('');
    void loadPatients(query.trim());
  }
  function tabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const next = event.key === 'ArrowRight' ? (index + 1) % tabs.length : event.key === 'ArrowLeft' ? (index + tabs.length - 1) % tabs.length : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : -1;
    if (next < 0 || relationSaving) return;
    event.preventDefault(); setTab(tabs[next]);
    document.getElementById('pat-tab-' + tabs[next])?.focus();
  }
  const visibleRows = patients.filter(p => filter === 'ALL' || p.isActive === (filter === 'ACTIVE'));
  const payer = canManage ? detail?.coverages?.find(p => p.isDefault && p.isActive) : undefined;
  const contact = canManage ? detail?.relatedPersons?.find(p => p.isEmergencyContact && p.isActive !== false) : undefined;
  const nik = canManage ? detail?.identities.find(i => i.identityType === 'NIK')?.identityNumber : undefined;
  const viewTab = (target: Tab) => <button type="button" className="patient-text-button" onClick={() => setTab(target)}>Lihat detail</button>;

  return <section className="patient-panel" aria-labelledby="master-patient-heading">
    {notice && <p role="status" className="patient-notice">{notice}</p>}
    {detailError && <p role="alert" className="patient-error">{detailError}</p>}
    {!detail ? <>
      <div className="patient-section-heading">
        <div><h2 id="master-patient-heading" ref={heading} tabIndex={-1}>Master Pasien</h2><p>Temukan dan kelola profil pasien dalam satu ruang kerja.</p></div>
        {canManage && <button type="button" className="patient-primary" disabled={loadingDetail || saving} onClick={event => startEditor(event.currentTarget)}>+ Tambah pasien</button>}
      </div>
      <section className="patient-card">
        <div className="patient-card-head"><h3>Daftar Pasien</h3><span className="patient-muted">{patients.length} hasil pencarian</span></div>
        <div className="patient-card-body">
          <form onSubmit={handleSearch} className="patient-search">
            <label className="patient-field"><span>Cari pasien</span><input type="search" placeholder={canManage ? 'Cari No. RM, NIK, No. BPJS, nama, atau No. HP...' : 'Cari No. RM atau nama...'} value={query} onChange={event => setQuery(event.target.value)} /></label>
            <button type="submit" className="patient-primary" disabled={loading || loadingDetail}>{loading ? 'Mencari…' : 'Cari'}</button>
            <label className="patient-field patient-filter"><span>Status pasien</span><select value={filter} onChange={event => setFilter(event.target.value)}><option value="ALL">Semua status</option><option value="ACTIVE">Aktif</option><option value="INACTIVE">Nonaktif</option></select></label>
          </form>
          {canManage && <details className="patient-scanner"><summary>Pindai stiker identitas pasien</summary><ClinicBarcodeInput label="Kode stiker pasien" types={['patient']} onLookup={({ id }) => openPatient(id)} disabled={loading || loadingDetail} /></details>}
          {listError && <div className="patient-error" role="alert">{listError} <button type="button" onClick={() => void loadPatients(submittedQuery)}>Coba lagi</button></div>}
          {loadingDetail && <p role="status">Memuat profil pasien…</p>}
          <div className="patient-table-scroll" tabIndex={0} role="region" aria-label="Tabel daftar pasien">
            <table className="patient-table"><thead><tr><th scope="col">Nama pasien</th><th scope="col">No. RM</th><th scope="col">Jenis kelamin</th><th scope="col">Tanggal lahir</th><th scope="col">Status</th><th scope="col">Aksi</th></tr></thead>
              <tbody>{(loading || !visibleRows.length) ? <tr><td colSpan={6} className="patient-empty">{loading ? 'Memuat data pasien…' : listError ? 'Daftar tidak dapat dimuat.' : 'Tidak ada pasien yang sesuai.'}</td></tr> : visibleRows.map(patient => <tr key={patient.id}>
                <td><div className="patient-name"><Avatar name={patient.fullName} /><strong>{patient.fullName}</strong></div></td>
                <td><span className="patient-mrn">{patient.mrn}</span></td><td>{genderLabels[patient.gender] ?? 'Tidak diketahui'}</td><td>{formatDate(patient.birthDate)}</td><td><StatusBadge patient={patient} /></td>
                <td><div className="patient-actions"><button type="button" disabled={loadingDetail} onClick={() => void openPatient(patient.id)} aria-label={'Buka detail pasien ' + patient.fullName}>Buka profil</button>{canManage && patient.isActive && <PrintDocumentButton label="Cetak stiker pasien" makeDocument={() => printPatientIdentity(patient)} />}</div></td>
              </tr>)}</tbody></table>
          </div>
          <p className="patient-results" role="status"> {loading ? 'Memuat daftar…' : 'Menampilkan ' + visibleRows.length + ' dari ' + patients.length + ' hasil.'} Maksimal 30 hasil per pencarian; filter status berlaku pada hasil ini.</p>
        </div>
      </section>
    </> : <>
      <header className="patient-profile-nav"><button type="button" className="patient-text-button" disabled={relationSaving} onClick={closePatient}>← Kembali ke daftar pasien</button>
        {canManage && <div className="patient-actions">{detail.isActive && <PrintDocumentButton label="Cetak stiker pasien" makeDocument={() => printPatientIdentity(detail)} disabled={loadingDetail || relationSaving} />}<button type="button" className="patient-primary" disabled={loadingDetail || relationSaving} onClick={event => startEditor(event.currentTarget, detail)}>Ubah profil pasien</button></div>}
      </header>
      <div className="patient-context">
        <div className="patient-banner">
          <div className="patient-banner-name"><Avatar name={detail.fullName} /><div><div className="patient-actions"><span className="patient-mrn">{detail.mrn}</span><StatusBadge patient={detail} />{detail.isDummy && <span className="patient-badge patient-badge-neutral">Data uji</span>}</div><h2 tabIndex={-1} ref={heading} id="master-patient-heading">{detail.fullName}</h2><p>{genderLabels[detail.gender] ?? 'Tidak diketahui'} · {formatDate(detail.birthDate)}{age(detail.birthDate) && ' · ' + age(detail.birthDate)}</p></div></div>
          {canSeeBlood && <div className="patient-context-stat"><span>Golongan darah</span><strong>{bloodLabel(detail.bloodType)} · {rhesusLabel(detail.rhesus)}</strong></div>}
          {canManage && <div className="patient-context-stat"><span>Penjamin utama</span><strong>{payer?.payer.name || 'Belum ditetapkan'}</strong></div>}
        </div>
        {canSeeAllergies && <div className={'patient-allergy' + (detail.allergiesNote ? ' patient-allergy-warning' : '')}><strong>Catatan alergi:</strong> {detail.allergiesNote || 'Belum ada catatan alergi.'}</div>}
        <div className="patient-tabs" role="tablist" aria-label="Bagian profil pasien">{tabs.map((item, index) => <button type="button" key={item} role="tab" id={'pat-tab-' + item} aria-selected={tab === item} aria-controls="pat-tab-content" tabIndex={tab === item ? 0 : -1} disabled={relationSaving} onKeyDown={event => tabKey(event, index)} onClick={() => setTab(item)}>{tabLabels[item]}</button>)}</div>
      </div>
      {loadingDetail && <p role="status">Memuat ulang profil…</p>}
      <div id="pat-tab-content" role="tabpanel" aria-labelledby={'pat-tab-' + tab} tabIndex={0} className="patient-profile-content">
        {tab === 'overview' && <div className="patient-summary-grid">
          <Card title="Identitas Pasien" action={canManage ? viewTab('identity') : undefined}><Values items={[[ 'Nama lengkap', detail.fullName ], ['No. RM', detail.mrn], ['Jenis kelamin', genderLabels[detail.gender]], ['Tanggal lahir', formatDate(detail.birthDate)], ...(canManage ? [['NIK', mask(nik)], ['Nama alias', detail.aliasName]] as Array<[string, ReactNode]> : [])]} /></Card>
          {canManage && <><Card title="Kontak dan Alamat" action={viewTab('contact')}><Values items={[[ 'Telepon', detail.phone ], ['Surel', detail.email], ['Alamat', detail.addressLine], ['Alamat domisili', detail.domicileAddress]]} /></Card>
            <Card title="Penjamin" action={viewTab('coverage')}><Values items={[[ 'Penjamin utama', payer?.payer.name ?? 'Belum ditetapkan' ], ['Nomor peserta', mask(payer?.memberNumber)], ['Kepesertaan tercatat', detail.coverages?.length ?? 0]]} /></Card>
            <Card title="Kontak Darurat" action={viewTab('person')}><Values items={[[ 'Nama', contact?.fullName ], ['Telepon', contact?.phone]]} />{!contact && <p className="patient-muted">Belum ada kontak darurat aktif yang tercatat.</p>}</Card></>}
          {canSeeAllergies && <Card title="Informasi Klinis" action={viewTab('clinical')}><Values items={[[ 'Catatan alergi', detail.allergiesNote || 'Belum ada catatan' ], ...(canSeeBlood ? [['Golongan darah', bloodLabel(detail.bloodType)], ['Rhesus', rhesusLabel(detail.rhesus)]] as Array<[string, ReactNode]> : []), ['Status pasien', patientStatus(detail)]]} /></Card>}
        </div>}
        {canManage && tab === 'identity' && <div className="patient-summary-grid"><Card title="Identitas dan Demografi"><Values items={[[ 'Nama lengkap', detail.fullName ], ['Nama alias', detail.aliasName], ['Jenis kelamin', genderLabels[detail.gender]], ['Tempat lahir', detail.birthPlace], ['Tanggal lahir', formatDate(detail.birthDate)], ['Status perkawinan', detail.maritalStatus && (maritalLabels[detail.maritalStatus] ?? detail.maritalStatus)], ['Agama', detail.religion], ['Pendidikan', detail.educationLevel], ['Kode pekerjaan', detail.occupationId], ['Suku', detail.ethnicity], ['Kode bahasa', detail.languageCode], ['Kewarganegaraan', detail.citizenship], ['Kode negara', detail.countryCode]]} /></Card>
          <Card title="Dokumen Identitas"><Values items={[[ 'Nomor KK', detail.familyCardNumber ], ['NIK ibu', detail.motherNik], ['ID IHS SATUSEHAT', detail.ihsPatientId], ...detail.identities.map(i => [identityLabels[i.identityType] ?? 'Identitas lain', i.identityNumber] as [string, ReactNode])]} /></Card></div>}
        {canManage && tab === 'contact' && <Card title="Kontak dan Alamat"><Values items={[[ 'Telepon', detail.phone ], ['Surel', detail.email], ['Alamat', detail.addressLine], ['Alamat domisili', detail.domicileAddress], ['RT', detail.rt], ['RW', detail.rw], ['Kode provinsi', detail.provinceCode], ['Kode kabupaten/kota', detail.regencyCode], ['Kode kecamatan', detail.districtCode], ['Kode desa/kelurahan', detail.villageCode], ['Kode pos', detail.postalCode], ['Kota (data lama)', detail.city]]} /></Card>}
        {canManage && (tab === 'coverage' || tab === 'person') && <PatientRelations key={detail.id + ':' + tab} section={tab} token={token} patient={detail} reload={() => openPatient(detail.id, true)} onSavingChange={setRelationSaving} />}
        {canSeeAllergies && tab === 'clinical' && <Card title="Klinis dan Status"><Values items={[[ 'Catatan alergi', detail.allergiesNote || 'Belum ada catatan' ], ...(canSeeBlood ? [['Golongan darah', bloodLabel(detail.bloodType)], ['Rhesus', rhesusLabel(detail.rhesus)]] as Array<[string, ReactNode]> : []), ['Status pasien', patientStatus(detail)], ...(canManage ? [['Identitas sementara', detail.isUnidentified ? 'Ya' : 'Tidak'], ['Tanggal meninggal', detail.deceasedAt ? formatDate(detail.deceasedAt) : '—'], ['Alasan penonaktifan', detail.deactivatedReason]] as Array<[string, ReactNode]> : [])]} /></Card>}
        {tab === 'visits' && <Card title="Riwayat Kunjungan"><p className="patient-muted">Riwayat kunjungan belum terintegrasi ke profil ini. Data kunjungan tetap tersedia melalui modul pendaftaran dan rekam medis sesuai hak akses.</p></Card>}
      </div>
    </>}
    {canManage && <dialog className="patient-dialog" ref={dialog} aria-labelledby="patient-editor-title" onChange={() => setDirty(true)} onCancel={event => { event.preventDefault(); closeEditor(); }} onClose={() => {
      if (trigger.current?.isConnected) trigger.current.focus(); else heading.current?.focus();
    }}>
      {editor && <><div className="patient-dialog-header"><h2 id="patient-editor-title">{editor.patient ? 'Ubah Profil Pasien' : 'Tambah Pasien Baru'}</h2><button type="button" disabled={saving} aria-label="Tutup formulir" onClick={closeEditor}>×</button></div>
        <div className="patient-dialog-content"><PatientProfileForm key={editor.patient?.id ?? 'new'} token={token} patient={editor.patient} onSaved={saved} onCancel={closeEditor} onSavingChange={setSaving} /></div></>}
    </dialog>}
  </section>;
}
