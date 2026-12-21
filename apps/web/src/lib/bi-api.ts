export interface ExecutiveKpis {
  totalPatients: number;
  activeRegistrations: number;
  bpjsRegistrations: number;
  selfPayRegistrations: number;
  completedEncounters: number;
  dispensedPrescriptions: number;
  grossRevenue: number;
  collectedRevenue: number;
  outstandingReceivable: number;
  bpjsSepActive: number;
  ssSyncCount: number;
}

export interface ExecutiveSummaryResponse {
  period: { from: string; to: string };
  kpis: ExecutiveKpis;
}

export interface PolyclinicVisitStat {
  polyclinicId: string;
  code: string;
  name: string;
  bpjsCode: string | null;
  totalVisits: number;
  bpjsVisits: number;
  nonBpjsVisits: number;
}

export interface TopDiagnosisStat {
  icd10Code: string;
  icd10Name: string;
  count: number;
  primaryCount: number;
}

export interface RevenueBreakdownResponse {
  byCategory: Array<{ category: string; amount: number }>;
  byPaymentMethod: Array<{ paymentMethod: string; amount: number }>;
}

export type BiDataset = 'summary' | 'polyclinic' | 'top-diagnoses' | 'revenue';
export interface BiPeriodParams {
  fromDate?: string;
  toDate?: string;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

function makeQuery(params: object): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (typeof value === 'string' && value) query.set(key, value);
  }
  const encoded = query.toString();
  return encoded ? `?${encoded}` : '';
}

async function getJson<T>(path: string, token: string, fallback: string): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(typeof body?.message === 'string' ? body.message : fallback);
  }
  return response.json() as Promise<T>;
}

export function fetchExecutiveSummary(
  token: string,
  params: BiPeriodParams = {},
): Promise<ExecutiveSummaryResponse> {
  return getJson(
    `/bi/executive-summary${makeQuery(params)}`,
    token,
    'Gagal memuat ringkasan BI',
  );
}

export function fetchPolyclinicVisits(
  token: string,
  params: BiPeriodParams = {},
): Promise<PolyclinicVisitStat[]> {
  return getJson(
    `/bi/visits/by-polyclinic${makeQuery(params)}`,
    token,
    'Gagal memuat statistik kunjungan poli',
  );
}

export function fetchTopDiagnoses(
  token: string,
  params: BiPeriodParams & { limit?: number } = {},
): Promise<TopDiagnosisStat[]> {
  return getJson(
    `/bi/diagnoses/top${makeQuery({
      ...params,
      limit: params.limit === undefined ? undefined : String(params.limit),
    })}`,
    token,
    'Gagal memuat diagnosis terbanyak',
  );
}

export function fetchRevenueBreakdown(
  token: string,
  params: BiPeriodParams = {},
): Promise<RevenueBreakdownResponse> {
  return getJson(
    `/bi/revenue/breakdown${makeQuery(params)}`,
    token,
    'Gagal memuat rincian pendapatan',
  );
}

export async function downloadBiCsv(
  token: string,
  params: BiPeriodParams & { dataset: BiDataset },
): Promise<string> {
  const response = await fetch(
    `${API_BASE}/bi/export/csv${makeQuery({ ...params })}`,
    { headers: { Authorization: `Bearer ${token}` } },
  );
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(typeof body?.message === 'string' ? body.message : 'Gagal mengunduh laporan BI');
  }
  return response.text();
}

export interface BiPerformanceResponse {
  stockAlerts: Array<{ medicineId: string; isLowStock: boolean; expiringBatches: Array<{ batchNumber: string; expiredDate: string; quantity: number }> }>;
}

export function fetchBiPerformance(token: string, params: BiPeriodParams = {}): Promise<BiPerformanceResponse> {
  return getJson(`/bi/performance${makeQuery(params)}`, token, 'Gagal memuat kondisi inventori');
}
