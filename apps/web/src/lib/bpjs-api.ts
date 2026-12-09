export interface BpjsSepItem {
  id: string;
  sepNumber: string;
  noKartu: string;
  pesertaNama: string | null;
  hakKelas: string | null;
  jenisPelayanan: string;
  poliTujuan: string;
  sepDate: string;
  status: 'ACTIVE' | 'UPDATED' | 'DELETED';
  bridgeMode: string;
  registration: {
    registrationNumber: string;
    patient: { mrn: string; fullName: string };
    polyclinic: { code: string; name: string };
  };
}

export interface BpjsTaskItem {
  id: string;
  kodeBooking: string;
  taskId: number;
  taskName: string;
  timestampMs: string;
  syncStatus: string;
  responseCode: string | null;
  registration: {
    registrationNumber: string;
    patient: { mrn: string; fullName: string };
  };
}

export interface BpjsLogItem {
  id: string;
  serviceType: string;
  endpointPath: string;
  httpMethod: string;
  bridgeMode: string;
  isSuccess: boolean;
  responseCode: string | null;
  durationMs: number | null;
  createdAt: string;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export async function lookupBpjsByKartu(token: string, noKartu: string) {
  const res = await fetch(
    `${API_BASE}/int-bpjs/vclaim/peserta/nokartu?noKartu=${encodeURIComponent(noKartu)}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!res.ok) throw new Error('Gagal cek kepesertaan BPJS');
  return res.json();
}

export async function fetchBpjsSeps(token: string): Promise<BpjsSepItem[]> {
  const res = await fetch(`${API_BASE}/int-bpjs/vclaim/sep`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Gagal memuat daftar SEP BPJS');
  return res.json() as Promise<BpjsSepItem[]>;
}

export async function createBpjsSep(
  token: string,
  payload: {
    registrationId: string;
    noKartu: string;
    poliTujuan: string;
    hakKelas?: 'KELAS_1' | 'KELAS_2' | 'KELAS_3';
    diagAwal?: string;
    noRujukan?: string;
  },
): Promise<BpjsSepItem> {
  const res = await fetch(`${API_BASE}/int-bpjs/vclaim/sep`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Gagal menerbitkan SEP BPJS');
  }
  return res.json() as Promise<BpjsSepItem>;
}

export async function fetchBpjsTasks(token: string): Promise<BpjsTaskItem[]> {
  const res = await fetch(`${API_BASE}/int-bpjs/antrean/tasks`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Gagal memuat riwayat Task Antrean FKRTL');
  return res.json() as Promise<BpjsTaskItem[]>;
}

export async function syncBpjsAntreanTask(
  token: string,
  payload: { registrationId: string; taskId: number; kodeBooking?: string; timestampMs?: number },
): Promise<BpjsTaskItem> {
  const res = await fetch(`${API_BASE}/int-bpjs/antrean/task`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Gagal sinkronisasi Task Antrean FKRTL');
  }
  return res.json() as Promise<BpjsTaskItem>;
}

export async function validateBpjsIcare(token: string, noKartu: string, kodeDokterBpjs?: string) {
  const res = await fetch(`${API_BASE}/int-bpjs/icare/validate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ noKartu, kodeDokterBpjs }),
  });
  if (!res.ok) throw new Error('Gagal validasi iCare BPJS');
  return res.json();
}

export async function fetchBpjsLogs(token: string): Promise<BpjsLogItem[]> {
  const res = await fetch(`${API_BASE}/int-bpjs/logs`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) return [];
  return res.json() as Promise<BpjsLogItem[]>;
}
