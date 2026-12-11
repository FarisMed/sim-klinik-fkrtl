export type IdentityType = 'NIK' | 'BPJS_CARD' | 'SATUSEHAT_IHS' | 'PASSPORT' | 'INSURANCE' | 'OTHER';
export type PatientGender = 'MALE' | 'FEMALE' | 'UNKNOWN' | 'UNDETERMINED';

export interface PatientIdentity {
  id: string;
  identityType: string;
  identityNumber: string;
  isPrimary: boolean;
  notes: string | null;
}

export interface PatientItem {
  id: string;
  mrn: string;
  fullName: string;
  gender: PatientGender;
  birthDate: string | null;
  phone: string | null;
  email: string | null;
  addressLine: string | null;
  city: string | null;
  bloodType: string | null;
  rhesus: string | null;
  allergiesNote: string | null;
  isActive: boolean;
  isDummy: boolean;
  identities: PatientIdentity[];
}

export interface PatientProfileFields {
  aliasName?: string | null;
  familyCardNumber?: string | null;
  motherNik?: string | null;
  ihsPatientId?: string | null;
  isUnidentified?: boolean;
  birthPlace?: string | null;
  maritalStatus?: string | null;
  religion?: string | null;
  educationLevel?: string | null;
  occupationId?: number | null;
  ethnicity?: string | null;
  languageCode?: string | null;
  citizenship?: string;
  countryCode?: string | null;
  rt?: string | null;
  rw?: string | null;
  provinceCode?: string | null;
  regencyCode?: string | null;
  districtCode?: string | null;
  villageCode?: string | null;
  postalCode?: string | null;
  domicileAddress?: string | null;
  patientStatus?: string;
  deceasedAt?: string | null;
  deactivatedReason?: string | null;
}

export interface PatientCoverageInput {
  id?: string;
  payerId: string;
  memberNumber: string;
  policyNumber?: string | null;
  coverageClass?: string | null;
  primaryFacilityCode?: string | null;
  primaryFacilityName?: string | null;
  participantStatus?: string | null;
  participantStatusCode?: string | null;
  validFrom?: string | null;
  validUntil?: string | null;
  isDefault?: boolean;
  isActive?: boolean;
  notes?: string | null;
}

export interface PatientRelatedPersonInput {
  id?: string;
  relatedPatientId?: string | null;
  relationship: string;
  relationshipOther?: string | null;
  fullName: string;
  nik?: string | null;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  isEmergencyContact?: boolean;
  isLegalGuardian?: boolean;
  isFinancialGuarantor?: boolean;
  isPrimary?: boolean;
  isActive?: boolean;
  notes?: string | null;
}

export interface PatientDetail extends PatientItem, PatientProfileFields {
  createdAt?: string;
  updatedAt?: string;
  coverages?: Array<PatientCoverageInput & {
    id: string;
    payer: { name: string; payerType: string };
    verificationStatus: string;
    lastVerifiedAt: string | null;
  }>;
  relatedPersons?: Array<PatientRelatedPersonInput & { id: string }>;
}

export interface CreatePatientPayload extends Omit<PatientProfileFields, 'deactivatedReason'> {
  fullName: string;
  gender: PatientGender;
  birthDate: string | null;
  phone?: string | null;
  email?: string | null;
  addressLine?: string | null;
  city?: string | null;
  bloodType?: string | null;
  rhesus?: string | null;
  allergiesNote?: string | null;
  isDummy?: boolean;
  identities?: Array<{
    identityType: IdentityType;
    identityNumber: string;
    isPrimary?: boolean;
  }>;
}

export type UpdatePatientPayload = Partial<Omit<CreatePatientPayload, 'identities' | 'isDummy'>> & {
  deactivatedReason?: string;
  coverage?: PatientCoverageInput;
  relatedPerson?: PatientRelatedPersonInput;
};

export type PatientReferenceKind = 'provinces' | 'regencies' | 'districts' | 'villages' | 'languages' | 'countries' | 'occupations' | 'payers';

export interface PatientReference {
  name: string;
  code?: string;
  id?: number | string;
  postalCode?: string | null;
  payerType?: string;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export async function searchPatients(token: string, query?: string): Promise<PatientItem[]> {
  const params = new URLSearchParams();
  if (query && query.trim()) {
    params.set('q', query.trim());
  }
  const suffix = params.toString() ? `?${params.toString()}` : '';
  const res = await fetch(`${API_BASE}/pat/patients${suffix}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error('Gagal memuat daftar pasien');
  }
  return res.json() as Promise<PatientItem[]>;
}

export async function fetchPatient(token: string, id: string): Promise<PatientDetail> {
  const response = await fetch(`${API_BASE}/pat/patients/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw new Error('Pasien tidak ditemukan atau akses dibatasi.');
  return response.json() as Promise<PatientDetail>;
}

async function savePatient(token: string, payload: CreatePatientPayload | UpdatePatientPayload, id?: string): Promise<PatientItem> {
  const res = await fetch(`${API_BASE}/pat/patients${id ? `/${encodeURIComponent(id)}` : ''}`, {
    method: id ? 'PATCH' : 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(Array.isArray(errBody.message) ? errBody.message.join('. ') : errBody.message || 'Gagal menyimpan data pasien');
  }
  return res.json() as Promise<PatientItem>;
}

export function createPatient(token: string, payload: CreatePatientPayload) {
  return savePatient(token, payload);
}

export function updatePatient(token: string, id: string, payload: UpdatePatientPayload) {
  return savePatient(token, payload, id);
}

export async function fetchPatientReferences(token: string, kind: PatientReferenceKind, parent?: string, signal?: AbortSignal): Promise<PatientReference[]> {
  const query = parent ? `?parent=${encodeURIComponent(parent)}` : '';
  const res = await fetch(`${API_BASE}/pat/patients/references/${kind}${query}`, {
    headers: { Authorization: `Bearer ${token}` }, signal,
  });
  if (!res.ok) throw new Error('Gagal memuat referensi pasien');
  return res.json() as Promise<PatientReference[]>;
}
