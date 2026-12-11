'use client';

import { type FormEvent, useRef, useState } from 'react';
import {
  searchPatients, updatePatient, type PatientCoverageInput, type PatientDetail,
  type PatientItem, type PatientRelatedPersonInput, type UpdatePatientPayload,
} from '../lib/pat-api';
import { dateInput, formText, optionalText, PatientFlag, PatientSelect, PatientText, usePatientReferences } from './patient-profile-form';

const relationshipOptions = [
  ['FATHER', 'Ayah'], ['MOTHER', 'Ibu'], ['PARENT', 'Orang tua'], ['SPOUSE', 'Pasangan'],
  ['CHILD', 'Anak'], ['SIBLING', 'Saudara kandung'], ['GRANDPARENT', 'Kakek / nenek'],
  ['GRANDCHILD', 'Cucu'], ['GUARDIAN', 'Wali'], ['RELATIVE', 'Kerabat'], ['OTHER', 'Lainnya'],
] as const;

type Coverage = NonNullable<PatientDetail['coverages']>[number];
type RelatedPerson = NonNullable<PatientDetail['relatedPersons']>[number];
type DetailsProps = { token: string; patient: PatientDetail; reload: () => Promise<void> };
const verificationLabels: Record<string, string> = {
  UNVERIFIED: 'Belum diverifikasi', PENDING: 'Dalam proses', VERIFIED: 'Terverifikasi', FAILED: 'Verifikasi gagal',
};

function useRelatedSave(token: string, patientId: string, reload: () => Promise<void>) {
  const busy = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  async function save(payload: UpdatePatientPayload, done: () => void) {
    if (busy.current) return;
    busy.current = true;
    setSaving(true);
    setError('');
    try {
      await updatePatient(token, patientId, payload);
      done();
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan perubahan');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }
  return { saving, error, save };
}

function CoverageEditor({ token, patient, initial, reload, close }: DetailsProps & { initial?: Coverage; close: () => void }) {
  const payers = usePatientReferences(token, 'payers');
  const { saving, error, save } = useRelatedSave(token, patient.id, reload);
  const [payerId, setPayerId] = useState(initial?.payerId ?? '');
  const payerType = payers.items.find((payer) => payer.id === payerId)?.payerType ?? (payerId === initial?.payerId ? initial.payer.payerType : undefined);
  const isJkn = payerType === 'JKN';
  const options = payers.items.map(({ id, name }) => [String(id), name] as const);
  if (initial && !options.some(([id]) => id === initial.payerId)) {
    options.push([initial.payerId, initial.payer.name + ' (tersimpan)']);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const read = (name: string) => optionalText(data, name);
    const coverage: PatientCoverageInput = {
      id: initial?.id, payerId, memberNumber: formText(data, 'memberNumber'),
      policyNumber: read('policyNumber'), coverageClass: read('coverageClass'),
      primaryFacilityCode: read('primaryFacilityCode'), primaryFacilityName: read('primaryFacilityName'),
      participantStatus: read('participantStatus'), participantStatusCode: read('participantStatusCode'),
      validFrom: read('validFrom'), validUntil: read('validUntil'), notes: read('notes'),
      isDefault: data.has('isDefault'), isActive: data.has('isActive'),
    };
    void save({ coverage }, close);
  }

  return <form className="patient-editor" onSubmit={submit}>
    <fieldset className="patient-fields" disabled={saving}>
      <legend>{initial ? 'Ubah kepesertaan' : 'Tambah kepesertaan'}</legend>
      <PatientSelect name="payerId" label="Penjamin" options={options} current={payerId} onChange={setPayerId} error={payers.error} required
        emptyLabel={options.length ? '— Pilih penjamin —' : 'Belum ada penjamin aktif'} />
      <PatientText name="memberNumber" label={isJkn ? 'Nomor peserta JKN (13 digit)' : 'Nomor peserta'} value={initial?.memberNumber} maxLength={isJkn ? 13 : 50} pattern={isJkn ? '[0-9]{13}' : undefined} required />
      <PatientText name="policyNumber" label="Nomor polis" value={initial?.policyNumber} maxLength={50} />
      <PatientText name="coverageClass" label="Kelas kepesertaan" value={initial?.coverageClass} maxLength={20} />
      <PatientText name="primaryFacilityCode" label="Kode fasilitas primer" value={initial?.primaryFacilityCode} maxLength={30} />
      <PatientText name="primaryFacilityName" label="Nama fasilitas primer" value={initial?.primaryFacilityName} maxLength={100} />
      <PatientText name="participantStatus" label="Status peserta" value={initial?.participantStatus} maxLength={50} />
      <PatientText name="participantStatusCode" label="Kode status peserta" value={initial?.participantStatusCode} maxLength={20} />
      <PatientText name="validFrom" label="Berlaku sejak" type="date" value={dateInput(initial?.validFrom)} />
      <PatientText name="validUntil" label="Berlaku sampai" type="date" value={dateInput(initial?.validUntil)} />
      <PatientText name="notes" label="Catatan" value={initial?.notes} maxLength={2000} />
      <PatientFlag name="isActive" label="Kepesertaan aktif" checked={initial?.isActive ?? true} />
      <PatientFlag name="isDefault" label="Penjamin default" checked={initial?.isDefault} />
    </fieldset>
    {initial && <p>Verifikasi: {verificationLabels[initial.verificationStatus] ?? initial.verificationStatus}
      {initial.lastVerifiedAt ? ' · ' + dateInput(initial.lastVerifiedAt) : ''}</p>}
    {error && <p role="alert" className="patient-error">{error}</p>}
    <div className="patient-actions">
      <button className="patient-primary" disabled={saving || !payerId} type="submit">{saving ? 'Menyimpan…' : 'Simpan kepesertaan'}</button>
      <button type="button" disabled={saving} onClick={close}>Batal</button>
    </div>
  </form>;
}

function RelatedEditor({ token, patient, initial, reload, close }: DetailsProps & { initial?: RelatedPerson; close: () => void }) {
  const { saving, error, save } = useRelatedSave(token, patient.id, reload);
  const [link, setLink] = useState(initial?.relatedPatientId ?? '');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PatientItem[]>([]);
  const [lookupMessage, setLookupMessage] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [emergency, setEmergency] = useState(initial?.isEmergencyContact ?? true);
  const [active, setActive] = useState(initial?.isActive ?? true);

  async function lookup() {
    if (!query.trim() || lookingUp) return;
    setLookingUp(true);
    setLookupMessage('');
    try {
      const matches = (await searchPatients(token, query)).filter(({ id }) => id !== patient.id);
      setResults(matches);
      if (!matches.length) setLookupMessage('Pasien terkait tidak ditemukan.');
    } catch {
      setLookupMessage('Pencarian pasien terkait gagal.');
    } finally {
      setLookingUp(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const read = (name: string) => optionalText(data, name);
    const relatedPerson: PatientRelatedPersonInput = {
      id: initial?.id, relatedPatientId: link || null, relationship: formText(data, 'relationship'),
      relationshipOther: read('relationshipOther'), fullName: formText(data, 'fullName'),
      nik: read('nik'), phone: read('phone'), email: read('email'), address: read('address'), notes: read('notes'),
      isEmergencyContact: emergency, isActive: active, isPrimary: data.has('isPrimary'),
      isLegalGuardian: data.has('isLegalGuardian'), isFinancialGuarantor: data.has('isFinancialGuarantor'),
    };
    void save({ relatedPerson }, close);
  }

  return <form className="patient-editor" onSubmit={submit}>
    <fieldset className="patient-fields" disabled={saving}>
      <legend>{initial ? 'Ubah penanggung jawab' : 'Tambah penanggung jawab'}</legend>
      <PatientText name="fullName" label="Nama penanggung jawab" value={initial?.fullName} maxLength={150} required />
      <PatientSelect name="relationship" label="Hubungan" options={relationshipOptions} current={initial?.relationship} required />
      <PatientText name="relationshipOther" label="Hubungan lainnya" value={initial?.relationshipOther} maxLength={100} />
      <PatientText name="nik" label="NIK penanggung jawab" value={initial?.nik} maxLength={16} pattern="[0-9]{16}" />
      <PatientText name="phone" label="Telepon penanggung jawab" type="tel" value={initial?.phone} maxLength={20} required={emergency && active} />
      <PatientText name="email" label="Email penanggung jawab" type="email" value={initial?.email} maxLength={100} />
      <PatientText name="address" label="Alamat penanggung jawab" value={initial?.address} maxLength={1000} />
      <PatientText name="notes" label="Catatan" value={initial?.notes} maxLength={2000} />
      <label className="patient-flag"><input type="checkbox" checked={emergency} onChange={(event) => setEmergency(event.target.checked)} />Kontak darurat</label>
      <label className="patient-flag"><input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} />Kontak aktif</label>
      <PatientFlag name="isLegalGuardian" label="Wali sah" checked={initial?.isLegalGuardian} />
      <PatientFlag name="isFinancialGuarantor" label="Penjamin biaya" checked={initial?.isFinancialGuarantor} />
      <PatientFlag name="isPrimary" label="Penanggung jawab utama" checked={initial?.isPrimary} />
      <div className="patient-link-lookup">
        <label className="patient-field">
          <span>Cari pasien terkait berdasarkan No. RM atau nama</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => {
            if (event.key === 'Enter') { event.preventDefault(); void lookup(); }
          }} />
        </label>
        <button type="button" onClick={() => void lookup()} disabled={lookingUp || !query.trim()}>{lookingUp ? 'Mencari…' : 'Cari pasien terkait'}</button>
      </div>
      {lookupMessage && <p role="status">{lookupMessage}</p>}
      {(link || results.length > 0) && <PatientSelect name="relatedPatientId" label="Pasien terkait" current={link} onChange={setLink}
        options={[
          ...results.map(({ id, mrn, fullName }) => [id, mrn + ' · ' + fullName] as const),
          ...(link && !results.some(({ id }) => id === link) ? [[link, 'Pasien tertaut'] as const] : []),
        ]} emptyLabel="Tidak ditautkan" />}
    </fieldset>
    {error && <p role="alert" className="patient-error">{error}</p>}
    <div className="patient-actions">
      <button className="patient-primary" disabled={saving} type="submit">{saving ? 'Menyimpan…' : 'Simpan penanggung jawab'}</button>
      <button type="button" disabled={saving} onClick={close}>Batal</button>
    </div>
  </form>;
}

export function PatientRelations(props: DetailsProps) {
  const { patient } = props;
  const [editing, setEditing] = useState<{ kind: 'coverage'; initial?: Coverage } | { kind: 'person'; initial?: RelatedPerson }>();
  const close = () => setEditing(undefined);

  return <>
    <section className="patient-section">
      <div className="patient-section-heading">
        <h3>Kepesertaan penjamin</h3>
        <button type="button" disabled={Boolean(editing)} onClick={() => setEditing({ kind: 'coverage' })}>Tambah kepesertaan</button>
      </div>
      {!patient.coverages?.length && <p>Belum ada kepesertaan penjamin.</p>}
      {patient.coverages?.map((coverage) => <div className="patient-relation-row" key={coverage.id}>
        <span><strong>{coverage.payer.name}</strong><br />{coverage.memberNumber} · {coverage.isActive ? 'Aktif' : 'Nonaktif'}{coverage.isDefault ? ' · Default' : ''}</span>
        <button type="button" disabled={Boolean(editing)} onClick={() => setEditing({ kind: 'coverage', initial: coverage })}>Ubah kepesertaan</button>
      </div>)}
      {editing?.kind === 'coverage' && <CoverageEditor {...props} initial={editing.initial} close={close} />}
    </section>

    <section className="patient-section">
      <div className="patient-section-heading">
        <h3>Penanggung jawab dan kontak darurat</h3>
        <button type="button" disabled={Boolean(editing)} onClick={() => setEditing({ kind: 'person' })}>Tambah penanggung jawab</button>
      </div>
      {!patient.relatedPersons?.length && <p>Belum ada penanggung jawab.</p>}
      {patient.relatedPersons?.map((person) => <div className="patient-relation-row" key={person.id}>
        <span><strong>{person.fullName}</strong><br />
          {relationshipOptions.find(([value]) => value === person.relationship)?.[1] ?? person.relationship}
          {person.phone && ' · ' + person.phone}{person.isPrimary ? ' · Utama' : ''}{person.isActive === false ? ' · Nonaktif' : ''}
        </span>
        <button type="button" disabled={Boolean(editing)} onClick={() => setEditing({ kind: 'person', initial: person })}>Ubah penanggung jawab</button>
      </div>)}
      {editing?.kind === 'person' && <RelatedEditor {...props} initial={editing.initial} close={close} />}
    </section>
  </>;
}
