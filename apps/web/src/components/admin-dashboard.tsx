'use client';

import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { Button } from './ui/button';
import type { DashboardTab } from './dashboard-sidebar';
import { canAccess } from '../lib/dashboard-access';
import { clinicDateString } from '../lib/clinic-date';
import { fetchExecutiveSummary, fetchPolyclinicVisits, fetchBiPerformance } from '../lib/bi-api';
import type { ExecutiveKpis, PolyclinicVisitStat, BiPerformanceResponse } from '../lib/bi-api';

const modules: { tab: DashboardTab; label: string; icon: string; group?: string }[] = [
  { tab: 'overview', label: 'Dasbor', icon: '⊞' },
  { tab: 'patients', label: 'Master Pasien', icon: '○', group: 'Pelayanan' },
  { tab: 'registration', label: 'Pendaftaran dan Antrean', icon: '▤' },
  { tab: 'pharmacy', label: 'Farmasi dan Inventori', icon: '✚' },
  { tab: 'billing', label: 'Kasir dan Penagihan', icon: '▣' },
  { tab: 'bpjs', label: 'BPJS Kesehatan', icon: '◎', group: 'Integrasi' },
  { tab: 'satusehat', label: 'SATUSEHAT', icon: '↔' },
  { tab: 'bi', label: 'Laporan dan Analitik', icon: '▥', group: 'Manajemen' },
  { tab: 'master', label: 'Master Pengaturan', icon: '⚙' },
];
type NavigationProps = { activeTab: DashboardTab; onSelectTab: (tab: DashboardTab) => void; roleCode: string };

export function AdminSidebar({ activeTab, onSelectTab, roleCode }: NavigationProps) {
  return <aside className="fm-admin-sidebar">
    <div className="fm-admin-brand"><span className="fm-admin-mark" aria-hidden="true" /><div><strong>Klinik Utama<br />Faris Medika</strong><small>SIM Klinik FKRTL</small></div></div>
    <nav aria-label="Navigasi Modul Dashboard">
      {modules.filter(({tab}) => canAccess(roleCode, tab)).map(({tab, label, icon, group}) =>
        <div key={tab}>{group && <p className="fm-admin-group">{group}</p>}
          <button type="button" aria-current={activeTab === tab ? 'page' : undefined} onClick={() => onSelectTab(tab)}>
            <span aria-hidden="true" className="fm-admin-nav-icon">{icon}</span>{label}
          </button>
        </div>)}
    </nav>
  </aside>;
}

export function AdminHeader({ activeTab, onSelectTab, roleCode, fullName, copilotTrigger, copilotOpen, openCopilot, loggingOut, logout, reload, loading }: NavigationProps & {
  fullName: string; copilotTrigger: RefObject<HTMLButtonElement>; copilotOpen: boolean; openCopilot: () => void;
  loggingOut: boolean; logout: () => void; reload: () => void; loading: boolean;
}) {
  const picker = useRef<HTMLDialogElement>(null);
  const searchTrigger = useRef<HTMLButtonElement>(null);
  const profileTrigger = useRef<HTMLButtonElement>(null);
  const profile = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);
  useEffect(() => {
    if (!profileOpen) return;
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !profile.current?.contains(event.target)) setProfileOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [profileOpen]);
  return <header className="workspace-header fm-admin-header">
    <div className="fm-admin-page-label">{activeTab === 'overview' ? 'Ruang Kerja Administrator' : modules.find(m => m.tab === activeTab)?.label}</div>
    <div className="fm-admin-header-actions">
      <button className="fm-admin-control" ref={searchTrigger} type="button" aria-haspopup="dialog" onClick={() => { setQuery(''); picker.current?.showModal(); }}>Cari modul</button>
      <button className="fm-admin-control fm-admin-copilot" ref={copilotTrigger} type="button" aria-label="Buka Copilot" aria-haspopup="dialog" aria-expanded={copilotOpen} aria-controls="workspace-copilot" onClick={openCopilot}><span aria-hidden="true">✧</span> Copilot</button>
      {activeTab !== 'overview' && <button className="fm-admin-control" disabled={loading} onClick={reload} type="button">Muat Data</button>}
      <div className="fm-admin-profile" ref={profile} onKeyDown={event => { if (event.key === 'Escape') { setProfileOpen(false); profileTrigger.current?.focus(); } }}>
        <button type="button" ref={profileTrigger} className="fm-admin-profile-trigger" aria-label="Menu akun administrator" aria-expanded={profileOpen} aria-controls="fm-admin-profile-menu" onClick={() => setProfileOpen(v => !v)}>
          <span className="fm-admin-avatar" aria-hidden="true">AD</span><span className="fm-admin-profile-name"><strong>{fullName || 'Administrator'}</strong><small>Administrator Klinik</small></span><span aria-hidden="true">⌄</span>
        </button>
        <div className="fm-admin-profile-menu" id="fm-admin-profile-menu" hidden={!profileOpen}><button type="button" disabled={loggingOut} onClick={logout}>{loggingOut ? 'Mengakhiri sesi…' : 'Keluar'}</button></div>
      </div>
    </div>
    <dialog className="fm-admin-picker" ref={picker} aria-labelledby="fm-admin-picker-title" onClose={() => searchTrigger.current?.focus()}>
      <h2 id="fm-admin-picker-title">Cari modul</h2><label htmlFor="fm-admin-query">Nama modul</label>
      <input autoFocus id="fm-admin-query" value={query} onChange={e => setQuery(e.target.value)} placeholder="Cari modul…" />
      <div className="fm-admin-picker-results">{modules.filter(m => canAccess(roleCode, m.tab) && m.label.toLocaleLowerCase('id').includes(query.trim().toLocaleLowerCase('id'))).map(m =>
        <button className="fm-admin-control" key={m.tab} type="button" onClick={() => { onSelectTab(m.tab); picker.current?.close(); }}>{m.label}</button>)}
      {!modules.some(m => canAccess(roleCode, m.tab) && m.label.toLocaleLowerCase('id').includes(query.trim().toLocaleLowerCase('id'))) && <p>Modul tidak ditemukan.</p>}</div>
      <button className="fm-admin-control" type="button" onClick={() => picker.current?.close()}>Tutup</button>
    </dialog>
  </header>;
}

const number = (value?: number) => value === undefined ? '—' : new Intl.NumberFormat('id-ID').format(value);
const rupiah = (value?: number) => value === undefined ? '—' : 'Rp ' + number(value);
const formatDate = (value: string) => new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(value + 'T00:00:00Z'));
type Period = 'month' | 'week' | 'today';
function periodStart(today: string, period: Period) {
  if (period === 'month') return today.slice(0, 7) + '-01';
  if (period === 'today') return today;
  const start = new Date(today + 'T00:00:00Z');
  start.setUTCDate(start.getUTCDate() - 6);
  return start.toISOString().slice(0, 10);
}

export function AdminOverview({ token, onSelectTab, openInventory }: { token: string; onSelectTab: (tab: DashboardTab) => void; openInventory: () => void }) {
  const [period, setPeriod] = useState<Period>('month');
  const [revision, setRevision] = useState(0);
  const today = clinicDateString();
  const fromDate = periodStart(today, period);
  const [result, setResult] = useState<{ key: string; token: string; kpis: ExecutiveKpis | null; visits: PolyclinicVisitStat[] | null; performance: BiPerformanceResponse | null } | null>(null);
  const key = fromDate + ':' + today + ':' + revision;
  const current = result?.key === key && result.token === token ? result : null;
  const { kpis, visits, performance } = current ?? { kpis: null, visits: null, performance: null };
  useEffect(() => {
    let active = true;
    const params = { fromDate, toDate: today };
    void Promise.allSettled([
      fetchExecutiveSummary(token, params),
      fetchPolyclinicVisits(token, params),
      fetchBiPerformance(token, { fromDate: today, toDate: today }),
    ]).then(([summary, chart, stock]) => {
      if (active) setResult({ key, token, kpis: summary.status === 'fulfilled' ? summary.value.kpis : null, visits: chart.status === 'fulfilled' ? chart.value : null, performance: stock.status === 'fulfilled' ? stock.value : null });
    });
    return () => { active = false; };
  }, [token, fromDate, today, key]);
  const status = !current ? 'Memuat ringkasan…' : kpis ? 'Ringkasan dari API klinik' : 'Ringkasan tidak tersedia atau akses dibatasi.';
  const max = Math.max(1, ...(visits ?? []).map(v => v.totalVisits));
  const low = performance?.stockAlerts.filter(v => v.isLowStock).length;
  const expiring = performance?.stockAlerts.reduce((sum, v) => sum + v.expiringBatches.length, 0);
  const metrics = [
    { label: 'Kunjungan terdaftar', icon: '▤', value: number(kpis?.activeRegistrations), note: 'Registrasi tidak dibatalkan' },
    { label: 'Rekam medis selesai', icon: '✓', value: number(kpis?.completedEncounters), note: 'Rekam medis ditandatangani' },
    { label: 'Resep diserahkan', icon: '✚', value: number(kpis?.dispensedPrescriptions), note: 'Resep telah diserahkan' },
    { label: 'Penerimaan pembayaran', icon: 'Rp', value: rupiah(kpis?.collectedRevenue), note: 'Pembayaran diterima' },
  ];
  return <div className="workspace-overview fm-admin-overview">
    <div className="fm-admin-date">{formatDate(today)}</div>
    <div className="fm-admin-heading"><div><h1>Ringkasan Operasional</h1><p>Pantau pelayanan, keuangan, dan integrasi klinik dalam satu tampilan.</p></div>
      <div className="fm-admin-toolbar"><select aria-label="Periode laporan" value={period} onChange={e => setPeriod(e.target.value as Period)}><option value="month">Bulan ini</option><option value="week">7 hari terakhir</option><option value="today">Hari ini</option></select>
      <Button type="button" className="fm-admin-primary" onClick={() => setRevision(v => v + 1)}>Muat ulang</Button></div>
    </div>
    <div className="fm-admin-period"><span>Periode: {formatDate(fromDate)} – {formatDate(today)}</span><span role="status">{status}</span></div>
    <section aria-label="Indikator operasional" className="fm-admin-kpis">
      {metrics.map(m => <article className="fm-admin-card fm-admin-kpi" key={m.label}><div className="fm-admin-kpi-top"><span>{m.label}</span><span aria-hidden="true" className="fm-admin-icon">{m.icon}</span></div><strong>{m.value}</strong><small>{m.note}</small></article>)}
    </section>
    <div className="fm-admin-middle">
      <section className="fm-admin-card fm-admin-panel" aria-labelledby="fm-chart-title"><div className="fm-admin-panel-head"><div><h2 id="fm-chart-title">Kunjungan per Poliklinik</h2><p>Jumlah kunjungan menurut penjamin (hingga 20.000 registrasi)</p></div><button type="button" className="fm-admin-link" onClick={() => onSelectTab('bi')}>Lihat laporan →</button></div>
        <div className="fm-admin-legend"><span><i />BPJS</span><span><i />Non-BPJS</span></div>
        <div className="fm-admin-chart">{visits === null ? <p>{current ? 'Data kunjungan tidak tersedia.' : 'Memuat data…'}</p> : visits.length === 0 ? <p>Belum ada kunjungan pada periode ini.</p> : visits.map(v => <div key={v.polyclinicId} className="fm-admin-chart-line"><span>{v.name}</span><div className="fm-admin-track" role="img" aria-label={v.name + ': ' + number(v.bpjsVisits) + ' BPJS, ' + number(v.nonBpjsVisits) + ' non-BPJS'}><i style={{width: (v.bpjsVisits / max * 100) + '%'}} /><i style={{width: (v.nonBpjsVisits / max * 100) + '%'}} /></div><strong>{number(v.totalVisits)}</strong></div>)}</div>
        <div className="fm-admin-chart-meta"><span>Jumlah pada grafik</span><strong>{number(visits?.reduce((sum, v) => sum + v.totalVisits, 0))}</strong></div>
      </section>
      <section className="fm-admin-card fm-admin-panel"><div className="fm-admin-panel-head"><div><h2>Ringkasan Keuangan</h2><p>Periode laporan terpilih</p></div><button type="button" className="fm-admin-link" onClick={() => onSelectTab('billing')}>Lihat rincian →</button></div>
        <div className="fm-admin-fin-total"><small>Penerimaan pembayaran</small><strong>{rupiah(kpis?.collectedRevenue)}</strong></div>
        <div className="fm-admin-row"><span>Total tagihan kunjungan</span><strong>{rupiah(kpis?.grossRevenue)}</strong></div>
        <div className="fm-admin-row"><span>Sisa tagihan kunjungan</span><strong>{rupiah(kpis?.outstandingReceivable)}</strong></div>
        <p className="fm-admin-note">Penerimaan berdasarkan tanggal pembayaran; tagihan berdasarkan kunjungan pada periode terpilih.</p>
      </section>
    </div>
    <div className="fm-admin-lower">
      <section className="fm-admin-card fm-admin-panel"><div className="fm-admin-panel-head"><div><h2>Perhatian Inventori</h2><p>Kondisi stok saat ini (hingga 2.000 jenis obat)</p></div><button type="button" className="fm-admin-link" onClick={openInventory}>Buka inventori →</button></div>
        <div className="fm-admin-row"><span className="fm-admin-icon fm-admin-warning" aria-hidden="true">!</span><div className="fm-admin-row-info"><strong>Stok pada atau di bawah batas minimum</strong><small>Periksa kebutuhan pengadaan</small></div><span className="fm-admin-badge">{low === undefined ? '—' : number(low) + ' jenis obat'}</span></div>
        <div className="fm-admin-row"><span className="fm-admin-icon fm-admin-warning" aria-hidden="true">◷</span><div className="fm-admin-row-info"><strong>Batch mendekati kedaluwarsa</strong><small>Dalam 90 hari ke depan</small></div><span className="fm-admin-badge">{expiring === undefined ? '—' : number(expiring) + ' batch'}</span></div>
        {!performance && <p className="fm-admin-note">{current ? 'Data inventori tidak tersedia.' : 'Memuat inventori…'}</p>}
      </section>
      <section className="fm-admin-card fm-admin-panel"><div className="fm-admin-panel-head"><div><h2>Status Integrasi</h2><p>Catatan lokal, bukan verifikasi koneksi langsung</p></div></div>
        <div className="fm-admin-row"><span className="fm-admin-icon" aria-hidden="true">B</span><div className="fm-admin-row-info"><strong>BPJS Kesehatan</strong><small>{number(kpis?.bpjsSepActive)} SEP aktif</small></div><button type="button" className="fm-admin-link" onClick={() => onSelectTab('bpjs')}>Buka →</button></div>
        <div className="fm-admin-row"><span className="fm-admin-icon" aria-hidden="true">S</span><div className="fm-admin-row-info"><strong>SATUSEHAT</strong><small>{number(kpis?.ssSyncCount)} data tersinkron</small></div><button type="button" className="fm-admin-link" onClick={() => onSelectTab('satusehat')}>Buka →</button></div>
      </section>
    </div>
    <section className="fm-admin-card fm-admin-panel"><h2>Akses Cepat</h2><div className="fm-admin-quick">
      {([{ tab: 'registration', label: 'Kelola pendaftaran', icon: '+' }, { tab: 'patients', label: 'Cari pasien', icon: '○' }, { tab: 'master', label: 'Pengaturan klinik', icon: '⚙' }] as const).map(m => <button type="button" key={m.tab} className="fm-admin-control" onClick={() => onSelectTab(m.tab)}><span className="fm-admin-icon" aria-hidden="true">{m.icon}</span>{m.label}<span className="fm-admin-arrow" aria-hidden="true">›</span></button>)}
    </div></section>
  </div>;
}
