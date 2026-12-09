export type IdentityType = 'NIK' | 'BPJS_CARD' | 'SATUSEHAT_IHS' | 'PASSPORT' | 'INSURANCE';

export interface PatientIdentity {
  id: string;
  identityType: IdentityType;
  identityNumber: string;
  isPrimary: boolean;
  notes: string | null;
}

export interface PatientItem {
  id: string;
  mrn: string;
  fullName: string;
  gender: 'MALE' | 'FEMALE' | 'UNKNOWN';
  birthDate: string;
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

export interface CreatePatientPayload {
  fullName: string;
  gender: 'MALE' | 'FEMALE' | 'UNKNOWN';
  birthDate: string;
  phone?: string;
  addressLine?: string;
  city?: string;
  allergiesNote?: string;
  isDummy?: boolean;
  identities?: Array<{
    identityType: IdentityType;
    identityNumber: string;
    isPrimary?: boolean;
  }>;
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

export async function fetchPatient(token: string, id: string): Promise<PatientItem> {
  const response = await fetch(`${API_BASE}/pat/patients/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw new Error('Pasien tidak ditemukan atau akses dibatasi.');
  return response.json() as Promise<PatientItem>;
}

export async function createPatient(token: string, payload: CreatePatientPayload): Promise<PatientItem> {
  const res = await fetch(`${API_BASE}/pat/patients`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.message || 'Gagal mendaftarkan pasien baru');
  }
  return res.json() as Promise<PatientItem>;
}
