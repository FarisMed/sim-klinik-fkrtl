import { Activity, ArrowUpRight, BedDouble, CalendarDays, ChevronRight, CircleAlert, Clock3, ClipboardList, Plus, Stethoscope, Users, WalletCards } from 'lucide-react';
import type { Bed, Patient } from '../data';
import { hourlyVisits } from '../data';
import { Badge, Button, InlineLink, PageHeader, Panel, StatCard } from '../components/Shared';

export default function Overview({
  patientsList,
  beds,
  onNavigate,
  onRegister,
}: {
  patientsList: Patient[];
  beds: Bed[];
  onNavigate: (key: string) => void;
  onRegister: () => void;
}) {
  const occupied = beds.filter((bed) => bed.status === 'Terisi').length;
  const available = beds.filter((bed) => bed.status === 'Kosong').length;
  const cleaning = beds.filter((bed) => bed.status === 'Dibersihkan').length;
  const queue = patientsList.filter((patient) => patient.status !== 'Selesai').slice(0, 4);
  const inpatients = patientsList.filter((patient) => patient.visitType === 'Rawat inap').slice(0, 3);

  return (
    <div className="page-stack">
      <PageHeader
        eyebrow="JUMAT, 4 DESEMBER 2026 · 07.30 WIB"
        title="Selamat pagi, dr. Rani"
        subtitle="Ringkasan operasional Klinik Utama hari ini. Semua angka di halaman ini adalah data simulasi."
        actions={<Button icon={Plus} onClick={onRegister}>Pendaftaran baru</Button>}
      />

      <div className="metric-grid">
        <StatCard label="Total kunjungan" value="86" note="Hari ini · dari 4 poli" delta="12% vs kemarin" icon={Users} tone="teal" />
        <StatCard label="Rawat inap aktif" value={`${occupied}`} note={`Dari 48 tempat tidur · ${Math.round((occupied / 48) * 100)}% okupansi`} icon={BedDouble} tone="blue" />
        <StatCard label="Antrean berjalan" value="12" note="Rata-rata tunggu 18 menit" delta="3 selesai" icon={Clock3} tone="amber" />
        <StatCard label="Pendapatan hari ini" value="Rp 42,8 jt" note="Kasir · nilai simulasi" delta="8,4% vs kemarin" icon={WalletCards} tone="green" />
      </div>

      <div className="overview-grid overview-grid-top">
        <Panel title="Arus kunjungan" subtitle="Pasien terdaftar per jam · hari ini" action={<button className="period-select" type="button"><CalendarDays size={14} /> Hari ini <ChevronRight size={14} /></button>}>
          <div className="chart-legend"><span className="legend-dot legend-teal" /> Kunjungan <span className="chart-total">86 pasien</span></div>
          <div className="bar-chart" aria-label="Grafik kunjungan per jam">
            {hourlyVisits.map((point) => (
              <div className="bar-column" key={point.time}>
                <span className="bar-value">{point.value}</span>
                <div className="bar-track"><div className="bar-fill" style={{ height: `${Math.max(14, point.value * 5)}px` }} /></div>
                <span className="bar-label">{point.time}</span>
              </div>
            ))}
          </div>
          <div className="chart-footer"><span><span className="tiny-dot" />Puncak kunjungan <strong>11.00 WIB</strong></span><span className="subtle">Target harian 100 pasien</span></div>
        </Panel>

        <Panel title="Kapasitas rawat inap" subtitle="Status tempat tidur saat ini" action={<button className="text-action" type="button" onClick={() => onNavigate('inpatient')}>Lihat papan <ChevronRight size={15} /></button>}>
          <div className="bed-summary">
            <div className="donut-wrap"><div className="donut-chart"><div className="donut-hole"><strong>{Math.round((occupied / 48) * 100)}%</strong><span>terpakai</span></div></div></div>
            <div className="bed-legend">
              <div><span className="legend-dot legend-teal" /><span>Terisi</span><strong>{occupied}</strong></div>
              <div><span className="legend-dot legend-blue" /><span>Kosong</span><strong>{available}</strong></div>
              <div><span className="legend-dot legend-amber" /><span>Dibersihkan</span><strong>{cleaning}</strong></div>
              <div><span className="legend-dot legend-slate" /><span>Dipesan</span><strong>{beds.filter((bed) => bed.status === 'Dipesan').length}</strong></div>
            </div>
          </div>
          <div className="capacity-foot"><span><BedDouble size={15} /> 48 tempat tidur terdaftar</span><span className="capacity-open">{available} siap digunakan</span></div>
        </Panel>
      </div>

      <div className="overview-grid overview-grid-bottom">
        <Panel title="Antrean aktif" subtitle="Pasien yang sedang menunggu atau dilayani" action={<button className="text-action" type="button" onClick={() => onNavigate('admissions')}>Semua antrean <ChevronRight size={15} /></button>}>
          <div className="table-wrap compact-table">
            <table>
              <thead><tr><th>Pasien</th><th>Poli / dokter</th><th>Penjamin</th><th>Status</th></tr></thead>
              <tbody>{queue.map((patient, index) => (
                <tr key={patient.id}>
                  <td><div className="patient-cell"><span className={`queue-number ${index === 0 ? 'queue-active' : ''}`}>A-{String(index + 1).padStart(2, '0')}</span><div><strong>{patient.name}</strong><small>{patient.id} · {patient.arrival}</small></div></div></td>
                  <td><strong className="cell-regular">{patient.clinic}</strong><small className="cell-sub">{patient.doctor}</small></td>
                  <td><span className="cell-regular">{patient.payer}</span></td>
                  <td><Badge tone={patient.status === 'Dalam layanan' ? 'teal' : patient.status === 'Dipanggil' ? 'blue' : 'amber'} dot>{patient.status}</Badge></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        </Panel>

        <Panel title="Pantauan layanan" subtitle="Indikator operasional klinik" className="service-panel">
          <div className="service-row"><span className="service-icon service-teal"><Activity size={17} /></span><div><strong>Waktu tunggu poli</strong><small>Rata-rata hari ini</small></div><span className="service-value">18 <small>mnt</small></span></div>
          <div className="service-row"><span className="service-icon service-blue"><Stethoscope size={17} /></span><div><strong>Dokter bertugas</strong><small>4 poli aktif</small></div><span className="service-value">7 <small>/ 8</small></span></div>
          <div className="service-row"><span className="service-icon service-amber"><CircleAlert size={17} /></span><div><strong>Peringatan farmasi</strong><small>Stok rendah / mendekati kedaluwarsa</small></div><Badge tone="amber">2 item</Badge></div>
          <div className="integration-note"><span className="integration-pulse" /><div><strong>Integrasi eksternal · mode demo</strong><small>BPJS & SATUSEHAT belum tersambung</small></div><button type="button" aria-label="Buka status integrasi" onClick={() => onNavigate('integrations')}><ArrowUpRight size={16} /></button></div>
        </Panel>
      </div>

      <Panel title="Pasien rawat inap" subtitle="Pasien yang sedang dalam perawatan" action={<button className="text-action" type="button" onClick={() => onNavigate('inpatient')}>Buka papan rawat inap <ChevronRight size={15} /></button>}>
        <div className="inpatient-strip">
          {inpatients.map((patient, index) => (
            <article className="inpatient-card" key={patient.id}>
              <div className={`inpatient-avatar inpatient-avatar-${index}`}>{patient.name.split(' ').map((word) => word[0]).slice(0, 2).join('')}</div>
              <div className="inpatient-main"><div className="inpatient-name-row"><strong>{patient.name}</strong><span className="stay-chip">{index + 2} hari</span></div><span>{patient.diagnosis}</span><small>{patient.room ?? 'Kamar sedang ditetapkan'} · {patient.id}</small></div>
              <div className="inpatient-doctor"><small>DPJP</small><span>{patient.doctor.split(',')[0]}</span></div>
              <div className="inpatient-next"><span className="next-label">Rencana berikutnya</span><span>{index === 0 ? 'Visite · 09.00' : 'Pemantauan · 10.00'}</span></div>
              <button type="button" className="row-more" aria-label={`Detail ${patient.name}`} onClick={() => onNavigate('records')}><ChevronRight size={17} /></button>
            </article>
          ))}
        </div>
      </Panel>

      <div className="demo-footer"><span className="demo-icon"><ClipboardList size={15} /></span><span>Lingkungan demonstrasi · data pasien, statistik, dan status layanan bersifat sintetis.</span><InlineLink onClick={() => onNavigate('integrations')}>Tentang integrasi demo</InlineLink></div>
    </div>
  );
}
