export type PaymentMethod = 'CASH' | 'DEBIT_CARD' | 'TRANSFER' | 'QRIS' | 'BPJS_CLAIM' | 'INSURANCE_CLAIM';

export interface InvoiceLineItem {
  id: string;
  itemCategory: string;
  description: string;
  quantity: number;
  unitPrice: string | number;
  subtotal: string | number;
}

export interface PaymentRecord {
  id: string;
  receiptNumber: string;
  paymentMethod: PaymentMethod;
  amount: string | number;
  referenceNumber: string | null;
  paidAt: string;
}

export interface InvoiceItem {
  id: string;
  invoiceNumber: string;
  payerType: string;
  subtotalAmount: string | number;
  discountAmount: string | number;
  totalAmount: string | number;
  paidAmount: string | number;
  remainingAmount: string | number;
  status: 'DRAFT' | 'ISSUED' | 'PARTIAL' | 'PAID' | 'VOID';
  registration: {
    id: string;
    registrationNumber: string;
    payerType: string;
    patient: {
      mrn: string;
      fullName: string;
    };
    polyclinic: {
      name: string;
    };
  };
  items: InvoiceLineItem[];
  payments: PaymentRecord[];
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export async function fetchInvoices(token: string): Promise<InvoiceItem[]> {
  const res = await fetch(`${API_BASE}/bil/invoices`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Gagal memuat daftar tagihan');
  return res.json() as Promise<InvoiceItem[]>;
}

export async function generateInvoice(
  token: string,
  payload: { registrationId: string; registrationFee?: number; discountAmount?: number; notes?: string },
): Promise<InvoiceItem> {
  const res = await fetch(`${API_BASE}/bil/invoices/generate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.message || 'Gagal menerbitkan invoice kunjungan');
  }
  return res.json() as Promise<InvoiceItem>;
}

export async function recordInvoicePayment(
  token: string,
  invoiceId: string,
  payload: { paymentMethod: PaymentMethod; amount: number; referenceNumber?: string; notes?: string },
): Promise<InvoiceItem> {
  const res = await fetch(`${API_BASE}/bil/invoices/${invoiceId}/payments`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.message || 'Gagal memproses pembayaran');
  }
  return res.json() as Promise<InvoiceItem>;
}
