export interface SatuSehatSyncItem {
  id: string;
  resourceType: string;
  localEntityId: string;
  localRefCode: string | null;
  fhirResourceId: string;
  ihsNumber: string | null;
  syncStatus: string;
  syncedAt: string;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export async function resolveSatuSehatIhs(token: string, nik: string, patientId?: string) {
  const res = await fetch(`${API_BASE}/int-ss/patient/resolve-ihs`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ nik, patientId }),
  });
  if (!res.ok) throw new Error('Gagal resolve IHS Number SATUSEHAT');
  return res.json();
}

export async function syncSatuSehatEncounter(
  token: string,
  payload: { encounterId: string; ihsPatientId?: string; ihsPractitionerId?: string },
) {
  const res = await fetch(`${API_BASE}/int-ss/encounter/sync`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Gagal sinkronisasi Encounter FHIR SATUSEHAT');
  }
  return res.json();
}

export async function syncSatuSehatMedication(
  token: string,
  prescriptionId: string,
  resourceType?: 'MedicationRequest' | 'MedicationDispense',
) {
  const res = await fetch(`${API_BASE}/int-ss/medication/sync`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ prescriptionId, resourceType }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Gagal sinkronisasi Medication FHIR SATUSEHAT');
  }
  return res.json();
}

export async function fetchSatuSehatSyncs(token: string): Promise<SatuSehatSyncItem[]> {
  const res = await fetch(`${API_BASE}/int-ss/syncs`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Gagal memuat riwayat sinkronisasi SATUSEHAT');
  return res.json() as Promise<SatuSehatSyncItem[]>;
}
