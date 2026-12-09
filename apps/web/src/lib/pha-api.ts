export interface MedicineItem {
  id: string;
  code: string;
  kfaCode: string | null;
  name: string;
  genericName: string | null;
  dosageForm: string;
  strength: string | null;
  unit: string;
  unitPrice: string | number;
  minStock: number;
  totalStock: number;
  isLowStock: boolean;
}

export interface PrescriptionItemDetail {
  id: string;
  quantity: number;
  dispensedQty: number;
  dosageSigna: string;
  route: string;
  unitPrice: string | number;
  subtotal: string | number;
  medicine: {
    id: string;
    code: string;
    name: string;
    unit: string;
    strength?: string | null;
  };
}

export type PrescriptionReleaseStatus = 'READY' | 'RME_PENDING' | 'SEP_PENDING' | 'PAYMENT_PENDING' | 'CLOSED';

export interface PrescriptionItem {
  id: string;
  prescriptionNumber: string;
  status: 'ORDERED' | 'VERIFIED' | 'DISPENSED' | 'CANCELLED';
  notes: string | null;
  dispensedAt: string | null;
  releaseStatus?: PrescriptionReleaseStatus;
  serviceTicket?: { displayNumber: string; status: string; lane: 'COMPOUND' | 'NON_COMPOUND' | null } | null;
  encounter: {
    id: string;
    encounterNumber: string;
    registration: {
      id: string;
      registrationNumber: string;
      payerType: string;
      patient: {
        id: string;
        mrn: string;
        fullName: string;
        allergiesNote: string | null;
      };
      polyclinic: {
        code: string;
        name: string;
      };
    };
  };
  items: PrescriptionItemDetail[];
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export async function fetchMedicines(token: string): Promise<MedicineItem[]> {
  const res = await fetch(`${API_BASE}/pha/medicines`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Gagal memuat katalog obat');
  return res.json() as Promise<MedicineItem[]>;
}

export async function fetchPrescriptions(
  token: string, filter?: { visitId: string } | { invoiceId: string } | { prescriptionId: string },
): Promise<PrescriptionItem[]> {
  const query = filter ? `?${new URLSearchParams(filter).toString()}` : '';
  const res = await fetch(`${API_BASE}/pha/prescriptions${query}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Gagal memuat daftar e-Resep');
  return res.json() as Promise<PrescriptionItem[]>;
}

export async function createPrescription(
  token: string,
  payload: {
    encounterId: string;
    requestId?: string;
    notes?: string;
    items: Array<{ medicineId: string; quantity: number; dosageSigna: string }>;
  },
): Promise<PrescriptionItem> {
  const res = await fetch(`${API_BASE}/pha/prescriptions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.message || 'Gagal menerbitkan e-Resep');
  }
  return res.json() as Promise<PrescriptionItem>;
}

async function updatePrescription(
  token: string, prescriptionId: string, action: 'verify' | 'dispense', fallback: string,
): Promise<PrescriptionItem> {
  const res = await fetch(`${API_BASE}/pha/prescriptions/${encodeURIComponent(prescriptionId)}/${action}`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.message || fallback);
  }
  return res.json() as Promise<PrescriptionItem>;
}

export function verifyPrescription(token: string, prescriptionId: string): Promise<PrescriptionItem> {
  return updatePrescription(token, prescriptionId, 'verify', 'Gagal memverifikasi e-resep');
}

export function dispensePrescription(token: string, prescriptionId: string): Promise<PrescriptionItem> {
  return updatePrescription(token, prescriptionId, 'dispense', 'Gagal menyerahkan obat');
}
