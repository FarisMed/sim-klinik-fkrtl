'use client';

import { type FormEvent, useEffect, useRef, useState } from 'react';
import {
  createPatient, fetchPatientReferences, updatePatient,
  type CreatePatientPayload, type PatientDetail, type PatientGender,
  type PatientReference, type PatientReferenceKind, type UpdatePatientPayload,
} from '../lib/pat-api';

type Option = readonly [string, string];
const genderOptions: Option[] = [['FEMALE', 'Perempuan'], ['MALE', 'Laki-laki'], ['UNKNOWN', 'Tidak diketahui'], ['UNDETERMINED', 'Belum dapat ditentukan']];
const statusOptions: Option[] = [['ACTIVE', 'Aktif'], ['INACTIVE', 'Nonaktif'], ['DECEASED', 'Meninggal']];
const maritalOptions: Option[] = [['SINGLE', 'Belum menikah'], ['MARRIED', 'Menikah'], ['DIVORCED', 'Cerai hidup'], ['WIDOWED', 'Cerai mati'], ['UNKNOWN', 'Tidak diketahui']];
const religionOptions: Option[] = [['ISLAM', 'Islam'], ['KRISTEN', 'Kristen'], ['KATOLIK', 'Katolik'], ['HINDU', 'Hindu'], ['BUDDHA', 'Buddha'], ['KHONGHUCU', 'Khonghucu'], ['KEPERCAYAAN', 'Kepercayaan']];
const educationOptions: Option[] = [['TIDAK_SEKOLAH', 'Tidak sekolah'], ['BELUM_TAMAT_SD', 'Belum tamat SD'], ['SD', 'SD'], ['SMP', 'SMP'], ['SMA', 'SMA'], ['D1_D2', 'D1 / D2'], ['D3', 'D3'], ['D4_S1', 'D4 / S1'], ['S2', 'S2'], ['S3', 'S3']];
const unknown: Option = ['UNKNOWN', 'Tidak diketahui'];
const regionFields = [
  ['provinceCode', 'Provinsi', 'provinces'],
  ['regencyCode', 'Kabupaten / Kota', 'regencies'],
  ['districtCode', 'Kecamatan', 'districts'],
  ['villageCode', 'Desa / Kelurahan', 'villages'],
] as const;

export function formText(data: FormData, name: string) {
  return String(data.get(name) ?? '').trim();
}

export function optionalText(data: FormData, name: string) {
  return formText(data, name) || null;
}

export function dateInput(value?: string | null) {
  return value?.slice(0, 10) ?? '';
}

function toOptions(items: PatientReference[]): Option[] {
  return items.map((item) => [String(item.code ?? item.id), item.name]);
}

export function usePatientReferences(token: string, kind: PatientReferenceKind, parent?: string) {
  const key = kind + ':' + (parent ?? '');
  const [state, setState] = useState<{ key: string; items: PatientReference[]; error?: string }>();
  useEffect(() => {
    if (parent === '') return;
    const controller = new AbortController();
    fetchPatientReferences(token, kind, parent, controller.signal).then(
      (items) => setState({ key, items }),
      () => { if (!controller.signal.aborted) setState({ key, items: [], error: 'Referensi gagal dimuat.' }); },
    );
    return () => controller.abort();
  }, [token, kind, parent, key]);
  return state?.key === key ? state : { items: [], error: undefined };
}

export function PatientText({ name, label, value, maxLength, type = 'text', required, pattern }: {
  name: string; label: string; value?: string | null; maxLength?: number; type?: string; required?: boolean; pattern?: string;
}) {
  return <label className="patient-field">
    <span>{label}{required ? ' *' : ''}</span>
    <input name={name} type={type} defaultValue={value ?? ''} maxLength={maxLength} required={required} pattern={pattern} />
  </label>;
}

export function PatientFlag({ name, label, checked }: { name: string; label: string; checked?: boolean }) {
  return <label className="patient-flag"><input name={name} type="checkbox" defaultChecked={checked} />{label}</label>;
}

export function PatientSelect({ name, label, options, current, required, onChange, disabled, error, emptyLabel = '— Pilih —' }: {
  name: string; label: string; options: readonly Option[]; current?: string | null; required?: boolean;
  onChange?: (value: string) => void; disabled?: boolean; error?: string; emptyLabel?: string;
}) {
  return <label className="patient-field">
    <span>{label}{required ? ' *' : ''}</span>
    <select name={name} required={required} disabled={disabled}
      {...(onChange ? { value: current ?? '', onChange: (event) => onChange(event.target.value) } : { defaultValue: current ?? '' })}>
      <option value="">{emptyLabel}</option>
      {current && !options.some(([value]) => current === value) && <option value={current}>{current} (tersimpan)</option>}
      {options.map(([value, title]) => <option key={value} value={value}>{title}</option>)}
    </select>
    {error && <small role="alert">{error}</small>}
  </label>;
}

export function PatientProfileForm({ token, patient, onSaved, onCancel, onSavingChange }: {
  token: string; patient?: PatientDetail; onSaved: (id: string, mrn: string) => Promise<void>; onCancel?: () => void; onSavingChange?: (saving: boolean) => void;
}) {
  const [region, setRegion] = useState(() => regionFields.map(([name]) => patient?.[name] ?? ''));
  const [status, setStatus] = useState(patient?.patientStatus ?? (patient?.isActive === false ? 'INACTIVE' : 'ACTIVE'));
  const [unidentified, setUnidentified] = useState(patient?.isUnidentified ?? false);
  const [citizenship, setCitizenship] = useState(patient?.citizenship ?? 'WNI');
  const [country, setCountry] = useState(patient?.countryCode ?? '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const provinces = usePatientReferences(token, 'provinces');
  const regencies = usePatientReferences(token, 'regencies', region[0]);
  const districts = usePatientReferences(token, 'districts', region[1]);
  const villages = usePatientReferences(token, 'villages', region[2]);
  const countries = usePatientReferences(token, 'countries');
  const languages = usePatientReferences(token, 'languages');
  const occupations = usePatientReferences(token, 'occupations');
  const regionOptions = [provinces, regencies, districts, villages];

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (savingRef.current) return;
    const data = new FormData(event.currentTarget);
    const read = (name: string) => optionalText(data, name);
    const occupation = read('occupationId');
    const payload: CreatePatientPayload = {
      fullName: formText(data, 'fullName'), gender: formText(data, 'gender') as PatientGender,
      birthDate: read('birthDate'), aliasName: read('aliasName'), birthPlace: read('birthPlace'),
      familyCardNumber: read('familyCardNumber'), motherNik: read('motherNik'), ihsPatientId: read('ihsPatientId'),
      isUnidentified: unidentified, phone: read('phone'), email: read('email'),
      bloodType: read('bloodType'), rhesus: read('rhesus'), maritalStatus: read('maritalStatus'),
      religion: read('religion'), educationLevel: read('educationLevel'),
      occupationId: occupation ? Number(occupation) : null, ethnicity: read('ethnicity'),
      languageCode: read('languageCode'), citizenship, countryCode: country || null,
      addressLine: read('addressLine'), domicileAddress: read('domicileAddress'),
      city: read('city'), rt: read('rt'), rw: read('rw'), postalCode: read('postalCode'),
      provinceCode: region[0] || null, regencyCode: region[1] || null,
      districtCode: region[2] || null, villageCode: region[3] || null,
      allergiesNote: read('allergiesNote'),
    };
    savingRef.current = true;
    setSaving(true);
    onSavingChange?.(true);
    setError('');
    try {
      const reason = read('deactivatedReason');
      let saved;
      if (patient) {
        const update: UpdatePatientPayload = { ...payload, patientStatus: status, deactivatedReason: reason ?? undefined };
        if (status !== 'DECEASED') update.deceasedAt = null;
        else if (read('deceasedAt') !== dateInput(patient.deceasedAt)) {
          const date = read('deceasedAt');
          update.deceasedAt = date ? new Date(date + 'T00:00:00Z').toISOString() : null;
        }
        saved = await updatePatient(token, patient.id, update);
      } else {
        const identities: NonNullable<CreatePatientPayload['identities']> = [];
        for (const [name, identityType] of [['nik', 'NIK'], ['passport', 'PASSPORT'], ['bpjs', 'BPJS_CARD']] as const) {
          const identityNumber = read(name);
          if (identityNumber) identities.push({ identityType, identityNumber, isPrimary: identities.length === 0 });
        }
        saved = await createPatient(token, { ...payload, identities, isDummy: true });
      }
      await onSaved(saved.id, saved.mrn);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pasien');
    } finally {
      savingRef.current = false;
      setSaving(false);
      onSavingChange?.(false);
    }
  }

  return (
    <form className="patient-editor" onSubmit={submit}>
      <fieldset className="patient-fields" disabled={saving}>
        <legend>Identitas dan demografi</legend>
        <PatientText name="fullName" label="Nama lengkap" value={patient?.fullName} maxLength={160} required />
        <PatientText name="aliasName" label="Nama alias" value={patient?.aliasName} maxLength={100} />
        <PatientSelect name="gender" label="Jenis kelamin" options={genderOptions} current={patient?.gender ?? 'UNKNOWN'} required />
        <PatientText name="birthPlace" label="Tempat lahir" value={patient?.birthPlace} maxLength={100} />
        <PatientText name="birthDate" label="Tanggal lahir" type="date" value={dateInput(patient?.birthDate)} required={!unidentified} />
        <label className="patient-flag">
          <input type="checkbox" checked={unidentified} onChange={(event) => setUnidentified(event.target.checked)} />
          Identitas sementara
        </label>
        {!patient && <>
          <PatientText name="nik" label="NIK" maxLength={16} pattern="[0-9]{16}" />
          <PatientText name="passport" label="Nomor paspor" maxLength={64} />
          <PatientText name="bpjs" label="Nomor kartu BPJS lama" maxLength={64} />
        </>}
        <PatientText name="familyCardNumber" label="Nomor KK" value={patient?.familyCardNumber} maxLength={16} pattern="[0-9]{16}" />
        <PatientText name="motherNik" label="NIK ibu" value={patient?.motherNik} maxLength={16} pattern="[0-9]{16}" />
        <PatientText name="ihsPatientId" label="ID IHS SATUSEHAT" value={patient?.ihsPatientId} maxLength={100} />
        <PatientSelect name="maritalStatus" label="Status perkawinan" options={maritalOptions} current={patient?.maritalStatus} />
        <PatientSelect name="religion" label="Agama" options={religionOptions} current={patient?.religion} />
        <PatientSelect name="educationLevel" label="Pendidikan" options={educationOptions} current={patient?.educationLevel} />
        <PatientSelect name="occupationId" label="Pekerjaan" options={toOptions(occupations.items)} current={patient?.occupationId?.toString()} error={occupations.error} />
        <PatientText name="ethnicity" label="Suku" value={patient?.ethnicity} maxLength={100} />
        <PatientSelect name="languageCode" label="Bahasa" options={toOptions(languages.items)} current={patient?.languageCode} error={languages.error} />
        <PatientSelect name="citizenship" label="Kewarganegaraan" options={[['WNI', 'WNI'], ['WNA', 'WNA']]} current={citizenship}
          required onChange={(value) => { setCitizenship(value); setCountry(''); }} />
        <PatientSelect name="countryCode" label="Negara asal" options={toOptions(countries.items.filter(({ code }) => (code === 'ID') === (citizenship === 'WNI')))}
          current={country} onChange={setCountry} error={countries.error} />
      </fieldset>

      <fieldset className="patient-fields" disabled={saving}>
        <legend>Kontak dan alamat</legend>
        <PatientText name="phone" label="Telepon" type="tel" value={patient?.phone} maxLength={32} />
        <PatientText name="email" label="Surel" type="email" value={patient?.email} maxLength={100} />
        <PatientText name="addressLine" label="Alamat" value={patient?.addressLine} maxLength={300} />
        <PatientText name="domicileAddress" label="Alamat domisili" value={patient?.domicileAddress} maxLength={1000} />
        <PatientText name="rt" label="RT" value={patient?.rt} maxLength={5} />
        <PatientText name="rw" label="RW" value={patient?.rw} maxLength={5} />
        {regionFields.map(([name, label], index) => (
          <PatientSelect key={name} name={name} label={label} options={toOptions(regionOptions[index].items)}
            current={region[index]} disabled={index > 0 && !region[index - 1]} error={regionOptions[index].error}
            emptyLabel={index > 0 && !region[index - 1] ? 'Pilih wilayah induk' : '— Pilih —'}
            onChange={(value) => setRegion((current) => current.map((code, pos) => pos < index ? code : pos === index ? value : ''))} />
        ))}
        <PatientText name="postalCode" label="Kode pos" value={patient?.postalCode} maxLength={10} />
        <PatientText name="city" label="Kota (data lama)" value={patient?.city} maxLength={100} />
      </fieldset>

      <fieldset className="patient-fields" disabled={saving}>
        <legend>Klinis dan status</legend>
        <PatientSelect name="bloodType" label="Golongan darah" current={patient?.bloodType}
          options={[['A', 'A'], ['B', 'B'], ['AB', 'AB'], ['O', 'O'], unknown]} />
        <PatientSelect name="rhesus" label="Rhesus" current={patient?.rhesus}
          options={[['POSITIVE', 'Positif'], ['NEGATIVE', 'Negatif'], unknown]} />
        <label className="patient-field"><span>Catatan alergi</span>
          <textarea name="allergiesNote" maxLength={1000} defaultValue={patient?.allergiesNote ?? ''} />
        </label>
        {patient && <>
          <PatientSelect name="patientStatus" label="Status pasien" options={statusOptions} current={status} onChange={setStatus} required />
          {status === 'DECEASED' && <PatientText name="deceasedAt" label="Tanggal meninggal" type="date" value={dateInput(patient.deceasedAt)} required />}
          {status !== 'ACTIVE' && <PatientText name="deactivatedReason" label="Alasan penonaktifan" value={patient.deactivatedReason} maxLength={300} required={patient.isActive} />}
        </>}
      </fieldset>
      {error && <p role="alert" className="patient-error">{error}</p>}
      <div className="patient-actions">
        <button className="patient-primary" disabled={saving} type="submit">
          {saving ? 'Menyimpan…' : patient ? 'Simpan perubahan pasien' : 'Daftarkan pasien'}
        </button>
        {onCancel && <button type="button" disabled={saving} onClick={onCancel}>Batal</button>}
      </div>
    </form>
  );
}
