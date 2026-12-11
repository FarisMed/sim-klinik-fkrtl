'use client';

import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { ClinicBarcodeInput, PrintDocumentButton } from './clinic-print-controls';
import { PatientProfileForm } from './patient-profile-form';
import { PatientRelations } from './patient-relations';
import { printPatientIdentity } from '../lib/clinic-print-documents';
import { fetchPatient, searchPatients, type PatientDetail, type PatientItem } from '../lib/pat-api';
import './patient-panel.css';

interface PatientPanelProps {
  token: string;
  roleCode: string;
}

export function PatientPanel({ token, roleCode }: PatientPanelProps) {
  const [patients, setPatients] = useState<PatientItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [detail, setDetail] = useState<PatientDetail>();
  const [creating, setCreating] = useState(true);
  const [detailTab, setDetailTab] = useState<'profile' | 'relations'>('profile');
  const [loading, setLoading] = useState(false);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const listRequest = useRef(0);
  const detailRequest = useRef(0);
  const detailHeading = useRef<HTMLHeadingElement>(null);
  const canManage = roleCode === 'ADMIN' || roleCode === 'REGISTRATION';

  const loadPatients = useCallback(async (query?: string) => {
    const request = ++listRequest.current;
    setLoading(true);
    setError('');
    try {
      const list = await searchPatients(token, query);
      if (request === listRequest.current) setPatients(list);
    } catch (err) {
      if (request === listRequest.current) {
        setPatients([]);
        setError(err instanceof Error ? err.message : 'Gagal memuat pasien');
      }
    } finally {
      if (request === listRequest.current) setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadPatients();
    return () => { listRequest.current += 1; detailRequest.current += 1; };
  }, [loadPatients]);

  const detailId = detail?.id;
  useEffect(() => {
    if (detailId) detailHeading.current?.focus();
  }, [detailId]);

  async function openPatient(id: string, refresh = false) {
    const request = ++detailRequest.current;
    setLoadingDetail(true);
    setError('');
    if (!refresh) {
      setCreating(false);
      setDetail(undefined);
      setDetailTab('profile');
      setNotice('');
    }
    try {
      const patient = await fetchPatient(token, id);
      if (request === detailRequest.current) setDetail(patient);
    } catch (err) {
      if (request === detailRequest.current) {
        setDetail(undefined);
        setError(err instanceof Error ? err.message : 'Gagal memuat detail pasien');
      }
    } finally {
      if (request === detailRequest.current) setLoadingDetail(false);
    }
  }

  function closePatient(addAnother = false) {
    detailRequest.current += 1;
    setLoadingDetail(false);
    setDetail(undefined);
    setCreating(addAnother);
    setNotice('');
  }

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await loadPatients(searchQuery);
  }

  async function saved(id: string, mrn: string) {
    await openPatient(id, Boolean(detail));
    setNotice('Data pasien ' + mrn + ' tersimpan.');
    await loadPatients(searchQuery);
  }

  return (
    <section className="patient-panel" aria-labelledby="master-patient-heading">
      <div className="patient-section-heading">
        <h2 id="master-patient-heading">Master Pasien</h2>
        {canManage && <button type="button" className="patient-primary" onClick={() => closePatient(true)}>Tambah pasien</button>}
      </div>
      {canManage && <ClinicBarcodeInput label="Pindai stiker identitas pasien"
        types={['patient']} onLookup={({ id }) => openPatient(id)} disabled={loading || loadingDetail} />}

      <form onSubmit={handleSearch} className="patient-search">
        <label className="patient-field">
          <span>Cari pasien</span>
          <input type="search" placeholder={canManage ? 'Cari No. RM, NIK, No. BPJS, Nama, atau No. HP...' : 'Cari No. RM atau nama...'}
            value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} />
        </label>
        <button type="submit" disabled={loading}>{loading ? 'Mencari…' : 'Cari'}</button>
      </form>
      {error && <p role="alert" className="patient-error">{error}</p>}
      {notice && <p role="status" className="patient-notice">{notice}</p>}

      <div className="patient-table-scroll">
        <table className="patient-table">
          <thead><tr><th>No. RM</th><th>Nama pasien</th><th>Tanggal lahir</th><th>Status</th><th>Aksi</th></tr></thead>
          <tbody>
            {!patients.length && <tr><td colSpan={5}>{loading ? 'Memuat data pasien…' : 'Tidak ada pasien dalam daftar.'}</td></tr>}
            {patients.map((patient) => (
              <tr key={patient.id}>
                <td><code>{patient.mrn}</code></td>
                <td>{patient.fullName}</td>
                <td>{patient.birthDate ? new Date(patient.birthDate).toLocaleDateString('id-ID', { timeZone: 'UTC' }) : 'Belum diketahui'}</td>
                <td>{patient.isActive ? 'Aktif' : 'Nonaktif'}</td>
                <td>
                  <button type="button" onClick={() => void openPatient(patient.id)} aria-label={'Buka detail pasien ' + patient.fullName}>Buka detail</button>
                  {canManage && patient.isActive && <PrintDocumentButton label="Cetak stiker pasien" makeDocument={() => printPatientIdentity(patient)} />}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {loadingDetail && <p role="status">Memuat detail pasien…</p>}
      {canManage && creating && <section className="patient-section">
        <h3>Pasien baru</h3>
        <PatientProfileForm token={token} onSaved={saved} onCancel={() => closePatient()} />
      </section>}

      {detail && <section className="patient-section">
        <div className="patient-section-heading">
          <h3 tabIndex={-1} ref={detailHeading}>{detail.fullName} · {detail.mrn}</h3>
          <button type="button" onClick={() => closePatient()}>Tutup detail</button>
        </div>
        {canManage && <>
          <div className="patient-actions" aria-label="Bagian detail pasien" role="group">
            <button type="button" aria-pressed={detailTab === 'profile'} onClick={() => setDetailTab('profile')}>Profil pasien</button>
            <button type="button" aria-pressed={detailTab === 'relations'} onClick={() => setDetailTab('relations')}>Penjamin dan penanggung jawab</button>
          </div>
          {detailTab === 'profile' ? <>
            {detail.identities.length > 0 && <dl className="patient-identities">
              {detail.identities.map(({ id, identityType, identityNumber }) => (
                <div key={id}><dt>{identityType}</dt><dd>{identityNumber}</dd></div>
              ))}
            </dl>}
            <PatientProfileForm key={detail.id + ':' + detail.updatedAt} token={token} patient={detail} onSaved={saved} />
          </> : <PatientRelations key={detail.id} token={token} patient={detail} reload={() => openPatient(detail.id, true)} />}
        </>}
        {!canManage && <dl className="patient-identities">
          <div><dt>Tanggal lahir</dt><dd>{detail.birthDate?.slice(0, 10) ?? 'Belum diketahui'}</dd></div>
          {detail.bloodType && <div><dt>Golongan darah</dt><dd>{detail.bloodType}</dd></div>}
          {detail.rhesus && <div><dt>Rhesus</dt><dd>{detail.rhesus}</dd></div>}
          {detail.allergiesNote && <div><dt>Catatan alergi</dt><dd>{detail.allergiesNote}</dd></div>}
        </dl>}
      </section>}
    </section>
  );
}
