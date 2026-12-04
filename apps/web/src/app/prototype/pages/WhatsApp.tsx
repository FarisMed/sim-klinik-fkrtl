import { CalendarDays, Check, Clock3, MessageCircle, Search, Send, ShieldCheck, Users, XCircle } from 'lucide-react';
import type { WhatsAppReminder } from '../data';
import { Badge, Button, PageHeader, Panel, StatCard } from '../components/Shared';

export default function WhatsApp({ reminders, onSimulateSend, onToast }: { reminders: WhatsAppReminder[]; onSimulateSend: (id: string) => void; onToast: (message: string) => void }) {
  const consented = reminders.filter((item) => item.consent).length;
  const scheduled = reminders.filter((item) => item.status === 'Terjadwal').length;
  const sent = reminders.filter((item) => item.status === 'Simulasi terkirim').length;

  return (
    <div className="page-stack">
      <PageHeader eyebrow="KOMUNIKASI PASIEN · MOCK" title="Pengingat WhatsApp" subtitle="Rancang pengingat kontrol dan tindak lanjut dengan status persetujuan yang terlihat." actions={<Button variant="secondary" icon={Search} onClick={() => onToast('Pratinjau template ditampilkan di daftar demo; belum ada pengiriman WhatsApp.')}>Tinjau template</Button>} />
      <div className="metric-grid metric-grid-three">
        <StatCard label="Kontak dengan opt-in" value={`${consented}/${reminders.length}`} note="Persetujuan tercatat pada demo" icon={Users} tone="teal" />
        <StatCard label="Pengingat terjadwal" value={String(scheduled)} note="Jadwal ilustratif" icon={CalendarDays} tone="blue" />
        <StatCard label="Simulasi terkirim" value={String(sent)} note="Tidak dikirim ke WhatsApp" icon={Check} tone="green" />
      </div>
      <Panel title="Pengingat dan tindak lanjut" subtitle="Kontak sintetis · nomor telepon disamarkan" action={<Badge tone="slate">WhatsApp API · belum terhubung</Badge>}>
        <div className="reminder-list">{reminders.map((item) => <article className="reminder-card" key={item.id}>
          <div className="reminder-card-top"><span className="reminder-icon"><MessageCircle size={17} /></span><div className="reminder-person"><strong>{item.patient}</strong><small>{item.phoneMasked} · {item.reminderType}</small></div><Badge tone={item.consent ? 'green' : 'rose'} dot>{item.consent ? 'Opt-in tercatat' : 'Belum ada persetujuan'}</Badge></div>
          <div className="reminder-card-body"><div className="reminder-schedule"><Clock3 size={14} /><span>Jadwal demo</span><strong>{item.scheduledAt}</strong></div><div className="reminder-template"><span>Template</span><strong>{item.template}</strong></div><p>{item.message}</p></div>
          <div className="reminder-card-footer"><span className="reminder-status">{item.status === 'Simulasi terkirim' ? <Badge tone="blue"><Check size={12} /> Simulasi terkirim</Badge> : item.consent ? <Badge tone="amber"><Clock3 size={12} /> Terjadwal</Badge> : <Badge tone="rose"><XCircle size={12} /> Menunggu persetujuan</Badge>}</span><Button variant="secondary" icon={Send} disabled={!item.consent || item.status === 'Simulasi terkirim'} onClick={() => onSimulateSend(item.id)}>{!item.consent ? 'Persetujuan wajib' : item.status === 'Simulasi terkirim' ? 'Sudah disimulasikan' : 'Simulasikan kirim'}</Button></div>
        </article>)}</div>
      </Panel>
      <div className="notice-box notice-blue"><span className="notice-icon"><ShieldCheck size={16} /></span><div><strong>Persetujuan pasien dan privasi menjadi prasyarat</strong><p>Prototype memblokir simulasi kirim untuk kontak tanpa opt-in. Tidak ada pesan keluar, API WhatsApp, atau penyimpanan nomor nyata. Integrasi produksi perlu WhatsApp Business Platform/provider, template yang disetujui, mekanisme opt-in/opt-out, audit, dan perlindungan data pasien.</p></div></div>
    </div>
  );
}
