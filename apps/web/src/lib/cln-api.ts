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
  headCircumferenceCm?: string | number | null;
  midUpperArmCircumferenceCm?: string | number | null;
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
  fetalMovement?: string | null;
  maternalSymptoms?: string | null;
  leopoldFindings?: string | null;
  edema?: string | null;
  obstetricExam?: string | null;
  dangerSigns?: string | null;
  counseling?: string | null;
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

export interface UltrasoundDraftInput {
  reportId?: string;
  supersedesId?: string;
  correctionReason?: string;
  examType: string;
  indication?: string | null;
  approach?: string | null;
  uterusFindings?: string | null;
  adnexaFindings?: string | null;
  cervixLengthMm?: number | null;
  chorionicity?: string | null;
  amnionicity?: string | null;
  conclusion?: string | null;
  measurements: { fetusId: string; bpdMm?: number | null; hcMm?: number | null; acMm?: number | null;
    flMm?: number | null; crlMm?: number | null; efwGrams?: number | null; gestationalAgeDays?: number | null;
    heartRateBpm?: number | null; efwFormula?: string | null; efwFormulaVersion?: string | null;
    presentation?: string | null; placentaLocation?: string | null; amnioticFluidMethod?: string | null; amnioticFluidCm?: number | null }[];
}

export interface UltrasoundImage {
  id: string;
  fetusId: string | null;
  examType: string;
  sortOrder: number;
  caption: string;
  includeInPrint: boolean;
}

export interface UpsertEncounterPayload {
  ultrasoundImage?: Omit<UltrasoundImage, 'id'|'fetusId'> & {
    action: 'EDIT'|'REMOVE'; documentId: string; reportId: string; patientId: string; fetusId?: string;
  };
  ultrasoundDraft?: UltrasoundDraftInput;
  finalizeUltrasoundId?: string;
  registrationId: string;
  subjective?: string;
  objective?: string;
  assessment?: string;
  plan?: string;
  clinicalInstruction?: string;
  followUpPlan?: string;
  obstetricAssessment?: ObstetricAssessmentInput;
  fetusCount?: number;
  fetalAssessment?: { fetusId: string; heartRateBpm?: number; presentation?: string; movement?: string; notes?: string };
  pregnancyLink?: { action: 'CREATE' | 'SELECT'; episodeId?: string };
  pregnancyDating?: { method: string; referenceDate: string; gestationalAgeDays: number; supersedesId?: string; notes: string };
  vitalSign?: {
    systolicBp?: number;
    diastolicBp?: number;
    heartRate?: number;
    respiratory?: number;
    temperatureC?: number;
    spo2?: number;
    weightKg?: number;
    heightCm?: number;
    headCircumferenceCm?: number;
    midUpperArmCircumferenceCm?: number;
    measuredAt?: string;
    heightMeasurementMethod?: 'RECUMBENT_LENGTH' | 'STANDING_HEIGHT';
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

type ClinicalDecimal = string | number | null;
export interface PediatricVitalObservation {
  id: string;
  measuredAt: string | null;
  recordedAt: string;
  weightKg: ClinicalDecimal;
  heightCm: ClinicalDecimal;
  headCircumferenceCm: ClinicalDecimal;
  midUpperArmCircumferenceCm: ClinicalDecimal;
  heightMeasurementMethod: string | null;
  weightMeasurementMethod: string | null;
}

export interface PediatricVisit {
  id: string;
  status: string;
  registration: { registrationDate: string };
  vitalSigns: PediatricVitalObservation[];
  e02ClnPediatricAssessmentEncounterId: {
    assessmentType: string; historySource: string | null;
    neonatalFeeding: string | null; neonatalJaundice: string | null;
    elimination: string | null; sleepHistory: string | null; activity: string | null;
    schoolHistory: string | null; neonatalScreening: string | null; notes: string | null;
  } | null;
}

export interface PediatricContext {
  demographics?: { birthDate: string | null; gender: string };
  uatSynthetic?: boolean;
  currentEncounterId: string;
  visits: PediatricVisit[];
  truncated: boolean;
}

export interface SpecialtyContext {
  context: { patientId: string; registrationId: string; encounterId: string | null; encounterVersion: string | null };
  specialty: 'OBGYN' | 'GENERAL' | 'PEDIATRIC';
  episodes: { id: string; estimatedStartDate: string | null; createdAt: string }[];
  mode: 'SHARED_SOAP' | 'PREGNANCY_LINKED' | 'PEDIATRIC_LINKED';
  pediatric?: PediatricContext;
  pregnancy: {
    imageLimit: number; imageBytes: number;
    id: string; status: string; verificationStatus: string;
    estimatedStartDate: string | null; endDate: string | null;
    dating: { id: string; method: string; referenceDate: string; gestationalAgeDays: number | null;
      estimatedDueDate: string; hpht: string | null } | null;
    fetuses: { id: string; fetusNumber: number; label: string | null; status: string }[];
    visits: { id: string; status: string; registration: { registrationDate: string };
      vitalSigns: (Pick<VitalSignItem, 'id' | 'recordedAt' | 'systolicBp' | 'diastolicBp' | 'heartRate' | 'respiratory' | 'temperatureC' | 'spo2' | 'weightKg'> & { measuredAt: string | null })[];
      e02ClnFetalAssessmentEncounterId: { id: string; fetusId: string; assessedAt: string; heartRateBpm: number | null; presentation: string | null; movement: string | null; notes: string | null }[];
      obstetricAssessment: {
      gravida: number | null; para: number | null; abortus: number | null; hpht: string | null;
      gestationalAgeWeeks: number | null; gestationalAgeDays: number | null; fundalHeightCm: ClinicalDecimal;
      fetalHeartRateBpm: number | null; fetalMovement: string | null; maternalSymptoms: string | null;
      leopoldFindings: string | null; edema: string | null; obstetricExam: string | null;
      dangerSigns: string | null; counseling: string | null;
    } | null }[];
    reports: {
      id: string; examType: string; examAt: string | null; indication: string | null; approach: string | null;
      uterusFindings: string | null; adnexaFindings: string | null; cervixLengthMm: ClinicalDecimal;
      fetalCount: number | null; chorionicity: string | null; amnionicity: string | null;
      images: UltrasoundImage[];
      diagnosticReport: {
        encounter: { encounterNumber: string; practitioner: PractitionerIdentity | null;
          registration: { patient: { fullName: string; mrn: string; birthDate: string | null } } };
        verifiedBy: PractitionerIdentity | null;
        id: string; encounterId: string; title: string; status: string; conclusion: string | null; supersedesId: string | null; verifiedAt: string | null; superseded: boolean };
      measurements: { id: string; fetusId: string; measuredAt: string; gestationalAgeDays: number | null;
        bpdMm: ClinicalDecimal; hcMm: ClinicalDecimal; acMm: ClinicalDecimal; flMm: ClinicalDecimal;
        crlMm: ClinicalDecimal; efwGrams: ClinicalDecimal; efwFormula: string | null; efwFormulaVersion: string | null;
        presentation: string | null; placentaLocation: string | null; amnioticFluidMethod: string | null;
        amnioticFluidCm: ClinicalDecimal; heartRateBpm: number | null }[];
      measurementsTruncated: boolean;
    }[];
    truncated: boolean;
  } | null;
}

export async function fetchSpecialtyContext(token: string, patientId: string, registrationId: string,
  encounterId: string, encounterVersion: string, signal: AbortSignal): Promise<SpecialtyContext> {
  const response = await fetch(
    `${API_BASE}/cln/patients/${encodeURIComponent(patientId)}/registrations/${encodeURIComponent(registrationId)}/specialty-context`,
    { headers: { Authorization: `Bearer ${token}` }, signal, cache: 'no-store' });
  if (!response.ok) throw new Error('Konteks spesialistik tidak tersedia.');
  const result = await response.json() as SpecialtyContext;
  if (result.context.patientId !== patientId || result.context.registrationId !== registrationId ||
      result.context.encounterId !== encounterId || result.context.encounterVersion !== encounterVersion) {
    throw new Error('Konteks telah berubah. Muat ulang kunjungan.');
  }
  return result;
}

type PractitionerIdentity = { fullName: string; sipNumber: string | null };
export type PregnancyData = NonNullable<SpecialtyContext['pregnancy']>;
export type UltrasoundReport = PregnancyData['reports'][number];
export type UltrasoundScope = { token: string; patientId: string; registrationId: string };
export type ReportPreview = {
  report: UltrasoundReport; official: boolean; clinic: { name: string; address?: string } | null;
  dating: PregnancyData['dating'];
};

export async function ultrasoundResource(scope: UltrasoundScope, reportId: string, imageId?: string, official = false) {
  const route = [scope.patientId, scope.registrationId, reportId, imageId].map(id => encodeURIComponent(id ?? ''));
  const url = API_BASE + '/cln/patients/' + route[0] + '/registrations/' + route[1] + '/ultrasound/' + route[2];
  const res = await fetch(url + (imageId ? '/images/' + route[3] : '/preview?official=' + official), {
    method: imageId ? 'GET' : 'POST', cache: 'no-store', headers: { Authorization: 'Bearer ' + scope.token },
  });
  if (!res.ok) throw new Error('Akses ditolak atau laporan berubah. Muat ulang kunjungan.');
  return res;
}

export async function uploadUltrasound(scope: UltrasoundScope, reportId: string, revision: string,
  file: File, examType: string, fetusId: string): Promise<EncounterItem> {
  const data = new FormData();
  data.append('registrationId', scope.registrationId);
  data.append('ultrasoundImage[patientId]', scope.patientId);
  data.append('ultrasoundImage[reportId]', reportId);
  data.append('ultrasoundImage[action]', 'ADD');
  data.append('ultrasoundImage[examType]', examType);
  if (fetusId) data.append('ultrasoundImage[fetusId]', fetusId);
  data.append('image', file, 'usg');
  const res = await fetch(API_BASE + '/cln/ultrasound/images', { method: 'POST', body: data,
    headers: { Authorization: 'Bearer ' + scope.token, 'If-Match': revision, 'Idempotency-Key': crypto.randomUUID() } });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(res.status === 413 ? 'Citra terlalu besar.' : body.message || 'Gagal mengunggah citra.');
  }
  return res.json();
}
