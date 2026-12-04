import { Activity, ArrowDownToLine, CalendarDays, ChevronDown, Download, Stethoscope, TrendingUp, Users, WalletCards } from 'lucide-react';
import { reportVisits } from '../data';
import { Badge, Button, PageHeader, Panel, StatCard } from '../components/Shared';

const reportPoli = [
  { name: 'Penyakit Dalam', visits: 496, share: 39, color: 'teal' },
  { name: 'Kebidanan', visits: 318, share: 25, color: 'blue' },
  { name: 'Jantung', visits: 246, share: 19, color: 'amber' },
  { name: 'Ortopedi & Saraf', visits: 224, share: 17, color: 'violet' },
];

export default function Reports({ onToast }: { onToast: (message: string) => void }) {
  const max = Math.max(...reportVisits);
  return (
    <div className="page-stack">
      <PageHeader eyebrow="ANALITIK · LAPORAN MANAJEMEN" title="Laporan & analitik" subtitle="Ikhtisar operasional untuk membantu membaca pola layanan. Semua angka adalah ilustrasi." actions={<Button variant="secondary" icon={Download} onClick={() => onToast('Unduhan laporan demo belum tersedia.')}>Ekspor laporan</Button>} />
      <div className="report-filter-row"><div className="report-filter-title"><CalendarDays size={16} /><strong>Periode laporan</strong></div><button className="filter-button" type="button">01–04 Desember 2026 <ChevronDown size={14} /></button><Badge tone="slate">Data simulasi</Badge></div>
      <div className="metric-grid metric-grid-four"><StatCard label="Kunjungan" value="1.284" note="Bulan berjalan" delta="6,8% vs Nov" icon={Users} tone="teal" /><StatCard label="Okupansi kamar" value="72%" note="Rata-rata bulan ini" delta="4,2% vs Nov" icon={Activity} tone="blue" /><StatCard label="Pendapatan" value="Rp 864 jt" note="Akumulasi simulasi" delta="9,1% vs Nov" icon={WalletCards} tone="green" /><StatCard label="Tindakan tercatat" value="392" note="Seluruh poli dan rawat inap" icon={Stethoscope} tone="amber" /></div>
      <div className="overview-grid overview-grid-top">
        <Panel title="Tren kunjungan" subtitle="Volume kunjungan per bulan · 12 bulan terakhir" action={<Badge tone="teal" dot>+6,8%</Badge>}>
          <div className="chart-legend"><span className="legend-dot legend-teal" /> Total kunjungan <span className="chart-total">1.284 bulan ini</span></div>
          <div className="report-chart"><div className="report-y-axis">{[0, 1, 2, 3, 4].map((step) => <span key={step}>{Math.round(max * (1 - step / 4))}</span>)}</div><div className="report-bars">{reportVisits.map((value, index) => <div className="report-bar-col" key={`${value}-${index}`}><div className="report-bar" style={{ height: `${(value / max) * 100}%` }} title={`${value.toLocaleString('id-ID')} kunjungan`} /><span>{['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'][index]}</span></div>)}</div></div>
          <div className="chart-footer"><span><span className="tiny-dot" />Kunjungan tertinggi <strong>Desember</strong></span><span className="subtle">Data ilustratif</span></div>
        </Panel>
        <Panel title="Kunjungan menurut poli" subtitle="Proporsi pasien bulan ini">
          <div className="poli-list">{reportPoli.map((item) => <div className="poli-row" key={item.name}><div className="poli-row-top"><span>{item.name}</span><strong>{item.visits.toLocaleString('id-ID')} <small>kunjungan</small></strong></div><div className="poli-track"><div className={`poli-fill poli-${item.color}`} style={{ width: `${item.share}%` }} /></div></div>)}</div>
          <div className="report-note"><TrendingUp size={14} /> Total poli: 1.284 kunjungan, sesuai angka bulan berjalan.</div>
        </Panel>
      </div>
      <div className="overview-grid overview-grid-bottom">
        <Panel title="Ringkasan rawat inap" subtitle="Kapasitas dan arus pasien · bulan berjalan">
          <div className="report-summary-grid"><div><span>Rata-rata okupansi</span><strong>72%</strong><div className="mini-progress"><i style={{ width: '72%' }} /></div></div><div><span>Rata-rata lama rawat</span><strong>3,4 <small>hari</small></strong><div className="summary-trend">Berdasarkan data demo</div></div><div><span>Admisi rawat inap</span><strong>146</strong><div className="summary-trend trend-positive">+8,2% vs bulan lalu</div></div></div>
        </Panel>
        <Panel title="Aktivitas farmasi" subtitle="Ringkasan resep dan persediaan">
          <div className="pharmacy-summary"><div className="pharmacy-summary-icon"><Activity size={18} /></div><div className="pharmacy-summary-copy"><strong>964 resep diproses</strong><span>Bulan berjalan · seluruh unit</span></div><Badge tone="green">96% selesai</Badge></div><div className="pharmacy-lines"><div><span>Rata-rata waktu dispensing</span><strong>14 menit</strong></div><div><span>Item stok perlu perhatian</span><strong className="warning-text">2 item</strong></div></div>
        </Panel>
      </div>
      <div className="notice-box notice-blue"><span className="notice-icon"><ArrowDownToLine size={16} /></span><div><strong>Ekspor belum menghasilkan berkas nyata</strong><p>Panel laporan memberi gambaran jenis analitik yang dapat dikembangkan setelah definisi indikator dan sumber data disepakati.</p></div></div>
    </div>
  );
}
