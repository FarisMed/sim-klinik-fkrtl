import type { SpecialtyContext } from './cln-api';

export type Pregnancy = NonNullable<SpecialtyContext['pregnancy']>;
export const maternalMetrics = [
  { key: 'systolicBp', label: 'TD sistolik', unit: 'mmHg' },
  { key: 'diastolicBp', label: 'TD diastolik', unit: 'mmHg' },
  { key: 'weightKg', label: 'Berat badan ibu', unit: 'kg' },
  { key: 'fundalHeightCm', label: 'Tinggi fundus uteri', unit: 'cm' },
] as const;
export const fetalMetrics = [
  { key: 'bpdMm', label: 'BPD', unit: 'mm' },
  { key: 'hcMm', label: 'HC', unit: 'mm' },
  { key: 'acMm', label: 'AC', unit: 'mm' },
  { key: 'flMm', label: 'FL', unit: 'mm' },
  { key: 'crlMm', label: 'CRL', unit: 'mm' },
  { key: 'efwGrams', label: 'EFW tercatat', unit: 'g' },
  { key: 'heartRateBpm', label: 'DJJ (asesmen janin)', unit: 'bpm' },
  { key: 'ultrasoundHeartRateBpm', label: 'DJJ (USG)', unit: 'bpm' },
] as const;
export type MaternalMetric = typeof maternalMetrics[number]['key'];
export type FetalMetric = typeof fetalMetrics[number]['key'];
export type TrendPoint = {
  id: string; at: string | null; dateOnly?: boolean; source: string; status: string;
  value: string | number | null; formula?: string; gestationalAgeDays?: number | null;
};

// Never treat empty, malformed, negative or non-finite values as measurements.
export function recordedNumber(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  if (typeof value === 'string' && !/^\d+(\.\d+)?$/.test(value.trim())) return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

function timestamp(value: string | null | undefined) {
  if (!value) return null;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? value : null;
}
function ordered(points: TrendPoint[]) {
  return points.sort((a, b) => (a.at ? Date.parse(a.at) : Infinity) - (b.at ? Date.parse(b.at) : Infinity) || a.id.localeCompare(b.id));
}

export function maternalSeries(pregnancy: Pregnancy, metric: MaternalMetric): TrendPoint[] {
  return ordered(pregnancy.visits.map(visit => {
    const vital = visit.vitalSigns[0]; // Same latest observation used by the ANC summary.
    const isFundal = metric === 'fundalHeightCm';
    const measured = timestamp(vital?.measuredAt);
    const recorded = timestamp(vital?.recordedAt);
    return {
      id: isFundal ? visit.id : vital?.id ?? visit.id,
      at: isFundal ? timestamp(visit.registration.registrationDate) : measured ?? recorded ?? timestamp(visit.registration.registrationDate),
      dateOnly: isFundal || (!measured && !recorded),
      source: isFundal ? 'ANC · tanggal kunjungan' : measured ? 'TTV terakhir · waktu ukur' : recorded ? 'TTV terakhir · waktu pencatatan' : 'Kunjungan · tanpa waktu TTV',
      status: visit.status,
      value: (isFundal ? visit.obstetricAssessment?.fundalHeightCm : vital?.[metric]) ?? null,
    };
  }));
}

export function fetalSeries(pregnancy: Pregnancy, fetusId: string, metric: FetalMetric): TrendPoint[] {
  // IDs must originate from the same authorized episode projection.
  if (!pregnancy.fetuses.some(fetus => fetus.id === fetusId)) return [];
  if (metric === 'heartRateBpm') return ordered(pregnancy.visits.flatMap(visit =>
    visit.e02ClnFetalAssessmentEncounterId.filter(item => item.fetusId === fetusId).map(item => ({
      id: item.id, at: timestamp(item.assessedAt), source: 'Asesmen janin · waktu asesmen',
      status: visit.status, value: item.heartRateBpm,
    }))));
  return ordered(pregnancy.reports.flatMap(report => {
    const diagnostic = report.diagnosticReport;
    // Fail closed if the provenance is absent (older API, draft, or superseded final).
    if (!['FINAL', 'CORRECTED'].includes(diagnostic.status) ||
        !timestamp(diagnostic.verifiedAt) || diagnostic.superseded !== false) return [];
    return report.measurements.filter(item => item.fetusId === fetusId).map(item => ({
      id: item.id, at: timestamp(item.measuredAt),
      source: 'USG terverifikasi · waktu ukur', status: diagnostic.status,
      value: item[metric === 'ultrasoundHeartRateBpm' ? 'heartRateBpm' : metric],
      gestationalAgeDays: item.gestationalAgeDays,
      ...(metric === 'efwGrams' ? { formula: [item.efwFormula, item.efwFormulaVersion].filter(Boolean).join(' · ') || 'Tidak tercatat' } : {}),
    }));
  }));
}

// Presentation-only helpers: sort copies, never mutate clinical projections.
type FetusIdentity = Pregnancy['fetuses'][number];
export function orderedFetuses(fetuses: readonly FetusIdentity[]) {
  return [...fetuses].sort((a, b) => a.fetusNumber - b.fetusNumber || a.id.localeCompare(b.id));
}
export function orderByFetusNumber<T extends { fetusId: string }>(items: readonly T[], fetuses: readonly FetusIdentity[]): T[] {
  const ranks = new Map(orderedFetuses(fetuses).map((fetus, index) => [fetus.id, index] as const));
  return [...items].sort((a, b) => (ranks.get(a.fetusId) ?? ranks.size) - (ranks.get(b.fetusId) ?? ranks.size));
}
export function displayRecorded(value: string | number | null | undefined): string | number {
  return value == null || (typeof value === 'string' && !value.trim()) ? '—' : value;
}
export function reportStatusLabel(report: { status: string; superseded?: boolean }) {
  const label = ({ DRAFT: 'Draf', FINAL: 'Final', CORRECTED: 'Koreksi final', PRELIMINARY: 'Sementara' } as Record<string, string>)[report.status] ?? report.status;
  return report.superseded === true ? label + ' · Digantikan' : label;
}
export function trendScaleMax(points: readonly TrendPoint[]) {
  return points.reduce((max, point) => point.at ? Math.max(max, recordedNumber(point.value) ?? 0) : max, 0);
}
export function fetalScaleMax(pregnancy: Pregnancy, metric: FetalMetric) {
  return pregnancy.fetuses.reduce((max, fetus) => Math.max(max, trendScaleMax(fetalSeries(pregnancy, fetus.id, metric))), 0);
}
