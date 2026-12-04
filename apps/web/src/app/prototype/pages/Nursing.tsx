import { useState } from 'react';
import { Activity, HeartPulse, Plus, Save, ShieldCheck, Thermometer, UserRound } from 'lucide-react';
import type { NursingDraft, Patient } from '../data';
import { Badge, Button, PageHeader, Panel } from '../components/Shared';

const defaultDraft: NursingDraft = { bloodPressure: '118/76', pulse: '82', temperature: '37,2', spo2: '98', note: 'Pasien tampak nyaman. Asupan cairan cukup. Edukasi istirahat dan pemantauan suhu telah diberikan.' };

export default function Nursing({ patientsList, drafts, onChange, onSave }: { patientsList: Patient[]; drafts: Record<string, NursingDraft>; onChange: (patientId: string, draft: NursingDraft) => void; onSave: () => void }) {
  const inpatients = patientsList.filter((patient) => patient.visitType === 'Rawat inap');
  const [selectedId, setSelectedId] = useState(inpatients[0]?.id ?? '');
  const patient = inpatients.find((item) => item.id === selectedId) ?? inpatients[0];
  if (!patient) return null;
  const draft = drafts[patient.id] ?? defaultDraft;
  const update = (key: keyof NursingDraft, value: string) => onChange(patient.id, { ...draft, [key]: value });

  return (
    <div className="page-stack">
      <PageHeader eyebrow="ASUHAN KEPERAWATAN · SIMULASI" title="Catatan keperawatan" subtitle="Pantau kondisi, tanda vital, dan perkembangan pelayanan pasien rawat inap." actions={<Button icon={Plus} onClick={() => update('note', '')}>Catatan baru</Button>} />
      <div className="nursing-layout">
        <Panel title="Pasien dirawat" subtitle={`${inpatients.length} profil simulasi`} className="patient-picker-panel">
          <div className="patient-picker-list">{inpatients.map((item) => <button className={`patient-picker-item ${selectedId === item.id ? 'selected' : ''}`} type="button" key={item.id} onClick={() => setSelectedId(item.id)}><span className="patient-initial patient-initial-p">{item.name.split(' ').map((part) => part[0]).slice(0, 2).join('')}</span><span className="picker-copy"><strong>{item.name}</strong><small>{item.room} · {item.id}</small></span>{selectedId === item.id && <span className="selected-mark" />}</button>)}</div>
        </Panel>
        <div className="nursing-main">
          <div className="nursing-patient-head"><div className="profile-identity"><div className="profile-avatar">{patient.name.split(' ').map((part) => part[0]).slice(0, 2).join('')}</div><div><div className="profile-name-row"><h2>{patient.name}</h2><Badge tone="teal" dot>Dirawat</Badge></div><p>{patient.id} <span>·</span> {patient.room} <span>·</span> {patient.diagnosis}</p></div></div><div className="nurse-shift"><span className="nurse-online" /> Shift pagi <strong>07.00–15.00</strong></div></div>
          <Panel title="Tanda vital" subtitle="Nilai awal simulasi · dapat diubah" action={<span className="subtle">Draft tersimpan di state sesi</span>}>
            <div className="vitals-grid nursing-vitals">
              <label><span><HeartPulse size={14} /> Tekanan darah</span><div className="vital-input-row"><input className="vital-input" aria-label="Tekanan darah" value={draft.bloodPressure} onChange={(event) => update('bloodPressure', event.target.value)} /><small>mmHg</small></div><em>Contoh</em></label>
              <label><span><Activity size={14} /> Nadi</span><div className="vital-input-row"><input className="vital-input" aria-label="Nadi" value={draft.pulse} onChange={(event) => update('pulse', event.target.value)} /><small>x/mnt</small></div><em>Contoh</em></label>
              <label><span><Thermometer size={14} /> Suhu</span><div className="vital-input-row"><input className="vital-input" aria-label="Suhu" value={draft.temperature} onChange={(event) => update('temperature', event.target.value)} /><small>°C</small></div><em className="vital-watch">Contoh</em></label>
              <label><span><Activity size={14} /> Saturasi O₂</span><div className="vital-input-row"><input className="vital-input" aria-label="Saturasi oksigen" value={draft.spo2} onChange={(event) => update('spo2', event.target.value)} /><small>%</small></div><em>Contoh</em></label>
            </div>
          </Panel>
          <Panel title="Catatan perkembangan" subtitle="Catatan proses asuhan · draf simulasi">
            <div className="nursing-note-meta"><span className="nurse-avatar"><UserRound size={14} /></span><div><strong>Ns. Maya Sari</strong><small>Draft lokal · tidak dikirim ke sistem klinik</small></div><Badge tone="slate">Draf</Badge></div>
            <label className="textarea-label"><span>Perkembangan pasien</span><textarea value={draft.note} onChange={(event) => update('note', event.target.value)} /></label>
            <div className="form-footer"><span className="form-note"><ShieldCheck size={14} /> Perubahan bertahan selama sesi browser terbuka</span><Button icon={Save} onClick={onSave}>Simpan draf lokal</Button></div>
          </Panel>
          <Panel title="Riwayat asuhan" subtitle="Aktivitas pelayanan contoh">
            <div className="timeline"><div className="timeline-item"><span className="timeline-marker timeline-teal" /><div><div className="timeline-title"><strong>Pengukuran tanda vital</strong><span>07.10 WIB</span></div><p>Nilai awal: TD 118/76 mmHg · Nadi 82 x/mnt · Suhu 37,2°C</p><small>Ns. Maya Sari · contoh</small></div></div><div className="timeline-item"><span className="timeline-marker timeline-blue" /><div><div className="timeline-title"><strong>Asupan dan edukasi</strong><span>06.45 WIB</span></div><p>Pasien menerima sarapan dan edukasi pemenuhan cairan.</p><small>Ns. Maya Sari · contoh</small></div></div></div>
          </Panel>
        </div>
      </div>
    </div>
  );
}
