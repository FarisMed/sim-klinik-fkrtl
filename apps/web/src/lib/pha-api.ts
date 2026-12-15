export interface MedicineItem {
  id: string;
  code: string;
  kfaCode: string | null;
  name: string;
  genericName: string | null;
  dosageForm: string;
  strength: string | null;
  unit: string;
  unitsPerPackage?: number | null;
  unitPrice: string | number;
  minStock: number;
  totalStock: number;
  isLowStock: boolean;
  batches?: Array<{ id: string; batchNumber: string; remainingQty: number; expiredDate: string }>;
}

export interface MedicineListFilter {
  q?: string;
}

export type BatchStatus = 'ALL' | 'AVAILABLE' | 'EXPIRED' | 'DEPLETED';
export interface InventoryBatch {
  id: string;
  medicineId: string;
  batchNumber: string;
  expiredDate: string;
  remainingQty: number;
  medicine: { id: string; code: string; name: string; unit: string };
}
export interface InventoryBatchPage {
  items: InventoryBatch[];
  total: number;
  page: number;
  pageSize: number;
  asOfDate: string;
}

export interface StockReceiptRequest {
  /** Generate once for a logical receipt and reuse with the same payload on retries. */
  requestId: string;
  batchNumber: string;
  expiredDate: string;
  quantity: number;
  /** Omit to record an unknown submitted cost; zero is a known zero price. */
  purchasePrice?: number;
  notes?: string;
}

export interface StockInRequest extends StockReceiptRequest {
  medicineId: string;
}

export interface StockReceiptResponse {
  medicineId: string;
  batchId: string;
  batchNumber: string;
  /** Balance at the original receipt, not current stock on a replay. */
  balanceAfter: number;
}

export type StockMovementType =
  | 'IN_PURCHASE' | 'OUT_DISPENSE' | 'ADJUSTMENT' | 'EXPIRED_WRITE_OFF';

export interface StockAdjustmentRequest {
  medicineId: string;
  batchId: string;
  movementType: 'ADJUSTMENT' | 'EXPIRED_WRITE_OFF';
  quantityChange: number;
  reason: string;
}

export interface StockAdjustmentResponse {
  medicineId: string;
  batchId: string;
  movementType: 'ADJUSTMENT' | 'EXPIRED_WRITE_OFF';
  quantityChange: number;
  balanceAfter: number;
}

export interface StockMovementFilter {
  medicineId?: string;
  batchId?: string;
  movementType?: StockMovementType;
  from?: string;
  to?: string;
}

export interface StockMovementItem {
  id: string;
  medicineId: string;
  batchId: string | null;
  movementType: StockMovementType;
  quantity: number;
  balanceAfter: number;
  referenceType: string | null;
  referenceId: string | null;
  notes: string | null;
  createdBy: string | null;
  createdAt: string;
  medicine: { id: string; code: string; name: string; unit: string };
  batch: { id: string; batchNumber: string; expiredDate: string } | null;
}

export type PhaApiErrorKind =
  | 'validation' | 'authorization' | 'conflict' | 'http' | 'network';

export class PhaApiError extends Error {
  constructor(
    message: string,
    readonly kind: PhaApiErrorKind,
    readonly status?: number,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'PhaApiError';
  }

  /** A lost receipt response can follow a committed transaction. Retry only with the same requestId and payload. */
  get outcomeUncertain(): boolean {
    return this.kind === 'network' || (this.status !== undefined && this.status >= 500);
  }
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

async function phaRequest<T>(path: string, token: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
        ...init?.headers,
        Authorization: `Bearer ${token}`,
      },
    });
  } catch (error) {
    throw new PhaApiError('Hasil permintaan belum diketahui. Gunakan identitas permintaan yang sama untuk mencoba kembali.', 'network', undefined, error);
  }
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => undefined);
    const data = body && typeof body === 'object' ? body as { message?: unknown; statusCode?: unknown } : {};
    const status = response.status;
    const kind: PhaApiErrorKind =
      status === 400 || status === 422 ? 'validation' :
      status === 401 || status === 403 ? 'authorization' :
      status === 409 ? 'conflict' : 'http';
    const message = Array.isArray(data.message) ? data.message.join(', ') :
      typeof data.message === 'string' ? data.message : `Permintaan farmasi gagal (HTTP ${status})`;
    throw new PhaApiError(message, kind, status, body);
  }
  return response.json() as Promise<T>;
}

export function createReceiptRequestId(): string {
  return crypto.randomUUID();
}

export async function fetchMedicines(
  token: string, filter?: MedicineListFilter,
): Promise<MedicineItem[]> {
  const query = filter?.q ? `?q=${encodeURIComponent(filter.q)}` : '';
  return phaRequest<MedicineItem[]>(`/pha/medicines${query}`, token);
}

export function stockIn(token: string, payload: StockInRequest): Promise<StockReceiptResponse> {
  return phaRequest('/pha/batches/stock-in', token, { method: 'POST', body: JSON.stringify(payload) });
}

export function receiveMedicineStock(
  token: string, medicineId: string, payload: StockReceiptRequest,
): Promise<StockReceiptResponse> {
  return phaRequest(`/pha/medicines/${encodeURIComponent(medicineId)}/receive-stock`, token, {
    method: 'POST', body: JSON.stringify(payload),
  });
}

/** Adjustments are never automatically retried because the operation has no idempotency key. */
export function adjustStock(token: string, payload: StockAdjustmentRequest): Promise<StockAdjustmentResponse> {
  return phaRequest('/pha/batches/adjust', token, { method: 'POST', body: JSON.stringify(payload) });
}

export function fetchStockMovements(
  token: string, filter: StockMovementFilter = {},
): Promise<StockMovementItem[]> {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filter)) {
    if (value !== undefined) params.set(key, value);
  }
  const query = params.size ? `?${params.toString()}` : '';
  return phaRequest(`/pha/stock-movements${query}`, token);
}

export function fetchInventoryBatches(
  token: string, filters: { medicineId?: string; q?: string; status: BatchStatus; page: number },
): Promise<InventoryBatchPage> {
  const params = new URLSearchParams({ status: filters.status, page: String(filters.page) });
  if (filters.medicineId) params.set('medicineId', filters.medicineId);
  if (filters.q) params.set('q', filters.q);
  return phaRequest(`/pha/batches?${params}`, token);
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
