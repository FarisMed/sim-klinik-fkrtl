import { Activity, AlertTriangle, ArrowRight, Check, ClipboardList, Clock3, FileText, Search, ShieldCheck } from 'lucide-react';
import type { LabOrder } from '../data';
import { Badge, PageHeader, Panel, SearchField, StatCard } from '../components/Shared';

const statusTone: Record<LabOrder['status'], 'amber' | 'blue' | 'teal' | 'green'> = {
  'Menunggu sampel': 'amber',
  'Sampel diterima': 'blue',
  'Dalam pemeriksaan': 'teal',
  'Hasil tersedia': 'green',
};

const nextAction: Record<LabOrder['status'], string> = {
  'Menunggu sampel': 'Terima sampel',
  'Sampel diterima': 'Mulai pemeriksaan',
  'Dalam pemeriksaan': 'Rilis hasil demo',
  'Hasil tersedia': 'Lihat hasil demo',
};

export default function Laboratory({ orders, query, setQuery, onAdvance, onToast }: { orders: LabOrder[]; query: string; setQuery: (value: string) => void; onAdvance: (id: string) => void; onToast: (message: string) => void }) {
  const filtered = orders.filter((order) => `${order.patient} ${order.patientId} ${order.id} ${order.tests.join(' ')}`.toLowerCase().includes(query.toLowerCase()));
  const pending = orders.filter((order) => order.status === 'Menunggu sampel').length;
  const processing = orders.filter((order) => order.status === 'Dalam pemeriksaan').length;
  const completedOrders = orders.filter((order) => order.status === 'Hasil tersedia');
  const results = completedOrders.length;

  return (
    <div className="page-stack">
      <PageHeader eyebrow="LAYANAN PENUNJANG · SIMULASI" title="Laboratorium" subtitle="Pantau order, penerimaan sampel, proses pemeriksaan, dan hasil laboratorium ilustratif." actions={<Badge tone="slate">Layanan demo</Badge>} />
      <div className="metric-grid metric-grid-four">
        <StatCard label="Order aktif" value={String(orders.length - results)} note="Belum selesai" icon={ClipboardList} tone="blue" />
        <StatCard label="Menunggu sampel" value={String(pending)} note="Perlu penerimaan" icon={Clock3} tone="amber" />
        <StatCard label="Dalam pemeriksaan" value={String(processing)} note="Proses demo" icon={Activity} tone="teal" />
        <StatCard label="Hasil tersedia" value={String(results)} note="Hasil ilustratif" icon={FileText} tone="green" />
      </div>
      <Panel title="Antrean pemeriksaan" subtitle="Order laboratorium dari layanan klinik" action={<Badge tone="teal" dot>Data lokal · tidak tersinkron</Badge>}>
        <div className="table-toolbar"><div className="toolbar-caption">Order <strong>{filtered.length} item</strong></div><SearchField value={query} onChange={setQuery} placeholder="Cari pasien, nomor RM, atau pemeriksaan…" /></div>
        <div className="table-wrap"><table><thead><tr><th>Pasien / order</th><th>Pemeriksaan</th><th>Unit / pemesan</th><th>Sampel</th><th>Status</th><th>Aksi</th></tr></thead><tbody>{filtered.map((order) => <tr key={order.id}><td><div className="patient-cell"><span className="rx-number"><ClipboardList size={15} /></span><div><strong>{order.patient}</strong><small>{order.patientId} · {order.id} · {order.orderedAt}</small></div></div></td><td><div className="lab-test-list">{order.tests.map((test) => <Badge key={test} tone="slate">{test}</Badge>)}</div></td><td><strong className="cell-regular">{order.clinic}</strong><small className="cell-sub">{order.orderedBy}</small></td><td><span className="cell-regular">{order.specimen}</span></td><td><Badge tone={statusTone[order.status]} dot>{order.status}</Badge></td><td><button className="table-action" type="button" onClick={() => order.status === 'Hasil tersedia' ? onToast(`Hasil ${order.id} adalah data ilustratif, bukan hasil klinis.`) : onAdvance(order.id)}>{nextAction[order.status]} {order.status === 'Hasil tersedia' ? <FileText size={14} /> : <ArrowRight size={14} />}</button></td></tr>)}</tbody></table>{filtered.length === 0 && <div className="empty-state"><span className="empty-icon"><Search size={20} /></span><strong>Order tidak ditemukan</strong><span>Periksa nama pasien, nomor RM, atau jenis pemeriksaan.</span></div>}</div>
      </Panel>
      <Panel title="Contoh ringkasan hasil" subtitle="Order dengan status hasil tersedia" action={<Badge tone="amber">Bukan hasil klinis</Badge>}>
        {completedOrders.length ? completedOrders.map((order) => <div className="lab-result-preview" key={order.id}><span className="lab-result-icon"><FileText size={18} /></span><div><strong>{order.id} · {order.patient}</strong><p>Order simulasi: {order.tests.join(' · ')}. Ringkasan hasil ini hanya untuk demonstrasi alur, bukan diagnosis atau keputusan pelayanan.</p><small>Nilai rujukan, validasi, dan tanda tangan analis belum diterapkan.</small></div><Badge tone="green"><Check size={12} /> Mock</Badge></div>) : <div className="plan-intro"><Clock3 size={16} /><span>Belum ada order berstatus hasil tersedia. Selesaikan alur order untuk melihat ringkasan mock.</span></div>}
      </Panel>
      <div className="notice-box notice-amber"><span className="notice-icon"><AlertTriangle size={16} /></span><div><strong>Belum terhubung ke alat atau LIS</strong><p>Status order dan hasil di layar ini adalah simulasi. Penerimaan sampel, validasi analis, nilai rujukan, tanda tangan, dan integrasi sistem laboratorium memerlukan implementasi backend terpisah.</p></div></div>
      <div className="demo-inline-note"><ShieldCheck size={14} /> Aksi perubahan status hanya berlaku di sesi browser ini.</div>
    </div>
  );
}
