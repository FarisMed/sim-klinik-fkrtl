'use client';

import React from 'react';
import Link from 'next/link';

export type DashboardTab =
  | 'overview'
  | 'patients'
  | 'registration'
  | 'clinical'
  | 'pharmacy'
  | 'billing'
  | 'bpjs'
  | 'satusehat'
  | 'bi';

interface NavItem {
  id: DashboardTab;
  label: string;
  badge: string;
  subtitle: string;
  allowedRoles?: string[];
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Ringkasan Operasional', badge: 'CORE', subtitle: 'Alur Klinik & Status' },
  { id: 'patients', label: '02-PAT Master Pasien', badge: 'PAT', subtitle: 'Identitas & alergi', allowedRoles: ['ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE', 'PHARMACY', 'CASHIER'] },
  { id: 'registration', label: '03-REG Pendaftaran', badge: 'REG', subtitle: 'Kunjungan & antrean', allowedRoles: ['ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE'] },
  { id: 'clinical', label: '04-CLN Rekam Medis', badge: 'CLN', subtitle: 'TTV, SOAP & finalisasi', allowedRoles: ['ADMIN', 'DOCTOR', 'NURSE'] },
  { id: 'pharmacy', label: '05-PHA Farmasi', badge: 'PHA', subtitle: 'Stok FEFO & e-Resep' },
  { id: 'billing', label: '06-BIL Kasir / Billing', badge: 'BIL', subtitle: 'Invoice & Pembayaran' },
  { id: 'bpjs', label: '07-INT-BPJS', badge: 'BPJS', subtitle: 'VClaim, Antrean & iCare' },
  { id: 'satusehat', label: '08-INT-SS SATUSEHAT', badge: 'FHIR', subtitle: 'IHS & Bundle R4' },
  { id: 'bi', label: '09-BI Intelligence', badge: 'BI', subtitle: 'KPI Eksekutif & CSV' },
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
  const visibleItems = NAV_ITEMS.filter((item) =>
    item.allowedRoles ? Boolean(roleCode && item.allowedRoles.includes(roleCode)) : true,
  );

  return (
    <aside className="w-full lg:w-72 shrink-0 bg-slate-900 text-slate-100 rounded-2xl p-5 flex flex-col justify-between border border-slate-800">
      <div>
        <div className="pb-4 mb-4 border-b border-slate-800">
          <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 mb-2">
            SIM Klinik FKRTL
          </div>
          <h1 className="text-base font-bold text-white leading-snug">{clinicName}</h1>
          <p className="text-xs text-slate-400 mt-1">Dashboard Terpadu FKRTL</p>
        </div>

        <nav className="space-y-1.5" aria-label="Navigasi Modul Dashboard">
          {visibleItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                aria-current={isActive ? "page" : undefined}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full text-left px-3.5 py-2.5 rounded-xl transition flex items-center justify-between gap-2 ${
                  isActive
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <div>
                  <div className="text-sm font-medium leading-tight">{item.label}</div>
                  <div
                    className={`text-[11px] mt-0.5 ${
                      isActive ? 'text-emerald-100' : 'text-slate-400'
                    }`}
                  >
                    {item.subtitle}
                  </div>
                </div>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-800 text-slate-300 border border-slate-700'
                  }`}
                >
                  {item.badge}
                </span>
              </button>
            );
          })}
        </nav>
        <Link
          href="/prototype"
          style={{
            display: 'block',
            marginTop: 14,
            padding: '10px 12px',
            borderRadius: 10,
            color: '#a7f3d0',
            background: 'rgba(16, 185, 129, 0.12)',
            border: '1px solid rgba(52, 211, 153, 0.28)',
            fontSize: 12,
            fontWeight: 700,
            textDecoration: 'none',
          }}
        >
          Buka prototype UI · data sintetis
        </Link>
      </div>

      <div className="mt-6 pt-4 border-t border-slate-800 text-xs text-slate-400 space-y-1">
        <div className="flex items-center justify-between">
          <span>API Base</span>
          <span className="text-slate-200 font-mono text-[11px]">/api/v1</span>
        </div>
        <div className="flex items-center justify-between">
          <span>Standar</span>
          <span className="text-emerald-400 font-medium">BPJS & FHIR R4</span>
        </div>
      </div>
    </aside>
  );
}
