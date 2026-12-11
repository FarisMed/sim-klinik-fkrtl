'use client';

import { canAccess } from '../lib/dashboard-access';

export type DashboardTab =
  | 'overview'
  | 'patients'
  | 'registration'
  | 'clinical'
  | 'pharmacy'
  | 'billing'
  | 'bpjs'
  | 'satusehat'
  | 'bi'
  | 'master';

interface NavItem {
  id: DashboardTab;
  label: string;
  subtitle: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Ringkasan Operasional', subtitle: 'Alur Klinik & Status' },
  { id: 'patients', label: '02-PAT Master Pasien', subtitle: 'Identitas & alergi' },
  { id: 'registration', label: '03-REG Pendaftaran', subtitle: 'Kunjungan & antrean' },
  { id: 'clinical', label: '04-CLN Rekam Medis', subtitle: 'TTV, SOAP & finalisasi' },
  { id: 'pharmacy', label: '05-PHA Farmasi', subtitle: 'Stok FEFO & e-Resep' },
  { id: 'billing', label: '06-BIL Kasir / Billing', subtitle: 'Invoice & Pembayaran' },
  { id: 'bpjs', label: '07-INT-BPJS', subtitle: 'VClaim, Antrean & iCare' },
  { id: 'satusehat', label: '08-INT-SS SATUSEHAT', subtitle: 'IHS & Bundle R4' },
  { id: 'bi', label: '09-BI Intelligence', subtitle: 'KPI Eksekutif & CSV' },
  { id: 'master', label: 'Master Pengaturan', subtitle: 'Konfigurasi faskes dan layanan' },
];

interface DashboardSidebarProps {
  activeTab: DashboardTab;
  onSelectTab: (tab: DashboardTab) => void;
  roleCode?: string;
  clinicName?: string;
}

export function DashboardSidebar({
  activeTab,
  onSelectTab,
  roleCode,
  clinicName = 'Klinik Utama Faris Medika',
}: DashboardSidebarProps) {
  const visibleItems = NAV_ITEMS.filter((item) => canAccess(roleCode, item.id));

  return (
    <aside className="workspace-sidebar">
      <div className="workspace-brand">
        <span className="workspace-brand-mark" aria-hidden="true">+</span>
        <div>
          <p>SIM Klinik FKRTL</p>
          <h1>{clinicName}</h1>
        </div>
      </div>

      <nav aria-label="Navigasi Modul Dashboard">
        {visibleItems.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-current={activeTab === item.id ? 'page' : undefined}
            onClick={() => onSelectTab(item.id)}
          >
            <span className="workspace-nav-label">{item.label}</span>
            <span className="workspace-nav-detail">{item.subtitle}</span>
          </button>
        ))}
      </nav>
    </aside>
  );
}
