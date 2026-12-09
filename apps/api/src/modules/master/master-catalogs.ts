export type Field = {
  key: string;
  label: string;
  type?: 'text' | 'textarea' | 'number' | 'date' | 'time' | 'file';
  required?: boolean;
  options?: readonly string[];
  ref?: 'units' | 'doctors' | 'users' | 'rooms' | 'services' | 'payers' | 'medicines';
  min?: number;
  max?: number;
  integer?: boolean;
};

const text = (key: string, label: string, required = false, max = 160): Field => ({ key, label, required, max });
const note = (key: string, label: string, required = false): Field => ({ key, label, required, type: 'textarea', max: 5000 });
const pick = (key: string, label: string, options: string[], required = true): Field => ({ key, label, options, required });
const ref = (key: string, label: string, value: NonNullable<Field['ref']>, required = true): Field => ({ key, label, ref: value, required });
const num = (key: string, label: string, required = false, min = 0, max = 1_000_000_000, integer = false): Field =>
  ({ key, label, type: 'number', required, min, max, integer });
const date = (key: string, label: string, required = true): Field => ({ key, label, type: 'date', required });
const time = (key: string, label: string): Field => ({ key, label, type: 'time', required: true });

export const catalogs = {
  profile: {
    label: 'Profil faskes', group: 0, single: true,
    fields: [note('address', 'Alamat', true), text('ppkCode', 'Kode PPK BPJS', false, 32),
      text('organizationId', 'Organization ID SATUSEHAT', false, 64), { key: 'logo', label: 'Logo PNG atau JPEG (maks. 64 KB)', type: 'file' }],
  },
  practice: {
    label: 'Jadwal praktik mingguan', group: 0,
    description: 'Pilih tanggal dan buat sesi dari jadwal ini untuk membuka kuota di pendaftaran.',
    fields: [ref('unitId', 'Poliklinik', 'units'), ref('doctorId', 'Dokter', 'doctors'),
      pick('day', 'Hari', ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']),
      time('startsAt', 'Mulai (WIB)'), time('endsAt', 'Selesai (WIB)'),
      num('capacity', 'Kuota total', true, 1, 500, true), date('effectiveFrom', 'Berlaku mulai'), date('effectiveUntil', 'Berlaku sampai', false)],
  },
  rooms: { label: 'Kamar', group: 1, fields: [ref('unitId', 'Unit induk', 'units'), text('floor', 'Lantai'),
    pick('careClass', 'Kelas', ['VVIP', 'VIP', 'Kelas 1', 'Kelas 2', 'Kelas 3', 'ICU', 'NICU', 'KRIS'])] },
  beds: { label: 'Tempat tidur', group: 1, description: 'Status dicatat manual pada tahap ini.', fields: [ref('roomId', 'Kamar', 'rooms'),
    pick('availability', 'Status', ['Tersedia', 'Terisi', 'Perawatan', 'Cadangan']), text('aplicaresCode', 'Kode pemetaan Aplicares', false, 64)] },
  counters: { label: 'Loket dan mesin antrean', group: 1, fields: [ref('unitId', 'Unit', 'units'),
    pick('station', 'Kelompok', ['Loket Umum', 'Loket BPJS', 'Kasir', 'Farmasi', 'Monitor']), text('device', 'Nama mesin atau monitor')] },
  diagnoses: { label: 'Diagnosis (ICD-10)', group: 2, fields: [text('bpjsFlag', 'Flag pemetaan BPJS'), note('notes', 'Keterangan')] },
  procedures: { label: 'Prosedur (ICD-9-CM)', group: 2, fields: [text('bpjsFlag', 'Flag pemetaan BPJS'), note('notes', 'Keterangan')] },
  examinations: { label: 'Pemeriksaan lab dan radiologi', group: 2, fields: [pick('kind', 'Jenis', ['Laboratorium', 'Radiologi']),
    text('loinc', 'Kode LOINC'), text('unit', 'Satuan hasil'), note('description', 'Metode atau deskripsi')] },
  referenceRanges: { label: 'Nilai rujukan pemeriksaan', group: 2, fields: [text('examCode', 'Kode pemeriksaan', true),
    pick('sex', 'Jenis kelamin', ['Semua', 'Laki-laki', 'Perempuan']), num('ageMinDays', 'Usia minimum (hari)', false, 0, 44000, true),
    num('ageMaxDays', 'Usia maksimum (hari)', false, 0, 44000, true), text('normal', 'Rentang atau hasil normal', true), text('unit', 'Satuan')] },
  templates: { label: 'Template RME dan edukasi', group: 2, fields: [pick('kind', 'Jenis', ['SOAP', 'Asesmen keperawatan', 'Informed consent', 'Edukasi']),
    text('specialty', 'Spesialisasi'), note('body', 'Isi template', true)] },
  signa: { label: 'Aturan pakai (signa)', group: 3, fields: [text('instructions', 'Instruksi lengkap', true)] },
  routes: { label: 'Rute pemberian obat', group: 3, fields: [text('standardCode', 'Kode standar bila tersedia')] },
  suppliers: { label: 'Supplier dan PBF', group: 3, fields: [text('permit', 'Nomor izin PBF'), text('contact', 'Kontak bisnis'),
    note('address', 'Alamat')] },
  payers: { label: 'Penjamin', group: 4, fields: [pick('kind', 'Jenis', ['Umum', 'BPJS', 'Asuransi', 'Perusahaan']),
    num('limit', 'Plafon (Rp)'), num('discount', 'Diskon (%)', false, 0, 100), text('coa', 'Kode akun piutang')] },
  paymentMethods: { label: 'Cara bayar', group: 4, fields: [pick('kind', 'Kategori', ['Tunai', 'Kartu', 'Transfer', 'QRIS', 'Piutang']),
    text('coa', 'Kode akun')] },
  services: { label: 'Katalog layanan', group: 4, fields: [ref('unitId', 'Unit pelaksana', 'units'), text('billingUnit', 'Satuan tarif', true)] },
  tariffs: { label: 'Tarif layanan', group: 4, fields: [ref('serviceId', 'Layanan', 'services'),
    ref('payerId', 'Penjamin', 'payers'), text('careClass', 'Kelas perawatan'),
    num('facilityFee', 'Jasa sarana (Rp)', true), num('professionalFee', 'Jasa pelayanan (Rp)', true),
    num('suppliesFee', 'BHP (Rp)', true), date('effectiveFrom', 'Berlaku mulai'), date('effectiveUntil', 'Berlaku sampai', false)] },
  packages: { label: 'Paket layanan', group: 4, fields: [num('price', 'Tarif paket (Rp)', true), note('serviceCodes', 'Kode layanan dan jumlah per baris', true),
    ref('payerId', 'Penjamin', 'payers', false), date('effectiveFrom', 'Berlaku mulai')] },
  printers: { label: 'Printer dan perangkat', group: 5, description: 'Pemetaan perangkat untuk workstation. Pemilihan printer fisik mengikuti dialog cetak browser.',
    fields: [text('workstation', 'Nama workstation', true), ref('unitId', 'Unit', 'units'),
      pick('document', 'Jenis dokumen', ['Struk antrean', 'Label identitas', 'SEP', 'Kwitansi', 'Etiket obat', 'Resep']),
      pick('paper', 'Media', ['Thermal 80 mm', 'Thermal 58 mm', 'Label', 'A4', 'Dot matrix']), text('printer', 'Nama printer sistem operasi', true)] },
} satisfies Record<string, { label: string; group: number; description?: string; single?: boolean; fields: Field[] }>;

export const accountRoles = ['REGISTRATION', 'DOCTOR', 'NURSE', 'PHARMACY', 'CASHIER', 'MANAGEMENT'];
export const professions = ['Dokter', 'Perawat', 'Apoteker', 'Analis laboratorium', 'Radiografer', 'Staf administrasi', 'Lainnya'];
