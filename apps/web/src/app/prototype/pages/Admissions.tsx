import { ArrowRight, CalendarDays, Clock3, Filter, Plus, Search, UserRoundPlus } from 'lucide-react';
import type { Patient, QueueStatus } from '../data';
import { Badge, Button, PageHeader, Panel, SearchField, StatCard } from '../components/Shared';

const toneForStatus = (status: QueueStatus) => status === 'Dalam layanan' ? 'teal' : status === 'Dipanggil' ? 'blue' : status === 'Selesai' ? 'green' : 'amber';

export default function Admissions({ patientsList, query, setQuery, onRegister, onAdvance }: {
  patientsList: Patient[];
  query: string;
  setQuery: (value: string) => void;
  onRegister: () => void;
  onAdvance: (id: string) => void;
}) {
  const filtered = patientsList.filter((patient) => `${patient.name} ${patient.id} ${patient.clinic} ${patient.payer}`.toLowerCase().includes(query.toLowerCase()));
  const waiting = patientsList.filter((patient) => patient.status === 'Menunggu').length;
  const inService = patientsList.filter((patient) => patient.status === 'Dalam layanan').length;
  const completed = patientsList.filter((patient) => patient.status === 'Selesai').length;

  return (
    <div className="page-stack">
      <PageHeader eyebrow="ALUR PASIEN · 04 DESEMBER 2026" title="Pendaftaran & antrean" subtitle="Kelola kedatangan, penjamin, poli tujuan, dan status layanan secara ringkas." actions={<Button icon={UserRoundPlus} onClick={onRegister}>Daftarkan pasien</Button>} />
      <div className="metric-grid metric-grid-three">
        <StatCard label="Menunggu" value={String(waiting + 7)} note="Termasuk 7 pasien terjadwal" icon={Clock3} tone="amber" />
        <StatCard label="Dalam layanan" value={String(inService + 8)} note="Di 4 poli aktif" icon={ArrowRight} tone="teal" />
        <StatCard label="Selesai hari ini" value={String(completed + 59)} note="Pendaftaran hingga 07.30 WIB" icon={CalendarDays} tone="blue" />
      </div>
      <Panel title="Daftar kunjungan hari ini" subtitle="Nomor antrean, poli tujuan, dokter, dan penjamin" action={<div className="panel-controls"><button className="filter-button" type="button"><Filter size={14} /> Semua poli</button><button className="filter-button" type="button"><CalendarDays size={14} /> 04 Des 2026</button></div>}>
        <div className="table-toolbar"><div className="toolbar-caption">Menampilkan <strong>{filtered.length}</strong> kunjungan simulasi</div><SearchField value={query} onChange={setQuery} /></div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>No. antrean / pasien</th><th>Poli dan dokter</th><th>Jenis kunjungan</th><th>Penjamin</th><th>Waktu</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>{filtered.map((patient, index) => (
              <tr key={patient.id}>
                <td><div className="patient-cell"><span className={`queue-number ${patient.status === 'Dipanggil' ? 'queue-active' : ''}`}>A-{String(index + 1).padStart(2, '0')}</span><div><strong>{patient.name}</strong><small>{patient.id} · {patient.age} th</small></div></div></td>
                <td><strong className="cell-regular">{patient.clinic}</strong><small className="cell-sub">{patient.doctor}</small></td>
                <td><span className="cell-regular">{patient.visitType}</span></td>
                <td><span className="payer-cell">{patient.payer}</span></td>
                <td><span className="cell-regular">{patient.arrival}</span></td>
                <td><Badge tone={toneForStatus(patient.status)} dot>{patient.status}</Badge></td>
                <td><button className="table-action" type="button" onClick={() => onAdvance(patient.id)}>{patient.status === 'Menunggu' ? 'Panggil' : patient.status === 'Dipanggil' ? 'Mulai layanan' : patient.status === 'Dalam layanan' ? 'Selesaikan' : 'Detail'} <ArrowRight size={14} /></button></td>
              </tr>
            ))}</tbody>
          </table>
          {filtered.length === 0 && <div className="empty-state"><span className="empty-icon"><Search size={19} /></span><strong>Tidak ada kunjungan yang cocok</strong><span>Ubah kata pencarian untuk melihat data simulasi lainnya.</span></div>}
        </div>
      </Panel>
      <div className="notice-box notice-blue"><span className="notice-icon"><Plus size={16} /></span><div><strong>Data antrean hanya untuk demonstrasi</strong><p>Aksi panggil, mulai layanan, dan selesai hanya mengubah state sementara di halaman ini. Tidak ada status yang dikirim ke sistem klinik.</p></div></div>
    </div>
  );
}
