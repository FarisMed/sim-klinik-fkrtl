import { useState } from 'react';
import { Activity, AlertTriangle, Check, FileClock, FileText, FlaskConical, HeartPulse, Plus, Save, ShieldCheck, Stethoscope } from 'lucide-react';
import type { MedicationCatalogItem, Patient, PrescriptionItem } from '../data';
import { formatRupiah } from '../data';
import { Badge, Button, PageHeader, Panel, SearchField } from '../components/Shared';

const tabs = ['Ringkasan', 'SOAP', 'Diagnosis & tindakan'] as const;
const planTabs = ['Rencana klinis', 'ICD-10', 'ICD-9-CM', 'Laboratorium', 'Resep obat'] as const;
type PlanTab = (typeof planTabs)[number];
type CodeEntry = { code: string; label: string };

const icd10Examples: CodeEntry[] = [
  { code: 'A01.0', label: 'Demam tifoid' },
  { code: 'I10', label: 'Hipertensi esensial (primer)' },
  { code: 'E11.9', label: 'Diabetes melitus tipe 2 tanpa komplikasi' },
  { code: 'R51.9', label: 'Sakit kepala, tidak spesifik' },
];
const icd9Examples: CodeEntry[] = [
  { code: '89.52', label: 'Elektrokardiogram (ECG)' },
];
const labExamples = ['Darah lengkap', 'Glukosa darah sewaktu', 'HbA1c', 'Profil lipid', 'Urinalisis'];

export default function Records({ patientsList, medications, availableStock, onSave, onAddLabOrder, onCreatePrescription }: { patientsList: Patient[]; medications: MedicationCatalogItem[]; availableStock: Record<string, number>; onSave: () => void; onAddLabOrder: (patient: Patient, tests: string[]) => void; onCreatePrescription: (patient: Patient, items: PrescriptionItem[]) => boolean }) {
  const candidates = patientsList.filter((patient) => patient.visitType === 'Rawat inap');
  const [selectedId, setSelectedId] = useState(candidates[0]?.id ?? patientsList[0]?.id ?? '');
  const [activeTab, setActiveTab] = useState<(typeof tabs)[number]>('Ringkasan');
  const [activePlanTab, setActivePlanTab] = useState<PlanTab>('Rencana klinis');
  const [codeSearch, setCodeSearch] = useState('');
  const [selectedIcd10, setSelectedIcd10] = useState<CodeEntry[]>([]);
  const [selectedIcd9, setSelectedIcd9] = useState<CodeEntry[]>([]);
  const [selectedLabTests, setSelectedLabTests] = useState<string[]>([]);
  const [selectedMedicationSku, setSelectedMedicationSku] = useState('');
  const [medicationQuantity, setMedicationQuantity] = useState('1');
  const [medicationInstructions, setMedicationInstructions] = useState('');
  const [prescriptionDraft, setPrescriptionDraft] = useState<PrescriptionItem[]>([]);
  const patient = patientsList.find((item) => item.id === selectedId) ?? patientsList[0];

  if (!patient) return null;
  const toggleCode = (entry: CodeEntry, selected: CodeEntry[], setSelected: (value: CodeEntry[]) => void) => {
    setSelected(selected.some((item) => item.code === entry.code) ? selected.filter((item) => item.code !== entry.code) : [...selected, entry]);
  };
  const visibleIcd10 = icd10Examples.filter((item) => `${item.code} ${item.label}`.toLowerCase().includes(codeSearch.toLowerCase()));
  const visibleIcd9 = icd9Examples.filter((item) => `${item.code} ${item.label}`.toLowerCase().includes(codeSearch.toLowerCase()));
  const visibleLabs = labExamples.filter((item) => item.toLowerCase().includes(codeSearch.toLowerCase()));
  const availableMedications = medications.filter((item) => (availableStock[item.sku] ?? 0) > 0);
  const selectedMedication = medications.find((item) => item.sku === selectedMedicationSku);
  const draftQuantityForSku = prescriptionDraft.filter((item) => item.sku === selectedMedicationSku).reduce((sum, item) => sum + item.quantity, 0);
  const currentMedicationAvailability = Math.max(0, (availableStock[selectedMedicationSku] ?? 0) - draftQuantityForSku);
  const requestedQuantity = Number.parseInt(medicationQuantity, 10);
  const canAddMedication = Boolean(selectedMedication && medicationInstructions.trim() && Number.isInteger(requestedQuantity) && requestedQuantity > 0 && requestedQuantity <= currentMedicationAvailability);

  return (
    <div className="page-stack">
      <PageHeader eyebrow="PELAYANAN MEDIS · DATA SINTETIS" title="Rekam medis elektronik" subtitle="Ringkasan klinis, alergi, riwayat, SOAP, diagnosis, dan tindakan pasien." actions={<Button icon={Save} onClick={onSave}>Simpan draf simulasi</Button>} />
      <div className="emr-layout">
        <Panel title="Pasien aktif" subtitle="Pilih profil simulasi" className="patient-picker-panel">
          <div className="patient-picker-list">{patientsList.map((item) => <button className={`patient-picker-item ${selectedId === item.id ? 'selected' : ''}`} type="button" key={item.id} onClick={() => { setSelectedId(item.id); setSelectedLabTests([]); setSelectedIcd10([]); setSelectedIcd9([]); setPrescriptionDraft([]); setSelectedMedicationSku(''); setMedicationQuantity('1'); setMedicationInstructions(''); setCodeSearch(''); }}><span className={`patient-initial patient-initial-${item.sex.toLowerCase()}`}>{item.name.split(' ').map((part) => part[0]).slice(0, 2).join('')}</span><span className="picker-copy"><strong>{item.name}</strong><small>{item.id} · {item.visitType}</small></span>{selectedId === item.id && <span className="selected-mark" />}</button>)}</div>
        </Panel>
        <div className="emr-main">
          <div className="profile-banner"><div className="profile-identity"><div className="profile-avatar">{patient.name.split(' ').map((part) => part[0]).slice(0, 2).join('')}</div><div><div className="profile-name-row"><h2>{patient.name}</h2><Badge tone="blue">{patient.visitType}</Badge></div><p>{patient.id} <span>·</span> {patient.age} tahun <span>·</span> {patient.sex === 'P' ? 'Perempuan' : 'Laki-laki'} <span>·</span> {patient.payer}</p></div></div><div className="profile-meta"><span><Stethoscope size={14} />{patient.doctor}</span><span><FileClock size={14} />Kunjungan terakhir {patient.lastVisit}</span></div></div>
          <div className={`allergy-alert ${patient.allergy?.startsWith('Alergi') ? 'allergy-warning' : 'allergy-clear'}`}><span className="allergy-icon">{patient.allergy?.startsWith('Alergi') ? <AlertTriangle size={16} /> : <ShieldCheck size={16} />}</span><div><strong>{patient.allergy?.startsWith('Alergi') ? 'Perhatian alergi' : 'Status alergi'}</strong><span>{patient.allergy ?? 'Belum dicatat'}</span></div><span className="allergy-tag">{patient.allergy?.startsWith('Alergi') ? 'Perlu diperhatikan' : 'Tercatat'}</span></div>
          <div className="tab-strip" role="tablist" aria-label="Bagian rekam medis">{tabs.map((tab) => <button className={activeTab === tab ? 'active' : ''} type="button" role="tab" aria-selected={activeTab === tab} key={tab} onClick={() => setActiveTab(tab)}>{tab}</button>)}</div>
          {activeTab === 'Ringkasan' && <div className="record-grid">
            <Panel title="Keluhan & kondisi" subtitle="Ringkasan kunjungan aktif"><div className="clinical-summary"><div><span className="clinical-label">Keluhan utama</span><p>Pasien menyampaikan badan terasa lemas sejak dua hari, disertai demam ringan pada malam hari.</p></div><div className="clinical-inline"><span><small>Poli / unit</small><strong>{patient.clinic}</strong></span><span><small>Diagnosis kerja</small><strong>{patient.diagnosis ?? 'Belum ditetapkan'}</strong></span></div></div></Panel>
            <Panel title="Tanda vital terakhir" subtitle="Pengukuran simulasi · 07.10 WIB"><div className="vitals-grid"><div><span>Tekanan darah</span><strong>118/76 <small>mmHg</small></strong></div><div><span>Nadi</span><strong>82 <small>x/mnt</small></strong></div><div><span>Suhu</span><strong>37,2 <small>°C</small></strong></div><div><span>SpO₂</span><strong>98 <small>%</small></strong></div></div></Panel>
            <Panel title="Riwayat medis" subtitle="Catatan terdahulu yang relevan" className="record-wide"><div className="history-list"><div className="history-line"><span className="history-dot" /><div><strong>{patient.lastVisit === '—' ? 'Belum ada kunjungan sebelumnya' : `Kunjungan sebelumnya · ${patient.lastVisit}`}</strong><span>{patient.lastVisit === '—' ? 'Pasien baru pada data demo.' : `Kontrol ${patient.clinic.toLowerCase()} · catatan tersimpan di simulasi.`}</span></div><Badge tone="slate">Riwayat</Badge></div><div className="history-line"><span className="history-dot history-dot-muted" /><div><strong>Dokumen penunjang</strong><span>Hasil laboratorium dan radiologi contoh tersedia pada berkas simulasi.</span></div><button className="inline-link" type="button">Lihat <FileText size={14} /></button></div></div></Panel>
          </div>}
          {activeTab === 'SOAP' && <Panel title="Catatan SOAP" subtitle="Draf catatan kunjungan · belum finalisasi">
            <div className="soap-grid"><label><span>S · Subjective</span><textarea defaultValue="Pasien merasa lemas sejak 2 hari. Demam ringan terutama pada malam hari. Nafsu makan sedikit menurun." /></label><label><span>O · Objective</span><textarea defaultValue="Keadaan umum cukup. TD 118/76 mmHg, Nadi 82x/menit, Suhu 37,2°C, SpO₂ 98%." /></label><label><span>A · Assessment</span><textarea defaultValue={`${patient.diagnosis ?? 'Evaluasi klinis berjalan'} · perlu korelasi dengan pemeriksaan penunjang.`} /></label></div>
            <div className="soap-plan-workspace"><label className="textarea-label"><span>P · Plan</span><textarea defaultValue="Observasi kondisi, terapi sesuai evaluasi dokter, dan edukasi pasien. Semua konten ini hanya contoh." /></label>
              <div className="plan-tools-heading"><div><strong>Penunjang plan</strong><span>Pemetaan kode & order untuk alur dokumentasi demo</span></div><Badge tone="amber">Mock · bukan klaim BPJS</Badge></div>
              <div className="tab-strip plan-tool-tabs" role="tablist" aria-label="Alat bantu plan">{planTabs.map((tab) => <button className={activePlanTab === tab ? 'active' : ''} type="button" role="tab" aria-selected={activePlanTab === tab} key={tab} onClick={() => { setActivePlanTab(tab); setCodeSearch(''); }}>{tab}</button>)}</div>
              {activePlanTab === 'Rencana klinis' && <div className="plan-intro"><Stethoscope size={16} /><span>Gunakan tab ICD-10, ICD-9-CM, atau Laboratorium untuk menambahkan kode contoh dan order lokal. Semua pilihan hanya simulasi.</span></div>}
              {activePlanTab !== 'Rencana klinis' && <SearchField value={codeSearch} onChange={setCodeSearch} placeholder={activePlanTab === 'Laboratorium' ? 'Cari pemeriksaan…' : 'Cari kode atau deskripsi…'} />}
              {activePlanTab === 'ICD-10' && <div className="plan-code-panel"><div className="code-choice-list">{visibleIcd10.map((item) => <button type="button" className={`code-choice ${selectedIcd10.some((choice) => choice.code === item.code) ? 'selected' : ''}`} key={item.code} onClick={() => toggleCode(item, selectedIcd10, setSelectedIcd10)}><span><strong>{item.code}</strong><small>{item.label}</small></span>{selectedIcd10.some((choice) => choice.code === item.code) ? <Check size={15} /> : <Plus size={15} />}</button>)}</div><div className="selected-code-summary"><strong>Dipilih</strong>{selectedIcd10.length ? selectedIcd10.map((item) => <Badge key={item.code} tone="teal">{item.code} · {item.label}</Badge>) : <span>Belum ada kode dipilih</span>}</div><p className="code-disclaimer">Daftar kode ICD-10 hanya contoh untuk prototipe. Cocokkan dengan katalog dan pedoman resmi sebelum dipakai pada dokumentasi atau klaim.</p></div>}
              {activePlanTab === 'ICD-9-CM' && <div className="plan-code-panel"><div className="code-choice-list">{visibleIcd9.map((item) => <button type="button" className={`code-choice ${selectedIcd9.some((choice) => choice.code === item.code) ? 'selected' : ''}`} key={item.code} onClick={() => toggleCode(item, selectedIcd9, setSelectedIcd9)}><span><strong>{item.code}</strong><small>{item.label}</small></span>{selectedIcd9.some((choice) => choice.code === item.code) ? <Check size={15} /> : <Plus size={15} />}</button>)}</div><div className="selected-code-summary"><strong>Dipilih</strong>{selectedIcd9.length ? selectedIcd9.map((item) => <Badge key={item.code} tone="blue">{item.code} · {item.label}</Badge>) : <span>Belum ada kode tindakan dipilih</span>}</div><p className="code-disclaimer">Contoh ICD-9-CM untuk alur UI saja; daftar tindakan dan aturan pengodean resmi belum terpasang.</p></div>}
              {activePlanTab === 'Laboratorium' && <div className="plan-code-panel"><div className="lab-order-options">{visibleLabs.map((test) => <label key={test}><input type="checkbox" checked={selectedLabTests.includes(test)} onChange={() => setSelectedLabTests((current) => current.includes(test) ? current.filter((item) => item !== test) : [...current, test])} /><span><FlaskConical size={14} />{test}</span></label>)}</div><div className="lab-order-footer"><span>{selectedLabTests.length} pemeriksaan dipilih</span><Button icon={Plus} disabled={!selectedLabTests.length} onClick={() => { onAddLabOrder(patient, selectedLabTests); setSelectedLabTests([]); setActiveTab('SOAP'); }}>Buat order lab lokal</Button></div><p className="code-disclaimer">Order akan masuk ke antrean modul Laboratorium sebagai data sesi. Tidak diteruskan ke LIS/alat laboratorium.</p></div>}
              {activePlanTab === 'Resep obat' && <div className="plan-code-panel">
                <div className="medication-availability-note"><ShieldCheck size={14} /><span>Daftar hanya menampilkan obat dengan stok tersedia. Jumlah resep dibatasi stok yang belum direservasi.</span></div>
                {availableMedications.length ? <div className="medication-prescribe-form">
                  <label className="medication-select-field"><span>Pilih obat tersedia</span><select value={selectedMedicationSku} onChange={(event) => { setSelectedMedicationSku(event.target.value); setMedicationInstructions(''); setMedicationQuantity('1'); }}><option value="">Pilih dari stok tersedia…</option>{availableMedications.map((item) => <option key={item.sku} value={item.sku}>{item.name} · stok {availableStock[item.sku]} {item.unit}</option>)}</select></label>
                  {selectedMedication && <div className="medication-stock-line"><span>Stok tersedia untuk resep ini</span><strong>{currentMedicationAvailability} {selectedMedication.unit}</strong><span>Harga demo / {selectedMedication.unit}</span><strong>{formatRupiah(selectedMedication.pricePerUnit)}</strong></div>}
                  <div className="medication-prescribe-row"><label><span>Jumlah ({selectedMedication?.unit ?? 'unit'})</span><input type="number" min="1" max={currentMedicationAvailability || 1} step="1" value={medicationQuantity} disabled={!selectedMedication} onChange={(event) => setMedicationQuantity(event.target.value)} /></label><label className="medication-instruction-field"><span>Aturan pakai · input dokter</span><input value={medicationInstructions} disabled={!selectedMedication} onChange={(event) => setMedicationInstructions(event.target.value)} placeholder={selectedMedication?.defaultInstructions ?? 'Pilih obat terlebih dahulu'} /></label><Button icon={Plus} disabled={!canAddMedication} onClick={() => { if (!selectedMedication || !canAddMedication) return; setPrescriptionDraft((current) => [...current, { sku: selectedMedication.sku, medicine: selectedMedication.name, quantity: requestedQuantity, unit: selectedMedication.unit, pricePerUnit: selectedMedication.pricePerUnit, instructions: medicationInstructions.trim() }]); setMedicationQuantity('1'); setMedicationInstructions(''); }}>Tambah obat</Button></div>
                </div> : <div className="plan-intro"><AlertTriangle size={15} /><span>Stok tersedia untuk resep demo habis atau seluruh stok sudah direservasi.</span></div>}
                {prescriptionDraft.length > 0 && <div className="prescription-draft-list"><div className="prescription-draft-heading"><strong>Draft resep untuk {patient.name}</strong><span>{prescriptionDraft.length} item</span></div>{prescriptionDraft.map((item, index) => <div className="prescription-draft-row" key={`${item.sku}-${index}`}><div><strong>{item.medicine}</strong><small>{item.instructions || 'Aturan pakai belum diisi'}</small></div><span>{item.quantity} {item.unit}</span><strong>{formatRupiah(item.quantity * item.pricePerUnit)}</strong><button type="button" aria-label={`Hapus ${item.medicine}`} onClick={() => setPrescriptionDraft((current) => current.filter((_, itemIndex) => itemIndex !== index))}>×</button></div>)}<div className="prescription-draft-total"><span>Estimasi biaya resep</span><strong>{formatRupiah(prescriptionDraft.reduce((sum, item) => sum + item.quantity * item.pricePerUnit, 0))}</strong></div><div className="lab-order-footer"><span>Resep akan masuk ke Farmasi dan tagihan kasir pasien.</span><Button icon={Plus} onClick={() => { if (onCreatePrescription(patient, prescriptionDraft)) { setPrescriptionDraft([]); setSelectedMedicationSku(''); setMedicationQuantity('1'); setMedicationInstructions(''); setActiveTab('SOAP'); } }}>Buat resep & tagihan</Button></div></div>}
                <p className="code-disclaimer">Katalog, harga, dan aturan pakai hanya data demo. Resep tidak disimpan permanen atau dikirim ke sistem klinik.</p>
              </div>}
            </div>
            <div className="form-footer"><span className="form-note"><ShieldCheck size={14} /> Draf dan pemetaan kode hanya simulasi</span><Button icon={Save} onClick={onSave}>Simpan draf SOAP</Button></div>
          </Panel>}
          {activeTab === 'Diagnosis & tindakan' && <div className="record-grid"><Panel title="Diagnosis" subtitle="ICD-10 · kode ilustratif"><div className="diagnosis-row"><div className="diagnosis-icon"><HeartPulse size={17} /></div><div><strong>{patient.diagnosis ?? 'Diagnosis belum ditetapkan'}</strong><span>Diagnosis utama · data simulasi</span></div><Badge tone="teal">Utama</Badge></div><button className="add-inline" type="button" onClick={() => setActiveTab('SOAP')}><Plus size={15} /> Tambah diagnosis via tab Plan</button></Panel><Panel title="Tindakan & prosedur" subtitle="ICD-9-CM · ilustratif"><div className="diagnosis-row"><div className="diagnosis-icon diagnosis-icon-blue"><Activity size={17} /></div><div><strong>Pemeriksaan tanda vital</strong><span>Observasi rutin · 04 Des 2026</span></div><Badge tone="blue">Tercatat</Badge></div><button className="add-inline" type="button" onClick={() => { setActiveTab('SOAP'); setActivePlanTab('ICD-9-CM'); }}><Plus size={15} /> Tambah tindakan via tab Plan</button></Panel></div>}
          <div className="demo-inline-note"><ShieldCheck size={14} /> Rekam medis ini menampilkan data fiktif. Tidak boleh digunakan untuk keputusan klinis atau klaim aktual.</div>
        </div>
      </div>
    </div>
  );
}
