'use client';

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { clinicDateString } from '../lib/clinic-date';
import { masterRequest, type Directory, type Field, type MasterRow, type MasterSchema } from '../lib/master-api';
import { IntegrationReadiness } from './integration-readiness';
import './master-settings.css';

const groups = [
  'Organisasi, SDM & Hak Akses', 'Unit Layanan & Fasilitas', 'Klinis & Rekam Medis',
  'Farmasi, Alkes & Inventori', 'Tarif, Penjamin & Keuangan', 'Sistem & Bridging',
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
        field('username', 'Username', true, 128), field('fullName', 'Nama akun', true),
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
    <label className="master-field">
      <span>{spec.label}</span>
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
          {defaultValue && <span className="master-helper">Logo sudah tersimpan. Unggah file untuk mengganti.</span>}</>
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

function MasterEditor({ kind, schema, token, directory, onChange }: {
  kind: string; schema: MasterSchema; token: string; directory: Directory; onChange: () => void;
}) {
  const catalog = schema.catalogs[kind];
  const native = catalog ? null : nativeForm(kind, schema);
  const definitions: Field[] = catalog
    ? [...(catalog.single ? [] : [{ ...field('code', 'Kode', true, 64), lockOnEdit: true }]), field('name', catalog.single ? 'Nama faskes' : 'Nama', true), ...catalog.fields]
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
      if (catalog?.single) setCurrent(result[0] ?? null);
    }).catch((failure) => { if (!abort.signal.aborted) setError(message(failure)); })
      .finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [catalog, directory, isAccount, isUnit, listing, page, search, token, version, withQuery]);

  function edit(row: MasterRow | null) {
    setCurrent(row);
    setError('');
    setFeedback('');
    setFormKey((key) => key + 1);
  }

  async function selectRow(row: MasterRow) {
    if (!isStaff) { edit(row); return; }
    setWorking(true);
    setError('');
    try { edit(await masterRequest<MasterRow>(token, '/master/staff/' + row.id)); }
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
      setFeedback('Pengaturan tersimpan.');
      reload((count) => count + 1);
      onChange();
    } catch (failure) { setError(message(failure)); }
    finally { inFlight.current = false; setWorking(false); }
  }

  return (
    <section className="master-section">
      <h3>{catalog?.label ?? native!.title}</h3>
      {catalog?.description && <p className="master-helper">{catalog.description}</p>}
      {['diagnoses', 'procedures', 'examinations', 'referenceRanges', 'templates', 'signa', 'routes', 'tariffs', 'packages', 'paymentMethods'].includes(kind) &&
        <p className="master-helper">Data master ini tersimpan sebagai referensi. Modul transaksi perlu memakai katalog ini untuk menerapkannya.</p>}
      {isAccount && <p className="master-helper">Akun administrator dikelola lewat provisioning. Peran SIM tersedia sesuai kewenangan sistem.</p>}
      {error && <p role="alert" className="master-error">{error}</p>}
      {feedback && <p role="status">{feedback}</p>}
      {withQuery && (
        <form className="master-row" onSubmit={(event) => { event.preventDefault(); setSearch(query.trim()); setPage(1); }}>
          <label>Cari kode atau nama <input value={query} maxLength={100} onChange={(event) => setQuery(event.target.value)} /></label>
          <button type="submit">Cari</button>
        </form>
      )}
      {loading && <p role="status">Memuat data…</p>}
      {!catalog?.single && !loading && (
        <>
          {rows.length ? <div className="master-table"><table>
            <thead><tr><th scope="col">{isAccount ? 'Username' : 'Kode'}</th><th scope="col">Nama</th><th scope="col">Status</th><th scope="col">Tindakan</th></tr></thead>
            <tbody>{rows.map((row) => (
              <tr key={row.id}>
                <td>{String(row.code ?? row.username ?? row.profession ?? '—')}</td>
                <td>{String(row.name ?? row.fullName ?? '')}</td><td>{row.isActive ? 'Aktif' : 'Nonaktif'}</td>
                <td>{isAccount && (row.role as { code: string }).code === 'ADMIN' ? 'Provisioning' :
                  <button type="button" disabled={working} onClick={() => void selectRow(row)} aria-label={'Ubah ' + String(row.name ?? row.fullName)}>Ubah</button>}</td>
              </tr>
            ))}</tbody>
          </table></div> : <p>Belum ada data yang cocok.</p>}
          {catalog && total > 50 && <div className="master-row">
            <button type="button" disabled={page === 1} onClick={() => setPage(page - 1)}>Sebelumnya</button>
            <span>Halaman {page} dari {Math.ceil(total / 50)}</span>
            <button type="button" disabled={page * 50 >= total} onClick={() => setPage(page + 1)}>Berikutnya</button>
          </div>}
          {isMedicines && total === 100 && <p className="master-helper">100 hasil pertama ditampilkan. Gunakan pencarian untuk menemukan item lain.</p>}
          {current && <button type="button" disabled={working} onClick={() => edit(null)}>Tambah baru</button>}
        </>
      )}
      {!loading && <form key={formKey} className="master-grid" onSubmit={save}>
        <h4>{current ? 'Ubah data' : 'Tambah data'}</h4>
        {definitions.map((spec) => (
          <FormField key={spec.key} spec={kind === 'practice' && spec.key === 'unitId' ? { ...spec, ref: 'polyclinics' } : spec}
            value={value[spec.key]} directory={directory} editing={Boolean(current)} />
        ))}
        {current && !catalog?.single && (
          <label className="master-field">Status
            <span><input type="checkbox" name="isActive" defaultChecked={current.isActive} /> Aktif</span>
          </label>
        )}
        <div className="master-row">
          <button type="submit" disabled={working} className="master-primary">{working ? 'Menyimpan…' : 'Simpan pengaturan'}</button>
        </div>
      </form>}
      {kind === 'practice' && current?.isActive && <SessionPublisher token={token} id={current.id} onChange={onChange} />}
      {isStaff && <p className="master-helper">NIK ditampilkan pada formulir admin saat data petugas dipilih.</p>}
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

export function MasterSettings({ token, onChange }: { token: string; onChange: () => void }) {
  const [schema, setSchema] = useState<MasterSchema | null>(null);
  const [directory, setDirectory] = useState(emptyDirectory);
  const [active, setActive] = useState(0);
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
      .map(([key, catalog]) => ({ key, label: catalog.label })),
    ...nativeGroups[group],
  ];
  return (
    <div className="master-settings">
      {error && <p role="alert" className="master-error">{error} <button type="button" onClick={changed}>Coba lagi</button></p>}
      {!schema && !error && <p role="status">Memuat Master Pengaturan…</p>}
      {schema && (
        <>
          <nav aria-label="Kelompok master pengaturan" className="master-groups">
            {groups.map((group, index) => (
              <button key={group} type="button" aria-pressed={index === active} onClick={() => {
                setActive(index); setSelected(entries(index)[0].key);
              }}>{group}</button>
            ))}
          </nav>
          <label className="master-field">Bagian pengaturan
            <select value={selected} onChange={(event) => setSelected(event.target.value)}>
              {entries(active).map((entry) => <option key={entry.key} value={entry.key}>{entry.label}</option>)}
            </select>
          </label>
          {selected === 'assignments' ? <Assignments token={token} directory={directory} /> :
            selected === 'audit' ? <MasterAudit token={token} /> :
            selected === 'bridging' ? <div className="master-section">
              <p>Kredensial, URL, dan profil lingkungan dimasukkan oleh tim IT pada konfigurasi server.</p>
              <IntegrationReadiness token={token} provider="BPJS" />
              <IntegrationReadiness token={token} provider="SATUSEHAT" />
            </div> :
            <MasterEditor key={selected} kind={selected} schema={schema} token={token} directory={directory} onChange={changed} />}
        </>
      )}
    </div>
  );
}
