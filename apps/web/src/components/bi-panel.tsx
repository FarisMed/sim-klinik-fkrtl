'use client';

import { clinicDateString } from '../lib/clinic-date';
import React, { useState } from 'react';
import {
  ExecutiveKpis,
  PolyclinicVisitStat,
  RevenueBreakdownResponse,
  TopDiagnosisStat,
  downloadBiCsv,
} from '../lib/bi-api';

interface BiPanelProps {
  token: string;
  kpis: ExecutiveKpis | null;
  polyclinics: PolyclinicVisitStat[];
  topDiagnoses: TopDiagnosisStat[];
  revenue: RevenueBreakdownResponse | null;
}

function formatRupiah(val: number) {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(val || 0);
}

export function BiPanel({
  token,
  kpis,
  polyclinics,
  topDiagnoses,
  revenue,
}: BiPanelProps) {
  const [dataset, setDataset] = useState<'summary' | 'polyclinic' | 'top-diagnoses' | 'revenue'>(
    'polyclinic',
  );
  const [downloading, setDownloading] = useState(false);

  async function handleExport() {
    setDownloading(true);
    try {
      const csvText = await downloadBiCsv(token, { dataset });
      const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `sim-klinik-${dataset}-${clinicDateString()}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Export Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">Business Intelligence & Laporan Eksekutif</h2>
          <p className="text-xs text-slate-500">
            Ringkasan kunjungan, diagnosis ICD-10, pendapatan, dan ekspor CSV
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={dataset}
            onChange={(e) =>
              setDataset(e.target.value as 'summary' | 'polyclinic' | 'top-diagnoses' | 'revenue')
            }
            className="px-3 py-2 text-xs rounded-xl border border-slate-300 bg-white font-medium"
          >
            <option value="polyclinic">Kunjungan per Poli</option>
            <option value="summary">Ringkasan KPI</option>
            <option value="top-diagnoses">Top Diagnosis ICD-10</option>
            <option value="revenue">Rincian Pendapatan</option>
          </select>
          <button
            type="button"
            disabled={downloading}
            onClick={handleExport}
            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold"
          >
            {downloading ? 'Mengunduh...' : 'Export CSV'}
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <div className="text-xs text-slate-500">Kunjungan Aktif</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {kpis?.activeRegistrations ?? 0}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            BPJS: {kpis?.bpjsRegistrations ?? 0} • Umum: {kpis?.selfPayRegistrations ?? 0}
          </div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <div className="text-xs text-slate-500">Encounter Signed & Resep</div>
          <div className="text-2xl font-bold text-slate-900 mt-1">
            {kpis?.completedEncounters ?? 0}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Resep Dispensed: {kpis?.dispensedPrescriptions ?? 0}
          </div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <div className="text-xs text-slate-500">Pendapatan Terkumpul</div>
          <div className="text-xl font-bold text-emerald-700 mt-1">
            {formatRupiah(kpis?.collectedRevenue ?? 0)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Piutang: {formatRupiah(kpis?.outstandingReceivable ?? 0)}
          </div>
        </div>
        <div className="bg-white rounded-2xl p-4 border border-slate-200">
          <div className="text-xs text-slate-500">Bridging BPJS & SATUSEHAT</div>
          <div className="text-2xl font-bold text-sky-700 mt-1">
            {(kpis?.bpjsSepActive ?? 0) + (kpis?.ssSyncCount ?? 0)}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            SEP: {kpis?.bpjsSepActive ?? 0} • FHIR: {kpis?.ssSyncCount ?? 0}
          </div>
        </div>
      </div>

      {/* Polyclinic & Top Diagnoses */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white rounded-2xl border border-slate-200 p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-3">Kunjungan per Poliklinik</h3>
          <div className="space-y-2 text-sm">
            {polyclinics.length === 0 ? (
              <p className="text-xs text-slate-400">Belum ada data kunjungan poli.</p>
            ) : (
              polyclinics.map((p) => (
                <div
                  key={p.polyclinicId}
                  className="flex items-center justify-between py-2 border-b border-slate-100 last:border-none"
                >
                  <div>
                    <div className="font-medium text-slate-900">{p.name}</div>
                    <div className="text-xs text-slate-500">
                      Kode: {p.code} • BPJS: {p.bpjsVisits} • Non-BPJS: {p.nonBpjsVisits}
                    </div>
                  </div>
                  <span className="text-base font-bold text-slate-900">{p.totalVisits}</span>
                </div>
              ))
            )}
          </div>
        </section>

        <section className="bg-white rounded-2xl border border-slate-200 p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-3">Diagnosis ICD-10 Terbanyak</h3>
          <div className="space-y-2 text-sm">
            {topDiagnoses.length === 0 ? (
              <p className="text-xs text-slate-400">Belum ada diagnosis tercatat.</p>
            ) : (
              topDiagnoses.map((d, i) => (
                <div
                  key={`${d.icd10Code}-${i}`}
                  className="flex items-center justify-between py-2 border-b border-slate-100 last:border-none"
                >
                  <div>
                    <div className="font-medium text-slate-900">
                      <span className="font-mono text-xs bg-slate-100 px-1.5 py-0.5 rounded mr-2">
                        {d.icd10Code}
                      </span>
                      {d.icd10Name}
                    </div>
                    <div className="text-xs text-slate-500">Primer: {d.primaryCount} kasus</div>
                  </div>
                  <span className="text-base font-bold text-emerald-700">{d.count}</span>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {revenue && (
        <section className="bg-white rounded-2xl border border-slate-200 p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-3">Ringkasan Pendapatan per Kategori</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {revenue.byCategory.length === 0 ? (
              <p className="text-xs text-slate-400">Belum ada item tagihan.</p>
            ) : (
              revenue.byCategory.map((c) => (
                <div key={c.category} className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                  <div className="text-xs text-slate-500">{c.category}</div>
                  <div className="text-base font-bold text-slate-900 mt-0.5">
                    {formatRupiah(c.amount)}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      )}
    </div>
  );
}
