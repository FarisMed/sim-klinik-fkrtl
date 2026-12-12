'use client';

import type { QueueItem } from '../lib/reg-api';
import type { ClinicalSummary, EncounterItem } from '../lib/cln-api';

function ageAtVisit(birthDate: string | null | undefined, visitDate: string | undefined) {
  if (!birthDate || !visitDate) return null;
  const b = birthDate.slice(0, 10), v = visitDate.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(b) || !/^\d{4}-\d{2}-\d{2}$/.test(v) || b > v) return null;
  return Number(v.slice(0, 4)) - Number(b.slice(0, 4)) - (v.slice(5) < b.slice(5) ? 1 : 0);
}

export function ClinicalPatientBanner({ queue, encounter, contextReady, summary }: {
  queue: QueueItem; encounter: EncounterItem | null; contextReady: boolean; summary: ClinicalSummary;
}) {
  const patient = summary.patient;
  const current = encounter?.registrationId === queue.registration.id && encounter.registration.patient.id === patient.id ? encounter : null;
  const details = summary.patient;
  const age = ageAtVisit(details?.birthDate, summary.registration.date);
  const allergyNotes = [...new Set([patient.allergiesNote?.trim(), details?.allergiesNote?.trim()].filter(Boolean))];
  const initials = patient.fullName.trim().split(/\s+/).slice(0, 2).map(s => s[0]?.toUpperCase()).join('');
  const payer = { SELF_PAY: 'Umum', BPJS: 'BPJS', INSURANCE: 'Asuransi' }[queue.registration.payerType];
  return (
    <section aria-label="Identitas dan konteks klinis pasien" className="mb-4 rounded-lg border border-slate-300 bg-white p-3 text-slate-900">
      <div className="flex flex-wrap items-center gap-3">
        <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-teal-800 font-semibold text-white">{initials || '?'}</span>
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-base font-semibold">{patient.fullName}</h3>
          <p className="text-sm">No. RM: {patient.mrn} · {details?.gender === 'MALE' ? 'Laki-laki' : details?.gender === 'FEMALE' ? 'Perempuan' : 'Jenis kelamin belum tersedia'} · {age === null ? 'Umur belum tersedia' : age + ' tahun'}</p>
        </div>
        <div className="text-sm">
          <p>Penjamin kunjungan: {payer || queue.registration.payerType}</p>
          <p>Poli: {queue.polyclinic.name} · Antrean {queue.displayNumber}</p>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <span>Gol. darah: {details?.bloodType || 'Belum tersedia'} {details?.bloodType && details.rhesus ? details.rhesus : ''}</span>
        <span>Registrasi: {queue.registration.registrationNumber}</span>
        <span>RME: {!contextReady ? 'Belum termuat' : current ? current.encounterNumber + ' · ' + current.status : 'Belum ada catatan encounter yang dapat diakses'}</span>
      </div>
      <div role="status" className={allergyNotes.length ? 'mt-2 rounded border border-red-300 bg-red-50 p-2 text-sm text-red-900' : 'mt-2 rounded border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900'}>
        <strong>{allergyNotes.length ? 'Catatan alergi (legacy): ' : 'Status alergi belum terkonfirmasi. '}</strong>
        {allergyNotes.length ? allergyNotes.join(' / ') : 'Lakukan kaji alergi; data kosong bukan berarti tidak ada alergi.'}
      </div>
      <div className="mt-2 text-sm">
        <p>NIK: {patient.maskedNik || 'Tidak ditampilkan'} · IHS: {patient.maskedIhs || 'Tidak ditampilkan'}</p>
        <p>Dokter: {summary.registration.practitioner?.fullName || 'Belum ditugaskan'} · Golongan darah dari master pasien, status verifikasi belum tersedia.</p>
        {summary.allergies.records.length > 0 && <div role="status" className="mt-2 rounded border border-amber-300 bg-amber-50 p-2 text-amber-900">
          <strong>Catatan alergi terstruktur (periksa status):</strong>
          <ul>{summary.allergies.records.map((a,i)=><li key={i}>{a.substanceName} · {a.clinicalStatus} · {a.verificationStatus} {a.criticality || ''}</li>)}</ul>
          {summary.allergies.truncated && <p>Daftar dibatasi 50 catatan; perlu peninjauan lengkap.</p>}
        </div>}
        {summary.allergies.latestReview && <p>Review terakhir: {summary.allergies.latestReview.status} · {new Date(summary.allergies.latestReview.reviewedAt).toLocaleDateString('id-ID')}</p>}
        <p className="text-xs text-slate-600">Status kehamilan menunggu aturan episode dan dating terverifikasi.</p>
      </div>
    </section>
  );
}
