'use client';

import { AlertTriangle, ShieldAlert } from 'lucide-react';
import type { QueueItem } from '../lib/reg-api';
import type { ClinicalSummary, EncounterItem } from '../lib/cln-api';
import { Badge } from './ui/badge';

function ageAtVisit(birth:string|null|undefined,visit:string){
 if(!birth)return 'Umur belum tersedia';
 const b=new Date(birth.slice(0,10)+'T00:00:00Z'),v=new Date(visit.slice(0,10)+'T00:00:00Z');
 if(!Number.isFinite(+b)||!Number.isFinite(+v)||b>v)return 'Umur belum tersedia';
 let months=(v.getUTCFullYear()-b.getUTCFullYear())*12+v.getUTCMonth()-b.getUTCMonth();
 if(v.getUTCDate()<b.getUTCDate())months--;
 const anchor=new Date(b);anchor.setUTCDate(1);anchor.setUTCMonth(anchor.getUTCMonth()+months);
 const last=new Date(Date.UTC(anchor.getUTCFullYear(),anchor.getUTCMonth()+1,0)).getUTCDate();
 anchor.setUTCDate(Math.min(b.getUTCDate(),last));
 const days=Math.floor((+v-+anchor)/86400000);
 return [months>=12?Math.floor(months/12)+' th':null,months%12+' bl',days+' hr'].filter(Boolean).join(' ');
}

function formatBirthDate(value: string | null | undefined) {
  if (!value) return 'Tanggal lahir belum tersedia';

  const date = new Date(value.slice(0, 10) + 'T00:00:00Z');

  if (!Number.isFinite(+date)) {
    return 'Tanggal lahir belum tersedia';
  }

  return date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

const payerLabels: Record<string, string> = {
  SELF_PAY: 'Umum',
  BPJS: 'BPJS',
  INSURANCE: 'Asuransi',
};

const registrationLabels: Record<string, string> = {
  REGISTERED: 'Terdaftar',
  IN_PROGRESS: 'Dalam pelayanan',
  COMPLETED: 'Selesai',
  SIGNED: 'Ditandatangani',
  AMENDED: 'Addendum',
};

const encounterPresentation = {
  IN_PROGRESS: {
    label: 'Dalam pelayanan',
    variant: 'clinical-draft',
  },
  SIGNED: {
    label: 'Ditandatangani',
    variant: 'clinical-signed',
  },
  AMENDED: {
    label: 'Addendum',
    variant: 'clinical-amended',
  },
} as const;

export function ClinicalPatientBanner({
  queue,
  encounter,
  contextReady,
  summary,
}: {
  queue: QueueItem;
  encounter: EncounterItem | null;
  contextReady: boolean;
  summary: ClinicalSummary;
}) {
  const p = summary.patient;

  const contextMatches =
    summary.registration.id === queue.registration.id &&
    summary.patient.id === queue.registration.patient.id;

  const current =
    contextReady &&
    contextMatches &&
    encounter?.registrationId === queue.registration.id &&
    encounter.registration.patient.id === p.id
      ? encounter
      : null;

  const notes = p.allergiesNote?.trim();
  const records = summary.allergies.records;
  const hasAllergy = Boolean(notes || records.length);

  const initials = p.fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(x => x[0]?.toUpperCase())
    .join('');

  const gender =
    p.gender === 'MALE'
      ? 'Laki-laki'
      : p.gender === 'FEMALE'
        ? 'Perempuan'
        : 'Jenis kelamin belum tersedia';

  const encounterState = !contextReady
    ? {
        label: 'Konteks belum termuat',
        variant: 'clinical-pending' as const,
      }
    : current
      ? encounterPresentation[current.status] ?? {
          label: 'Status RME belum dikenali',
          variant: 'clinical-unknown' as const,
        }
      : {
          label: 'RME belum tersedia',
          variant: 'clinical-unknown' as const,
        };

  if (!contextMatches) {
    return (
      <section
        aria-label="Konteks klinis tidak sesuai"
        className="fm-patient-banner"
      >
        <div className="fm-allergy fm-allergy-alert" role="alert">
          <ShieldAlert size={18} aria-hidden="true" />
          <div>
            <strong>Konteks klinis tidak sesuai</strong>
            <p>Identitas pasien tidak dapat ditampilkan.</p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Identitas dan konteks klinis pasien"
      className="fm-patient-banner"
    >
      <div className="fm-patient-banner-heading">
        <div className="fm-patient-identity">
          <span aria-hidden="true" className="fm-patient-avatar">
            {initials || '?'}
          </span>

          <div className="fm-patient-identity-text">
            <h3>{p.fullName}</h3>

            <p className="fm-patient-mrn">
              No. RM: {p.mrn} · {queue.polyclinic.name} · {queue.displayNumber}
            </p>

            <p className="fm-patient-demography">
              {gender}
              {' · '}
              {ageAtVisit(p.birthDate, summary.registration.date)}
              {' · '}
              {formatBirthDate(p.birthDate)}
            </p>
          </div>
        </div>

        <div className="fm-patient-rme-status">
          <span className="fm-patient-label">Status RME</span>
          <Badge variant={encounterState.variant}>
            {encounterState.label}
          </Badge>
        </div>
      </div>

      <div
        className={
          'fm-allergy ' +
          (hasAllergy
            ? 'fm-allergy-alert'
            : 'fm-allergy-unknown')
        }
        role="status"
      >
        <AlertTriangle size={18} aria-hidden="true" />

        <div className="fm-allergy-content">
          <strong>
            {hasAllergy
              ? 'PERINGATAN ALERGI'
              : 'ALERGI BELUM TERKONFIRMASI'}
          </strong>

          {notes && <p>{notes}</p>}

          {records.length > 0 && (
            <p>
              {records.map(a => a.substanceName).join(' · ')}
            </p>
          )}

          {!hasAllergy && (
            <p>
              Lakukan kaji alergi; data kosong bukan berarti
              tidak ada alergi.
            </p>
          )}

          {summary.allergies.truncated && (
            <p className="fm-allergy-incomplete">
              Perhatian: daftar alergi belum lengkap.
            </p>
          )}
        </div>
      </div>

      <details className="fm-patient-details">
        <summary>Detail identitas &amp; keselamatan</summary>
        <div className="fm-patient-details-content">
          <dl className="fm-patient-visit-grid">
            <div>
              <dt>Penjamin</dt>
              <dd>
                {payerLabels[summary.registration.payerType] ||
                  summary.registration.payerType}
              </dd>
            </div>

            <div>
              <dt>Poliklinik</dt>
              <dd>{queue.polyclinic.name}</dd>
            </div>

            <div>
              <dt>Antrean</dt>
              <dd>{queue.displayNumber}</dd>
            </div>

            <div>
              <dt>Registrasi</dt>
              <dd>{queue.registration.registrationNumber}</dd>
            </div>

            <div>
              <dt>Dokter kunjungan</dt>
              <dd>
                {summary.registration.practitioner?.fullName ||
                  'Belum ditugaskan'}
              </dd>
            </div>

            <div>
              <dt>Status registrasi</dt>
              <dd>
                {registrationLabels[summary.registration.status] ||
                  summary.registration.status}
              </dd>
            </div>
          </dl>
          <dl className="fm-patient-details-grid">
            <div>
              <dt>NIK</dt>
              <dd>{p.maskedNik || 'Tidak ditampilkan'}</dd>
            </div>

            <div>
              <dt>IHS</dt>
              <dd>{p.maskedIhs || 'Tidak ditampilkan'}</dd>
            </div>

            <div>
              <dt>Golongan darah</dt>
              <dd>
                {p.bloodType || 'Belum tersedia'}
                {p.bloodType && p.rhesus ? ' ' + p.rhesus : ''}
                {' (status verifikasi belum tersedia)'}
              </dd>
            </div>

            <div>
              <dt>Nomor encounter</dt>
              <dd>
                {!contextReady
                  ? 'Belum termuat'
                  : current?.encounterNumber ||
                    'Belum ada encounter yang dapat diakses'}
              </dd>
            </div>
          </dl>

          {records.length > 0 && (
            <div className="fm-patient-allergy-records">
              <h4>Detail catatan alergi</h4>
              <ul>
                {records.map((a, i) => (
                  <li key={i}>
                    <strong>{a.substanceName}</strong>
                    {' · '}
                    {a.clinicalStatus}
                    {' · '}
                    {a.verificationStatus}
                    {a.criticality ? ' · ' + a.criticality : ''}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {summary.allergies.latestReview && (
            <p>
              Review alergi: {summary.allergies.latestReview.status}
              {' · '}
              {new Date(
                summary.allergies.latestReview.reviewedAt
              ).toLocaleDateString('id-ID')}
            </p>
          )}


        </div>
      </details>
    </section>
  );
}
