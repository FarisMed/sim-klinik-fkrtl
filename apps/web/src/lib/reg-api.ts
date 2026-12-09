export type PayerType = 'SELF_PAY' | 'BPJS' | 'INSURANCE';
export type VisitType = 'NEW_VISIT' | 'FOLLOW_UP' | 'REFERRAL';
export type QueueStatus = 'WAITING' | 'CALLED' | 'IN_SERVICE' | 'DONE' | 'SKIPPED';

export interface RegistrationItem {
  id: string;
  registrationNumber: string;
  registrationDate: string;
  visitType: VisitType;
  payerType: PayerType;
  bpjsSepNumber: string | null;
  chiefComplaint: string | null;
  status: 'REGISTERED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  patient: {
    id: string;
    mrn: string;
    fullName: string;
    allergiesNote: string | null;
  };
  polyclinic: {
    id: string;
    code: string;
    name: string;
  };
  queue: {
    id: string;
    queueNumber: number;
    displayNumber: string;
    status: QueueStatus;
    admittedAt?: string | null;
  } | null;
}

export interface QueueItem {
  id: string;
  queueDate: string;
  queueNumber: number;
  displayNumber: string;
  status: QueueStatus;
  stage?: 'TRIAGE' | 'DOCTOR' | null;
  admittedAt?: string | null;
  clinicSession?: { startsAt: string; endsAt: string; practitioner: { fullName: string } } | null;
  polyclinic: {
    id: string;
    code: string;
    name: string;
  };
  registration: {
    id: string;
    registrationNumber: string;
    payerType: PayerType;
    visitType: VisitType;
    status: string;
    encounter?: { signedAt: string | null } | null;
    patient: {
      id: string;
      mrn: string;
      fullName: string;
      allergiesNote: string | null;
    };
  };
}

export interface CreateRegistrationPayload {
  clinicSessionId?: string;
  admissionTicketId?: string;
  identityVerified?: boolean;
  patientId: string;
  polyclinicId: string;
  visitType?: VisitType;
  payerType?: PayerType;
  chiefComplaint?: string;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export async function createRegistration(
  token: string,
  payload: CreateRegistrationPayload,
): Promise<RegistrationItem> {
  const res = await fetch(`${API_BASE}/reg/registrations`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.message || 'Gagal mendaftarkan kunjungan');
  }
  return res.json() as Promise<RegistrationItem>;
}

export async function fetchQueues(
  token: string,
  date?: string,
  polyclinicId?: string,
): Promise<QueueItem[]> {
  const params = new URLSearchParams();
  if (date) params.set('date', date);
  if (polyclinicId) params.set('polyclinicId', polyclinicId);
  const suffix = params.toString() ? `?${params.toString()}` : '';

  const res = await fetch(`${API_BASE}/reg/queues${suffix}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error('Gagal mengambil daftar antrean poli');
  }
  return res.json() as Promise<QueueItem[]>;
}

export async function updateQueueStatus(
  token: string,
  queueId: string,
  status: QueueStatus,
): Promise<QueueItem> {
  const res = await fetch(`${API_BASE}/reg/queues/${queueId}/status`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error(errBody.message || 'Gagal memperbarui status antrean');
  }
  return res.json() as Promise<QueueItem>;
}

export interface AppointmentItem {
  id: string;
  appointmentCode: string;
  externalBookingCode?: string | null;
  scheduledDate: string;
  scheduledTime: string | null;
  status: string;
  patient: { id: string; mrn: string; fullName: string };
  polyclinic: { id: string; name: string };
}

export async function fetchAppointments(token: string, date: string): Promise<AppointmentItem[]> {
  const query = new URLSearchParams({ date });
  const response = await fetch(`${API_BASE}/reg/appointments?${query}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) throw new Error('Gagal memuat janji temu');
  return response.json() as Promise<AppointmentItem[]>;
}

export async function createAppointment(
  token: string,
  payload: {
    patientId: string; polyclinicId: string; scheduledDate: string; scheduledTime?: string; payerType: PayerType;
    clinicSessionId?: string; bookingSource?: 'ONLINE' | 'MOBILE_JKN'; externalBookingCode?: string;
  },
): Promise<AppointmentItem> {
  const response = await fetch(`${API_BASE}/reg/appointments`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(typeof error.message === 'string' ? error.message : 'Gagal membuat janji temu');
  }
  return response.json() as Promise<AppointmentItem>;
}

export async function completeRegistration(token: string, id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/reg/registrations/${id}/complete`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.message || 'Gagal menutup registrasi');
  }
}

export async function cancelBookedAppointment(token: string, id: string): Promise<void> {
  const response = await fetch(`${API_BASE}/reg/appointments/${encodeURIComponent(id)}/cancel`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new Error(error?.message || 'Gagal membatalkan booking.');
  }
}
