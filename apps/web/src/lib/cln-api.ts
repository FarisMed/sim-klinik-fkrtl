export interface VitalSignItem {
  id: string;
  systolicBp: number | null;
  diastolicBp: number | null;
  heartRate: number | null;
  respiratory: number | null;
  temperatureC: string | number | null;
  spo2: number | null;
  weightKg: string | number | null;
  heightCm: string | number | null;
  painScale: number | null;
  notes: string | null;
  recordedAt: string;
}

export interface DiagnosisItem {
  id: string;
  icd10Code: string;
  icd10Name: string;
  diagnosisType: 'PRIMARY' | 'SECONDARY' | 'COMPLICATION';
  clinicalNote: string | null;
}

export interface ProcedureItem {
  id: string;
  icd9cmCode: string | null;
  procedureName: string;
  quantity: number;
  unitPrice: string | number;
  clinicalNote: string | null;
}

export interface AddendumItem {
  id: string;
  reason: string;
  addendumNote: string;
  createdAt: string;
}

export interface ObstetricAssessmentInput {
  hpht?: string | null;
  gravida?: number | null;
  para?: number | null;
  abortus?: number | null;
  gestationalAgeWeeks?: number | null;
  gestationalAgeDays?: number | null;
  fundalHeightCm?: number | null;
  fetalHeartRateBpm?: number | null;
  ultrasoundFindings?: string | null;
}

export type ObstetricAssessment = Omit<ObstetricAssessmentInput, 'fundalHeightCm'> & {
  fundalHeightCm?: string | number | null;
};

export interface EncounterItem {
  id: string;
  encounterNumber: string;
  registrationId: string;
  status: 'IN_PROGRESS' | 'SIGNED' | 'AMENDED';
  subjective: string | null;
  objective: string | null;
  assessment: string | null;
  plan: string | null;
  clinicalInstruction: string | null;
  followUpPlan: string | null;
  signedAt: string | null;
  updatedAt: string;
  practitioner: { id: string } | null;
  registration: {
    id: string;
    registrationNumber: string;
    registrationDate: string;
    payerType: string;
    chiefComplaint: string | null;
    patient: {
      id: string;
      mrn: string;
      fullName: string;
      gender: string;
      birthDate: string;
      bloodType: string | null;
      rhesus: string | null;
      allergiesNote: string | null;
    };
    polyclinic: {
      id: string;
      code: string;
      name: string;
    };
  };
  obstetricAssessment: ObstetricAssessment | null;
  vitalSigns: VitalSignItem[];
  diagnoses: DiagnosisItem[];
  procedures: ProcedureItem[];
  addendums: AddendumItem[];
}

export interface UpsertEncounterPayload {
  registrationId: string;
  subjective?: string;
  objective?: string;
  assessment?: string;
  plan?: string;
  clinicalInstruction?: string;
  followUpPlan?: string;
  obstetricAssessment?: ObstetricAssessmentInput;
  vitalSign?: {
    systolicBp?: number;
    diastolicBp?: number;
    heartRate?: number;
    respiratory?: number;
    temperatureC?: number;
    spo2?: number;
    weightKg?: number;
    heightCm?: number;
    painScale?: number;
    notes?: string;
  };
  diagnoses?: Array<{
    icd10Code: string;
    icd10Name: string;
    diagnosisType?: 'PRIMARY' | 'SECONDARY' | 'COMPLICATION';
    clinicalNote?: string;
  }>;
  procedures?: Array<{
    icd9cmCode?: string;
    procedureName: string;
    quantity?: number;
    unitPrice?: number;
    clinicalNote?: string;
  }>;
}

export function clinicalErrorStatus(error:unknown):number|undefined {
  return typeof error==='object'&&error!==null&&'status' in error ? Number(error.status) : undefined;
}
export function isClinicalAccessDenied(error:unknown):boolean {
  return [401,403,404].includes(clinicalErrorStatus(error)??0);
}
export function isClinicalTransient(error:unknown):boolean {
  return error instanceof TypeError||[408,429,500,502,503,504].includes(clinicalErrorStatus(error)??0);
}
const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export async function fetchEncounterByRegistration(
  token: string,
  registrationId: string,
  signal?: AbortSignal,
): Promise<EncounterItem | null> {
  const res = await fetch(`${API_BASE}/cln/encounters/by-registration/${registrationId}`, {
    headers: { Authorization: `Bearer ${token}` }, signal, cache:'no-store',
  });
  if (res.status === 404) {
    return null;
  }
  if (!res.ok) {
    throw new Error('Gagal memuat catatan klinis kunjungan');
  }
  return res.json() as Promise<EncounterItem>;
}

export async function upsertEncounter(
  token: string,
  payload: UpsertEncounterPayload,
  expectedVersion?: string,
  idempotencyKey?: string,
): Promise<EncounterItem> {
  const res = await fetch(`${API_BASE}/cln/encounters`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(expectedVersion ? { 'If-Match': expectedVersion } : {}),
      ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw Object.assign(new Error(errBody.message || 'Gagal menyimpan catatan RME'), { status: res.status });
  }
  return res.json() as Promise<EncounterItem>;
}

export interface EncounterPharmacyTicket {
  id: string;
  prescriptionNumber: string;
  serviceTicket: { displayNumber: string; status: string; lane: 'COMPOUND' | 'NON_COMPOUND' | null } | null;
}

export async function fetchEncounterPharmacyTickets(token: string, encounterId: string): Promise<EncounterPharmacyTicket[]> {
  const response = await fetch(`${API_BASE}/cln/encounters/${encodeURIComponent(encounterId)}/pharmacy-tickets`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw new Error('Tiket farmasi kunjungan tidak tersedia.');
  return response.json() as Promise<EncounterPharmacyTicket[]>;
}

export async function signEncounter(token: string, encounterId: string, expectedVersion: string): Promise<EncounterItem> {
  const res = await fetch(`${API_BASE}/cln/encounters/${encounterId}/sign`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'If-Match': expectedVersion },
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.message || 'Gagal melakukan Final Sign RME');
  }
  return res.json() as Promise<EncounterItem>;
}

export async function createEncounterAddendum(
  token: string,
  encounterId: string,
  reason: string,
  addendumNote: string,
): Promise<EncounterItem> {
  const res = await fetch(`${API_BASE}/cln/encounters/${encounterId}/addendums`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ reason, addendumNote }),
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.message || 'Gagal menambahkan addendum RME');
  }
  return res.json() as Promise<EncounterItem>;
}

export interface ClinicalSummary {
  patient: { id: string; mrn: string; fullName: string; gender: string; birthDate: string | null;
    bloodType: string | null; rhesus: string | null; allergiesNote: string | null; maskedNik: string | null; maskedIhs: string | null };
  registration: { id: string; number: string; date: string; payerType: string; status: string;
    polyclinic: { id: string; code: string; name: string }; practitioner: { id: string; fullName: string } | null };
  encounter: { id: string; number: string; status: string; signedAt: string | null } | null;
  allergies: { records: { substanceName: string; clinicalStatus: string; verificationStatus: string; criticality: string | null }[];
    truncated: boolean; latestReview: { status: string; reviewedAt: string } | null };
}
export async function fetchClinicalSummary(token: string, patientId: string, registrationId: string, signal: AbortSignal): Promise<ClinicalSummary> {
  const response = await fetch(`${API_BASE}/cln/patients/${encodeURIComponent(patientId)}/registrations/${encodeURIComponent(registrationId)}/summary`, {
    headers: { Authorization: `Bearer ${token}` }, signal, cache: 'no-store',
  });
  if (!response.ok) throw Object.assign(new Error(response.status === 404 || response.status === 403 ? 'Akses konteks klinis tidak tersedia.' : 'Gagal memuat ringkasan klinis.'),{status:response.status});
  const result = await response.json() as ClinicalSummary;
  if (result.patient.id !== patientId || result.registration.id !== registrationId) throw Object.assign(new Error('Konteks klinis tidak cocok.'),{status:403});
  return result;
}
