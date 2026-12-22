import type { PediatricContext, PediatricVitalObservation, PediatricVisit } from './cln-api';

export const pediatricMetrics = [
  { key: 'weightKg', label: 'Berat badan', unit: 'kg' },
  { key: 'heightCm', label: 'Panjang / tinggi badan', unit: 'cm' },
  { key: 'headCircumferenceCm', label: 'Lingkar kepala', unit: 'cm' },
  { key: 'midUpperArmCircumferenceCm', label: 'Lingkar lengan atas', unit: 'cm' },
] as const;
export type PediatricMetric = typeof pediatricMetrics[number]['key'];

export function recordedPediatricNumber(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (typeof value === 'string' && !/^\d+(\.\d+)?$/.test(value.trim())) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

export function pediatricDisplay(value: unknown): string {
  return value == null || (typeof value === 'string' && !value.trim()) ? '—' : String(value);
}

function validTime(value: string | null | undefined): string | null {
  return value && Number.isFinite(Date.parse(value)) ? value : null;
}

export function observationTime(vital?: PediatricVitalObservation) {
  const measured = validTime(vital?.measuredAt);
  const recorded = validTime(vital?.recordedAt);
  return { at: measured ?? recorded, source: measured ? 'Waktu ukur' : recorded ? 'Waktu pencatatan' : 'Waktu tidak tercatat' };
}

export function currentPediatricVisit(data: PediatricContext): PediatricVisit | undefined {
  return data.visits.find(visit => visit.id === data.currentEncounterId);
}

export function pediatricSeries(data: PediatricContext, metric: PediatricMetric) {
  return data.visits.map(visit => {
    // The projection contains the latest single persisted observation for each visit.
    const vital = visit.vitalSigns[0];
    const value = recordedPediatricNumber(vital?.[metric]);
    return { id: visit.id, status: visit.status, visitDate: visit.registration.registrationDate,
      value, raw: value === null ? null : vital?.[metric],
      ...observationTime(vital),
      method: metric === 'heightCm' ? vital?.heightMeasurementMethod : metric === 'weightKg' ? vital?.weightMeasurementMethod : null };
  }).sort((a,b) => {
    const aa = a.at ?? validTime(a.visitDate);
    const bb = b.at ?? validTime(b.visitDate);
    return (aa ? Date.parse(aa) : Infinity) - (bb ? Date.parse(bb) : Infinity) || a.id.localeCompare(b.id);
  });
}

export function pediatricScaleMax(points: { at: string | null; value: number | null }[]) {
  return points.reduce((max,p) => p.at && p.value !== null ? Math.max(max,p.value) : max,0);
}

// Display-only formatting: preserve recorded precision, including a recorded zero.
export function recordedMeasurement(value: unknown, unit = ''): string {
  if (recordedPediatricNumber(value) === null) return '—';
  return String(value).trim().replace('.', ',') + (unit ? ' ' + unit : '');
}
export function registrationStatusLabel(status: string): string {
  const labels: Record<string, string> = { REGISTERED: 'Terdaftar', IN_PROGRESS: 'Dalam pelayanan', COMPLETED: 'Selesai', CANCELLED: 'Dibatalkan' };
  return labels[status] ?? status;
}
export function diagnosisTypeLabel(type: string): string {
  const labels: Record<string, string> = { PRIMARY: 'Utama', SECONDARY: 'Sekunder', COMPLICATION: 'Komplikasi' };
  return labels[type] ?? type;
}
