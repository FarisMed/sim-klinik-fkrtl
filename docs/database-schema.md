# Database Schema Specification — SIM Klinik Utama FKRTL

> **Document Status:** Approved Draft (Phase 1 — Foundational Database Design)  
> **Repository:** `sim-klinik-fkrtl`  
> **Database Engine:** PostgreSQL 16+  
> **Reference Documents:** `docs/blueprint.md`, `docs/architecture.md`, `docs/architecture-decisions.md`  
> **Last Updated:** December 2026  

---

## 1. Database Design Standards & Conventions

Seluruh tabel pada basis data **SIM Klinik Utama FKRTL** wajib mematuhi konvensi berikut (selaras dengan `ADR-002`, `ADR-004`, `ADR-005`, dan `ADR-006`):

1. **Penamaan Tabel & Kolom:**
   * Menggunakan format `snake_case` dalam bahasa Inggris jamak (*plural*), diawali prefix kode domain (contoh: `core_users`, `pat_patients`, `reg_registrations`).
2. **Primary Key & Foreign Key:**
   * Seluruh *primary key* menggunakan kolom `id UUID PRIMARY KEY` (dihasilkan oleh aplikasi menggunakan `UUIDv7` atau fungsi database `gen_random_uuid()`).
   * Kolom relasi mengikuti format `<singular_entity>_id` (contoh: `patient_id`, `registration_id`).
3. **Audit Columns Standar:**
   * Setiap tabel transaksional dan master menyertakan kolom pelacakan standar:
     * `created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
     * `updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()`
     * `created_by UUID NULL` (referensi ke `core_users.id`)
     * `updated_by UUID NULL` (referensi ke `core_users.id`)
4. **Penghapusan Data (Soft Delete & Void Policy):**
   * Data medis (`CLN`), pasien (`PAT`), resep (`PHA`), dan tagihan (`BIL`) **dilarang dihapus permanen (`DELETE`)**. Gunakan kolom `deleted_at TIMESTAMPTZ NULL` untuk data master atau perubahan status (`VOID` / `CANCELLED`) untuk transaksi.
5. **Tipe Data Khusus:**
   * **Nilai Moneter:** `NUMERIC(15, 2)` untuk mencegah galat presisi desimal.
   * **Payload Eksternal & Metadata Dinamis:** `JSONB` (khususnya untuk log integrasi BPJS/SATUSEHAT dan form spesifik spesialis).

---

## 2. Entity Relationship Overview (Cross-Domain)

```text
[CORE] core_organizations ──< core_polyclinics ──< reg_registrations >── pat_patients [PAT]
       core_users ──────────< core_practitioners ─────────┘                   │
       core_roles ──────────< core_audit_logs                                 ▼
                                                                     pat_patient_identities
[REG]  reg_registrations ──┬──< reg_queues
                           ├──< cln_encounters ──┬──< cln_vital_signs
                           │                     ├──< cln_clinical_notes
                           │                     ├──< cln_diagnoses
                           │                     ├──< cln_procedures
                           │                     └──< pha_prescriptions ──< pha_dispensings [PHA]
                           ├──< bil_invoices ───────< bil_payments [BIL]
                           ├──< int_bpjs_seps [INT-BPJS]
                           └──< int_ss_mappings [INT-SS]
```

---

## 3. Domain 1: `CORE` — Foundation, Security & Master Data

### 3.1 `core_organizations`
Menyimpan profil fasilitas kesehatan (Klinik Utama FKRTL).

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | ID internal organisasi |
| `code` | `VARCHAR(30)` | `UNIQUE NOT NULL` | Kode internal klinik |
| `name` | `VARCHAR(150)` | `NOT NULL` | Nama resmi Klinik Utama |
| `bpjs_faskes_code` | `VARCHAR(20)` | `NULL` | Kode FKRTL dari BPJS Kesehatan |
| `satusehat_org_id` | `VARCHAR(64)` | `NULL` | Organization ID dari SATUSEHAT |
| `address` | `TEXT` | `NULL` | Alamat lengkap fasilitas |
| `phone` | `VARCHAR(30)` | `NULL` | Nomor telepon resmi |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | Status aktif organisasi |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu dibuat |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu diperbarui |

### 3.2 `core_roles` & `core_permissions` & `core_role_permissions`
Matriks kontrol akses berbasis peran (RBAC).

* **`core_roles`:** `id (UUID PK)`, `code (VARCHAR(50) UNIQUE)`, `name (VARCHAR(100))`, `description (TEXT)`, `is_system (BOOLEAN)`, `created_at`, `updated_at`.
* **`core_permissions`:** `id (UUID PK)`, `code (VARCHAR(100) UNIQUE)` *(contoh: `pat.patient.read`, `cln.note.write`, `bil.invoice.void`)*, `module (VARCHAR(20))`, `description (TEXT)`.
* **`core_role_permissions`:** `role_id (UUID FK -> core_roles.id)`, `permission_id (UUID FK -> core_permissions.id)`, `PRIMARY KEY (role_id, permission_id)`.

### 3.3 `core_users`
Akun pengguna internal klinik.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | ID internal pengguna |
| `organization_id` | `UUID` | `NOT NULL FK -> core_organizations` | Organisasi induk |
| `role_id` | `UUID` | `NOT NULL FK -> core_roles` | Peran utama pengguna |
| `username` | `VARCHAR(60)` | `UNIQUE NOT NULL` | Username login |
| `email` | `VARCHAR(120)` | `UNIQUE NOT NULL` | Email pengguna |
| `password_hash` | `TEXT` | `NOT NULL` | Hash kata sandi (Argon2id/Bcrypt) |
| `full_name` | `VARCHAR(150)` | `NOT NULL` | Nama lengkap pengguna |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | Status aktif akun |
| `last_login_at` | `TIMESTAMPTZ` | `NULL` | Waktu login terakhir |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu dibuat |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu diperbarui |

### 3.4 `core_polyclinics`
Unit layanan poliklinik (Poli Kebidanan & Kandungan, Poli Anak, Poli Umum, dll.).

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | ID internal poliklinik |
| `organization_id` | `UUID` | `NOT NULL FK -> core_organizations` | Organisasi induk |
| `code` | `VARCHAR(20)` | `UNIQUE NOT NULL` | Kode poli internal (mis. `OBG`, `PED`, `GEN`) |
| `name` | `VARCHAR(100)` | `NOT NULL` | Nama poliklinik |
| `bpjs_poli_code` | `VARCHAR(10)` | `NULL` | Kode poli referensi BPJS (mis. `OBG`, `ANA`) |
| `satusehat_location_id` | `VARCHAR(64)` | `NULL` | Location ID pada SATUSEHAT |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | Status operasional poli |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu dibuat |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu diperbarui |

### 3.5 `core_practitioners`
Data tenaga medis dan tenaga kesehatan (Dokter Spesialis, Dokter Umum, Bidan, Perawat, Apoteker).

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | ID internal tenaga medis |
| `user_id` | `UUID` | `UNIQUE NULL FK -> core_users` | Tautan akun login (jika memiliki akses sistem) |
| `polyclinic_id` | `UUID` | `NULL FK -> core_polyclinics` | Poli utama penugasan |
| `full_name` | `VARCHAR(150)` | `NOT NULL` | Nama lengkap beserta gelar |
| `profession_type` | `VARCHAR(30)` | `NOT NULL` | `SPECIALIST`, `GP`, `MIDWIFE`, `NURSE`, `PHARMACIST` |
| `specialty_name` | `VARCHAR(100)` | `NULL` | Spesialisasi (mis. Obstetri & Ginekologi, Anak) |
| `nik` | `VARCHAR(16)` | `NULL` | NIK tenaga medis (terenkripsi/terlindung) |
| `str_number` | `VARCHAR(50)` | `NULL` | Nomor Surat Tanda Registrasi (STR) |
| `sip_number` | `VARCHAR(50)` | `NULL` | Nomor Surat Izin Praktik (SIP) |
| `bpjs_doctor_code` | `VARCHAR(20)` | `NULL` | Kode DPJP / Dokter BPJS (HFIS) |
| `satusehat_practitioner_id` | `VARCHAR(64)` | `NULL` | IHS Practitioner ID SATUSEHAT |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | Status aktif praktik |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu dibuat |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu diperbarui |

### 3.6 `core_service_tariffs`
Master tarif layanan medis, konsultasi, dan tindakan.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | ID internal tarif |
| `code` | `VARCHAR(30)` | `UNIQUE NOT NULL` | Kode layanan/tindakan internal |
| `name` | `VARCHAR(150)` | `NOT NULL` | Nama layanan/tindakan |
| `category` | `VARCHAR(30)` | `NOT NULL` | `REGISTRATION`, `CONSULTATION`, `PROCEDURE`, `LAB`, `OTHER` |
| `icd9cm_code` | `VARCHAR(20)` | `NULL` | Pemetaan kode standar ICD-9-CM |
| `base_price` | `NUMERIC(15,2)` | `NOT NULL DEFAULT 0` | Tarif dasar standar |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | Status aktif tarif |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu dibuat |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu diperbarui |

### 3.7 `core_audit_logs`
Jejak audit *append-only* (`ADR-005`). Tidak memiliki kolom `updated_at`.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | ID log audit |
| `actor_user_id` | `UUID` | `NULL` | ID pengguna pelaku aksi (`NULL` jika *system worker*) |
| `actor_role` | `VARCHAR(50)` | `NULL` | Kode peran saat aksi dilakukan |
| `module` | `VARCHAR(20)` | `NOT NULL` | Kode domain (`PAT`, `CLN`, `PHA`, `BIL`, dll.) |
| `action` | `VARCHAR(20)` | `NOT NULL` | `CREATE`, `READ`, `UPDATE`, `VOID`, `EXPORT`, `LOGIN` |
| `resource_type` | `VARCHAR(60)` | `NOT NULL` | Nama tabel/entitas target |
| `resource_id` | `UUID` | `NULL` | ID record target |
| `ip_address` | `INET` | `NULL` | Alamat IP klien |
| `user_agent` | `TEXT` | `NULL` | Informasi browser/klien |
| `before_data` | `JSONB` | `NULL` | Snapshot nilai sebelum perubahan |
| `after_data` | `JSONB` | `NULL` | Snapshot nilai sesudah perubahan |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu kejadian (UTC) |

---

## 4. Domain 2: `PAT` — Patient Master & Identity

### 4.1 `pat_patients`
Master pasien tunggal (*Single Patient Identity*, `ADR-004`).

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | ID internal pasien |
| `mr_number` | `VARCHAR(20)` | `UNIQUE NOT NULL` | Nomor Rekam Medis unik (`RM-XXXXXX`) |
| `full_name` | `VARCHAR(150)` | `NOT NULL` | Nama lengkap sesuai identitas resmi |
| `birth_place` | `VARCHAR(100)` | `NULL` | Tempat lahir |
| `birth_date` | `DATE` | `NOT NULL` | Tanggal lahir |
| `gender` | `VARCHAR(10)` | `NOT NULL` | `MALE`, `FEMALE`, `OTHER`, `UNKNOWN` |
| `blood_type` | `VARCHAR(5)` | `NULL` | `A`, `B`, `AB`, `O`, `UNKNOWN` |
| `rhesus` | `VARCHAR(10)` | `NULL` | `POSITIVE`, `NEGATIVE`, `UNKNOWN` |
| `marital_status` | `VARCHAR(20)` | `NULL` | Status pernikahan |
| `phone_number` | `VARCHAR(30)` | `NULL` | Nomor telepon/WhatsApp aktif |
| `email` | `VARCHAR(120)` | `NULL` | Alamat email pasien |
| `address_line` | `TEXT` | `NULL` | Alamat jalan/RT/RW |
| `village_code` | `VARCHAR(15)` | `NULL` | Kode kelurahan/desa (Kemendagri) |
| `district_code` | `VARCHAR(10)` | `NULL` | Kode kecamatan (Kemendagri) |
| `city_code` | `VARCHAR(10)` | `NULL` | Kode kabupaten/kota (Kemendagri) |
| `province_code` | `VARCHAR(5)` | `NULL` | Kode provinsi (Kemendagri) |
| `emergency_contact_name` | `VARCHAR(150)` | `NULL` | Nama kontak darurat / penanggung jawab |
| `emergency_contact_phone` | `VARCHAR(30)` | `NULL` | Telepon kontak darurat |
| `allergy_notes` | `TEXT` | `NULL` | Ringkasan alergi obat/makanan yang diketahui |
| `is_dummy` | `BOOLEAN` | `NOT NULL DEFAULT FALSE` | Penanda data sintetik pengembangan (`ADR-008`) |
| `is_active` | `BOOLEAN` | `NOT NULL DEFAULT TRUE` | Status aktif pasien |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu dibuat |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu diperbarui |
| `created_by` | `UUID` | `NULL FK -> core_users` | Petugas pembuat |
| `updated_by` | `UUID` | `NULL FK -> core_users` | Petugas pembaru terakhir |

**Indeks Penting (`pat_patients`):**
* `UNIQUE INDEX idx_pat_patients_mr_number ON pat_patients(mr_number)`
* `INDEX idx_pat_patients_name_dob ON pat_patients(full_name, birth_date)`
* `INDEX idx_pat_patients_phone ON pat_patients(phone_number)`

### 4.2 `pat_patient_identities`
Menyimpan nomor identitas resmi dan eksternal milik pasien (NIK, Kartu BPJS, ID IHS SATUSEHAT, Asuransi).

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | ID identitas |
| `patient_id` | `UUID` | `NOT NULL FK -> pat_patients` | Pemilik identitas |
| `identity_type` | `VARCHAR(30)` | `NOT NULL` | `NIK`, `BPJS_CARD`, `SATUSEHAT_IHS`, `PASSPORT`, `INSURANCE` |
| `identity_number` | `VARCHAR(64)` | `NOT NULL` | Nomor identitas |
| `issuer_name` | `VARCHAR(100)` | `NULL` | Penerbit (mis. Dukcapil, BPJS Kesehatan, Kemenkes) |
| `is_verified` | `BOOLEAN` | `NOT NULL DEFAULT FALSE` | Status verifikasi terhadap sumber resmi |
| `verified_at` | `TIMESTAMPTZ` | `NULL` | Waktu verifikasi terakhir |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu dibuat |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu diperbarui |

**Indeks Penting (`pat_patient_identities`):**
* `UNIQUE INDEX idx_pat_identity_unique ON pat_patient_identities(identity_type, identity_number)`

---

## 5. Domain 3: `REG` — Registration, Appointment & Queue

### 5.1 `reg_appointments`
Penjadwalan janji temu pasien sebelum kedatangan maupun reservasi kontrol.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | ID janji temu |
| `booking_code` | `VARCHAR(25)` | `UNIQUE NOT NULL` | Kode booking janji temu |
| `patient_id` | `UUID` | `NOT NULL FK -> pat_patients` | Pasien |
| `polyclinic_id` | `UUID` | `NOT NULL FK -> core_polyclinics` | Poli tujuan |
| `practitioner_id` | `UUID` | `NOT NULL FK -> core_practitioners` | Dokter tujuan |
| `appointment_date` | `DATE` | `NOT NULL` | Tanggal rencana kunjungan |
| `time_slot_start` | `TIME` | `NOT NULL` | Jam mulai slot praktik |
| `time_slot_end` | `TIME` | `NULL` | Jam selesai slot praktik |
| `source_channel` | `VARCHAR(30)` | `NOT NULL` | `WALK_IN`, `FRONT_DESK`, `MOBILE_JKN`, `WHATSAPP` |
| `status` | `VARCHAR(20)` | `NOT NULL` | `BOOKED`, `CHECKED_IN`, `CANCELLED`, `NO_SHOW` |
| `notes` | `TEXT` | `NULL` | Catatan janji temu |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu dibuat |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu diperbarui |

### 5.2 `reg_registrations`
Pendaftaran kunjungan pasien (*Visit / Episode of Care*). Dirancang mendukung Rawat Jalan (`OUTPATIENT`) saat ini dan siap diperluas ke Rawat Inap (`INPATIENT`) di masa depan.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | ID kunjungan/registrasi |
| `registration_number` | `VARCHAR(25)` | `UNIQUE NOT NULL` | Nomor registrasi (`REG-YYYYMMDD-XXXX`) |
| `patient_id` | `UUID` | `NOT NULL FK -> pat_patients` | Pasien terdaftar |
| `appointment_id` | `UUID` | `NULL FK -> reg_appointments` | Referensi janji temu (jika dari booking) |
| `polyclinic_id` | `UUID` | `NOT NULL FK -> core_polyclinics` | Poli layanan |
| `practitioner_id` | `UUID` | `NOT NULL FK -> core_practitioners` | Dokter penanggung jawab (DPJP) |
| `care_type` | `VARCHAR(20)` | `NOT NULL DEFAULT 'OUTPATIENT'` | `OUTPATIENT` *(siap untuk `INPATIENT` di Fase 6)* |
| `visit_type` | `VARCHAR(20)` | `NOT NULL` | `NEW_PATIENT`, `RETURNING_PATIENT`, `REFERRAL` |
| `payer_type` | `VARCHAR(20)` | `NOT NULL` | `SELF_PAY`, `BPJS`, `INSURANCE` |
| `insurance_number` | `VARCHAR(50)` | `NULL` | Nomor kartu BPJS / polis asuransi |
| `referral_number` | `VARCHAR(50)` | `NULL` | Nomor rujukan FKTP / internal |
| `registration_date` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu pendaftaran |
| `status` | `VARCHAR(25)` | `NOT NULL` | `REGISTERED`, `WAITING_TRIAGE`, `IN_CONSULTATION`, `PHARMACY`, `BILLING`, `COMPLETED`, `CANCELLED` |
| `cancel_reason` | `TEXT` | `NULL` | Alasan pembatalan (wajib jika `CANCELLED`) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu dibuat |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu diperbarui |
| `created_by` | `UUID` | `NULL FK -> core_users` | Petugas pendaftaran |

### 5.3 `reg_queues`
Manajemen antrean loket dan poliklinik harian.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | ID antrean |
| `registration_id` | `UUID` | `UNIQUE NOT NULL FK -> reg_registrations` | Kunjungan terkait |
| `polyclinic_id` | `UUID` | `NOT NULL FK -> core_polyclinics` | Poli antrean |
| `queue_date` | `DATE` | `NOT NULL` | Tanggal antrean |
| `queue_prefix` | `VARCHAR(10)` | `NOT NULL` | Awalan kode poli (mis. `OBG`, `ANA`) |
| `queue_number` | `INTEGER` | `NOT NULL` | Nomor urut antrean harian per poli |
| `display_number` | `VARCHAR(20)` | `NOT NULL` | Nomor tampil (mis. `OBG-001`) |
| `status` | `VARCHAR(20)` | `NOT NULL` | `WAITING`, `CALLED`, `IN_SERVICE`, `DONE`, `SKIPPED` |
| `called_at` | `TIMESTAMPTZ` | `NULL` | Waktu dipanggil ke poli |
| `served_at` | `TIMESTAMPTZ` | `NULL` | Waktu mulai dilayani |
| `finished_at` | `TIMESTAMPTZ` | `NULL` | Waktu selesai layanan poli |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu dibuat |

**Indeks Penting (`reg_queues`):**
* `UNIQUE INDEX idx_reg_queue_daily ON reg_queues(polyclinic_id, queue_date, queue_number)`

---

## 6. Domain 4: `CLN` — Clinical Services & EMR

### 6.1 `cln_encounters`
Catatan inti rekam medis per kunjungan (`Encounter` FHIR).

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | ID encounter klinis |
| `registration_id` | `UUID` | `UNIQUE NOT NULL FK -> reg_registrations` | Kunjungan terkait |
| `patient_id` | `UUID` | `NOT NULL FK -> pat_patients` | Pasien |
| `practitioner_id` | `UUID` | `NOT NULL FK -> core_practitioners` | Dokter pemeriksa |
| `polyclinic_id` | `UUID` | `NOT NULL FK -> core_polyclinics` | Poli pemeriksaan |
| `started_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu mulai pemeriksaan |
| `ended_at` | `TIMESTAMPTZ` | `NULL` | Waktu selesai pemeriksaan |
| `discharge_disposition` | `VARCHAR(30)` | `NULL` | `HOME`, `OUTPATIENT_FOLLOWUP`, `EXTERNAL_REFERRAL`, `INPATIENT_ADMISSION` |
| `referral_destination` | `VARCHAR(150)` | `NULL` | Tujuan rujukan eksternal (jika dirujuk) |
| `is_finalized` | `BOOLEAN` | `NOT NULL DEFAULT FALSE` | Kunci finalisasi rekam medis dokter |
| `finalized_at` | `TIMESTAMPTZ` | `NULL` | Waktu finalisasi rekam medis |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu dibuat |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu diperbarui |

### 6.2 `cln_vital_signs`
Pengukuran tanda-tanda vital (TTV) dan antropometri oleh perawat/bidan.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | ID pengukuran TTV |
| `encounter_id` | `UUID` | `NOT NULL FK -> cln_encounters` | Encounter klinis |
| `recorded_by` | `UUID` | `NOT NULL FK -> core_practitioners` | Perawat/Bidan pencatat |
| `systolic_bp` | `INTEGER` | `NULL` | Tekanan darah sistolik (mmHg) |
| `diastolic_bp` | `INTEGER` | `NULL` | Tekanan darah diastolik (mmHg) |
| `heart_rate` | `INTEGER` | `NULL` | Denyut nadi (bpm) |
| `respiratory_rate` | `INTEGER` | `NULL` | Frekuensi napas (x/menit) |
| `temperature_c` | `NUMERIC(4,1)` | `NULL` | Suhu tubuh (°C) |
| `oxygen_saturation` | `INTEGER` | `NULL` | Saturasi oksigen SpO2 (%) |
| `weight_kg` | `NUMERIC(5,2)` | `NULL` | Berat badan (kg) — penting untuk Poli Anak & Obgyn |
| `height_cm` | `NUMERIC(5,1)` | `NULL` | Tinggi/panjang badan (cm) |
| `head_circumference_cm` | `NUMERIC(4,1)` | `NULL` | Lingkar kepala (cm) — khusus pediatri |
| `recorded_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu pencatatan TTV |

### 6.3 `cln_clinical_notes`
Dokumentasi SOAP dokter dan data klinis terstruktur khusus spesialis (Kebidanan & Kandungan, Anak, Umum).

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | ID catatan klinis |
| `encounter_id` | `UUID` | `NOT NULL FK -> cln_encounters` | Encounter klinis |
| `author_id` | `UUID` | `NOT NULL FK -> core_practitioners` | Tenaga medis penulis |
| `note_type` | `VARCHAR(30)` | `NOT NULL` | `NURSING_TRIAGE`, `DOCTOR_SOAP`, `OBGYN_ASSESSMENT`, `PEDIATRIC_ASSESSMENT`, `ADDENDUM` |
| `chief_complaint` | `TEXT` | `NULL` | Keluhan utama |
| `subjective` | `TEXT` | `NULL` | Anamnesis / Subjective (S) |
| `objective` | `TEXT` | `NULL` | Pemeriksaan fisik / Objective (O) |
| `assessment` | `TEXT` | `NULL` | Ringkasan asesmen klinis (A) |
| `plan` | `TEXT` | `NULL` | Rencana terapi, edukasi & tindak lanjut (P) |
| `specialty_data` | `JSONB` | `NULL` | Data terstruktur spesialis (mis. GPA, HPHT, HPL, usia kehamilan, grafik tumbuh kembang) |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu dibuat |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu diperbarui |

### 6.4 `cln_diagnoses`
Diagnosis medis berbasis ICD-10.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | ID diagnosis |
| `encounter_id` | `UUID` | `NOT NULL FK -> cln_encounters` | Encounter klinis |
| `icd10_code` | `VARCHAR(15)` | `NOT NULL` | Kode standar ICD-10 (mis. `O80`, `J06.9`) |
| `icd10_description` | `VARCHAR(255)` | `NOT NULL` | Deskripsi diagnosis |
| `diagnosis_type` | `VARCHAR(20)` | `NOT NULL` | `PRIMARY` (Utama), `SECONDARY` (Sekunder/Penyerta) |
| `clinical_status` | `VARCHAR(20)` | `NOT NULL DEFAULT 'ACTIVE'` | `ACTIVE`, `PROVISIONAL`, `RESOLVED` |
| `created_by` | `UUID` | `NOT NULL FK -> core_practitioners` | Dokter penegak diagnosis |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu dibuat |

### 6.5 `cln_procedures`
Tindakan medis yang dilakukan selama kunjungan (terhubung ke master tarif `BIL`).

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | ID tindakan |
| `encounter_id` | `UUID` | `NOT NULL FK -> cln_encounters` | Encounter klinis |
| `service_tariff_id` | `UUID` | `NOT NULL FK -> core_service_tariffs` | Referensi master layanan & tarif |
| `icd9cm_code` | `VARCHAR(20)` | `NULL` | Kode ICD-9-CM (mis. `88.78` USG Obstetri) |
| `procedure_name` | `VARCHAR(150)` | `NOT NULL` | Nama tindakan medis |
| `quantity` | `INTEGER` | `NOT NULL DEFAULT 1` | Jumlah tindakan |
| `performer_id` | `UUID` | `NOT NULL FK -> core_practitioners` | Pelaksana tindakan |
| `notes` | `TEXT` | `NULL` | Catatan hasil tindakan |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu dicatat |

---

## 7. Domain 5: `PHA` — Pharmacy & Inventory

### 7.1 `pha_items` & `pha_item_batches`
Master obat/alkes dan pelacakan batch/kedaluwarsa (FEFO).

* **`pha_items`:**
  * `id (UUID PK)`, `code (VARCHAR(30) UNIQUE)`, `name (VARCHAR(150))`, `generic_name (VARCHAR(150))`, `kfa_code (VARCHAR(30) NULL)` *(kode kamus farmasi SATUSEHAT)*, `dosage_form (VARCHAR(50))` *(Tablet, Sirup, Injeksi)*, `unit (VARCHAR(30))`, `selling_price (NUMERIC(15,2))`, `min_stock (INTEGER DEFAULT 10)`, `is_active (BOOLEAN)`, `created_at`, `updated_at`.
* **`pha_item_batches`:**
  * `id (UUID PK)`, `item_id (UUID FK -> pha_items)`, `batch_number (VARCHAR(50))`, `expiry_date (DATE NOT NULL)`, `quantity_available (INTEGER NOT NULL DEFAULT 0)`, `purchase_price (NUMERIC(15,2))`, `created_at`, `updated_at`.

### 7.2 `pha_prescriptions` & `pha_prescription_items`
Order e-resep dari dokter (`CLN`).

* **`pha_prescriptions`:**
  * `id (UUID PK)`, `prescription_number (VARCHAR(25) UNIQUE)` (`RX-YYYYMMDD-XXXX`), `encounter_id (UUID FK -> cln_encounters)`, `patient_id (UUID FK -> pat_patients)`, `prescriber_id (UUID FK -> core_practitioners)`, `status (VARCHAR(25))` (`ORDERED`, `VERIFIED`, `DISPENSED`, `CANCELLED`), `notes (TEXT)`, `created_at`, `updated_at`.
* **`pha_prescription_items`:**
  * `id (UUID PK)`, `prescription_id (UUID FK -> pha_prescriptions)`, `item_id (UUID FK -> pha_items)`, `is_compounded (BOOLEAN DEFAULT FALSE)` *(obat racikan)*, `compound_group (VARCHAR(20) NULL)`, `quantity (NUMERIC(10,2) NOT NULL)`, `dosage_instruction (VARCHAR(150) NOT NULL)` *(signa, mis. `3 x 1 tablet sesudah makan`)*, `duration_days (INTEGER NULL)`, `notes (TEXT)`.

### 7.3 `pha_dispensings` & `pha_stock_movements`
Penyerahan obat ke pasien dan kartu stok mutasi.

* **`pha_dispensings`:**
  * `id (UUID PK)`, `prescription_id (UUID UNIQUE FK -> pha_prescriptions)`, `dispensed_by (UUID FK -> core_practitioners)`, `verified_by (UUID NULL FK -> core_practitioners)`, `dispensed_at (TIMESTAMPTZ NOT NULL DEFAULT NOW())`, `counseling_notes (TEXT NULL)`.
* **`pha_stock_movements`:**
  * `id (UUID PK)`, `item_id (UUID FK -> pha_items)`, `batch_id (UUID FK -> pha_item_batches)`, `movement_type (VARCHAR(20))` (`IN_PURCHASE`, `OUT_DISPENSE`, `ADJUSTMENT`, `EXPIRED_WRITE_OFF`), `quantity_change (INTEGER NOT NULL)`, `reference_type (VARCHAR(30))`, `reference_id (UUID)`, `created_by (UUID FK -> core_users)`, `created_at (TIMESTAMPTZ)`.

---

## 8. Domain 6: `BIL` — Billing, Invoice & Payment

### 8.1 `bil_invoices` & `bil_invoice_items`
Tagihan terintegrasi dari registrasi, tindakan klinis (`CLN`), dan resep obat (`PHA`).

* **`bil_invoices`:**
  * `id (UUID PK)`, `invoice_number (VARCHAR(25) UNIQUE)` (`INV-YYYYMMDD-XXXX`), `registration_id (UUID FK -> reg_registrations)`, `patient_id (UUID FK -> pat_patients)`, `payer_type (VARCHAR(20))` (`SELF_PAY`, `BPJS`, `INSURANCE`), `subtotal_amount (NUMERIC(15,2))`, `discount_amount (NUMERIC(15,2) DEFAULT 0)`, `total_amount (NUMERIC(15,2))`, `paid_amount (NUMERIC(15,2) DEFAULT 0)`, `status (VARCHAR(20))` (`DRAFT`, `ISSUED`, `PARTIALLY_PAID`, `PAID`, `VOID`), `void_reason (TEXT NULL)`, `created_by (UUID FK -> core_users)`, `created_at`, `updated_at`.
* **`bil_invoice_items`:**
  * `id (UUID PK)`, `invoice_id (UUID FK -> bil_invoices)`, `source_module (VARCHAR(15))` (`REG`, `CLN`, `PHA`), `source_id (UUID NOT NULL)`, `description (VARCHAR(200) NOT NULL)`, `quantity (NUMERIC(10,2) NOT NULL)`, `unit_price (NUMERIC(15,2) NOT NULL)`, `total_price (NUMERIC(15,2) NOT NULL)`, `created_at`.

### 8.2 `bil_payments`
Pencatatan transaksi pelunasan di kasir.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | ID transaksi pembayaran |
| `invoice_id` | `UUID` | `NOT NULL FK -> bil_invoices` | Tagihan terkait |
| `payment_method` | `VARCHAR(25)` | `NOT NULL` | `CASH`, `DEBIT_CARD`, `CREDIT_CARD`, `QRIS`, `TRANSFER`, `BPJS_CLAIM` |
| `amount` | `NUMERIC(15,2)` | `NOT NULL` | Nominal pembayaran |
| `reference_number` | `VARCHAR(80)` | `NULL` | Nomor referensi EDC / QRIS / Klaim |
| `paid_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu pembayaran diterima |
| `cashier_id` | `UUID` | `NOT NULL FK -> core_users` | Petugas kasir penerima |
| `notes` | `TEXT` | `NULL` | Catatan pembayaran |

---

## 9. Domain 7 & 8: `INT-BPJS` & `INT-SS` — Interoperability & Outbox

### 9.1 `int_bpjs_seps`
Penyimpanan Surat Eligibilitas Peserta (SEP) BPJS yang terikat ke kunjungan (`REG`).

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | ID internal SEP |
| `registration_id` | `UUID` | `UNIQUE NOT NULL FK -> reg_registrations` | Kunjungan terkait |
| `sep_number` | `VARCHAR(30)` | `UNIQUE NOT NULL` | Nomor SEP resmi dari VClaim BPJS |
| `bpjs_card_number` | `VARCHAR(20)` | `NOT NULL` | Nomor kartu peserta BPJS |
| `sep_date` | `DATE` | `NOT NULL` | Tanggal penerbitan SEP |
| `referral_number` | `VARCHAR(30)` | `NULL` | Nomor rujukan asal |
| `initial_icd10` | `VARCHAR(15)` | `NOT NULL` | Diagnosa awal pada SEP |
| `raw_response` | `JSONB` | `NULL` | Respons mentah VClaim (tersanitasi) |
| `status` | `VARCHAR(20)` | `NOT NULL DEFAULT 'ACTIVE'` | `ACTIVE`, `CANCELLED` |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu dibuat |
| `updated_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu diperbarui |

### 9.2 `int_ss_mappings`
Pemetaan sumber daya internal klinik ke ID sumber daya **HL7 FHIR R4 SATUSEHAT**.

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | ID pemetaan |
| `local_resource_type` | `VARCHAR(40)` | `NOT NULL` | `PATIENT`, `ENCOUNTER`, `CONDITION`, `OBSERVATION`, `PROCEDURE`, `MEDICATION_REQUEST`, `MEDICATION_DISPENSE` |
| `local_resource_id` | `UUID` | `NOT NULL` | ID record lokal |
| `fhir_resource_type` | `VARCHAR(40)` | `NOT NULL` | Nama resource FHIR R4 |
| `satusehat_resource_id` | `VARCHAR(64)` | `NOT NULL` | UUID resource dari respons SATUSEHAT |
| `synced_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu sinkronisasi berhasil |

**Indeks Penting (`int_ss_mappings`):**
* `UNIQUE INDEX idx_ss_mapping_local ON int_ss_mappings(local_resource_type, local_resource_id)`

### 9.3 `int_outbox_events`
Tabel antrean pengiriman asinkron ke **BPJS Antrean FKRTL** dan **SATUSEHAT** (`ADR-003`).

| Kolom | Tipe Data | Constraint | Keterangan |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | `PRIMARY KEY` | ID event outbox |
| `target_system` | `VARCHAR(20)` | `NOT NULL` | `BPJS_ANTREAN`, `BPJS_VCLAIM`, `SATUSEHAT` |
| `event_type` | `VARCHAR(50)` | `NOT NULL` | Contoh: `SYNC_ENCOUNTER`, `UPDATE_TASK_ID_4`, `SYNC_CONDITION` |
| `aggregate_type` | `VARCHAR(40)` | `NOT NULL` | Entitas asal (`REGISTRATION`, `ENCOUNTER`, `DISPENSING`) |
| `aggregate_id` | `UUID` | `NOT NULL` | ID entitas asal |
| `payload` | `JSONB` | `NOT NULL` | Muatan data siap kirim |
| `status` | `VARCHAR(20)` | `NOT NULL DEFAULT 'PENDING'` | `PENDING`, `PROCESSING`, `SUCCEEDED`, `FAILED_RETRYABLE`, `DEAD_LETTER` |
| `retry_count` | `INTEGER` | `NOT NULL DEFAULT 0` | Jumlah percobaan ulang |
| `next_retry_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Jadwal percobaan berikutnya |
| `last_error` | `TEXT` | `NULL` | Pesan galat terakhir dari server eksternal |
| `created_at` | `TIMESTAMPTZ` | `NOT NULL DEFAULT NOW()` | Waktu masuk antrean |
| `processed_at` | `TIMESTAMPTZ` | `NULL` | Waktu sukses terkirim |

**Indeks Penting (`int_outbox_events`):**
* `INDEX idx_outbox_poll ON int_outbox_events(status, next_retry_at)`

---

## 10. Domain 9: `BI` — Analytical Views Strategy

Sesuai `ADR-002`, modul `BI` tidak menyimpan transaksi operasional terpisah, melainkan memanfaatkan **PostgreSQL Views / Materialized Views** yang diperbarui secara berkala agar laporan manajemen tidak membebani transaksi klinik:

1. `bi_mv_daily_visits`: Agregasi jumlah kunjungan harian per poliklinik, dokter, jenis pasien (baru/lama), dan jenis penjamin (Umum/BPJS/Asuransi).
2. `bi_mv_daily_revenue`: Agregasi pendapatan kotor, diskon, pendapatan bersih, dan metode pembayaran per hari serta per poli.
3. `bi_mv_top_diagnoses`: Statistik 10 besar diagnosis ICD-10 per bulan dan per poliklinik.
4. `bi_mv_pharmacy_stock_alerts`: Daftar obat dengan stok di bawah `min_stock` atau mendekati tanggal kedaluwarsa (`<= 90 hari`).