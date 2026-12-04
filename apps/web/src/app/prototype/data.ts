export type QueueStatus = 'Menunggu' | 'Dipanggil' | 'Dalam layanan' | 'Selesai';
export type BedStatus = 'Terisi' | 'Kosong' | 'Dibersihkan' | 'Dipesan';
export type Tone = 'teal' | 'blue' | 'amber' | 'rose' | 'slate' | 'green';

export interface Patient {
  id: string;
  name: string;
  age: number;
  sex: 'P' | 'L';
  clinic: string;
  doctor: string;
  payer: string;
  visitType: 'Rawat jalan' | 'Rawat inap';
  status: QueueStatus;
  arrival: string;
  room?: string;
  diagnosis?: string;
  allergy?: string;
  lastVisit: string;
}

export interface Bed {
  id: string;
  room: string;
  ward: string;
  className: string;
  status: BedStatus;
  patient?: string;
  since?: string;
}

export interface Prescription {
  id: string;
  patient: string;
  doctor: string;
  medication: string;
  count: string;
  status: 'Menunggu' | 'Diracik' | 'Siap diserahkan';
  priority: 'Reguler' | 'Prioritas';
  patientId?: string;
  items?: PrescriptionItem[];
  totalCharge?: number;
}

export interface PrescriptionItem {
  sku: string;
  medicine: string;
  quantity: number;
  unit: string;
  pricePerUnit: number;
  instructions: string;
}

export interface MedicationCatalogItem {
  sku: string;
  name: string;
  unit: string;
  pricePerUnit: number;
  defaultInstructions: string;
}

export interface InvoiceCharge {
  id: string;
  prescriptionId: string;
  label: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  amount: number;
}

export interface NursingDraft {
  bloodPressure: string;
  pulse: string;
  temperature: string;
  spo2: string;
  note: string;
}

export interface Invoice {
  id: string;
  patientId?: string;
  patient: string;
  room: string;
  total: number;
  deposit: number;
  paid: number;
  due: number;
  status: 'Belum dibayar' | 'Sebagian' | 'Lunas';
  date: string;
  charges?: InvoiceCharge[];
}

export interface MedicineBatch {
  name: string;
  sku: string;
  stock: number;
  unit: string;
  batch: string;
  expiry: string;
  tone: Tone;
  expiryDays: number;
}

export interface LabOrder {
  id: string;
  patientId: string;
  patient: string;
  clinic: string;
  orderedBy: string;
  orderedAt: string;
  tests: string[];
  specimen: string;
  status: 'Menunggu sampel' | 'Sampel diterima' | 'Dalam pemeriksaan' | 'Hasil tersedia';
}

export interface WhatsAppReminder {
  id: string;
  patient: string;
  phoneMasked: string;
  consent: boolean;
  reminderType: string;
  scheduledAt: string;
  template: string;
  message: string;
  status: 'Terjadwal' | 'Simulasi terkirim' | 'Menunggu persetujuan';
}

export const patients: Patient[] = [
  { id: 'RM-10482', name: 'Nadia Putri', age: 34, sex: 'P', clinic: 'Penyakit Dalam', doctor: 'dr. Rani Putri, Sp.PD', payer: 'BPJS Kesehatan', visitType: 'Rawat inap', status: 'Dalam layanan', arrival: '07:12', room: 'Melati · 203A', diagnosis: 'Demam tifoid', allergy: 'Alergi sulfa', lastVisit: '12 Nov 2026' },
  { id: 'RM-10507', name: 'Arif Wibowo', age: 51, sex: 'L', clinic: 'Jantung', doctor: 'dr. Bima Santoso, Sp.JP', payer: 'Asuransi swasta', visitType: 'Rawat inap', status: 'Dalam layanan', arrival: '07:35', room: 'Anggrek · 101B', diagnosis: 'Hipertensi esensial', allergy: 'Tidak diketahui', lastVisit: '28 Okt 2026' },
  { id: 'RM-10361', name: 'Siti Rahmawati', age: 28, sex: 'P', clinic: 'Kebidanan', doctor: 'dr. Intan Larasati, Sp.OG', payer: 'BPJS Kesehatan', visitType: 'Rawat jalan', status: 'Dipanggil', arrival: '07:46', diagnosis: 'Kontrol kehamilan', lastVisit: '19 Nov 2026' },
  { id: 'RM-10612', name: 'Dimas Pratama', age: 42, sex: 'L', clinic: 'Ortopedi', doctor: 'dr. Reza Aditya, Sp.OT', payer: 'Umum', visitType: 'Rawat jalan', status: 'Menunggu', arrival: '08:02', diagnosis: 'Nyeri punggung bawah', lastVisit: '—' },
  { id: 'RM-10294', name: 'Maya Andini', age: 63, sex: 'P', clinic: 'Penyakit Dalam', doctor: 'dr. Rani Putri, Sp.PD', payer: 'BPJS Kesehatan', visitType: 'Rawat inap', status: 'Dalam layanan', arrival: '06:48', room: 'Melati · 204A', diagnosis: 'Diabetes melitus tipe 2', allergy: 'Alergi penisilin', lastVisit: '03 Des 2026' },
  { id: 'RM-10720', name: 'Fajar Nugroho', age: 19, sex: 'L', clinic: 'Saraf', doctor: 'dr. Tania Kusuma, Sp.N', payer: 'Umum', visitType: 'Rawat jalan', status: 'Menunggu', arrival: '08:18', diagnosis: 'Sakit kepala', lastVisit: '—' },
  { id: 'RM-10173', name: 'Laras Puspita', age: 37, sex: 'P', clinic: 'Kebidanan', doctor: 'dr. Intan Larasati, Sp.OG', payer: 'Asuransi swasta', visitType: 'Rawat inap', status: 'Selesai', arrival: '06:32', room: 'Anggrek · 102A', diagnosis: 'Pemulihan pasca tindakan', allergy: 'Tidak ada', lastVisit: '02 Des 2026' },
  { id: 'RM-10689', name: 'Rizky Kurniawan', age: 45, sex: 'L', clinic: 'Jantung', doctor: 'dr. Bima Santoso, Sp.JP', payer: 'BPJS Kesehatan', visitType: 'Rawat jalan', status: 'Menunggu', arrival: '08:26', diagnosis: 'Kontrol rutin', lastVisit: '16 Okt 2026' },
];

const demoResidents = Array.from({ length: 32 }, (_, index) => `Pasien simulasi ${String(index + 1).padStart(2, '0')}`);
demoResidents[2] = 'Rina Oktavia';
demoResidents[4] = 'Nadia Putri';
demoResidents[6] = 'Maya Andini';
demoResidents[17] = 'Arif Wibowo';

export const initialBeds: Bed[] = Array.from({ length: 48 }, (_, index) => {
  const wardIndex = Math.floor(index / 24);
  const roomPosition = index % 24;
  const ward = wardIndex === 0 ? 'Melati' : 'Anggrek';
  const roomNumber = (wardIndex === 0 ? 201 : 101) + Math.floor(roomPosition / 2);
  const room = `${roomNumber}${roomPosition % 2 === 0 ? 'A' : 'B'}`;
  const bedNumber = `${wardIndex === 0 ? 'M' : 'A'}-${room}`;
  let status: BedStatus;
  if (roomPosition < 16) status = 'Terisi';
  else if ((wardIndex === 0 && roomPosition < 20) || (wardIndex === 1 && roomPosition < 19)) status = 'Kosong';
  else if ((wardIndex === 0 && roomPosition < 22) || (wardIndex === 1 && roomPosition < 21)) status = 'Dibersihkan';
  else status = 'Dipesan';
  const residentIndex = wardIndex * 16 + roomPosition;
  return {
    id: bedNumber,
    room,
    ward,
    className: roomPosition < 8 ? 'Kelas I' : 'Kelas II',
    status,
    ...(status === 'Terisi' ? { patient: demoResidents[residentIndex], since: `${(residentIndex % 4) + 1} Des` } : {}),
  };
});

export const initialPrescriptions: Prescription[] = [
  { id: 'RSP-2841', patientId: 'RM-10482', patient: 'Nadia Putri', doctor: 'dr. Rani Putri', medication: 'Paracetamol 500 mg · Omeprazole 20 mg', count: '2 item', status: 'Menunggu', priority: 'Prioritas', items: [{ sku: 'OBT-0142', medicine: 'Paracetamol 500 mg', quantity: 1, unit: 'strip', pricePerUnit: 15000, instructions: 'Aturan pakai simulasi' }, { sku: 'OBT-0316', medicine: 'Omeprazole 20 mg', quantity: 1, unit: 'strip', pricePerUnit: 18000, instructions: 'Aturan pakai simulasi' }] },
  { id: 'RSP-2839', patientId: 'RM-10294', patient: 'Maya Andini', doctor: 'dr. Rani Putri', medication: 'Metformin 500 mg · Amlodipine 5 mg', count: '2 item', status: 'Diracik', priority: 'Reguler', items: [{ sku: 'OBT-0088', medicine: 'Metformin 500 mg', quantity: 1, unit: 'strip', pricePerUnit: 12000, instructions: 'Aturan pakai simulasi' }, { sku: 'OBT-0021', medicine: 'Amlodipine 5 mg', quantity: 1, unit: 'strip', pricePerUnit: 12000, instructions: 'Aturan pakai simulasi' }] },
  { id: 'RSP-2837', patientId: 'RM-10361', patient: 'Siti Rahmawati', doctor: 'dr. Intan Larasati', medication: 'Asam folat 1 mg · Zat besi', count: '2 item', status: 'Siap diserahkan', priority: 'Reguler', items: [{ sku: 'OBT-0401', medicine: 'Asam folat 1 mg', quantity: 1, unit: 'strip', pricePerUnit: 10000, instructions: 'Aturan pakai simulasi' }, { sku: 'OBT-0402', medicine: 'Zat besi', quantity: 1, unit: 'strip', pricePerUnit: 12000, instructions: 'Aturan pakai simulasi' }] },
  { id: 'RSP-2834', patientId: 'RM-10507', patient: 'Arif Wibowo', doctor: 'dr. Bima Santoso', medication: 'Bisoprolol 2,5 mg · Candesartan 8 mg', count: '2 item', status: 'Menunggu', priority: 'Reguler', items: [{ sku: 'OBT-0441', medicine: 'Bisoprolol 2,5 mg', quantity: 1, unit: 'strip', pricePerUnit: 18000, instructions: 'Aturan pakai simulasi' }, { sku: 'OBT-0442', medicine: 'Candesartan 8 mg', quantity: 1, unit: 'strip', pricePerUnit: 23000, instructions: 'Aturan pakai simulasi' }] },
  { id: 'RSP-2830', patientId: 'RM-10612', patient: 'Dimas Pratama', doctor: 'dr. Reza Aditya', medication: 'Natrium diklofenak 50 mg', count: '1 item', status: 'Menunggu', priority: 'Reguler', items: [{ sku: 'OBT-0501', medicine: 'Natrium diklofenak 50 mg', quantity: 1, unit: 'strip', pricePerUnit: 20000, instructions: 'Aturan pakai simulasi' }] },
];

export const medicationCatalog: MedicationCatalogItem[] = [
  { sku: 'OBT-0142', name: 'Paracetamol 500 mg', unit: 'strip', pricePerUnit: 15000, defaultInstructions: 'Isi aturan pakai sesuai instruksi dokter' },
  { sku: 'OBT-0271', name: 'Amoxicillin 500 mg', unit: 'strip', pricePerUnit: 45000, defaultInstructions: 'Isi aturan pakai sesuai instruksi dokter' },
  { sku: 'OBT-0316', name: 'Omeprazole 20 mg', unit: 'strip', pricePerUnit: 18000, defaultInstructions: 'Isi aturan pakai sesuai instruksi dokter' },
  { sku: 'OBT-0088', name: 'Metformin 500 mg', unit: 'strip', pricePerUnit: 12000, defaultInstructions: 'Isi aturan pakai sesuai instruksi dokter' },
  { sku: 'OBT-0021', name: 'Amlodipine 5 mg', unit: 'strip', pricePerUnit: 12000, defaultInstructions: 'Isi aturan pakai sesuai instruksi dokter' },
  { sku: 'OBT-0401', name: 'Asam folat 1 mg', unit: 'strip', pricePerUnit: 10000, defaultInstructions: 'Isi aturan pakai sesuai instruksi dokter' },
  { sku: 'OBT-0402', name: 'Zat besi', unit: 'strip', pricePerUnit: 12000, defaultInstructions: 'Isi aturan pakai sesuai instruksi dokter' },
  { sku: 'OBT-0441', name: 'Bisoprolol 2,5 mg', unit: 'strip', pricePerUnit: 18000, defaultInstructions: 'Isi aturan pakai sesuai instruksi dokter' },
  { sku: 'OBT-0442', name: 'Candesartan 8 mg', unit: 'strip', pricePerUnit: 23000, defaultInstructions: 'Isi aturan pakai sesuai instruksi dokter' },
  { sku: 'OBT-0501', name: 'Natrium diklofenak 50 mg', unit: 'strip', pricePerUnit: 20000, defaultInstructions: 'Isi aturan pakai sesuai instruksi dokter' },
];

export const initialLabOrders: LabOrder[] = [
  { id: 'LAB-2604-018', patientId: 'RM-10482', patient: 'Nadia Putri', clinic: 'Penyakit Dalam', orderedBy: 'dr. Rani Putri', orderedAt: '07:42', tests: ['Darah lengkap', 'Glukosa darah sewaktu'], specimen: 'Darah', status: 'Dalam pemeriksaan' },
  { id: 'LAB-2604-017', patientId: 'RM-10294', patient: 'Maya Andini', clinic: 'Penyakit Dalam', orderedBy: 'dr. Rani Putri', orderedAt: '07:25', tests: ['HbA1c'], specimen: 'Darah', status: 'Sampel diterima' },
  { id: 'LAB-2604-016', patientId: 'RM-10507', patient: 'Arif Wibowo', clinic: 'Jantung', orderedBy: 'dr. Bima Santoso', orderedAt: '07:10', tests: ['Profil lipid'], specimen: 'Darah', status: 'Menunggu sampel' },
  { id: 'LAB-2604-015', patientId: 'RM-10361', patient: 'Siti Rahmawati', clinic: 'Kebidanan', orderedBy: 'dr. Intan Larasati', orderedAt: '06:55', tests: ['Urinalisis'], specimen: 'Urin', status: 'Hasil tersedia' },
];

export const initialWhatsAppReminders: WhatsAppReminder[] = [
  { id: 'WA-001', patient: 'Nadia Putri', phoneMasked: '+62 812-••••-1048', consent: true, reminderType: 'Pengingat kontrol', scheduledAt: '05 Des · 09.00', template: 'appointment_reminder_demo', message: 'Halo Nadia, ini pengingat jadwal kontrol Anda di Klinik Utama FKRTL pada 06 Des 2026 pukul 09.30. Balas STOP jika tidak ingin menerima pengingat.', status: 'Terjadwal' },
  { id: 'WA-002', patient: 'Arif Wibowo', phoneMasked: '+62 813-••••-2507', consent: true, reminderType: 'Tindak lanjut layanan', scheduledAt: '05 Des · 10.30', template: 'follow_up_demo', message: 'Halo Arif, kami ingin memastikan jadwal tindak lanjut Anda. Silakan hubungi klinik untuk konfirmasi. Balas STOP untuk berhenti.', status: 'Terjadwal' },
  { id: 'WA-003', patient: 'Maya Andini', phoneMasked: '+62 857-••••-6294', consent: false, reminderType: 'Informasi layanan', scheduledAt: 'Belum dijadwalkan', template: 'clinic_update_demo', message: 'Informasi layanan klinik tersedia. Hubungi Klinik Utama FKRTL jika Anda ingin mendapatkan informasi lebih lanjut.', status: 'Menunggu persetujuan' },
];

export const initialInvoices: Invoice[] = [
  { id: 'INV-26-1294', patientId: 'RM-10482', patient: 'Nadia Putri', room: 'Melati · 203A', total: 4825000, deposit: 2500000, paid: 2500000, due: 2325000, status: 'Sebagian', date: '04 Des 2026' },
  { id: 'INV-26-1290', patientId: 'RM-10507', patient: 'Arif Wibowo', room: 'Anggrek · 101B', total: 7650000, deposit: 7650000, paid: 7650000, due: 0, status: 'Lunas', date: '04 Des 2026' },
  { id: 'INV-26-1282', patientId: 'RM-10294', patient: 'Maya Andini', room: 'Melati · 204A', total: 3260000, deposit: 1000000, paid: 1000000, due: 2260000, status: 'Sebagian', date: '03 Des 2026' },
];

export const initialMedicineBatches: MedicineBatch[] = [
  { name: 'Amlodipine 5 mg', sku: 'OBT-0021', stock: 24, unit: 'strip', batch: 'AML-25A7', expiry: 'Mar 2027', tone: 'blue', expiryDays: 104 },
  { name: 'Paracetamol 500 mg', sku: 'OBT-0142', stock: 18, unit: 'strip', batch: 'PCM-24J7', expiry: 'Jan 2027', tone: 'amber' as Tone, expiryDays: 58 },
  { name: 'Amoxicillin 500 mg', sku: 'OBT-0271', stock: 9, unit: 'strip', batch: 'AMX-25A1', expiry: 'Mar 2027', tone: 'rose' as Tone, expiryDays: 112 },
  { name: 'Omeprazole 20 mg', sku: 'OBT-0316', stock: 32, unit: 'strip', batch: 'OMP-25C9', expiry: 'Apr 2027', tone: 'teal' as Tone, expiryDays: 145 },
  { name: 'Asam folat 1 mg', sku: 'OBT-0401', stock: 20, unit: 'strip', batch: 'FOL-25A3', expiry: 'May 2027', tone: 'blue', expiryDays: 156 },
  { name: 'Zat besi', sku: 'OBT-0402', stock: 22, unit: 'strip', batch: 'FE-25B1', expiry: 'Jun 2027', tone: 'green', expiryDays: 181 },
  { name: 'Bisoprolol 2,5 mg', sku: 'OBT-0441', stock: 16, unit: 'strip', batch: 'BIS-25B4', expiry: 'Aug 2027', tone: 'green', expiryDays: 248 },
  { name: 'Candesartan 8 mg', sku: 'OBT-0442', stock: 19, unit: 'strip', batch: 'CAN-25C5', expiry: 'Sep 2027', tone: 'green', expiryDays: 279 },
  { name: 'Natrium diklofenak 50 mg', sku: 'OBT-0501', stock: 21, unit: 'strip', batch: 'DIC-25C8', expiry: 'Oct 2027', tone: 'teal', expiryDays: 310 },
  { name: 'Metformin 500 mg', sku: 'OBT-0088', stock: 64, unit: 'strip', batch: 'MET-25B4', expiry: 'Jun 2027', tone: 'green' as Tone, expiryDays: 200 },
  { name: 'Paracetamol 500 mg', sku: 'OBT-0142', stock: 42, unit: 'strip', batch: 'PCM-25K2', expiry: 'Jul 2027', tone: 'green' as Tone, expiryDays: 235 },
];

export const hourlyVisits = [
  { time: '07', value: 5 }, { time: '08', value: 10 }, { time: '09', value: 14 },
  { time: '10', value: 11 }, { time: '11', value: 16 }, { time: '12', value: 8 },
  { time: '13', value: 13 }, { time: '14', value: 10 }, { time: '15', value: 7 },
];

export const reportVisits = [842, 910, 884, 956, 1021, 989, 1080, 1042, 1124, 1156, 1202, 1284];

export const formatRupiah = (value: number) =>
  new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value);
