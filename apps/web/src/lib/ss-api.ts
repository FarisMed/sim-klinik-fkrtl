export interface SatuSehatSyncItem {
  id: string;
  resourceType: string;
  localEntityId?: string;
  localRefCode: string | null;
  fhirResourceId: string;
  ihsNumber: string | null;
  syncStatus: string;
  syncedAt?: string;
}

export interface ResolveIhsResponse {
  ihsNumber: string;
  nik: string;
  fhirResource: unknown;
  syncRecord: SatuSehatSyncItem;
  metaData?: { code: string; message: string };
}

export interface SyncFhirResponse {
  syncRecord: SatuSehatSyncItem;
  fhirBundle?: unknown;
  fhirResource?: unknown;
  metaData?: { code: string; message: string };
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

async function throwApiError(response: Response, fallback: string): Promise<never> {
  const body = await response.json().catch(() => ({}));
  const message = body && typeof body.message === 'string' ? body.message : fallback;
  throw new Error(message);
}

export async function fetchSatuSehatSyncs(token: string): Promise<SatuSehatSyncItem[]> {
  const response = await fetch(`${API_BASE}/int-ss/syncs`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) return throwApiError(response, 'Gagal memuat riwayat SATUSEHAT');
  return response.json() as Promise<SatuSehatSyncItem[]>;
}

export async function resolveSatuSehatIhs(
  token: string,
  nik: string,
  patientId?: string,
): Promise<ResolveIhsResponse> {
  const response = await fetch(`${API_BASE}/int-ss/patient/resolve-ihs`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ nik, patientId }),
  });
  if (!response.ok) return throwApiError(response, 'Gagal resolve IHS SATUSEHAT');
  return response.json() as Promise<ResolveIhsResponse>;
}

export async function syncSatuSehatEncounter(
  token: string,
  payload: { encounterId: string; ihsPatientId?: string },
): Promise<SyncFhirResponse> {
  const response = await fetch(`${API_BASE}/int-ss/encounter/sync`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) return throwApiError(response, 'Gagal sinkronisasi Encounter SATUSEHAT');
  return response.json() as Promise<SyncFhirResponse>;
}

export async function syncSatuSehatMedication(
  token: string,
  prescriptionId: string,
): Promise<SyncFhirResponse> {
  const response = await fetch(`${API_BASE}/int-ss/medication/sync`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ prescriptionId }),
  });
  if (!response.ok) return throwApiError(response, 'Gagal sinkronisasi Medication SATUSEHAT');
  return response.json() as Promise<SyncFhirResponse>;
}
