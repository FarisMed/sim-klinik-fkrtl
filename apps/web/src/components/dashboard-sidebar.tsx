'use client';

import { canAccess } from '../lib/dashboard-access';
import { useEffect, useState } from 'react';
import { PanelLeft } from 'lucide-react';
import { Button } from './ui/button';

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
  const [collapsed, setCollapsed] = useState(false);
  const clinical = activeTab === 'clinical';
  useEffect(() => {
    if (clinical) setCollapsed(window.matchMedia('(max-width: 760px)').matches);
  }, [clinical]);

  return (
    <aside className="workspace-sidebar" data-collapsed={clinical && collapsed}>
      {clinical && <Button type="button" variant="outline" className="fm-module-toggle"
        aria-controls="module-navigation" aria-expanded={!collapsed}
        aria-label={collapsed ? 'Buka navigasi modul' : 'Tutup navigasi modul'}
        onClick={event => {
          if (collapsed && window.matchMedia('(max-width: 760px)').matches) {
            event.currentTarget.closest('aside')?.scrollIntoView({ block: 'start' });
            window.scrollTo({ top: 0 });
          }
          setCollapsed(!collapsed);
        }}>
        <PanelLeft aria-hidden="true" size={18}/><span>Modul</span>
      </Button>}
      <div className="workspace-brand">
        <span className="workspace-brand-mark" aria-hidden="true">+</span>
        <div>
          <p>SIM Klinik FKRTL</p>
          <h1>{clinicName}</h1>
        </div>
      </div>

      <nav id="module-navigation" aria-label="Navigasi Modul Dashboard" hidden={clinical && collapsed}>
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
