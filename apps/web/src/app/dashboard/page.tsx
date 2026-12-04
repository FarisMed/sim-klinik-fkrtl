'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { DashboardSidebar, DashboardTab } from '../../components/dashboard-sidebar';
import { PatientPanel } from '../../components/patient-panel';
import { RegistrationQueuePanel } from '../../components/registration-queue-panel';
import { ClinicalEmrPanel } from '../../components/clinical-emr-panel';
import { PharmacyPanel } from '../../components/pharmacy-panel';
import { BillingPanel } from '../../components/billing-panel';
import { BpjsPanel } from '../../components/bpjs-panel';
import { SatuSehatPanel } from '../../components/satusehat-panel';
import { BiPanel } from '../../components/bi-panel';
import {
  MedicineItem,
  PrescriptionItem,
  fetchMedicines,
  fetchPrescriptions,
} from '../../lib/pha-api';
import { InvoiceItem, fetchInvoices } from '../../lib/bil-api';
import {
  BpjsLogItem,
  BpjsSepItem,
  BpjsTaskItem,
  fetchBpjsLogs,
  fetchBpjsSeps,
  fetchBpjsTasks,
} from '../../lib/bpjs-api';
import { SatuSehatSyncItem, fetchSatuSehatSyncs } from '../../lib/ss-api';
import { ClinicUnit, fetchClinicUnits, fetchCurrentUser } from '../../lib/core-api';
import {
  ExecutiveKpis,
  PolyclinicVisitStat,
  RevenueBreakdownResponse,
  TopDiagnosisStat,
  fetchExecutiveSummary,
  fetchPolyclinicVisits,
  fetchRevenueBreakdown,
  fetchTopDiagnoses,
} from '../../lib/bi-api';

const TOKEN_STORAGE_KEY = 'sim_klinik_access_token';

export default function ClinicDashboardPage() {
  const [token, setToken] = useState('');
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [loading, setLoading] = useState(false);
  const [roleCode, setRoleCode] = useState('');
  const [units, setUnits] = useState<ClinicUnit[]>([]);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [medicines, setMedicines] = useState<MedicineItem[]>([]);
  const [prescriptions, setPrescriptions] = useState<PrescriptionItem[]>([]);
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);
  const [seps, setSeps] = useState<BpjsSepItem[]>([]);
  const [tasks, setTasks] = useState<BpjsTaskItem[]>([]);
  const [bpjsLogs, setBpjsLogs] = useState<BpjsLogItem[]>([]);
  const [ssSyncs, setSsSyncs] = useState<SatuSehatSyncItem[]>([]);

  const [kpis, setKpis] = useState<ExecutiveKpis | null>(null);
  const [polyclinics, setPolyclinics] = useState<PolyclinicVisitStat[]>([]);
  const [topDiagnoses, setTopDiagnoses] = useState<TopDiagnosisStat[]>([]);
  const [revenue, setRevenue] = useState<RevenueBreakdownResponse | null>(null);

  useEffect(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem(TOKEN_STORAGE_KEY) : '';
    if (saved) setToken(saved);
  }, []);

  useEffect(() => {
    if (!token.trim()) {
      setRoleCode('');
      setUnits([]);
      setAuthError(null);
      setAuthLoading(false);
      return;
    }

    let cancelled = false;
    setRoleCode('');
    setUnits([]);
    setAuthLoading(true);
    setAuthError(null);
    Promise.all([fetchCurrentUser(token), fetchClinicUnits(token)])
      .then(([currentUser, clinicUnits]) => {
        if (cancelled) return;
        setRoleCode(currentUser.role.code);
        setUnits(clinicUnits);
      })
      .catch((err) => {
        if (cancelled) return;
        setRoleCode('');
        setUnits([]);
        setAuthError(err instanceof Error ? err.message : 'Gagal memvalidasi sesi pengguna');
      })
      .finally(() => {
        if (!cancelled) setAuthLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  useEffect(() => {
    if (!roleCode) return;
    const allowedRoles: Partial<Record<DashboardTab, string[]>> = {
      patients: ['ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE', 'PHARMACY', 'CASHIER'],
      registration: ['ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE'],
      clinical: ['ADMIN', 'DOCTOR', 'NURSE'],
    };
    const allowed = allowedRoles[activeTab];
    if (allowed && !allowed.includes(roleCode)) setActiveTab('overview');
  }, [activeTab, roleCode]);

  function handleSaveToken(val: string) {
    setToken(val);
    if (typeof window !== 'undefined') {
      if (val.trim()) {
        window.localStorage.setItem(TOKEN_STORAGE_KEY, val.trim());
      } else {
        window.localStorage.removeItem(TOKEN_STORAGE_KEY);
      }
    }
  }

  const refreshAll = useCallback(async (authToken?: string) => {
    const activeToken = (authToken ?? token).trim();
    if (!activeToken) return;
    setLoading(true);
    try {
      const [
        medsRes,
        rxRes,
        invRes,
        sepRes,
        taskRes,
        logRes,
        ssRes,
        execRes,
        poliRes,
        diagRes,
        revRes,
      ] = await Promise.allSettled([
        fetchMedicines(activeToken),
        fetchPrescriptions(activeToken),
        fetchInvoices(activeToken),
        fetchBpjsSeps(activeToken),
        fetchBpjsTasks(activeToken),
        fetchBpjsLogs(activeToken),
        fetchSatuSehatSyncs(activeToken),
        fetchExecutiveSummary(activeToken),
        fetchPolyclinicVisits(activeToken),
        fetchTopDiagnoses(activeToken),
        fetchRevenueBreakdown(activeToken),
      ]);

      if (medsRes.status === 'fulfilled') setMedicines(medsRes.value);
      if (rxRes.status === 'fulfilled') setPrescriptions(rxRes.value);
      if (invRes.status === 'fulfilled') setInvoices(invRes.value);
      if (sepRes.status === 'fulfilled') setSeps(sepRes.value);
      if (taskRes.status === 'fulfilled') setTasks(taskRes.value);
      if (logRes.status === 'fulfilled') setBpjsLogs(logRes.value);
      if (ssRes.status === 'fulfilled') setSsSyncs(ssRes.value);
      if (execRes.status === 'fulfilled') setKpis(execRes.value.kpis);
      if (poliRes.status === 'fulfilled') setPolyclinics(poliRes.value);
      if (diagRes.status === 'fulfilled') setTopDiagnoses(diagRes.value);
      if (revRes.status === 'fulfilled') setRevenue(revRes.value);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token.trim()) {
      void refreshAll(token);
    }
  }, [token, refreshAll]);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 p-4 sm:p-6">
      <div className="max-w-7xl mx-auto flex flex-col lg:flex-row gap-6">
        <DashboardSidebar activeTab={activeTab} onSelectTab={setActiveTab} roleCode={roleCode} />

        <main className="flex-1 min-w-0 space-y-6">
          {/* Top Bar Auth & Sync */}
          <header className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {activeTab === 'overview' && 'Ringkasan Operasional Klinik'}
                {activeTab === 'patients' && 'Modul Master Pasien & Identitas (02-PAT)'}
                {activeTab === 'registration' && 'Modul Pendaftaran & Antrean (03-REG)'}
                {activeTab === 'clinical' && 'Rekam Medis Elektronik & SOAP (04-CLN)'}
                {activeTab === 'pharmacy' && 'Modul Farmasi & Stok Obat (05-PHA)'}
                {activeTab === 'billing' && 'Modul Kasir & Penagihan (06-BIL)'}
                {activeTab === 'bpjs' && 'Integrasi BPJS Kesehatan (07-INT-BPJS)'}
                {activeTab === 'satusehat' && 'Integrasi SATUSEHAT FHIR R4 (08-INT-SS)'}
                {activeTab === 'bi' && 'Business Intelligence Eksekutif (09-BI)'}
              </h2>
              <p className="text-xs text-slate-500">
                Terhubung langsung ke REST API NestJS (`/api/v1`)
              </p>
              {roleCode && <span className="text-xs text-emerald-700">Sesi tervalidasi: {roleCode}</span>}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="password"
                value={token}
                onChange={(e) => handleSaveToken(e.target.value)}
                placeholder="Paste Bearer JWT Token..."
                className="w-56 sm:w-64 px-3 py-1.5 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <button
                type="button"
                disabled={loading || !token.trim()}
                onClick={() => refreshAll()}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold"
              >
                {loading ? 'Memuat...' : 'Muat Data'}
              </button>
            </div>
          </header>

          {!token.trim() && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
              Masukkan <strong>Bearer JWT Token</strong> dari endpoint login (`/api/v1/core/auth/login`) pada kolom di kanan atas untuk memuat data real-time dari API.
            </div>
          )}
          {authError && (
            <div role="alert" className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-sm">
              Sesi tidak dapat divalidasi: {authError}. Periksa token atau login kembali.
            </div>
          )}

          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl p-4 border border-slate-200">
                  <div className="text-xs text-slate-500">Kunjungan Aktif</div>
                  <div className="text-2xl font-bold text-slate-900 mt-1">
                    {kpis?.activeRegistrations ?? 0}
                  </div>
                </div>
                <div className="bg-white rounded-2xl p-4 border border-slate-200">
                  <div className="text-xs text-slate-500">e-Resep Dispensed</div>
                  <div className="text-2xl font-bold text-emerald-700 mt-1">
                    {kpis?.dispensedPrescriptions ?? 0}
                  </div>
                </div>
                <div className="bg-white rounded-2xl p-4 border border-slate-200">
                  <div className="text-xs text-slate-500">SEP BPJS Aktif</div>
                  <div className="text-2xl font-bold text-sky-700 mt-1">
                    {kpis?.bpjsSepActive ?? 0}
                  </div>
                </div>
                <div className="bg-white rounded-2xl p-4 border border-slate-200">
                  <div className="text-xs text-slate-500">FHIR Tersinkron</div>
                  <div className="text-2xl font-bold text-indigo-700 mt-1">
                    {kpis?.ssSyncCount ?? 0}
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5">
                <h3 className="text-sm font-bold text-slate-900 mb-2">Pintasan Operasional Modul</h3>
                <p className="text-xs text-slate-500 mb-4">
                  Alur yang tersedia mencakup master pasien, pendaftaran dan antrean, catatan klinis, farmasi, billing, integrasi, dan laporan. Akses tindakan tetap diperiksa oleh API sesuai role.
                </p>
                <div className="flex flex-wrap gap-2.5">
                  {roleCode && ['ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE', 'PHARMACY', 'CASHIER'].includes(roleCode) && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('patients')}
                    className="px-3.5 py-2 rounded-xl bg-cyan-700 text-white text-xs font-semibold hover:bg-cyan-800"
                  >
                    Buka 02-PAT Pasien
                  </button>
                  )}
                  {roleCode && ['ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE'].includes(roleCode) && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('registration')}
                    className="px-3.5 py-2 rounded-xl bg-teal-700 text-white text-xs font-semibold hover:bg-teal-800"
                  >
                    Buka 03-REG Pendaftaran
                  </button>
                  )}
                  {roleCode && ['ADMIN', 'DOCTOR', 'NURSE'].includes(roleCode) && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('clinical')}
                    className="px-3.5 py-2 rounded-xl bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800"
                  >
                    Buka 04-CLN Rekam Medis
                  </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveTab('pharmacy')}
                    className="px-3.5 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                  >
                    Buka 05-PHA Farmasi
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('billing')}
                    className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                  >
                    Buka 06-BIL Kasir
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('bpjs')}
                    className="px-3.5 py-2 rounded-xl bg-sky-600 text-white text-xs font-semibold hover:bg-sky-700"
                  >
                    Buka 07-INT-BPJS
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('satusehat')}
                    className="px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
                  >
                    Buka 08-INT-SS SATUSEHAT
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveTab('bi')}
                    className="px-3.5 py-2 rounded-xl border border-slate-300 text-slate-800 text-xs font-semibold hover:bg-slate-50"
                  >
                    Buka 09-BI Dashboard
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'patients' && (authLoading || !roleCode) && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
              {authLoading ? 'Memvalidasi sesi pengguna...' : 'Masukkan token yang valid untuk membuka modul pasien.'}
            </div>
          )}
          {activeTab === 'patients' && roleCode && <PatientPanel token={token} roleCode={roleCode} />}

          {activeTab === 'registration' && (authLoading || !roleCode) && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
              {authLoading ? 'Memvalidasi sesi pengguna...' : 'Masukkan token yang valid untuk membuka modul pendaftaran.'}
            </div>
          )}
          {activeTab === 'registration' && roleCode && (
            <RegistrationQueuePanel token={token} roleCode={roleCode} units={units} />
          )}

          {activeTab === 'clinical' && (authLoading || !roleCode) && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
              {authLoading ? 'Memvalidasi sesi pengguna...' : 'Masukkan token yang valid untuk membuka modul klinis.'}
            </div>
          )}
          {activeTab === 'clinical' && roleCode && <ClinicalEmrPanel token={token} roleCode={roleCode} />}

          {activeTab === 'pharmacy' && (
            <PharmacyPanel
              token={token}
              medicines={medicines}
              prescriptions={prescriptions}
              onRefresh={() => refreshAll()}
            />
          )}

          {activeTab === 'billing' && (
            <BillingPanel
              token={token}
              invoices={invoices}
              onRefresh={() => refreshAll()}
            />
          )}

          {activeTab === 'bpjs' && (
            <BpjsPanel
              token={token}
              seps={seps}
              tasks={tasks}
              logs={bpjsLogs}
              onRefresh={() => refreshAll()}
            />
          )}

          {activeTab === 'satusehat' && (
            <SatuSehatPanel
              token={token}
              syncs={ssSyncs}
              onRefresh={() => refreshAll()}
            />
          )}

          {activeTab === 'bi' && (
            <BiPanel
              token={token}
              kpis={kpis}
              polyclinics={polyclinics}
              topDiagnoses={topDiagnoses}
              revenue={revenue}
            />
          )}
        </main>
      </div>
    </div>
  );
}
