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
  period: {
    from: string;
    to: string;
  };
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

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

function buildQuery(params?: { fromDate?: string; toDate?: string; limit?: number; dataset?: string }) {
  const sp = new URLSearchParams();
  if (params?.fromDate) sp.set('fromDate', params.fromDate);
  if (params?.toDate) sp.set('toDate', params.toDate);
  if (params?.limit) sp.set('limit', String(params.limit));
  if (params?.dataset) sp.set('dataset', params.dataset);
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export async function fetchExecutiveSummary(
  token: string,
  params?: { fromDate?: string; toDate?: string },
): Promise<ExecutiveSummaryResponse> {
  const res = await fetch(`${API_BASE}/bi/executive-summary${buildQuery(params)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Gagal memuat ringkasan eksekutif BI');
  return res.json() as Promise<ExecutiveSummaryResponse>;
}

export async function fetchPolyclinicVisits(
  token: string,
  params?: { fromDate?: string; toDate?: string },
): Promise<PolyclinicVisitStat[]> {
  const res = await fetch(`${API_BASE}/bi/visits/by-polyclinic${buildQuery(params)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Gagal memuat statistik kunjungan per poli');
  return res.json() as Promise<PolyclinicVisitStat[]>;
}

export async function fetchTopDiagnoses(
  token: string,
  params?: { fromDate?: string; toDate?: string; limit?: number },
): Promise<TopDiagnosisStat[]> {
  const res = await fetch(`${API_BASE}/bi/diagnoses/top${buildQuery(params)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Gagal memuat 10 besar diagnosis ICD-10');
  return res.json() as Promise<TopDiagnosisStat[]>;
}

export async function fetchRevenueBreakdown(
  token: string,
  params?: { fromDate?: string; toDate?: string },
): Promise<RevenueBreakdownResponse> {
  const res = await fetch(`${API_BASE}/bi/revenue/breakdown${buildQuery(params)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Gagal memuat rincian pendapatan');
  return res.json() as Promise<RevenueBreakdownResponse>;
}

export async function downloadBiCsv(
  token: string,
  params?: { dataset?: 'summary' | 'polyclinic' | 'top-diagnoses' | 'revenue'; fromDate?: string; toDate?: string },
): Promise<string> {
  const res = await fetch(`${API_BASE}/bi/export/csv${buildQuery(params)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error('Gagal mengunduh laporan CSV BI');
  return res.text();
}
