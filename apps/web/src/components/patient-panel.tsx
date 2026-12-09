'use client';

import { ClinicBarcodeInput, PrintDocumentButton } from './clinic-print-controls';
import { printPatientIdentity } from '../lib/clinic-print-documents';
import React, { useCallback, useEffect, useState } from 'react';
import { createPatient, fetchPatient, PatientItem, searchPatients } from '../lib/pat-api';

interface PatientPanelProps {
  token: string;
  roleCode: string;
}

export function PatientPanel({ token, roleCode }: PatientPanelProps) {
  const [patients, setPatients] = useState<PatientItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [fullName, setFullName] = useState('');
  const [gender, setGender] = useState<'MALE' | 'FEMALE' | 'UNKNOWN'>('FEMALE');
  const [birthDate, setBirthDate] = useState('1995-05-15');
  const [nik, setNik] = useState('');
  const [bpjsCard, setBpjsCard] = useState('');
  const [phone, setPhone] = useState('');
  const [allergiesNote, setAllergiesNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const canCreate = roleCode === 'ADMIN' || roleCode === 'REGISTRATION';
  const canSearchByIdentity = canCreate;

  const loadPatients = useCallback(
    async (q?: string) => {
      setLoading(true);
      setError(null);
      try {
        const list = await searchPatients(token, q);
        setPatients(list);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal memuat pasien');
      } finally {
        setLoading(false);
      }
    },
    [token],
  );

  useEffect(() => {
    void loadPatients();
  }, [loadPatients]);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    await loadPatients(searchQuery);
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);

    const identities: Array<{
      identityType: 'NIK' | 'BPJS_CARD';
      identityNumber: string;
      isPrimary?: boolean;
    }> = [];

    if (nik.trim()) {
      identities.push({ identityType: 'NIK', identityNumber: nik.trim(), isPrimary: true });
    }
    if (bpjsCard.trim()) {
      identities.push({
        identityType: 'BPJS_CARD',
        identityNumber: bpjsCard.trim(),
        isPrimary: identities.length === 0,
      });
    }

    try {
      const created = await createPatient(token, {
        fullName,
        gender,
        birthDate,
        phone: phone.trim() || undefined,
        allergiesNote: allergiesNote.trim() || undefined,
        isDummy: true,
        identities,
      });
      setSuccessMsg(`Pasien terdaftar dengan No. RM ${created.mrn} (${created.fullName})`);
      setFullName('');
      setNik('');
      setBpjsCard('');
      setPhone('');
      setAllergiesNote('');
      await loadPatients(searchQuery);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pasien');
    } finally {
      setSubmitting(false);
    }
  }

  async function lookupPatient(id: string) {
    setPatients([]);
    setSearchQuery('');
    const person = await fetchPatient(token, id);
    setPatients([person]);
  }

  return (
    <section style={{ background: '#fff', padding: 20, borderRadius: 8, border: '1px solid #e2e8f0' }}>
      <h2 style={{ marginTop: 0 }}>Modul PAT — Master Pasien &amp; Identitas (Dummy)</h2>
      {canCreate && <ClinicBarcodeInput label="Pindai stiker identitas pasien"
        types={['patient']} onLookup={({ id }) => lookupPatient(id)} disabled={loading || submitting} />}

      <form onSubmit={handleSearch} style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <input
          type="text"
          placeholder={
            canSearchByIdentity
              ? 'Cari No. RM, NIK, No. BPJS, Nama, atau No. HP...'
              : 'Cari No. RM, nama, atau No. HP...'
          }
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{ flex: 1, padding: 8, borderRadius: 6, border: '1px solid #cbd5e1' }}
        />
        <button
          type="submit"
          style={{
            padding: '8px 14px',
            borderRadius: 6,
            border: 'none',
            background: '#0f172a',
            color: '#fff',
            cursor: 'pointer',
          }}
        >
          Cari
        </button>
      </form>

      {canCreate && (
        <form
          onSubmit={handleCreate}
          style={{
            background: '#f8fafc',
            padding: 16,
            borderRadius: 8,
            border: '1px solid #e2e8f0',
            marginBottom: 20,
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
            gap: 12,
          }}
        >
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span>Nama Lengkap (Dummy)*</span>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              required
              placeholder="Siti Dummy Rahayu"
              style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span>Jenis Kelamin*</span>
            <select
              value={gender}
              onChange={(e) => setGender(e.target.value as 'MALE' | 'FEMALE' | 'UNKNOWN')}
              style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
            >
              <option value="FEMALE">Perempuan (FEMALE)</option>
              <option value="MALE">Laki-laki (MALE)</option>
              <option value="UNKNOWN">Tidak Diketahui (UNKNOWN)</option>
            </select>
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span>Tanggal Lahir*</span>
            <input
              type="date"
              value={birthDate}
              onChange={(e) => setBirthDate(e.target.value)}
              required
              style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span>NIK Dummy</span>
            <input
              type="text"
              value={nik}
              onChange={(e) => setNik(e.target.value)}
              placeholder="3273000000000001"
              style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span>No. Kartu BPJS Dummy</span>
            <input
              type="text"
              value={bpjsCard}
              onChange={(e) => setBpjsCard(e.target.value)}
              placeholder="0001000000001"
              style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <span>No. Telepon</span>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="081200000000"
              style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
            />
          </label>

          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, gridColumn: '1 / -1' }}>
            <span>Catatan Alergi (Obat / Makanan)</span>
            <input
              type="text"
              value={allergiesNote}
              onChange={(e) => setAllergiesNote(e.target.value)}
              placeholder="Contoh: Alergi Amoxicillin (dummy)"
              style={{ padding: 8, borderRadius: 6, border: '1px solid #cbd5e1', background: '#fff' }}
            />
          </label>

          <div style={{ gridColumn: '1 / -1', display: 'flex', alignItems: 'center', gap: 12 }}>
            <button
              type="submit"
              disabled={submitting}
              style={{
                padding: '9px 16px',
                borderRadius: 6,
                border: 'none',
                background: '#0369a1',
                color: '#fff',
                cursor: 'pointer',
              }}
            >
              {submitting ? 'Menyimpan...' : 'Daftarkan Pasien'}
            </button>
            {successMsg && <span style={{ color: '#15803d', fontSize: 14 }}>{successMsg}</span>}
            {error && <span style={{ color: '#b91c1c', fontSize: 14 }}>{error}</span>}
          </div>
        </form>
      )}

      {loading ? (
        <p style={{ color: '#64748b' }}>Memuat data pasien...</p>
      ) : (
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14 }}>
          <thead>
            <tr style={{ textAlign: 'left', borderBottom: '1px solid #e2e8f0' }}>
              <th style={{ padding: 8 }}>No. RM</th>
              <th style={{ padding: 8 }}>Nama Pasien</th>
              <th style={{ padding: 8 }}>Tgl Lahir</th>
              <th style={{ padding: 8 }}>Identitas</th>
              <th style={{ padding: 8 }}>Alergi</th>
            </tr>
          </thead>
          <tbody>
            {patients.length === 0 ? (
              <tr>
                <td colSpan={5} style={{ padding: 12, color: '#64748b' }}>
                  Belum ada data pasien dummy.
                </td>
              </tr>
            ) : (
              patients.map((p) => (
                <tr key={p.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: 8 }}>
                    <code>{p.mrn}</code>
                    {canCreate && p.isActive && (
                      <div><PrintDocumentButton label="Cetak stiker pasien" makeDocument={() => printPatientIdentity(p)} /></div>
                    )}
                  </td>
                  <td style={{ padding: 8 }}>{p.fullName}</td>
                  <td style={{ padding: 8 }}>{new Date(p.birthDate).toLocaleDateString('id-ID', { timeZone: 'UTC' })}</td>
                  <td style={{ padding: 8 }}>
                    {p.identities.length > 0
                      ? p.identities.map((idn) => `${idn.identityType}: ${idn.identityNumber}`).join(' | ')
                      : '-'}
                  </td>
                  <td style={{ padding: 8 }}>{p.allergiesNote || '-'}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      )}
    </section>
  );
}
