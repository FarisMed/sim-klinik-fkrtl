'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import './workspace.css';
import './admin-workspace.css';
import { AdminSidebar, AdminHeader, AdminOverview } from '../../components/admin-dashboard';
import { canAccess } from '../../lib/dashboard-access';
import { useCoreSession } from '../../lib/use-core-session';
import { DashboardSidebar, DashboardTab } from '../../components/dashboard-sidebar';
import { MasterSettings } from '../../components/master-settings';
import { PrintProfileProvider } from '../../components/clinic-print-controls';
import { PatientPanel } from '../../components/patient-panel';
import { RegistrationQueuePanel } from '../../components/registration-queue-panel';
import { ClinicalEmrPanel } from '../../components/clinical-emr-panel';
import { ServiceQueuePanel } from '../../components/service-queue-panel';
import { PharmacyPanel } from '../../components/pharmacy-panel';
import { PharmacyInventoryPanel } from '../../components/pharmacy-inventory-panel';
import { BillingPanel } from '../../components/billing-panel';
import { BpjsPanel } from '../../components/bpjs-panel';
import { SatuSehatPanel } from '../../components/satusehat-panel';
import { FinanceExportPanel } from '../../components/finance-export-panel';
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
  const [logoutError, setLogoutError] = useState(false);
  async function endSession() {
    setLogoutError(false);
    try {
      await logout();
    } catch {
      setLogoutError(true);
    }
  }
  if (!session) {
    return (
      <main className="max-w-2xl mx-auto p-6">
        {logoutError && (
          <div role="alert" className="mb-4 text-rose-900">
            Gagal mengakhiri sesi. <button className="underline" onClick={endSession}>Coba kembali</button>
          </div>
        )}
        {restoring ? 'Memulihkan sesi…' : <Link className="underline" href="/">Masuk untuk membuka dashboard</Link>}
      </main>
    );
  }
  return <ClinicDashboard key={JSON.stringify([session.sessionId, session.user.id, session.user.roleCode])} token={session.accessToken} roleCode={session.user.roleCode} userId={session.user.id} fullName={session.user.fullName} logout={endSession} />;
}

function ClinicDashboard({ token, roleCode, userId, fullName, logout }: { token: string; roleCode: string; userId: string; fullName: string; logout: () => Promise<void> }) {
  const [selectedTab, setSelectedTab] = useState<DashboardTab>('overview');
  const [pharmacySection, setPharmacySection] = useState<'prescriptions' | 'inventory'>('prescriptions');
  const activeTab = canAccess(roleCode, selectedTab) ? selectedTab : 'overview';
  const isAdminOverview = roleCode === 'ADMIN' && activeTab === 'overview';
  const [clinicalDirty,setClinicalDirty]=useState(false);
  const [masterDirty, setMasterDirty] = useState(false);
  const [masterBusy, setMasterBusy] = useState(false);
  function setActiveTab(tab: DashboardTab) {
    if(activeTab==='clinical'&&tab!=='clinical'&&clinicalDirty)return;
    if (!canAccess(roleCode, tab)) return;
    if (activeTab === 'master' && tab !== 'master') {
      if (masterBusy) return;
      if (masterDirty && !window.confirm('Perubahan pengaturan belum disimpan. Pindah modul dan batalkan perubahan?')) return;
      setMasterDirty(false);
      setMasterBusy(false);
    }
    setSelectedTab(tab);
  }
  const [copilotOpen, setCopilotOpen] = useState(false);
  const copilotDialog = useRef<HTMLDialogElement>(null);
  const copilotTrigger = useRef<HTMLButtonElement>(null);
  const moduleLabels: Record<DashboardTab, string> = {
    overview: 'Ringkasan Operasional', patients: 'Master Pasien',
    registration: 'Pendaftaran dan Antrean', clinical: 'Rekam Medis',
    pharmacy: 'Farmasi', billing: 'Kasir dan Billing', bpjs: 'BPJS Kesehatan',
    satusehat: 'SATUSEHAT', bi: 'Business Intelligence', master: 'Master Pengaturan',
  };

  const workspaceShortcuts: { tab: DashboardTab; description: string }[] = [
    { tab: 'master', description: 'Konfigurasi fasilitas, staf, dan layanan' },
    { tab: 'registration', description: 'Daftarkan kunjungan dan kelola antrean' },
    { tab: 'patients', description: 'Cari pasien dan kelola identitas' },
    { tab: 'clinical', description: 'Buka kunjungan dan catatan klinis' },
    { tab: 'pharmacy', description: 'Telaah resep dan pantau stok' },
    { tab: 'billing', description: 'Kelola tagihan dan pembayaran' },
    { tab: 'bpjs', description: 'Cek kepesertaan dan status layanan' },
    { tab: 'satusehat', description: 'Periksa status sinkronisasi' },
    { tab: 'bi', description: 'Lihat laporan dan ekspor data' },
  ];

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
    if (!canAccess(roleCode, 'overview')) return;
    let active = true;
    void fetchClinicUnits(token).then((clinicUnits) => {
      if (active) setUnits(clinicUnits);
    }).catch(() => {
      if (active) setAuthError('Gagal memuat daftar unit layanan.');
    });
    return () => { active = false; };
  }, [token, roleCode]);

  async function handleLogout() {
    if(clinicalDirty&&!window.confirm('Draft klinis belum disimpan. Keluar dan buang perubahan?'))return;
    if (activeTab === 'master' && masterBusy) return;
    if (activeTab === 'master' && masterDirty && !window.confirm('Perubahan pengaturan belum disimpan. Keluar dan batalkan perubahan?')) return;
    setLoggingOut(true);
    setAuthError(null);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  }

  const requestGeneration = useRef(0);
  const refreshAll = useCallback(async () => {
    const generation = ++requestGeneration.current;
    setLoading(true);
    setSummaryFailed(false);
    const load = async <T,>(
      capability: Parameters<typeof canAccess>[1],
      fetchData: () => Promise<T>,
      apply: (data: T) => void,
      fallback: T,
      failed?: () => void,
    ) => {
      if (!canAccess(roleCode, capability)) return;
      try {
        const data = await fetchData();
        if (generation === requestGeneration.current) apply(data);
      } catch {
        if (generation !== requestGeneration.current) return;
        apply(fallback);
        failed?.();
      }
    };
    await Promise.all([
      load('pharmacy', () => fetchMedicines(token), setMedicines, []),
      load('pharmacy', () => fetchPrescriptions(token), setPrescriptions, []),
      load('billing', () => fetchInvoices(token), setInvoices, []),
      load('bpjsSep', () => fetchBpjsSeps(token), setSeps, []),
      load('bpjsTask', () => fetchBpjsTasks(token), setTasks, []),
      load('bpjsLog', () => fetchBpjsLogs(token), setBpjsLogs, []),
      load('ssRead', () => fetchSatuSehatSyncs(token), setSsSyncs, []),
      ...(isAdminOverview ? [] : [
        load('bi', async () => (await fetchExecutiveSummary(token)).kpis, setKpis, null, () => setSummaryFailed(true)),
        load('bi', () => fetchPolyclinicVisits(token), setPolyclinics, []),
      ]),
      load('bi', () => fetchTopDiagnoses(token), setTopDiagnoses, []),
      load('bi', () => fetchRevenueBreakdown(token), setRevenue, null),
    ]);
    if (generation === requestGeneration.current) setLoading(false);
  }, [token, roleCode, isAdminOverview]);

  const [brandingRevision, setBrandingRevision] = useState(0);
  const refreshMasters = useCallback(() => {
    setBrandingRevision((value) => value + 1);
    void fetchClinicUnits(token).then(setUnits).catch(() => setAuthError('Gagal menyegarkan daftar unit layanan.'));
    void refreshAll();
  }, [token, refreshAll]);

  useEffect(() => {
    void refreshAll();
    return () => { requestGeneration.current += 1; };
  }, [refreshAll]);

  return (
    <PrintProfileProvider token={roleCode === 'MANAGEMENT' ? '' : token} revision={brandingRevision}>
    <div className={roleCode === 'ADMIN' ? 'clinical-workspace admin-workspace' : 'clinical-workspace'}>
      <div className={activeTab === 'clinical' ? 'workspace-layout fm-clinical-shell' : 'workspace-layout'}>
        {roleCode === 'ADMIN' ? <AdminSidebar activeTab={activeTab} onSelectTab={setActiveTab} roleCode={roleCode} /> : <DashboardSidebar activeTab={activeTab} onSelectTab={setActiveTab} roleCode={roleCode} />}

        <main className="workspace-main">
          {activeTab==='clinical'&&clinicalDirty&&<p role="status">Selesaikan atau buang draft klinis sebelum berpindah modul.</p>}
          {activeTab === 'master' && masterBusy && <p role="status">Tunggu hingga proses pengaturan selesai sebelum berpindah modul.</p>}
          {roleCode === 'ADMIN' ? <AdminHeader activeTab={activeTab} onSelectTab={setActiveTab} roleCode={roleCode} fullName={fullName} copilotTrigger={copilotTrigger} copilotOpen={copilotOpen} openCopilot={openCopilot} loggingOut={loggingOut} logout={handleLogout} reload={refreshAll} loading={loading} /> : <header className="workspace-header">
            <div>
              {roleCode && <span className="workspace-session">Sesi tervalidasi: {roleCode}</span>}
              <h2>
                {activeTab === 'overview' && 'Ringkasan Operasional Klinik'}
                {activeTab === 'patients' && 'Modul Master Pasien & Identitas (02-PAT)'}
                {activeTab === 'registration' && 'Modul Pendaftaran & Antrean (03-REG)'}
                {activeTab === 'clinical' && 'Rekam Medis Elektronik'}
                {activeTab === 'pharmacy' && 'Modul Farmasi & Stok Obat (05-PHA)'}
                {activeTab === 'billing' && 'Modul Kasir & Penagihan (06-BIL)'}
                {activeTab === 'bpjs' && 'Integrasi BPJS Kesehatan (07-INT-BPJS)'}
                {activeTab === 'satusehat' && 'Integrasi SATUSEHAT FHIR R4 (08-INT-SS)'}
                {activeTab === 'bi' && 'Business Intelligence Eksekutif (09-BI)'}
                {activeTab === 'master' && 'Master Pengaturan'}
              </h2>
            </div>

            <div className="workspace-actions">
              <button ref={copilotTrigger} type="button" aria-haspopup="dialog" aria-expanded={copilotOpen} aria-controls="workspace-copilot" onClick={openCopilot}>
                Buka Copilot
              </button>
              <button type="button" disabled={loggingOut} onClick={handleLogout}>
                {loggingOut ? 'Mengakhiri sesi?' : 'Keluar'}
              </button>
              <button type="button" disabled={loading || !token.trim()} onClick={() => refreshAll()}>
                {loading ? 'Memuat...' : 'Muat Data'}
              </button>
            </div>
          </header>}

          {authError && (
            <div role="alert" className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-900 text-sm">
              {authError}
            </div>
          )}

          {activeTab === 'overview' && (roleCode === 'ADMIN' ? <AdminOverview token={token} onSelectTab={setActiveTab} openInventory={() => { if (canAccess(roleCode, 'inventory')) { setPharmacySection('inventory'); setActiveTab('pharmacy'); } }} /> : (
            <div className="workspace-overview">
              {canAccess(roleCode, 'bi') && (
                <section className="workspace-metrics" aria-labelledby="workspace-metrics-title">
                  <div className="workspace-section-heading">
                    <h3 id="workspace-metrics-title">Indikator operasional</h3>
                    <p role="status" className="workspace-status">
                      {loading ? 'Memuat ringkasan?' : summaryFailed ? 'Ringkasan tidak tersedia atau akses dibatasi.' : kpis ? 'Ringkasan dari API klinik' : 'Ringkasan belum tersedia.'}
                    </p>
                  </div>
                  <dl className="workspace-kpis">
                    {[
                      { label: 'Kunjungan Aktif', value: kpis?.activeRegistrations },
                      { label: 'Resep Diserahkan', value: kpis?.dispensedPrescriptions },
                      { label: 'SEP BPJS Aktif', value: kpis?.bpjsSepActive },
                      { label: 'Data SATUSEHAT Tersinkron', value: kpis?.ssSyncCount },
                    ].map(({ label, value }) => (
                      <div className="workspace-kpi" key={label}>
                        <dt>{label}</dt>
                        <dd>{value ?? '?'}</dd>
                      </div>
                    ))}
                  </dl>
                </section>
              )}
              <section className="workspace-directory" aria-labelledby="workspace-directory-title">
                <div className="workspace-section-heading">
                  <h3 id="workspace-directory-title">Akses cepat</h3>
                </div>
                <div className="workspace-shortcuts">
                  {workspaceShortcuts.filter(({ tab }) => canAccess(roleCode, tab)).map(({ tab, description }) => (
                    <button type="button" key={tab} onClick={() => setActiveTab(tab)}>
                      <span>
                        <strong>{moduleLabels[tab]}</strong>
                        <small>{description}</small>
                      </span>
                      <span className="workspace-shortcut-arrow" aria-hidden="true">?</span>
                    </button>
                  ))}
                </div>
              </section>
            </div>
          ))}

          {activeTab === 'patients' && roleCode && <PatientPanel token={token} roleCode={roleCode} />}

          {activeTab === 'registration' && roleCode && (
            <RegistrationQueuePanel token={token} roleCode={roleCode} units={units} />
          )}

          {activeTab === 'clinical' && roleCode && <ClinicalEmrPanel token={token} roleCode={roleCode} userId={userId} medicines={medicines} onDraftStateChange={setClinicalDirty} />}

          {activeTab === 'pharmacy' && (
            <>
            <nav aria-label="Bagian modul farmasi" className="mb-5 flex gap-2 border-b border-slate-200">
              <button type="button" aria-current={pharmacySection === 'prescriptions' ? 'page' : undefined} onClick={() => setPharmacySection('prescriptions')} className="border-b-2 border-transparent px-4 py-3 text-sm font-medium aria-[current=page]:border-teal-700 aria-[current=page]:text-teal-800">Layanan resep</button>
              {canAccess(roleCode, 'inventory') && <button type="button" aria-current={pharmacySection === 'inventory' ? 'page' : undefined} onClick={() => setPharmacySection('inventory')} className="border-b-2 border-transparent px-4 py-3 text-sm font-medium aria-[current=page]:border-teal-700 aria-[current=page]:text-teal-800">Inventori</button>}
            </nav>
            {pharmacySection === 'inventory' && canAccess(roleCode, 'inventory') ? (
              <PharmacyInventoryPanel token={token} roleCode={roleCode} actorId={userId} />
            ) : (
              <>
                {canAccess(roleCode, 'dispense') && <ServiceQueuePanel token={token} service="PHARMACY" onChanged={refreshAll} />}
                <PharmacyPanel
                  token={token}
                  roleCode={roleCode}
                  medicines={medicines}
                  prescriptions={prescriptions}
                  onRefresh={() => refreshAll()}
                />
              </>
            )}
            </>
          )}

          {activeTab === 'billing' && (
            <>
            {canAccess(roleCode, 'bill') && <ServiceQueuePanel token={token} service="CASHIER" onChanged={refreshAll} />}
            <BillingPanel
              token={token}
              roleCode={roleCode}
              invoices={invoices}
              onRefresh={() => refreshAll()}
            />
            </>
          )}

          {activeTab === 'bpjs' && (
            <BpjsPanel
              token={token}
              roleCode={roleCode}
              seps={seps}
              tasks={tasks}
              logs={bpjsLogs}
              onRefresh={() => refreshAll()}
            />
          )}

          {activeTab === 'satusehat' && (
            <SatuSehatPanel
              token={token}
              roleCode={roleCode}
              syncs={ssSyncs}
              onRefresh={() => refreshAll()}
            />
          )}

          {roleCode === 'ADMIN' && ['billing', 'pharmacy', 'bi'].includes(activeTab) && (
            <FinanceExportPanel token={token} />
          )}

          {activeTab === 'master' && <MasterSettings token={token} onChange={refreshMasters} onDraftStateChange={setMasterDirty} onMutationStateChange={setMasterBusy} />}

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
          <h2 id="workspace-copilot-title">AI Copilot</h2>
          <p>Model AI belum aktif.</p>
          <p>Ruang persiapan asisten kontekstual untuk modul {moduleLabels[activeTab]}.</p>
          <p>Tidak ada data pasien yang dikirim ke model AI eksternal.</p>
          <button type="button" autoFocus onClick={() => copilotDialog.current?.close()}>Tutup panel</button>
        </dialog>
      </div>
    </div>
    </PrintProfileProvider>
  );
}
