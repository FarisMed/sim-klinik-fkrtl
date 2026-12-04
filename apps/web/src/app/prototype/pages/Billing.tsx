import { useState } from 'react';
import { ArrowDownToLine, Check, CreditCard, FileText, Receipt, ShieldCheck, WalletCards } from 'lucide-react';
import type { Invoice } from '../data';
import { formatRupiah } from '../data';
import { Badge, Button, PageHeader, Panel, StatCard } from '../components/Shared';

const invoiceTone = (status: Invoice['status']) => status === 'Lunas' ? 'green' : status === 'Sebagian' ? 'amber' : 'rose';

export default function Billing({ invoices, onMarkPaid, onToast }: { invoices: Invoice[]; onMarkPaid: (id: string) => void; onToast: (message: string) => void }) {
  const [selectedId, setSelectedId] = useState(invoices[0]?.id ?? '');
  const invoice = invoices.find((item) => item.id === selectedId) ?? invoices[0];
  const outstanding = invoices.reduce((sum, item) => sum + item.due, 0);
  const paid = invoices.reduce((sum, item) => sum + item.paid, 0);
  const prescriptionCharges = invoice?.charges ?? [];
  const chargeTotal = prescriptionCharges.reduce((sum, charge) => sum + charge.amount, 0);
  const baseTotal = Math.max(0, (invoice?.total ?? 0) - chargeTotal);
  if (!invoice) return null;

  return (
    <div className="page-stack">
      <PageHeader eyebrow="KASIR · BILLING PASIEN" title="Kasir & billing" subtitle="Tinjau rincian biaya, deposit rawat inap, dan status pembayaran simulasi." actions={<Button variant="secondary" icon={ArrowDownToLine} onClick={() => onToast('Ekspor invoice demo belum mengunduh berkas nyata.')}>Ekspor ringkasan</Button>} />
      <div className="metric-grid metric-grid-three"><StatCard label="Pembayaran diterima" value={formatRupiah(paid)} note="Akumulasi invoice contoh" icon={WalletCards} tone="green" /><StatCard label="Tagihan berjalan" value={formatRupiah(outstanding)} note="Sisa tagihan simulasi" icon={Receipt} tone="amber" /><StatCard label="Deposit tercatat" value={formatRupiah(invoices.reduce((sum, item) => sum + item.deposit, 0))} note="Rawat inap · demo" icon={CreditCard} tone="blue" /></div>
      <div className="billing-layout">
        <Panel title="Invoice terbaru" subtitle="Pilih pasien untuk melihat rincian">
          <div className="invoice-list">{invoices.map((item) => <button className={`invoice-list-item ${selectedId === item.id ? 'selected' : ''}`} type="button" key={item.id} onClick={() => setSelectedId(item.id)}><span className="invoice-icon"><FileText size={17} /></span><span className="invoice-copy"><strong>{item.patient}</strong><small>{item.id} · {item.room}</small><span>{item.date}</span></span><span className="invoice-item-right"><strong>{formatRupiah(item.total)}</strong><Badge tone={invoiceTone(item.status)}>{item.status}</Badge></span></button>)}</div>
        </Panel>
        <Panel title="Rincian tagihan" subtitle={`${invoice.id} · ${invoice.date}`} className="invoice-detail-panel" action={<Badge tone={invoiceTone(invoice.status)} dot>{invoice.status}</Badge>}>
          <div className="bill-patient"><div className="profile-avatar profile-avatar-sm">{invoice.patient.split(' ').map((part) => part[0]).slice(0, 2).join('')}</div><div><strong>{invoice.patient}</strong><span>{invoice.room}</span></div></div>
          <div className="bill-lines">{baseTotal > 0 && <><div><span>Biaya layanan dasar · akomodasi</span><strong>{formatRupiah(Math.round(baseTotal * 0.42))}</strong></div><div><span>Obat & bahan medis awal</span><strong>{formatRupiah(Math.round(baseTotal * 0.25))}</strong></div><div><span>Jasa layanan & tindakan</span><strong>{formatRupiah(Math.round(baseTotal * 0.24))}</strong></div><div><span>Pemeriksaan penunjang</span><strong>{formatRupiah(baseTotal - Math.round(baseTotal * 0.42) - Math.round(baseTotal * 0.25) - Math.round(baseTotal * 0.24))}</strong></div></>}{prescriptionCharges.map((charge) => <div className="bill-prescription-line" key={charge.id}><span>Resep farmasi · {charge.label}<small>{charge.quantity} {charge.unit} × {formatRupiah(charge.unitPrice)}</small></span><strong>{formatRupiah(charge.amount)}</strong></div>)}</div>
          <div className="bill-totals"><div><span>Total biaya</span><strong>{formatRupiah(invoice.total)}</strong></div><div><span>Deposit diterima</span><strong className="bill-deposit">− {formatRupiah(invoice.deposit)}</strong></div><div><span>Pelunasan setelah deposit</span><strong className="bill-deposit">− {formatRupiah(Math.max(0, invoice.paid - invoice.deposit))}</strong></div><div className="bill-due"><span>Sisa tagihan</span><strong>{formatRupiah(invoice.due)}</strong></div></div>
          <div className="invoice-actions"><Button variant="secondary" icon={ArrowDownToLine} onClick={() => onToast('Pratinjau invoice simulasi siap ditinjau.')}>Pratinjau invoice</Button><Button icon={Check} disabled={invoice.status === 'Lunas'} onClick={() => onMarkPaid(invoice.id)}>{invoice.status === 'Lunas' ? 'Sudah lunas' : 'Tandai lunas (simulasi)'}</Button></div>
          <div className="secure-note"><ShieldCheck size={14} /> Tidak ada pembayaran nyata yang diproses.</div>
        </Panel>
      </div>
    </div>
  );
}
