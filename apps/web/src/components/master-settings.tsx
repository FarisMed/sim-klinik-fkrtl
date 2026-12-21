'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { clinicDateString } from '../lib/clinic-date';
import { masterRequest, type Directory, type Field, type MasterRow, type MasterSchema } from '../lib/master-api';
import { IntegrationReadiness } from './integration-readiness';
import { Button } from './ui/button';
import './master-settings.css';

const groups = [
  'Organisasi, SDM dan Hak Akses', 'Unit Layanan dan Fasilitas', 'Klinis dan Rekam Medis',
  'Farmasi, Alkes dan Inventori', 'Tarif, Penjamin dan Keuangan', 'Sistem dan Integrasi',
];
const nativeGroups = [
  [{ key: 'staff', label: 'SDM dan pegawai' }, { key: 'accounts', label: 'Akun dan peran' },
    { key: 'assignments', label: 'Penugasan unit' }, { key: 'audit', label: 'Jejak audit' }],
  [{ key: 'units', label: 'Instalasi, poli dan ruangan' }],
  [],
  [{ key: 'medicines', label: 'Obat, alkes dan BHP' }],
  [],
  [{ key: 'bridging', label: 'Status konfigurasi bridging' }],
];
const groupIcons = ['♙', '▤', '✚', '▣', 'Rp', '↔'];
const preferredEntries = [
  ['profile', 'staff', 'accounts', 'assignments', 'practice', 'audit'],
  ['units', 'rooms', 'beds', 'counters'],
  ['diagnoses', 'procedures', 'examinations', 'referenceRanges', 'templates'],
  ['medicines', 'signa', 'routes', 'suppliers'],
  ['payers', 'paymentMethods', 'services', 'tariffs', 'packages'],
  ['printers', 'bridging'],
];
const displayLabels: Record<string, string> = {
  profile: 'Profil fasilitas kesehatan', units: 'Instalasi, poli, dan ruangan',
  templates: 'Templat rekam medis dan edukasi', suppliers: 'Pemasok dan PBF',
  bridging: 'Status konfigurasi integrasi',
};
const emptyDirectory: Directory = { units: [], users: [], refs: [] };
const humanUnit: Record<string, string> = {
  POLYCLINIC: 'Poli Rawat Jalan', SUPPORT: 'Unit Penunjang', ADMIN: 'Administrasi', EMERGENCY: 'IGD',
  LAB: 'Laboratorium', RADIOLOGY: 'Radiologi', PHARMACY: 'Farmasi', WAREHOUSE: 'Gudang', INPATIENT: 'Rawat Inap',
};
const message = (error: unknown) => error instanceof Error ? error.message : 'Pengaturan tidak dapat diproses.';
const route = (key: string) => '/master/' + key;
const field = (key: string, label: string, required = false, max = 160): Field => ({ key, label, required, max });
const options = (key: string, label: string, values: string[], required = true): Field => ({ key, label, required, options: values });

function nativeForm(key: string, schema: MasterSchema): { title: string; fields: Field[] } {
  switch (key) {
    case 'units':
      return { title: 'Instalasi, poli dan ruangan', fields: [
        field('code', 'Kode unit', true, 32), field('name', 'Nama unit', true, 120),
        { ...options('unitType', 'Jenis unit', schema.unitTypes), lockOnEdit: true },
        field('bpjsCode', 'Kode poli BPJS', false, 32), field('locationIhsId', 'Location ID SATUSEHAT', false, 64),
        field('physicalLocation', 'Lokasi fisik'),
      ] };
    case 'staff':
      return { title: 'SDM dan pegawai', fields: [
        field('fullName', 'Nama petugas', true), options('profession', 'Profesi', schema.professions),
        field('specialty', 'Spesialisasi'), field('nik', 'NIK', false, 16), field('strNumber', 'No. STR', false, 64),
        field('sipNumber', 'No. SIP', false, 64), field('bpjsDoctorCode', 'Kode Dokter BPJS (HFIS)', false, 32),
        field('ihsPractitionerId', 'IHS Practitioner ID', false, 64), { key: 'userId', label: 'Tautkan akun', ref: 'users' },
      ] };
    case 'accounts':
      return { title: 'Akun dan peran', fields: [
        field('username', 'Nama pengguna', true, 128), field('fullName', 'Nama akun', true),
        options('roleCode', 'Peran SIM', schema.accountRoles), { key: 'password', label: 'Kata sandi baru', type: 'password', min: 16, max: 72 },
        { key: 'isDummy', label: 'Akun sintetis', type: 'checkbox', lockOnEdit: true },
      ] };
    default:
      return { title: 'Obat, alkes dan BHP', fields: [
        field('code', 'Kode item', true, 32), field('name', 'Nama item', true, 200), field('genericName', 'Nama generik', false, 200),
        options('itemKind', 'Jenis item', ['OBAT', 'ALKES', 'BHP']),
        options('drugClass', 'Golongan obat', ['BEBAS', 'BEBAS_TERBATAS', 'KERAS', 'NARKOTIKA', 'PSIKOTROPIKA'], false),
        options('dosageForm', 'Bentuk sediaan', ['TABLET', 'CAPSULE', 'SYRUP', 'INJECTION', 'OINTMENT', 'DROPS'], false),
        field('strength', 'Kekuatan', false, 64), field('unit', 'Satuan terkecil', true, 32), field('packagingUnit', 'Satuan kemasan', false, 32),
        { key: 'unitsPerPackage', label: 'Jumlah satuan per kemasan', type: 'number', min: 1, integer: true },
        { key: 'minStock', label: 'Stok minimal', type: 'number', min: 0, integer: true, required: true },
        { key: 'unitPrice', label: 'Harga jual (Rp)', type: 'number', min: 0, max: 9_999_999_999.99, required: true },
        field('kfaCode', 'Kode KFA', false, 32), field('dphoCode', 'Kode Obat DPHO', false, 64),
        { key: 'isFornas', label: 'Termasuk Fornas', type: 'checkbox' },
        { key: 'isDummy', label: 'Item sintetis', type: 'checkbox', lockOnEdit: true },
      ] };
  }
}

function choices(directory: Directory, reference: string) {
  if (reference === 'units' || reference === 'polyclinics') {
    return directory.units.filter((row) => reference !== 'polyclinics' || row.unitType === 'POLYCLINIC')
      .map((row) => ({ id: row.id, label: String(row.name), active: row.isActive }));
  }
  if (reference === 'users' || reference === 'doctors') {
    return directory.users.filter((row) => reference !== 'doctors' || (row.role as { code: string }).code === 'DOCTOR')
      .map((row) => ({ id: row.id, label: String(row.fullName), active: row.isActive }));
  }
  return directory.refs.filter((row) => row.catalog === reference)
    .map((row) => ({ id: row.id, label: row.code + ' · ' + row.name, active: row.isActive }));
}

function FormField({ spec, value, directory, editing }: {
  spec: Field; value: unknown; directory: Directory; editing: boolean;
}) {
  const defaultValue = typeof value === 'number' || typeof value === 'string' ? String(value) : '';
  const required = spec.required || (spec.type === 'password' && !editing);
  const disabled = editing && spec.lockOnEdit;
  return (
    <label className={`master-field${spec.type === 'textarea' || spec.type === 'file' || spec.key === 'name' && spec.label === 'Nama fasilitas kesehatan' ? ' master-field-wide' : ''}`}>
      <span>{spec.label}{required && <span className="master-required" aria-hidden="true"> *</span>}</span>
      {spec.ref ? (
        <select name={spec.key} required={required} defaultValue={defaultValue}>
          <option value="">Pilih</option>
          {choices(directory, spec.ref).filter((item) => item.active || item.id === defaultValue).map((item) =>
            <option key={item.id} value={item.id}>{item.label}{item.active ? '' : ' (nonaktif)'}</option>)}
        </select>
      ) : spec.options ? (
        <>
          <select name={spec.key} required={required} defaultValue={defaultValue} disabled={disabled}>
            <option value="">Pilih</option>
            {spec.options.map((option) => <option key={option} value={option}>{humanUnit[option] ?? option}</option>)}
          </select>
          {disabled && <input type="hidden" name={spec.key} value={defaultValue} />}
        </>
      ) : spec.type === 'textarea' ? (
        <textarea name={spec.key} required={required} defaultValue={defaultValue} maxLength={spec.max} rows={3} />
      ) : spec.type === 'file' ? (
        <><input name={spec.key} type="file" accept="image/png,image/jpeg" />
          {defaultValue && <span className="master-helper">Logo sudah tersimpan. Unggah berkas untuk mengganti.</span>}</>
      ) : spec.type === 'checkbox' ? (
        <input name={spec.key} type="checkbox" defaultChecked={value === true} disabled={disabled} />
      ) : (
        <input name={spec.key} type={spec.type ?? 'text'} required={required} defaultValue={spec.type === 'password' ? '' : defaultValue}
          autoComplete={spec.type === 'password' ? 'new-password' : undefined}
          min={spec.type === 'number' ? spec.min : undefined} max={spec.type === 'number' ? spec.max : undefined}
          minLength={spec.type === 'password' ? spec.min : undefined}
          maxLength={spec.type !== 'number' ? spec.max : undefined}
          step={spec.type === 'number' ? (spec.integer ? 1 : 'any') : undefined} readOnly={disabled} />
      )}
    </label>
  );
}

async function fieldsPayload(form: FormData, fields: Field[], current: Record<string, unknown>) {
  const values: Record<string, unknown> = {};
  for (const spec of fields) {
    const raw = form.get(spec.key);
    if (spec.type === 'checkbox') values[spec.key] = spec.lockOnEdit && current.id ? current[spec.key] : raw === 'on';
    else if (spec.type === 'number') values[spec.key] = raw === '' || raw === null ? null : Number(raw);
    else if (spec.type === 'file') {
      if (raw instanceof File && raw.size) {
        if (raw.size > 64 * 1024) throw new Error('Ukuran logo maksimal 64 KB.');
        values[spec.key] = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Logo gagal dibaca.'));
          reader.readAsDataURL(raw);
        });
      } else values[spec.key] = current[spec.key] ?? null;
    } else values[spec.key] = typeof raw === 'string' ? raw : '';
  }
  return values;
}

function toNativePayload(kind: string, data: Record<string, unknown>, editing: boolean) {
  if (kind !== 'medicines') return data;
  const result = { ...data };
  if (editing) {
    delete result.isDummy;
    delete result.updatedAt;
  } else {
    delete result.isActive;
    for (const key of ['kfaCode', 'genericName', 'dosageForm', 'strength']) if (!result[key]) delete result[key];
  }
  if (!result.dosageForm) delete result.dosageForm;
  return result;
}

function MasterEditor({ kind, schema, token, directory, onChange, onDirtyChange, onBusyChange }: {
  kind: string; schema: MasterSchema; token: string; directory: Directory; onChange: () => void;
  onDirtyChange: (dirty: boolean) => void; onBusyChange: (busy: boolean) => void;
}) {
  const catalog = schema.catalogs[kind];
  const native = catalog ? null : nativeForm(kind, schema);
  const definitions: Field[] = catalog
    ? [...(catalog.single ? [] : [{ ...field('code', 'Kode', true, 64), lockOnEdit: true }]), field('name', catalog.single ? 'Nama fasilitas kesehatan' : 'Nama', true), ...catalog.fields.map(spec => kind === 'profile' && spec.key === 'address' ? { ...spec, label: 'Alamat fasilitas kesehatan' } : spec)]
    : native!.fields;
  const [rows, setRows] = useState<MasterRow[]>([]);
  const [current, setCurrent] = useState<MasterRow | null>(null);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [version, reload] = useState(0);
  const [formKey, setFormKey] = useState(0);
  const [working, setWorking] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const inFlight = useRef(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const listHeading = useRef<HTMLHeadingElement>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [listError, setListError] = useState('');
  const title = displayLabels[kind] ?? catalog?.label ?? native!.title;
  const single = Boolean(catalog?.single);
  const changeDirty = (next: boolean) => { setDirty(next); onDirtyChange(next); };
  useEffect(() => {
    onBusyChange(working);
    return () => onBusyChange(false);
  }, [working, onBusyChange]);
  useEffect(() => {
    if (editorOpen && dialog.current && !dialog.current.open) dialog.current.showModal();
    if (!editorOpen && dialog.current?.open) dialog.current.close();
  }, [editorOpen]);
  const listing = catalog ? '/master/catalogs/' + kind : route(kind);
  const isStaff = kind === 'staff';
  const isAccount = kind === 'accounts';
  const isUnit = kind === 'units';
  const isMedicines = kind === 'medicines';
  const withQuery = Boolean(catalog && !catalog.single) || isMedicines;
  const value: Record<string, unknown> = current
    ? { ...(catalog ? current.details as object : {}), ...current, ...(isAccount ? { roleCode: (current.role as { code: string }).code } : {}) }
    : (isMedicines ? { dosageForm: 'TABLET', itemKind: 'OBAT', unit: 'TABLET', unitPrice: 0, minStock: 10 } : {});

  useEffect(() => {
    const abort = new AbortController();
    setLoading(true);
    setListError('');
    const parameters = new URLSearchParams();
    if (withQuery) parameters.set('q', search);
    if (catalog) parameters.set('page', String(page));
    const url = listing + (parameters.size ? '?' + parameters : '');
    const source = isUnit || isAccount
      ? Promise.resolve(isUnit ? directory.units : directory.users)
      : masterRequest<MasterRow[] | { rows: MasterRow[]; total: number }>(token, url, 'GET', undefined, abort.signal);
    void source.then((data) => {
      if (abort.signal.aborted) return;
      const result = Array.isArray(data) ? data : data.rows;
      setRows(result);
      setTotal(Array.isArray(data) ? data.length : data.total);
      if (catalog?.single) { setCurrent(result[0] ?? null); setFormKey((key) => key + 1); }
    }).catch((failure) => { if (!abort.signal.aborted) setListError(message(failure)); })
      .finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [catalog, directory, isAccount, isUnit, listing, page, search, token, version, withQuery]);

  function edit(row: MasterRow | null) {
    setCurrent(row);
    setError('');
    setFeedback('');
    setFormKey((key) => key + 1);
    changeDirty(false);
  }

  function startCreate(button: HTMLButtonElement) {
    trigger.current = button;
    edit(null);
    setEditorOpen(true);
  }

  function cancelEditor() {
    if (working) return;
    if (dirty && !window.confirm('Perubahan belum disimpan. Batalkan perubahan?')) return;
    changeDirty(false);
    setError('');
    setEditorOpen(false);
  }

  function cancelProfile() {
    if (working) return;
    if (dirty && !window.confirm('Perubahan belum disimpan. Batalkan perubahan?')) return;
    setFormKey((key) => key + 1);
    changeDirty(false);
    setError('');
    setFeedback('');
  }

  async function selectRow(row: MasterRow, button: HTMLButtonElement) {
    trigger.current = button;
    if (!isStaff) { edit(row); setEditorOpen(true); return; }
    setWorking(true);
    setError('');
    try { edit(await masterRequest<MasterRow>(token, '/master/staff/' + row.id)); setEditorOpen(true); }
    catch (failure) { setError(message(failure)); }
    finally { setWorking(false); }
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (inFlight.current) return;
    const form = new FormData(event.currentTarget);
    inFlight.current = true;
    setWorking(true);
    setError('');
    setFeedback('');
    try {
      const data = await fieldsPayload(form, definitions, value);
      if (current && !catalog?.single) data.isActive = form.get('isActive') === 'on';
      if (current) data.updatedAt = current.updatedAt;
      const payload = catalog ? {
        code: data.code, name: data.name, updatedAt: data.updatedAt, isActive: data.isActive,
        details: Object.fromEntries(catalog.fields.map(({ key }) => [key, data[key]])),
      } : toNativePayload(kind, data, Boolean(current));
      const endpoint = isMedicines ? '/pha/items' : listing;
      const result = await masterRequest<MasterRow>(token, endpoint + (current ? '/' + current.id : ''),
        current ? 'PATCH' : 'POST', payload);
      edit(result);
      setEditorOpen(false);
      setFeedback('Pengaturan tersimpan.');
      reload((count) => count + 1);
      onChange();
    } catch (failure) { setError(message(failure)); }
    finally { inFlight.current = false; setWorking(false); }
  }

  const visibleRows = withQuery || !search ? rows : rows.filter(row => [row.code, row.username, row.profession, row.name, row.fullName]
    .some(value => String(value ?? '').toLocaleLowerCase('id').includes(search.toLocaleLowerCase('id'))));
  const renderFields = (fields: Field[]) => fields.map((spec) => (
    <FormField key={spec.key} spec={kind === 'practice' && spec.key === 'unitId' ? { ...spec, ref: 'polyclinics' } : spec}
      value={value[spec.key]} directory={directory} editing={Boolean(current)} />
  ));
  const formActions = (cancel: () => void) => <div className="master-form-footer">
    <small><span className="master-required">*</span> Wajib diisi{dirty && ' · Perubahan belum disimpan'}</small>
    <div className="master-row">
      <button type="button" disabled={working} onClick={cancel}>Batalkan</button>
      <Button type="submit" disabled={working} className="master-primary">{working ? 'Menyimpan…' : 'Simpan pengaturan'}</Button>
    </div>
  </div>;
  const loadStatus = loading ? <p role="status" className="master-panel-note">Memuat data…</p> : listError ? (
    <div role="alert" className="master-error master-panel-note">{listError} <button type="button" onClick={() => reload(v => v + 1)}>Coba lagi</button></div>
  ) : null;
  const resultStatus = <>{error && <p role="alert" className="master-error master-panel-note">{error}</p>}{feedback && <p role="status" className="master-success">{feedback}</p>}</>;

  if (single) return (
    <>
      <section className="master-section master-profile">
        <div className="master-panel-heading"><div><h2>Profil Fasilitas Kesehatan</h2><p>Identitas resmi klinik dan pemetaan fasilitas ke layanan eksternal.</p></div></div>
        {loadStatus}
        {!loading && !listError && <form key={formKey} onSubmit={save} onChange={() => changeDirty(true)}>
          <fieldset disabled={working} className="master-fieldset">
            <div className="master-form-section">
              <div className="master-section-title"><span aria-hidden="true" className="master-symbol">⌂</span><div><h3>Identitas Klinik</h3><p>Identitas yang digunakan pada dokumen dan tampilan aplikasi.</p></div></div>
              <div className="master-grid">{renderFields(definitions.filter(spec => ['name', 'address'].includes(spec.key)))}</div>
            </div>
            <div className="master-form-section">
              <div className="master-section-title"><span aria-hidden="true" className="master-symbol">↔</span><div><h3>Identitas Integrasi</h3><p>Kode pemetaan fasilitas untuk BPJS dan SATUSEHAT.</p></div></div>
              <div className="master-grid">{renderFields(definitions.filter(spec => !['name', 'address', 'logo'].includes(spec.key)))}</div>
            </div>
            <div className="master-form-section">
              <div className="master-section-title"><span aria-hidden="true" className="master-symbol">▧</span><div><h3>Logo Klinik</h3><p>Digunakan untuk identitas pada dokumen cetak. PNG atau JPEG, maksimal 64 KB.</p></div></div>
              <div className="master-logo-area">
                <div className="master-logo-preview">{typeof value.logo === 'string' && /^data:image\/(png|jpeg);base64,/i.test(value.logo)
                  ? <img src={value.logo} alt="Logo klinik tersimpan" /> : <span aria-hidden="true" className="master-logo-mark">+</span>}</div>
                <div>{renderFields(definitions.filter(spec => spec.key === 'logo'))}</div>
              </div>
            </div>
          </fieldset>
          {resultStatus}
          {formActions(cancelProfile)}
        </form>}
      </section>
      <aside className="master-info"><span className="master-symbol" aria-hidden="true">ⓘ</span><div><strong>Konfigurasi layanan eksternal</strong><p>Identitas fasilitas bukan kredensial akses. Kredensial dan URL integrasi tetap dikelola oleh tim IT melalui konfigurasi server.</p></div></aside>
    </>
  );

  return (
    <section className="master-section master-records">
      <div className="master-panel-heading"><div><h2 ref={listHeading} tabIndex={-1}>{title}</h2><p>{catalog?.description ?? 'Kelola daftar data induk dan status penggunaannya.'}</p></div>
        <button type="button" className="master-primary" disabled={working || loading || Boolean(listError)} onClick={event => startCreate(event.currentTarget)}><span aria-hidden="true">＋ </span>Tambah data</button>
      </div>
      {['diagnoses', 'procedures', 'examinations', 'referenceRanges', 'templates', 'signa', 'routes', 'tariffs', 'packages', 'paymentMethods'].includes(kind) &&
        <p className="master-helper master-panel-note">Data master ini tersimpan sebagai referensi. Modul transaksi perlu memakai katalog ini untuk menerapkannya.</p>}
      {isAccount && <p className="master-helper master-panel-note">Akun administrator dikelola melalui provisioning. Peran SIM tersedia sesuai kewenangan sistem.</p>}
      {!editorOpen && resultStatus}
      <form className="master-row master-list-tools" onSubmit={(event) => { event.preventDefault(); setSearch(query.trim()); setPage(1); }}>
          <label className="master-field">Cari kode atau nama <input value={query} maxLength={100} onChange={(event) => setQuery(event.target.value)} /></label>
          <button type="submit">Cari</button>
        </form>
      {loadStatus}
      {!loading && !listError && (
        <>
          {visibleRows.length ? <div className="master-table"><table>
            <thead><tr><th scope="col">{isAccount ? 'Nama pengguna' : isStaff ? 'Profesi' : 'Kode'}</th><th scope="col">Nama</th><th scope="col">Status</th><th scope="col">Tindakan</th></tr></thead>
            <tbody>{visibleRows.map((row) => (
              <tr key={row.id}>
                <td>{String(row.code ?? row.username ?? row.profession ?? '—')}</td>
                <td>{String(row.name ?? row.fullName ?? '')}</td><td><span className={`master-badge${row.isActive ? '' : ' master-badge-off'}`}>{row.isActive ? 'Aktif' : 'Nonaktif'}</span></td>
                <td>{isAccount && (row.role as { code: string }).code === 'ADMIN' ? 'Provisioning' :
                  <button type="button" className="master-edit" disabled={working} onClick={(event) => void selectRow(row, event.currentTarget)} aria-label={'Ubah ' + String(row.name ?? row.fullName)}>Ubah</button>}</td>
              </tr>
            ))}</tbody>
          </table></div> : <div className="master-empty"><strong>Belum ada data yang cocok.</strong><p>Gunakan pencarian atau Tambah data untuk mengelola katalog.</p></div>}
          <div className="master-table-footer">
            <span>{visibleRows.length} dari {total} data ditampilkan</span>
            {catalog && total > 50 && <div className="master-row">
              <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>Sebelumnya</button>
              <span>Halaman {page} dari {Math.ceil(total / 50)}</span>
              <button type="button" disabled={page * 50 >= total} onClick={() => setPage(page + 1)}>Berikutnya</button>
            </div>}
          </div>
          {isMedicines && total === 100 && <p className="master-helper master-panel-note">100 hasil pertama ditampilkan. Gunakan pencarian untuk menemukan item lain.</p>}
        </>
      )}
      <dialog ref={dialog} className="master-editor-dialog" aria-labelledby="master-editor-title"
        onCancel={event => { event.preventDefault(); cancelEditor(); }}
        onClose={() => {
          setEditorOpen(false);
          if (trigger.current?.isConnected && !trigger.current.disabled) trigger.current.focus();
          else listHeading.current?.focus();
        }}>
        {editorOpen && <>
          <div className="master-dialog-heading"><h2 id="master-editor-title">{current ? 'Ubah data' : 'Tambah data'} — {title}</h2><button type="button" disabled={working} aria-label="Tutup formulir" onClick={cancelEditor}>×</button></div>
          <form key={formKey} onSubmit={save} onChange={() => changeDirty(true)}>
            <fieldset disabled={working} className="master-fieldset master-dialog-fields">
              <div className="master-grid">
                {renderFields(definitions)}
                {current && <label className="master-field">Status
                  <span><input type="checkbox" name="isActive" defaultChecked={current.isActive} /> Aktif</span>
                </label>}
              </div>
            </fieldset>
            {error && <p role="alert" className="master-error master-panel-note">{error}</p>}
            {formActions(cancelEditor)}
          </form>
          {kind === 'practice' && current?.isActive && !dirty && <div className="master-form-section"><h3>Buat sesi dari {String(current.name ?? 'jadwal')}</h3><SessionPublisher token={token} id={current.id} onChange={onChange} /></div>}
        </>}
      </dialog>
      {!editorOpen && kind === 'practice' && current?.isActive && <div className="master-form-section"><h3>Buat sesi dari {String(current.name ?? 'jadwal')}</h3><SessionPublisher token={token} id={current.id} onChange={onChange} /></div>}
      {isStaff && <p className="master-helper master-panel-note">NIK ditampilkan pada formulir admin saat data petugas dipilih.</p>}
    </section>
  );
}

function SessionPublisher({ token, id, onChange }: { token: string; id: string; onChange: () => void }) {
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  const [messageText, setMessageText] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (working) return;
    const form = new FormData(event.currentTarget);
    setWorking(true);
    setError('');
    setMessageText('');
    try {
      await masterRequest(token, '/master/practice/' + id + '/sessions', 'POST', { sessionDate: form.get('date') });
      setMessageText('Sesi dan kuota sudah dibuka di Pendaftaran.');
      onChange();
    } catch (failure) { setError(message(failure)); }
    finally { setWorking(false); }
  }
  return (
    <form className="master-row" onSubmit={submit}>
      <label className="master-field">Tanggal sesi <input type="date" name="date" required min={clinicDateString()} /></label>
      <button type="submit" disabled={working}>Buat sesi dari jadwal</button>
      {messageText && <p role="status">{messageText}</p>}
      {error && <p role="alert" className="master-error">{error}</p>}
    </form>
  );
}

type UnitAssignment = { id: string; roleCode: string; startsAt: string; endsAt: string | null; revokedAt: string | null; unit: { name: string } };
function Assignments({ token, directory }: { token: string; directory: Directory }) {
  const [userId, chooseUser] = useState('');
  const [rows, setRows] = useState<UnitAssignment[]>([]);
  const [version, reload] = useState(0);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  useEffect(() => {
    if (!userId) return;
    const abort = new AbortController();
    void masterRequest<UnitAssignment[]>(token, '/core/unit-assignments?userId=' + encodeURIComponent(userId), 'GET', undefined, abort.signal)
      .then((result) => { if (!abort.signal.aborted) setRows(result); })
      .catch((failure) => { if (!abort.signal.aborted) setError(message(failure)); });
    return () => abort.abort();
  }, [token, userId, version]);

  async function change(callback: () => Promise<unknown>, done: string) {
    if (pending) return;
    setPending(true);
    setError('');
    setFeedback('');
    try { await callback(); reload((count) => count + 1); setFeedback(done); }
    catch (failure) { setError(message(failure)); }
    finally { setPending(false); }
  }
  function grant(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const convert = (key: string) => new Date(String(data.get(key)) + ':00+07:00').toISOString();
    void change(() => masterRequest(token, '/core/unit-assignments', 'POST', {
      userId, unitId: data.get('unitId'), startsAt: convert('startsAt'), endsAt: data.get('endsAt') ? convert('endsAt') : undefined,
    }), 'Penugasan tersimpan.');
  }
  const time = (iso: string) => new Date(iso).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) + ' WIB';
  return (
    <section className="master-section">
      <h3>Penugasan unit</h3>
      <label className="master-field">Akun petugas
        <select value={userId} disabled={pending} onChange={(event) => { chooseUser(event.target.value); setRows([]); setError(''); setFeedback(''); }}>
          <option value="">Pilih petugas</option>
          {directory.users.filter((row) => row.isActive && ['REGISTRATION', 'DOCTOR', 'NURSE'].includes((row.role as { code: string }).code))
            .map((row) => <option key={row.id} value={row.id}>{String(row.fullName)}</option>)}
        </select>
      </label>
      {error && <p role="alert" className="master-error">{error}</p>}
      {feedback && <p role="status">{feedback}</p>}
      {userId && <>
        <form className="master-grid" onSubmit={grant}>
          <FormField spec={{ key: 'unitId', label: 'Unit', required: true, ref: 'units' }} value="" directory={directory} editing={false} />
          <label className="master-field">Mulai (WIB) <input type="datetime-local" name="startsAt" required /></label>
          <label className="master-field">Berakhir (WIB) <input type="datetime-local" name="endsAt" /></label>
          <button type="submit" disabled={pending}>Tambah penugasan</button>
        </form>
        <ul className="master-assignments">{rows.map((row) => (
          <li key={row.id}>
            <span>{row.unit.name} · {row.roleCode} · {time(row.startsAt)}{row.endsAt ? ' hingga ' + time(row.endsAt) : ''}</span>
            {row.revokedAt ? <span>Dicabut {time(row.revokedAt)}</span> :
              <button type="button" disabled={pending} onClick={() =>
                void change(() => masterRequest(token, '/core/unit-assignments/' + row.id + '/revoke', 'PATCH'), 'Penugasan dicabut.')
              }>Cabut penugasan</button>}
          </li>
        ))}</ul>
      </>}
    </section>
  );
}

function MasterAudit({ token }: { token: string }) {
  const [rows, setRows] = useState<{ id: string; action: string; entityType: string; createdAt: string; actor?: { fullName: string } | null }[]>([]);
  const [status, setStatus] = useState('Memuat audit…');
  useEffect(() => {
    const abort = new AbortController();
    void masterRequest<typeof rows>(token, '/core/audit-logs?limit=100', 'GET', undefined, abort.signal)
      .then((result) => { if (!abort.signal.aborted) { setRows(result.filter((row) => /^(MASTER_|UNIT_ASSIGNMENT_|CLINIC_SESSION_CREATE|MEDICINE_)/.test(row.action))); setStatus(''); } })
      .catch((failure) => { if (!abort.signal.aborted) setStatus(message(failure)); });
    return () => abort.abort();
  }, [token]);
  return <section className="master-section"><h3>Jejak audit pengaturan</h3>
    {status ? <p role="status">{status}</p> : rows.length ? (
      <div className="master-table"><table><thead><tr><th scope="col">Waktu</th><th scope="col">Aksi</th><th scope="col">Oleh</th></tr></thead>
        <tbody>{rows.map((row) => <tr key={row.id}>
          <td>{new Date(row.createdAt).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' })} WIB</td>
          <td>{row.action} · {row.entityType}</td><td>{row.actor?.fullName ?? '—'}</td>
        </tr>)}</tbody></table></div>
    ) : <p>Belum ada perubahan pengaturan pada daftar audit terbaru.</p>}
  </section>;
}

export function MasterSettings({ token, onChange, onDraftStateChange, onMutationStateChange }: {
  token: string; onChange: () => void; onDraftStateChange?: (dirty: boolean) => void; onMutationStateChange?: (busy: boolean) => void;
}) {
  const [schema, setSchema] = useState<MasterSchema | null>(null);
  const [directory, setDirectory] = useState(emptyDirectory);
  const [expanded, setExpanded] = useState<number[]>([0]);
  const [settingsQuery, setSettingsQuery] = useState('');
  const workRef = useRef<HTMLDivElement>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { onDraftStateChange?.(dirty); }, [dirty, onDraftStateChange]);
  useEffect(() => { onMutationStateChange?.(busy); }, [busy, onMutationStateChange]);
  const [selected, setSelected] = useState('profile');
  const [version, reload] = useState(0);
  const [error, setError] = useState('');
  const changed = useCallback(() => { reload((revision) => revision + 1); onChange(); }, [onChange]);
  useEffect(() => {
    const abort = new AbortController();
    void Promise.all([
      masterRequest<MasterSchema>(token, '/master/schema', 'GET', undefined, abort.signal),
      masterRequest<Directory>(token, '/master/options', 'GET', undefined, abort.signal),
    ]).then(([result, options]) => {
      if (!abort.signal.aborted) { setSchema((old) => old ?? result); setDirectory(options); setError(''); }
    }).catch((failure) => { if (!abort.signal.aborted) setError(message(failure)); });
    return () => abort.abort();
  }, [token, version]);
  const entries = (group: number) => [
    ...Object.entries(schema?.catalogs ?? {}).filter(([, catalog]) => catalog.group === group)
      .map(([key, catalog]) => ({ key, label: displayLabels[key] ?? catalog.label })),
    ...nativeGroups[group].map(entry => ({ ...entry, label: displayLabels[entry.key] ?? entry.label })),
  ].sort((a, b) => {
    const rank = (key: string) => {
      const index = preferredEntries[group].indexOf(key);
      return index < 0 ? Number.MAX_SAFE_INTEGER : index;
    };
    return rank(a.key) - rank(b.key);
  });

  const query = settingsQuery.trim().toLocaleLowerCase('id');
  const matches = groups.map((group, index) => entries(index).filter(entry =>
    !query || group.toLocaleLowerCase('id').includes(query) || entry.label.toLocaleLowerCase('id').includes(query)));
  function choose(key: string, group: number) {
    if (key === selected || busy) return;
    if (dirty && !window.confirm('Perubahan belum disimpan. Pindah bagian dan batalkan perubahan?')) return;
    setDirty(false);
    setSelected(key);
    setExpanded(old => old.includes(group) ? old : [...old, group]);
    if (window.matchMedia('(max-width: 1000px)').matches) window.requestAnimationFrame(() => workRef.current?.scrollIntoView({ block: 'start' }));
  }

  return (
    <div className="master-settings">
      <div className="master-page-heading"><h1>Master Pengaturan</h1><p>Kelola data induk, konfigurasi layanan, dan pengaturan operasional klinik.</p></div>
      {error && <p role="alert" className="master-error">{error} <button type="button" onClick={changed}>Coba lagi</button></p>}
      {!schema && !error && <p role="status">Memuat Master Pengaturan…</p>}
      {schema && (
        <div className="master-layout">
          <aside className="master-navigation">
            <h2>Pengaturan klinik</h2>
            <label className="master-navigation-search"><span aria-hidden="true">⌕</span><input value={settingsQuery} onChange={event => setSettingsQuery(event.target.value)} aria-label="Cari pengaturan" placeholder="Cari pengaturan…" /></label>
            <nav aria-label="Kelompok master pengaturan" className="master-groups">
              {groups.map((group, index) => {
                const items = matches[index];
                if (!items.length) return null;
                const open = Boolean(query) || expanded.includes(index);
                const isActive = entries(index).some(entry => entry.key === selected);
                return <div className={`master-category${isActive ? ' master-category-active' : ''}`} key={group}>
                  <button className="master-group-toggle" type="button" aria-expanded={open} aria-controls={`master-group-${index}`}
                    disabled={Boolean(query)} onClick={() => setExpanded(old => old.includes(index) ? old.filter(item => item !== index) : [...old, index])}>
                    <span className="master-symbol" aria-hidden="true">{groupIcons[index]}</span><span>{group}</span><span aria-hidden="true">{open ? '⌃' : '⌄'}</span>
                  </button>
                  <div className="master-subgroups" id={`master-group-${index}`} hidden={!open}>
                    {items.map(entry => <button type="button" key={entry.key} aria-current={selected === entry.key ? 'page' : undefined}
                      disabled={busy} onClick={() => choose(entry.key, index)}>{entry.label}</button>)}
                  </div>
                </div>;
              })}
              {matches.every(items => !items.length) && <p className="master-helper">Tidak ada pengaturan yang cocok.</p>}
            </nav>
          </aside>
          <div className="master-work" ref={workRef}>
            {selected === 'assignments' ? <Assignments token={token} directory={directory} /> :
              selected === 'audit' ? <MasterAudit token={token} /> :
              selected === 'bridging' ? <div className="master-section master-special">
                <h2>Status konfigurasi integrasi</h2>
                <p className="master-helper">Kredensial, URL, dan profil lingkungan dimasukkan oleh tim IT pada konfigurasi server.</p>
                <IntegrationReadiness token={token} provider="BPJS" />
                <IntegrationReadiness token={token} provider="SATUSEHAT" />
              </div> :
              <MasterEditor key={selected} kind={selected} schema={schema} token={token} directory={directory} onChange={changed} onDirtyChange={setDirty} onBusyChange={setBusy} />}
          </div>
        </div>
      )}
    </div>
  );
}
