import { AlertTriangle, ArrowRight, ClipboardList, PackageSearch, Pill, Search, ShieldCheck } from 'lucide-react';
import type { MedicineBatch, Prescription } from '../data';
import { Badge, Button, PageHeader, Panel, SearchField, StatCard } from '../components/Shared';

const toneForPrescription = (status: Prescription['status']) => status === 'Menunggu' ? 'amber' : status === 'Diracik' ? 'blue' : 'green';

export default function Pharmacy({ prescriptions, batches, query, setQuery, onAdvance, onConsumeFefo }: { prescriptions: Prescription[]; batches: MedicineBatch[]; query: string; setQuery: (value: string) => void; onAdvance: (id: string) => void; onConsumeFefo: () => void }) {
  const filtered = prescriptions.filter((item) => `${item.patient} ${item.id} ${item.medication}`.toLowerCase().includes(query.toLowerCase()));
  const waiting = prescriptions.filter((item) => item.status === 'Menunggu').length;
  const inProgress = prescriptions.filter((item) => item.status === 'Diracik').length;
  const ready = prescriptions.filter((item) => item.status === 'Siap diserahkan').length;
  const sortedBatches = [...batches].sort((a, b) => a.expiryDays - b.expiryDays);
  const reservedRemaining = prescriptions.filter((item) => item.status !== 'Siap diserahkan').flatMap((item) => item.items ?? []).reduce<Record<string, number>>((totals, item) => {
    totals[item.sku] = (totals[item.sku] ?? 0) + item.quantity;
    return totals;
  }, {});
  const availableBatches = sortedBatches.map((batch) => {
    const reservedHere = Math.min(batch.stock, reservedRemaining[batch.sku] ?? 0);
    reservedRemaining[batch.sku] = Math.max(0, (reservedRemaining[batch.sku] ?? 0) - reservedHere);
    return { ...batch, availableToDispense: batch.stock - reservedHere };
  });
  const fefoBatchId = availableBatches.find((batch) => batch.availableToDispense > 0)?.batch;

  return (
    <div className="page-stack">
      <PageHeader eyebrow="FARMASI · E-RESEP & PERSEDIAAN" title="Farmasi & resep" subtitle="Kelola resep elektronik, antrean dispensing, dan batch stok dengan prinsip FEFO." actions={<Button variant="secondary" icon={PackageSearch} onClick={onConsumeFefo}>Simulasikan dispensing FEFO</Button>} />
      <div className="metric-grid metric-grid-three">
        <StatCard label="Antrean resep" value={String(waiting + inProgress)} note="Memerlukan tindak lanjut" icon={ClipboardList} tone="amber" />
        <StatCard label="Sedang diracik" value={String(inProgress)} note="Dispensing berlangsung" icon={Pill} tone="blue" />
        <StatCard label="Siap diserahkan" value={String(ready)} note="Menunggu pasien / perawat" icon={ShieldCheck} tone="green" />
      </div>
      <Panel title="Antrean e-resep" subtitle="Resep elektronik dari layanan dokter" action={<Badge tone="teal">Diperbarui 07.28</Badge>}>
        <div className="table-toolbar"><div className="toolbar-caption">Daftar resep <strong>{filtered.length} item</strong></div><SearchField value={query} onChange={setQuery} placeholder="Cari pasien atau nomor resep…" /></div>
        <div className="table-wrap"><table><thead><tr><th>No. resep / pasien</th><th>Obat dan jumlah</th><th>Dokter</th><th>Prioritas</th><th>Status dispensing</th><th>Aksi</th></tr></thead><tbody>{filtered.map((item) => <tr key={item.id}><td><div className="patient-cell"><span className="rx-number"><Pill size={15} /></span><div><strong>{item.patient}</strong><small>{item.id}</small></div></div></td><td>{item.items?.length ? <div className="pharmacy-prescription-items">{item.items.map((line, index) => <div key={`${item.id}-${line.sku}-${index}`}><strong>{line.medicine}</strong><small>{line.quantity} {line.unit} · {line.instructions}</small></div>)}{item.totalCharge != null && <small className="pharmacy-rx-charge">Tagihan demo: {new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(item.totalCharge)}</small>}</div> : <><strong className="cell-regular">{item.medication}</strong><small className="cell-sub">{item.count}</small></>}</td><td><span className="cell-regular">{item.doctor}</span></td><td>{item.priority === 'Prioritas' ? <Badge tone="rose">Prioritas</Badge> : <Badge tone="slate">Reguler</Badge>}</td><td><Badge tone={toneForPrescription(item.status)} dot>{item.status}</Badge></td><td><button className="table-action" type="button" onClick={() => onAdvance(item.id)}>{item.status === 'Menunggu' ? 'Mulai racik' : item.status === 'Diracik' ? 'Tandai siap' : 'Detail'} <ArrowRight size={14} /></button></td></tr>)}</tbody></table>{filtered.length === 0 && <div className="empty-state"><span className="empty-icon"><Search size={20} /></span><strong>Resep tidak ditemukan</strong><span>Coba gunakan nama pasien atau nomor resep.</span></div>}</div>
      </Panel>
      <Panel title="Pantauan stok & batch" subtitle="Batch diurutkan menurut tanggal kedaluwarsa terdekat" action={<Badge tone="blue">FEFO · batch terawal dipakai lebih dulu</Badge>}>
        <div className="stock-list">{sortedBatches.map((medicine) => <article className="stock-row" key={medicine.batch}><div className={`stock-pill stock-${medicine.tone}`}><Pill size={17} /></div><div className="stock-copy"><strong>{medicine.name}</strong><small>{medicine.sku} · Batch {medicine.batch}</small></div><div className="stock-quantity"><strong className={medicine.stock < 15 ? 'stock-low' : ''}>{medicine.stock}</strong><small>{medicine.unit}</small></div><div className="stock-expiry"><span>Kedaluwarsa</span><strong>{medicine.expiry}</strong></div><div className="stock-state">{medicine.batch === fefoBatchId ? <Badge tone="blue" dot>FEFO #1</Badge> : medicine.stock === 0 ? <Badge tone="slate">Stok habis</Badge> : medicine.stock < 15 ? <Badge tone="rose" dot>Stok rendah</Badge> : medicine.expiryDays < 90 ? <Badge tone="amber" dot>Segera kedaluwarsa</Badge> : <Badge tone="green" dot>Stok cukup</Badge>}</div></article>)}</div>
      </Panel>
      <div className="notice-box notice-amber"><span className="notice-icon"><AlertTriangle size={16} /></span><div><strong>Batch, stok, dan resep hanya data demonstrasi</strong><p>Aksi FEFO umum mengurangi 1 strip dari batch tertua yang tidak sedang direservasi; dispensing resep mengurangi jumlah resep dari batch FEFO. Perubahan hanya hidup di state sesi browser, bukan stok farmasi nyata.</p></div></div>
    </div>
  );
}
