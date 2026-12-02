# Module Specification: `04-CLN` — Clinical Services & Electronic Medical Record (EMR)

> **Document Status:** Approved Draft (Phase 1 — Module Specification)
> **Module Code:** `CLN`
> **Repository:** `sim-klinik-fkrtl`
> **Reference Documents:** `docs/blueprint.md`, `docs/architecture.md`, `docs/architecture-decisions.md`, `docs/database-schema.md`, `docs/technology-stack.md`, `docs/specs/01-core.md`, `docs/specs/02-pat.md`, `docs/specs/03-reg.md`
> **Last Updated:** December 2026

## 1. Business Requirements

Modul **`CLN`** mengelola rekam medis elektronik (*Electronic Medical Record* / EMR) dan pelayanan klinis rawat jalan maupun layanan spesialis (**Poli Kebidanan & Kandungan**, **Poli Anak**, **Poli Umum**) pada **SIM Klinik Utama FKRTL**.

### 1.1 Tujuan Bisnis
* Menyediakan pencatatan klinis terstruktur per kunjungan (`Encounter`) yang mencakup tanda-tanda vital (TTV), antropometri, catatan SOAP dokter, asesmen khusus spesialis, diagnosis berbasis **ICD-10**, dan tindakan medis berbasis tarif/ICD-9-CM.
* Menjaga riwayat klinis pasien tetap tersusun rapi lintas kunjungan untuk mendukung kesinambungan layanan (*continuity of care*) dan rujukan.
* Menyediakan data klinis tervalidasi sebagai sumber pemicu peresepan obat (`PHA`), penagihan tindakan (`BIL`), serta sinkronisasi standar medis ke BPJS dan SATUSEHAT (`INT-BPJS`, `INT-SS`).

### 1.2 Aturan Bisnis Utama
1. **Satu Encounter per Registrasi:** Setiap registrasi aktif (`reg_registrations`) memiliki satu *encounter* klinis (`cln_encounters`) yang merujuk ke `patient_id`, `practitioner_id`, dan `polyclinic_id`.
2. **Pemisahan Peran Triase & Dokter:** Perawat/Bidan mencatat TTV/antropometri (`cln_vital_signs`) dan asesmen awal (`NURSING_TRIAGE`), sedangkan Dokter mengisi SOAP/asesmen spesialis (`DOCTOR_SOAP`, `OBGYN_ASSESSMENT`, `PEDIATRIC_ASSESSMENT`), diagnosis ICD-10, dan tindakan.
3. **Diagnosis Utama Wajib Sebelum Finalisasi:** Sebuah *encounter* klinis wajib memiliki minimal satu diagnosis dengan `diagnosis_type = 'PRIMARY'` sebelum dapat ditandai selesai/difinalisasi (`is_finalized = true`).
4. **Finalisasi & Addendum (`ADR-005`):** Catatan klinis yang sudah difinalisasi (`is_finalized = true`) tidak boleh diubah secara diam-diam; koreksi atau tambahan informasi setelah finalisasi dilakukan melalui catatan tipe `ADDENDUM` yang terhubung ke *encounter* yang sama dan tercatat di `core_audit_logs`.
5. **Dukungan Spesialis Obgyn & Anak:** Modul menyediakan struktur `specialty_data` (`JSONB`) dan metrik antropometri (seperti berat badan, tinggi/panjang badan, lingkar kepala) untuk mendukung kebutuhan Kebidanan & Kandungan serta Anak.

## 2. Workflow Specification

### 2.1 Alur Triase & Pemeriksaan Awal (Perawat / Bidan)
1. Perawat/Bidan memilih pasien dari antrean poliklinik (`REG`) yang sedang dilayani.
2. Sistem membuka *encounter* klinis untuk kunjungan tersebut dan menampilkan riwayat medis singkat pasien beserta peringatan alergi (`PAT`).
3. Perawat/Bidan menginput tanda-tanda vital (`systolic_bp`, `diastolic_bp`, `heart_rate`, `respiratory_rate`, `temperature_c`, `oxygen_saturation`, `weight_kg`, `height_cm`, `head_circumference_cm`) dan asesmen awal keperawatan/kebidanan.
4. Data tersimpan ke `cln_vital_signs` dan `cln_clinical_notes` (`note_type = 'NURSING_TRIAGE'`), lalu tercatat di `core_audit_logs`.

### 2.2 Alur Pemeriksaan Dokter, Diagnosis, Tindakan & Finalisasi
1. Dokter membuka *encounter* pasien dan meninjau riwayat kunjungan sebelumnya serta hasil triase/TTV.
2. Dokter mengisi catatan klinis (`subjective`, `objective`, `assessment`, `plan`) serta `specialty_data` sesuai poliklinik (misalnya data obstetri/ginekologi atau tumbuh kembang anak).
3. Dokter menambahkan diagnosis (`cln_diagnoses`) dengan kode dan deskripsi **ICD-10**, serta tindakan medis (`cln_procedures`) yang merujuk ke `core_service_tariffs` (dan kode ICD-9-CM bila relevan).
4. Jika dokter menerbitkan resep obat, sistem meneruskan *order* resep ke modul `PHA` (`pha_prescriptions`).
5. Saat dokter menekan **Finalisasi Pemeriksaan**, sistem memvalidasi keberadaan diagnosis `PRIMARY`, menetapkan `is_finalized = true`, `finalized_at`, `ended_at`, serta `discharge_disposition` (`HOME`, `OUTPATIENT_FOLLOWUP`, `EXTERNAL_REFERRAL`, `INPATIENT_ADMISSION`), memperbarui status registrasi, dan memicu event untuk `BIL` serta *outbox* integrasi.

## 3. UI Specification

Antarmuka modul `CLN` berada di area `/poli` menggunakan **Next.js + Tailwind CSS + shadcn/ui**:

1. **Workspace Pemeriksaan Klinis (`/poli/encounters/:id`):**
   * *Header* pasien tetap (*sticky*) menampilkan: Nama, **No. RM**, Usia/Jenis Kelamin, Penjamin, dan *badge* merah/kuning untuk **Alergi** serta **Diagnosis Utama**.
   * Panel riwayat kunjungan sebelumnya (*Past Encounters Drawer/Tab*) agar dokter dapat melihat rekam medis terdahulu secara ringkas.
   * Tab/Bagian kerja terstruktur:
     * **TTV & Asesmen Awal:** input tekanan darah, nadi, napas, suhu, SpO2, BB, TB, lingkar kepala, dan catatan triase.
     * **SOAP & Spesialis:** input S, O, A, P, serta blok khusus bila berada di Poli Kebidanan & Kandungan atau Poli Anak.
     * **Diagnosis (ICD-10):** pencarian & penambahan diagnosis utama/sekunder.
     * **Tindakan Medis:** pemilihan tindakan dari master tarif klinik (`core_service_tariffs`), jumlah, dan catatan tindakan.
     * **E-Resep & Tindak Lanjut:** tautan pembuatan resep (`PHA`), pilihan disposisi pulang/kontrol/rujukan, dan tombol **Finalisasi Kunjungan** / **Tambah Addendum**.

## 4. Database Specification

Modul ini menggunakan lima tabel utama pada `docs/database-schema.md` (PostgreSQL 16+):

* **`cln_encounters`:** `id (UUID PK)`, `registration_id (UUID UNIQUE FK -> reg_registrations.id)`, `patient_id (UUID FK -> pat_patients.id)`, `practitioner_id (UUID FK -> core_practitioners.id)`, `polyclinic_id (UUID FK -> core_polyclinics.id)`, `started_at`, `ended_at`, `discharge_disposition (VARCHAR(30))`, `referral_destination (VARCHAR(150))`, `is_finalized (BOOLEAN DEFAULT FALSE)`, `finalized_at`, `created_at`, `updated_at`.
* **`cln_vital_signs`:** `id (UUID PK)`, `encounter_id (UUID FK -> cln_encounters.id)`, `recorded_by (UUID FK -> core_practitioners.id)`, `systolic_bp`, `diastolic_bp`, `heart_rate`, `respiratory_rate`, `temperature_c (NUMERIC(4,1))`, `oxygen_saturation`, `weight_kg (NUMERIC(5,2))`, `height_cm (NUMERIC(5,1))`, `head_circumference_cm (NUMERIC(4,1))`, `recorded_at`.
* **`cln_clinical_notes`:** `id (UUID PK)`, `encounter_id (UUID FK -> cln_encounters.id)`, `author_id (UUID FK -> core_practitioners.id)`, `note_type (VARCHAR(30))`, `chief_complaint (TEXT)`, `subjective (TEXT)`, `objective (TEXT)`, `assessment (TEXT)`, `plan (TEXT)`, `specialty_data (JSONB)`, `created_at`, `updated_at`.
* **`cln_diagnoses`:** `id (UUID PK)`, `encounter_id (UUID FK -> cln_encounters.id)`, `icd10_code (VARCHAR(15))`, `icd10_description (VARCHAR(255))`, `diagnosis_type (VARCHAR(20))`, `clinical_status (VARCHAR(20))`, `created_by (UUID FK -> core_practitioners.id)`, `created_at`.
* **`cln_procedures`:** `id (UUID PK)`, `encounter_id (UUID FK -> cln_encounters.id)`, `service_tariff_id (UUID FK -> core_service_tariffs.id)`, `icd9cm_code (VARCHAR(20))`, `procedure_name (VARCHAR(150))`, `quantity (INTEGER DEFAULT 1)`, `performer_id (UUID FK -> core_practitioners.id)`, `notes (TEXT)`, `created_at`.

## 5. API Specification

Seluruh *endpoint* berada di bawah prefix `/api/v1/cln`:

| Method | Endpoint | Izin Minimum (`Permission`) | Fungsi Utama |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/cln/encounters` | `cln.encounter.create` | Membuka/mengambil *encounter* klinis berdasarkan `registration_id` |
| `GET` | `/api/v1/cln/encounters/:id` | `cln.encounter.read` | Mengambil detail lengkap *encounter* (TTV, catatan klinis, diagnosis, tindakan) |
| `GET` | `/api/v1/cln/patients/:patientId/history` | `cln.history.read` | Mengambil riwayat *encounter* & diagnosis pasien sebelumnya |
| `POST` | `/api/v1/cln/encounters/:id/vital-signs` | `cln.vitals.write` | Mencatat pengukuran TTV & antropometri |
| `POST` | `/api/v1/cln/encounters/:id/notes` | `cln.note.write` | Menyimpan catatan klinis (SOAP / triase / spesialis / addendum) |
| `PATCH` | `/api/v1/cln/notes/:noteId` | `cln.note.update` | Memperbarui catatan yang belum difinalisasi |
| `POST` | `/api/v1/cln/encounters/:id/diagnoses` | `cln.diagnosis.write` | Menambahkan diagnosis ICD-10 pada *encounter* |
| `DELETE` | `/api/v1/cln/diagnoses/:diagnosisId` | `cln.diagnosis.delete` | Menghapus diagnosis pada *encounter* yang belum difinalisasi |
| `POST` | `/api/v1/cln/encounters/:id/procedures` | `cln.procedure.write` | Mencatat tindakan medis yang dilakukan |
| `POST` | `/api/v1/cln/encounters/:id/finalize` | `cln.encounter.finalize` | Memfinalisasi pemeriksaan klinis & disposisi pasien |

## 6. Security Specification

* **Pembatasan Akses Data Medis (RBAC):** Hanya peran klinis yang berwenang (`DOCTOR_SPECIALIST`, `DOCTOR_GP`, `NURSE_MIDWIFE`, `SUPER_ADMIN` sesuai izin spesifik) yang dapat membaca/menulis rekam medis (`CLN`). Peran kasir atau pendaftaran tidak memiliki akses ke isi catatan klinis pasien.
* **Audit Trail Pembacaan & Perubahan Medis (`ADR-005`):** Akses baca riwayat klinis/detail *encounter*, penyimpanan catatan, penambahan/penghapusan diagnosis/tindakan, serta finalisasi atau pembuatan *addendum* dicatat ke `core_audit_logs`.
* **Proteksi Finalisasi:** Backend menolak perubahan langsung pada catatan klinis utama setelah `is_finalized = true`; perubahan lanjutan wajib melalui alur `ADDENDUM`.

## 7. Testing Specification

1. **Unit Tests (`Vitest`):**
   * Validasi aturan minimal satu diagnosis `PRIMARY` sebelum finalisasi *encounter*.
   * Validasi penolakan edit langsung catatan setelah *encounter* difinalisasi dan kewajiban jalur `ADDENDUM`.

2. **Integration Tests (`Vitest` + `Supertest` + Test PostgreSQL):**
   * Membuka *encounter* dari registrasi aktif, mencatat TTV, mengisi SOAP + `specialty_data` (`JSONB`), menambahkan diagnosis ICD-10 dan tindakan tarif, lalu melakukan finalisasi (`200 OK`).
   * Mencoba finalisasi tanpa diagnosis `PRIMARY` (`400 Bad Request`).
   * Memverifikasi seluruh aktivitas tercatat di `core_audit_logs`.

3. **E2E Tests (`Playwright`):**
   * Alur perawat mencatat TTV $\rightarrow$ dokter mengisi SOAP, diagnosis ICD-10, dan tindakan $\rightarrow$ dokter memfinalisasi kunjungan $\rightarrow$ riwayat muncul pada kunjungan berikutnya.

## 8. Acceptance Criteria

Modul `04-CLN` dinyatakan selesai dan siap disetujui apabila seluruh kriteria berikut terpenuhi:

* [ ] *Encounter* klinis dapat dibuka dari registrasi aktif dan menampilkan riwayat medis serta informasi alergi pasien.
* [ ] Tanda-tanda vital, antropometri (termasuk BB/TB/lingkar kepala), catatan SOAP, dan data spesialis (`specialty_data`) dapat disimpan dan dibaca kembali dengan akurat.
* [ ] Diagnosis ICD-10 (utama & sekunder) dan tindakan medis (`core_service_tariffs`) dapat dicatat pada *encounter*.
* [ ] Finalisasi *encounter* mewajibkan diagnosis utama dan mengunci perubahan langsung, sementara koreksi lanjutan dilakukan melalui *addendum* berjejak audit.
* [ ] Seluruh *unit test* dan *integration test* modul `CLN` lulus menggunakan data *dummy*.