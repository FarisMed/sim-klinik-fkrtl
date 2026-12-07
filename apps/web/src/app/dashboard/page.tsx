'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import './workspace.css';
import { useCoreSession } from '../../lib/use-core-session';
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
import { ClinicUnit, fetchClinicUnits } from '../../lib/core-api';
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

export default function ClinicDashboardPage() {
  const { session, restoring, logout } = useCoreSession();
  if (!session) {
    return (
      <main className="max-w-2xl mx-auto p-6">
        {restoring ? 'Memulihkan sesi…' : <Link className="underline" href="/">Masuk untuk membuka dashboard</Link>}
      </main>
    );
  }
  return <ClinicDashboard key={session.user.id} token={session.accessToken} roleCode={session.user.roleCode} userId={session.user.id} logout={logout} />;
}

function ClinicDashboard({ token, roleCode, userId, logout }: { token: string; roleCode: string; userId: string; logout: () => Promise<void> }) {
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [copilotOpen, setCopilotOpen] = useState(false);
  const copilotDialog = useRef<HTMLDialogElement>(null);
  const copilotTrigger = useRef<HTMLButtonElement>(null);
  const moduleLabels: Record<DashboardTab, string> = {
    overview: 'Ringkasan Operasional', patients: 'Master Pasien',
    registration: 'Pendaftaran dan Antrean', clinical: 'Rekam Medis',
    pharmacy: 'Farmasi', billing: 'Kasir dan Billing', bpjs: 'BPJS Kesehatan',
    satusehat: 'SATUSEHAT', bi: 'Business Intelligence',
  };

  function openCopilot() {
    const dialog = copilotDialog.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
      setCopilotOpen(true);
    }
  }

  function restoreCopilotFocus() {
    setCopilotOpen(false);
    copilotTrigger.current?.focus();
  }
  const [loading, setLoading] = useState(false);
  const [summaryFailed, setSummaryFailed] = useState(false);
  const [units, setUnits] = useState<ClinicUnit[]>([]);
  const [loggingOut, setLoggingOut] = useState(false);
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
    let active = true;
    void fetchClinicUnits(token).then((clinicUnits) => {
      if (active) setUnits(clinicUnits);
    }).catch(() => {
      if (active) setAuthError('Gagal memuat daftar unit layanan.');
    });
    return () => { active = false; };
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

  async function handleLogout() {
    setLoggingOut(true);
    setAuthError(null);
    try {
      await logout();
    } catch {
      setAuthError('Gagal mengakhiri sesi. Coba kembali.');
    } finally {
      setLoggingOut(false);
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
      setSummaryFailed(execRes.status !== 'fulfilled');
      if (execRes.status === 'fulfilled') setKpis(execRes.value.kpis);
      else setKpis(null);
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
    <div className="clinical-workspace">
      <div className="workspace-layout">
        <DashboardSidebar activeTab={activeTab} onSelectTab={setActiveTab} roleCode={roleCode} />

        <main className="workspace-main">
          {/* Top Bar Auth & Sync */}
          <header className="workspace-header">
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
                Clinical workspace · SIM Klinik Utama FKRTL
              </p>
              {roleCode && <span className="text-xs text-emerald-700">Sesi tervalidasi: {roleCode}</span>}
            </div>

            <div className="workspace-actions">
              <button ref={copilotTrigger} type="button" aria-haspopup="dialog" aria-expanded={copilotOpen} aria-controls="workspace-copilot" onClick={openCopilot}>
                Buka Copilot
              </button>
              <button
                type="button"
                disabled={loggingOut}
                onClick={handleLogout}
                className="px-3.5 py-1.5 rounded-xl border border-slate-300 text-xs font-semibold"
              >
                {loggingOut ? 'Mengakhiri sesi…' : 'Keluar'}
              </button>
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

          {authError && (
            <div role="alert" className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-sm">
              {authError}
            </div>
          )}

          {activeTab === 'overview' && (
            <div className="workspace-overview">
              <p role="status" className="workspace-status">{loading ? "Memuat ringkasan…" : summaryFailed ? "Ringkasan tidak tersedia atau akses dibatasi." : kpis ? "Ringkasan dari API klinik" : "Ringkasan belum tersedia."}</p>
              <div className="workspace-kpis">
                <div className="workspace-kpi">
                  <div className="text-xs text-slate-500">Kunjungan Aktif</div>
                  <div className="text-2xl font-bold text-slate-900 mt-1">
                    {kpis?.activeRegistrations ?? '—'}
                  </div>
                </div>
                <div className="workspace-kpi">
                  <div className="text-xs text-slate-500">e-Resep Dispensed</div>
                  <div className="text-2xl font-bold text-emerald-700 mt-1">
                    {kpis?.dispensedPrescriptions ?? '—'}
                  </div>
                </div>
                <div className="workspace-kpi">
                  <div className="text-xs text-slate-500">SEP BPJS Aktif</div>
                  <div className="text-2xl font-bold text-sky-700 mt-1">
                    {kpis?.bpjsSepActive ?? '—'}
                  </div>
                </div>
                <div className="workspace-kpi">
                  <div className="text-xs text-slate-500">FHIR Tersinkron</div>
                  <div className="text-2xl font-bold text-indigo-700 mt-1">
                    {kpis?.ssSyncCount ?? '—'}
                  </div>
                </div>
              </div>


              <div className="workspace-card">
                <h3 className="text-sm font-bold text-slate-900 mb-2">Pintasan Operasional Modul</h3>
                <p className="text-xs text-slate-500 mb-4">
                  Alur yang tersedia mencakup master pasien, pendaftaran dan antrean, catatan klinis, farmasi, billing, integrasi, dan laporan. Akses tindakan tetap diperiksa oleh API sesuai role.
                </p>
                <div className="workspace-shortcuts">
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

          {activeTab === 'patients' && roleCode && <PatientPanel token={token} roleCode={roleCode} />}

          {activeTab === 'registration' && roleCode && (
            <RegistrationQueuePanel token={token} roleCode={roleCode} units={units} />
          )}

          {activeTab === 'clinical' && roleCode && <ClinicalEmrPanel token={token} roleCode={roleCode} userId={userId} />}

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
        <dialog ref={copilotDialog} id="workspace-copilot" className="workspace-copilot" aria-labelledby="workspace-copilot-title" onClose={restoreCopilotFocus}>
          <span className="workspace-eyebrow">FARIS INTELLIGENCE · AI READY</span>
          <h2 id="workspace-copilot-title">AI Copilot</h2>
          <p>Model AI belum aktif.</p>
          <p>Ruang persiapan asisten kontekstual untuk modul {moduleLabels[activeTab]}.</p>
          <p>Tidak ada data pasien yang dikirim ke model AI eksternal.</p>
          <button type="button" autoFocus onClick={() => copilotDialog.current?.close()}>Tutup panel</button>
        </dialog>
      </div>
    </div>
  );
}
