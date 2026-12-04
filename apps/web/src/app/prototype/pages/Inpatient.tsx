import { ArrowLeftRight, BedDouble, Check, ChevronDown, CircleAlert, DoorOpen, Sparkles } from 'lucide-react';
import type { Bed, BedStatus } from '../data';
import { Badge, Button, PageHeader, Panel, StatCard } from '../components/Shared';

const statusTone: Record<BedStatus, 'teal' | 'blue' | 'amber' | 'slate'> = {
  Terisi: 'teal', Kosong: 'blue', Dibersihkan: 'amber', Dipesan: 'slate',
};

export default function Inpatient({ beds, onMove, onSetReady }: { beds: Bed[]; onMove: (bedId: string) => void; onSetReady: (bedId: string) => void }) {
  const occupied = beds.filter((bed) => bed.status === 'Terisi').length;
  const vacant = beds.filter((bed) => bed.status === 'Kosong').length;
  const cleaning = beds.filter((bed) => bed.status === 'Dibersihkan').length;
  const wards = [...new Set(beds.map((bed) => bed.ward))];

  return (
    <div className="page-stack">
      <PageHeader eyebrow="RAWAT INAP · KETERSEDIAAN KAMAR" title="Papan tempat tidur" subtitle="Pantau status kamar, okupansi, dan perpindahan pasien dalam satu tampilan." actions={<Button variant="secondary" icon={ArrowLeftRight} onClick={() => { const from = beds.find((bed) => bed.status === 'Terisi' && bed.patient); if (from) onMove(from.id); }}>Simulasikan pindah pasien</Button>} />
      <div className="metric-grid metric-grid-four">
        <StatCard label="Total tempat tidur" value="48" note="2 bangsal rawat inap" icon={BedDouble} tone="blue" />
        <StatCard label="Terisi" value={String(occupied)} note={`${Math.round((occupied / 48) * 100)}% tingkat okupansi`} icon={DoorOpen} tone="teal" />
        <StatCard label="Siap digunakan" value={String(vacant)} note="Status kosong dan siap admisi" icon={Check} tone="green" />
        <StatCard label="Perlu dibersihkan" value={String(cleaning)} note="Menunggu konfirmasi housekeeping" icon={Sparkles} tone="amber" />
      </div>
      <div className="bed-toolbar"><div><strong>Status waktu nyata</strong><span className="subtle">Diperbarui 07.28 WIB · simulasi</span></div><button className="filter-button" type="button">Semua bangsal <ChevronDown size={14} /></button></div>
      {wards.map((ward) => {
        const wardBeds = beds.filter((bed) => bed.ward === ward);
        const wardOccupied = wardBeds.filter((bed) => bed.status === 'Terisi').length;
        return (
          <Panel key={ward} title={`Bangsal ${ward}`} subtitle={`${wardBeds.length} tempat tidur · ${wardOccupied} terisi`} action={<Badge tone="slate">{wardBeds[0]?.className} & lainnya</Badge>}>
            <div className="bed-grid">
              {wardBeds.map((bed) => (
                <article className={`bed-card bed-card-${bed.status === 'Terisi' ? 'occupied' : bed.status === 'Kosong' ? 'vacant' : bed.status === 'Dibersihkan' ? 'cleaning' : 'reserved'}`} key={bed.id}>
                  <div className="bed-card-top"><div className="bed-id"><BedDouble size={16} /><strong>{bed.room}</strong></div><Badge tone={statusTone[bed.status]} dot>{bed.status}</Badge></div>
                  <div className="bed-card-info"><span>{bed.className}</span>{bed.patient ? <><strong>{bed.patient}</strong><small>Masuk {bed.since} · 2026</small></> : <strong className="bed-empty-label">{bed.status === 'Dibersihkan' ? 'Perlu dirapikan' : bed.status === 'Dipesan' ? 'Menunggu admisi' : 'Siap digunakan'}</strong>}</div>
                  <div className="bed-card-actions">
                    {bed.status === 'Terisi' ? <button type="button" onClick={() => onMove(bed.id)}><ArrowLeftRight size={13} /> Pindahkan</button> : bed.status === 'Dibersihkan' ? <button type="button" onClick={() => onSetReady(bed.id)}><Check size={13} /> Tandai siap</button> : <span className="bed-action-note">{bed.status === 'Kosong' ? 'Dapat dialokasikan' : 'Alokasi pasien'}</span>}
                    <button className="bed-more" type="button" aria-label={`Detail tempat tidur ${bed.room}`}><CircleAlert size={14} /></button>
                  </div>
                </article>
              ))}
            </div>
          </Panel>
        );
      })}
      <div className="notice-box notice-amber"><span className="notice-icon"><CircleAlert size={16} /></span><div><strong>Simulasi alokasi kamar</strong><p>Pemindahan pasien dan perubahan kesiapan bed hanya berlangsung di UI lokal browser. Angka total bangsal pada demo tidak mewakili konfigurasi klinik sebenarnya.</p></div></div>
    </div>
  );
}
