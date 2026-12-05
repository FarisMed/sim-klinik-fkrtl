export type PaymentMethod =
  | 'CASH'
  | 'DEBIT_CARD'
  | 'CREDIT_CARD'
  | 'TRANSFER'
  | 'QRIS'
  | 'BPJS_CLAIM'
  | 'INSURANCE_CLAIM';

export type InvoiceStatus = 'ISSUED' | 'PARTIAL' | 'PAID' | 'VOID';
export type MoneyValue = string | number;

export interface InvoiceItem {
  id: string;
  invoiceNumber: string;
  payerType: string;
  subtotalAmount: MoneyValue;
  discountAmount: MoneyValue;
  taxAmount: MoneyValue;
  totalAmount: MoneyValue;
  paidAmount: MoneyValue;
  remainingAmount: MoneyValue;
  status: InvoiceStatus;
  registration: {
    id: string;
    registrationNumber: string;
    registrationDate: string;
    payerType: string;
    bpjsSepNumber: string | null;
    status: string;
    patient: {
      id: string;
      mrn: string;
      fullName: string;
      phone: string | null;
    };
    polyclinic: {
      id: string;
      code: string;
      name: string;
    };
  };
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

async function throwApiError(response: Response, fallback: string): Promise<never> {
  const body = await response.json().catch(() => ({}));
  const message = body && typeof body.message === 'string' ? body.message : fallback;
  throw new Error(message);
}

export async function fetchInvoices(token: string): Promise<InvoiceItem[]> {
  const response = await fetch(`${API_BASE}/bil/invoices`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) return throwApiError(response, 'Gagal memuat daftar invoice');
  return response.json() as Promise<InvoiceItem[]>;
}

export async function generateInvoice(
  token: string,
  payload: { registrationId: string; registrationFee?: number; discountAmount?: number; notes?: string },
): Promise<InvoiceItem> {
  const response = await fetch(`${API_BASE}/bil/invoices/generate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) return throwApiError(response, 'Gagal membuat invoice');
  return response.json() as Promise<InvoiceItem>;
}

export async function recordInvoicePayment(
  token: string,
  invoiceId: string,
  payload: {
    idempotencyKey: string;
    paymentMethod: PaymentMethod;
    amount: number;
    referenceNumber?: string;
    notes?: string;
  },
): Promise<InvoiceItem> {
  const response = await fetch(`${API_BASE}/bil/invoices/${encodeURIComponent(invoiceId)}/payments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) return throwApiError(response, 'Gagal mencatat pembayaran');
  return response.json() as Promise<InvoiceItem>;
}
