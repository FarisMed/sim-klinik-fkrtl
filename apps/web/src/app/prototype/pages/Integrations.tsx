import { useState } from 'react';
import { ArrowUpRight, CircleHelp, Clock3, FileLock2, RefreshCw, ShieldAlert } from 'lucide-react';
import { Badge, Button, PageHeader, Panel } from '../components/Shared';

function IntegrationCard({ name, initials, description, status, accent, onClick }: { name: string; initials: string; description: string; status: string; accent: string; onClick: () => void }) {
  return <article className="integration-card"><div className="integration-card-head"><span className={`integration-logo integration-${accent}`}>{initials}</span><Badge tone="amber" dot>Mock · pending</Badge></div><h3>{name}</h3><p>{description}</p><div className="integration-state"><span className="integration-pulse" /><span>{status}</span></div><button className="integration-detail-button" type="button" onClick={onClick}>Detail status <ArrowUpRight size={14} /></button></article>;
}

export default function Integrations({ onToast }: { onToast: (message: string) => void }) {
  const [showDetails, setShowDetails] = useState(false);
  return (
    <div className="page-stack">
      <PageHeader eyebrow="KONEKTIVITAS · BELUM AKTIF" title="Status integrasi" subtitle="Panel informatif untuk konektivitas eksternal. Integrasi belum dikonfigurasi dan tidak ada data yang dikirim." actions={<Badge tone="amber" dot>MODE PROTOTYPE</Badge>} />
      <div className="integration-banner"><span className="integration-banner-icon"><ShieldAlert size={18} /></span><div><strong>Tidak ada koneksi ke sistem eksternal</strong><p>Seluruh status di bawah ini adalah mock/pending. Tombol aksi hanya menampilkan informasi lokal—tidak memanggil BPJS, SATUSEHAT, LIS, WhatsApp, atau layanan pihak ketiga.</p></div><Badge tone="amber">Belum live</Badge></div>
      <div className="integration-grid">
        <IntegrationCard name="BPJS Kesehatan" initials="JKN" description="Panel contoh untuk melihat status antrean dan referensi kepesertaan JKN." status="Menunggu konfigurasi resmi" accent="bpjs" onClick={() => setShowDetails(!showDetails)} />
        <IntegrationCard name="SATUSEHAT" initials="SS" description="Panel contoh untuk gambaran kesiapan pertukaran data layanan kesehatan." status="Belum ada endpoint terkonfigurasi" accent="satusehat" onClick={() => setShowDetails(!showDetails)} />
        <IntegrationCard name="Sistem LIS laboratorium" initials="LIS" description="Kesiapan order, status spesimen, hasil, dan pemetaan pemeriksaan." status="Belum terhubung · data lab hanya demo" accent="lis" onClick={() => setShowDetails(!showDetails)} />
        <IntegrationCard name="WhatsApp Business" initials="WA" description="Konsep reminder pasien, template, dan persetujuan opt-in." status="Belum terhubung · tidak ada pesan terkirim" accent="wa" onClick={() => setShowDetails(!showDetails)} />
      </div>
      {showDetails && <Panel title="Detail status simulasi" subtitle="Tidak ada permintaan jaringan yang dikirim"><div className="integration-log"><div><span className="log-icon"><Clock3 size={15} /></span><span><strong>Konfigurasi koneksi</strong><small>Belum ada credential atau endpoint live</small></span><Badge tone="slate">Belum diatur</Badge></div><div><span className="log-icon"><RefreshCw size={15} /></span><span><strong>Sinkronisasi terakhir</strong><small>Belum pernah dijalankan pada prototype ini</small></span><Badge tone="slate">—</Badge></div><div><span className="log-icon"><FileLock2 size={15} /></span><span><strong>Pengiriman data</strong><small>Tidak tersedia pada mode demo</small></span><Badge tone="amber">Dinonaktifkan</Badge></div></div></Panel>}
      <Panel title="Tahapan sebelum konektivitas operasional" subtitle="Persiapan teknis dan tata kelola yang masih perlu ditetapkan">
        <div className="integration-checklist"><div><span className="checklist-number">01</span><div><strong>Validasi kebutuhan dan akses resmi</strong><p>Tentukan alur layanan, pemilik proses, credential dan sandbox resmi bersama pengelola klinik.</p></div><Badge tone="slate">Belum dimulai</Badge></div><div><span className="checklist-number">02</span><div><strong>Pemetaan data dan persetujuan keamanan</strong><p>Sepakati data minimal, dasar pemrosesan, kontrol akses, audit trail, dan kebijakan retensi.</p></div><Badge tone="slate">Belum dimulai</Badge></div><div><span className="checklist-number">03</span><div><strong>Uji sandbox, rekonsiliasi, dan UAT</strong><p>Validasi kasus sukses/gagal dengan pemilik proses sebelum mempertimbangkan go-live.</p></div><Badge tone="slate">Belum dimulai</Badge></div></div>
      </Panel>
      <div className="notice-box notice-blue"><span className="notice-icon"><CircleHelp size={16} /></span><div><strong>Prototype ini tidak menyimpan atau mengirim data pasien nyata</strong><p>Jangan masukkan informasi kesehatan atau identitas orang nyata. Keputusan integrasi dan produksi memerlukan persetujuan serta validasi khusus.</p></div><Button variant="ghost" size="small" onClick={() => onToast('Semua koneksi eksternal tetap nonaktif pada prototype.')}>Status aman</Button></div>
    </div>
  );
}
