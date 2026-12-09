const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

async function request<T>(token: string, path: string, method = 'GET', payload?: object): Promise<T> {
  const response = await fetch(`${API_BASE}/reg${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(payload ? { 'Content-Type': 'application/json' } : {}),
    },
    body: payload && JSON.stringify(payload),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    const message = Array.isArray(body?.message) ? body.message.join('. ') : body?.message;
    throw new Error(typeof message === 'string' ? message : 'Permintaan antrean gagal.');
  }
  return response.json() as Promise<T>;
}

export type Station = 'ADM_BPJS' | 'ADM_UMUM' | 'CASHIER' | 'PHARMACY';
export type StationAction = 'CALLED' | 'IN_SERVICE' | 'SKIPPED' | 'WAITING';
export type PharmacyLane = 'COMPOUND' | 'NON_COMPOUND';

export const stationNames: Record<Station, string> = {
  ADM_BPJS: 'Loket BPJS', ADM_UMUM: 'Loket umum', CASHIER: 'Kasir', PHARMACY: 'Farmasi',
};

export interface StationTicket {
  id: string;
  service: Station;
  status: StationAction | 'DONE' | 'CANCELLED';
  displayNumber: string;
  queueNumber: number;
  ticketDate: string;
  registrationId: string | null;
  prescriptionId: string | null;
  lane: PharmacyLane | null;
  registration?: { registrationNumber: string } | null;
  prescription?: { prescriptionNumber: string } | null;
}

export interface ClinicSession {
  id: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
  polyclinic: { id: string; name: string };
  practitioner: { id: string; fullName: string };
  _count: { appointments: number; queues: number };
}

export interface ClinicDoctor {
  id: string;
  fullName: string;
}

export interface QueueCall {
  number: string;
  destination: string;
}

export function fetchClinicSessions(token: string, date: string) {
  return request<ClinicSession[]>(token, `/clinic-sessions?date=${encodeURIComponent(date)}`);
}

export function fetchClinicDoctors(token: string) {
  return request<ClinicDoctor[]>(token, '/clinic-doctors');
}

export function createClinicSession(
  token: string, payload: { polyclinicId: string; practitionerId: string; sessionDate: string; startsAt: string; endsAt: string; capacity: number },
) {
  return request<ClinicSession>(token, '/clinic-sessions', 'POST', payload);
}

export function checkInBooking(token: string, bookingCode: string, admissionTicketId?: string) {
  return request<{ registrationNumber: string; payerType: string; queue: { displayNumber: string; admittedAt: string | null } | null }>(
    token, '/bookings/check-in', 'POST', { bookingCode, admissionTicketId },
  );
}

export function confirmQueueAdmission(token: string, registrationId: string) {
  return request(token, `/registrations/${encodeURIComponent(registrationId)}/admit`, 'PATCH');
}

export function fetchStationTickets(token: string, service: Station) {
  return request<StationTicket[]>(token, `/service-queues/${service}`);
}

export function issueAdmissionTicket(token: string, service: 'ADM_BPJS' | 'ADM_UMUM', requestId: string) {
  return request<StationTicket>(token, '/service-queues/admission', 'POST', { service, requestId });
}

export function updateStationTicket(token: string, id: string, status: StationAction) {
  return request<StationTicket>(token, `/service-queues/tickets/${encodeURIComponent(id)}`, 'PATCH', { status });
}

export function classifyPharmacyTicket(token: string, id: string, lane: PharmacyLane) {
  return request<StationTicket>(token, `/service-queues/tickets/${encodeURIComponent(id)}/pharmacy-lane`, 'PATCH', { lane });
}

export function fetchQueueDisplay(token: string) {
  return request<QueueCall[]>(token, '/queue-display');
}
