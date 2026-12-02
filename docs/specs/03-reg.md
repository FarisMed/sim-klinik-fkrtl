# Module Specification: `03-REG` — Registration, Appointment & Queue

> **Document Status:** Approved Draft (Phase 1 — Module Specification)
>
> **Module Code:** `REG`
>
> **Repository:** `sim-klinik-fkrtl`
>
> **Reference Documents:** `docs/blueprint.md`, `docs/architecture.md`, `docs/architecture-decisions.md`, `docs/database-schema.md`, `docs/technology-stack.md`, `docs/specs/01-core.md`, `docs/specs/02-pat.md`
>
> **Last Updated:** December 2026

## 1. Business Requirements

Modul **`REG`** mengelola alur kedatangan pasien, penjadwalan janji temu (*appointment*), pendaftaran kunjungan (*encounter registration*), serta manajemen nomor antrean harian per poliklinik (`Poli Kebidanan & Kandungan`, `Poli Anak`, `Poli Umum`, dll.) di **SIM Klinik Utama FKRTL**.

### 1.1 Tujuan Bisnis

* Menjadikan proses registrasi kunjungan pasien cepat, terstruktur, dan bebas antrean ganda.

* Menghubungkan identitas pasien tunggal (`PAT`) dengan unit layanan/poliklinik, dokter penanggung jawab (`CORE`), jenis kunjungan, dan skema penjamin (`SELF_PAY`, `BPJS`, `INSURANCE`).

* Menyediakan pengelolaan antrean harian per poliklinik yang jelas statusnya dari menunggu hingga selesai dilayani, sekaligus menyiapkan titik kait (*integration hooks*) untuk SEP/Antrean BPJS (`INT-BPJS`), rekam medis (`CLN`), dan penagihan (`BIL`).

### 1.2 Aturan Bisnis Utama

1. **Nomor Registrasi Unik Harian:** Setiap kunjungan baru mendapatkan `registration_number` berformat `REG-YYYYMMDD-XXXX` (`ADR-006`) yang dihasilkan secara atomik per hari.

2. **Nomor Antrean Unik per Poli per Hari:** Setiap kunjungan aktif mendapatkan nomor urut antrean harian (`queue_number`) yang unik berdasarkan kombinasi `(polyclinic_id, queue_date)` dengan tampilan `display_number` (misalnya `OBG-001`, `ANA-001`, `GEN-001`).

3. **Kunjungan Ganda Aktif pada Poli & Tanggal Sama:** Sistem memberikan peringatan/validasi bila pasien yang sama sudah memiliki registrasi aktif pada poliklinik dan tanggal yang sama agar tidak terjadi pendaftaran ganda tanpa sengaja.

4. **Pembatalan Wajib Alasan:** Registrasi yang dibatalkan (`status = CANCELLED`) wajib menyertakan `cancel_reason` dan mencatat perubahan tersebut ke `core_audit_logs`.

5. **Kesiapan Ekspansi Rawat Inap:** Kolom `care_type` default bernilai `OUTPATIENT` dan disiapkan agar dapat diperluas ke `INPATIENT` pada fase berikutnya tanpa mengubah identitas pasien (`PAT`).

## 2. Workflow Specification

### 2.1 Alur Pendaftaran Kunjungan & Penerbitan Antrean

1. Petugas loket memilih pasien dari modul `PAT` (atau membuat profil pasien baru terlebih dahulu).

2. Petugas memilih **Poliklinik tujuan**, **Dokter penanggung jawab**, **Jenis kunjungan** (`NEW_PATIENT`, `RETURNING_PATIENT`, `REFERRAL`), serta **Jenis penjamin** (`SELF_PAY`, `BPJS`, `INSURANCE`) beserta nomor kartu/rujukan bila ada.

3. Jika pasien datang dari janji temu (`reg_appointments`), petugas menautkan `appointment_id` dan status janji temu berubah menjadi `CHECKED_IN`.

4. Dalam satu transaksi basis data (`prisma.$transaction`), backend:

   * Membuat record `reg_registrations` dengan nomor `REG-YYYYMMDD-XXXX` dan status awal `REGISTERED` (atau `WAITING_TRIAGE`).

   * Membuat record `reg_queues` dengan nomor urut antrean harian poli dan status `WAITING`.

   * Menulis catatan ke `core_audit_logs` (`action = CREATE`, `module = REG`).

### 2.2 Alur Pengelolaan Antrean Poliklinik

1. Perawat/Bidan atau petugas poli melihat daftar antrean aktif pada polikliniknya untuk tanggal berjalan.

2. Petugas mengubah status antrean: `WAITING` $\rightarrow$ `CALLED` (dipanggil) $\rightarrow$ `IN_SERVICE` (sedang diperiksa/triase) $\rightarrow$ `DONE` (selesai) atau `SKIPPED` (terlewat).

3. Setiap perubahan status memperbarui *timestamp* terkait (`called_at`, `served_at`, `finished_at`) serta menyelaraskan status registrasi (`IN_CONSULTATION`, `PHARMACY`, `BILLING`, `COMPLETED`).

### 2.3 Alur Pembatalan Registrasi

1. Petugas berwenang memilih registrasi yang belum selesai dan memicu aksi *Batalkan Registrasi*.

2. Sistem mewajibkan pengisian `cancel_reason`.

3. Backend mengubah status registrasi menjadi `CANCELLED`, memperbarui status antrean menjadi `SKIPPED`, dan mencatat peristiwa ke `core_audit_logs` (`action = VOID`).

## 3. UI Specification

Antarmuka modul `REG` berada di area `/admisi` dan `/antrean` menggunakan **Next.js + Tailwind CSS + shadcn/ui**:

1. **Halaman Admisi & Registrasi Kunjungan (`/admisi`):**

   * Panel pencarian cepat pasien (`No. RM`, `NIK`, `Nama`) dengan *badge* alergi dan tombol *+ Pasien Baru* (`PAT`).

   * Form pendaftaran kunjungan: pilih Poliklinik, Dokter, Jenis Kunjungan, Penjamin (`Umum / BPJS / Asuransi`), No. Kartu/Rujukan, dan tombol *Simpan & Cetak Nomor Antrean*.

   * Tabel daftar registrasi hari ini dengan filter poli, status, dan penjamin.

2. **Halaman Janji Temu / Appointment (`/admisi/appointments`):**

   * Form pembuatan jadwal janji temu (`tanggal`, `slot waktu`, `poli`, `dokter`, `sumber booking`) dan daftar janji temu dengan aksi *Check-in ke Registrasi* atau *Batalkan*.

3. **Monitor & Kontrol Antrean Poli (`/antrean`):**

   * Tampilan antrean per poliklinik yang menampilkan antrean aktif saat ini (*Sedang Dipanggil / Dilayani*), daftar antrean menunggu, tombol aksi (*Panggil*, *Mulai Layani*, *Lewati*, *Selesai*), serta *mode display* layar tunggu yang bersih dan mudah terbaca.

## 4. Database Specification

Modul ini menggunakan tiga tabel utama pada `docs/database-schema.md` (PostgreSQL 16+):

* **`reg_appointments`:** `id (UUID PK)`, `booking_code (VARCHAR(25) UNIQUE)`, `patient_id (UUID FK -> pat_patients.id)`, `polyclinic_id (UUID FK -> core_polyclinics.id)`, `practitioner_id (UUID FK -> core_practitioners.id)`, `appointment_date (DATE)`, `time_slot_start (TIME)`, `time_slot_end (TIME)`, `source_channel (VARCHAR(30))`, `status (VARCHAR(20))`, `notes (TEXT)`, `created_at`, `updated_at`.

* **`reg_registrations`:** `id (UUID PK)`, `registration_number (VARCHAR(25) UNIQUE)`, `patient_id (UUID FK -> pat_patients.id)`, `appointment_id (UUID NULL FK -> reg_appointments.id)`, `polyclinic_id (UUID FK -> core_polyclinics.id)`, `practitioner_id (UUID FK -> core_practitioners.id)`, `care_type (VARCHAR(20) DEFAULT 'OUTPATIENT')`, `visit_type (VARCHAR(20))`, `payer_type (VARCHAR(20))`, `insurance_number (VARCHAR(50))`, `referral_number (VARCHAR(50))`, `registration_date (TIMESTAMPTZ)`, `status (VARCHAR(25))`, `cancel_reason (TEXT)`, `created_at`, `updated_at`, `created_by (UUID)`.

* **`reg_queues`:** `id (UUID PK)`, `registration_id (UUID UNIQUE FK -> reg_registrations.id)`, `polyclinic_id (UUID FK -> core_polyclinics.id)`, `queue_date (DATE)`, `queue_prefix (VARCHAR(10))`, `queue_number (INTEGER)`, `display_number (VARCHAR(20))`, `status (VARCHAR(20))`, `called_at`, `served_at`, `finished_at`, `created_at`.

  * Indeks unik: `UNIQUE INDEX idx_reg_queue_daily ON reg_queues(polyclinic_id, queue_date, queue_number)`.

## 5. API Specification

Seluruh *endpoint* berada di bawah prefix `/api/v1/reg`:

| Method | Endpoint | Izin Minimum (`Permission`) | Fungsi Utama | 
| ----- | ----- | ----- | ----- | 
| `GET` | `/api/v1/reg/registrations` | `reg.registration.read` | Daftar registrasi kunjungan (filter `date`, `polyclinic_id`, `status`, `q`) | 
| `GET` | `/api/v1/reg/registrations/:id` | `reg.registration.read` | Detail registrasi kunjungan beserta info antrean | 
| `POST` | `/api/v1/reg/registrations` | `reg.registration.create` | Membuat registrasi kunjungan baru & menerbitkan nomor antrean | 
| `PATCH` | `/api/v1/reg/registrations/:id/status` | `reg.registration.update` | Memperbarui status kunjungan | 
| `POST` | `/api/v1/reg/registrations/:id/cancel` | `reg.registration.cancel` | Membatalkan registrasi dengan `cancel_reason` wajib | 
| `GET` | `/api/v1/reg/queues` | `reg.queue.read` | Mengambil daftar antrean harian per poliklinik (`date`, `polyclinic_id`) | 
| `PATCH` | `/api/v1/reg/queues/:id/status` | `reg.queue.manage` | Mengubah status antrean (`WAITING`, `CALLED`, `IN_SERVICE`, `DONE`, `SKIPPED`) | 
| `GET` | `/api/v1/reg/appointments` | `reg.appointment.read` | Daftar janji temu pasien | 
| `POST` | `/api/v1/reg/appointments` | `reg.appointment.create` | Membuat janji temu baru | 
| `PATCH` | `/api/v1/reg/appointments/:id` | `reg.appointment.update` | Mengubah jadwal, status, atau check-in janji temu | 

## 6. Security Specification

* **Kontrol Akses Berbasis Peran (RBAC):** Hanya peran berwenang (`ADMIN_FRONT_DESK`, `NURSE_MIDWIFE`, `DOCTOR_SPECIALIST`, `DOCTOR_GP`, `SUPER_ADMIN` sesuai izin spesifik) yang dapat membuat/mengubah registrasi dan antrean.

* **Validasi Referensi Lintas Modul:** Backend wajib memverifikasi bahwa `patient_id` ada dan aktif di `PAT`, serta `polyclinic_id` dan `practitioner_id` ada dan aktif di `CORE`.

* **Audit Trail Pembatalan & Perubahan Kritis:** Pembuatan registrasi, pembatalan registrasi (`VOID`), dan perubahan data penjamin dicatat ke `core_audit_logs` (`ADR-005`).

* **Perlindungan dari Race Condition Antrean:** Penerbitan `queue_number` harian per poliklinik menggunakan transaksi/penguncian atomik di PostgreSQL agar dua pendaftaran bersamaan tidak menghasilkan nomor antrean yang sama.

## 7. Testing Specification

1. **Unit Tests (`Vitest`):**

   * Pengujian generator nomor registrasi (`REG-YYYYMMDD-XXXX`) dan format nomor tampil antrean (`OBG-001`).

   * Pengujian aturan transisi status antrean dan validasi kewajiban `cancel_reason` saat pembatalan registrasi.

2. **Integration Tests (`Vitest` + `Supertest` + Test PostgreSQL):**

   * Membuat registrasi kunjungan baru (`201 Created`) dan memverifikasi record terbentuk di `reg_registrations`, `reg_queues`, dan `core_audit_logs`.

   * Pengujian pembuatan beberapa registrasi paralel pada poliklinik dan tanggal yang sama untuk memastikan `queue_number` berurutan tanpa duplikasi.

   * Pengujian pembatalan registrasi tanpa `cancel_reason` (`400 Bad Request`) dan dengan `cancel_reason` (`200 OK`).

3. **E2E Tests (`Playwright`):**

   * Alur pendaftaran pasien di `/admisi` $\rightarrow$ nomor antrean muncul di `/antrean` $\rightarrow$ petugas memanggil & menyelesaikan antrean $\rightarrow$ status terbarui.

## 8. Acceptance Criteria

Modul `03-REG` dinyatakan selesai dan siap disetujui apabila seluruh kriteria berikut terpenuhi:

* \[ \] Registrasi kunjungan baru dapat dibuat dengan nomor `REG-YYYYMMDD-XXXX` dan nomor antrean unik harian per poliklinik.

* \[ \] Janji temu (`reg_appointments`) dapat dibuat dan dilakukan *check-in* menjadi registrasi kunjungan aktif.

* \[ \] Status antrean (`WAITING`, `CALLED`, `IN_SERVICE`, `DONE`, `SKIPPED`) dapat diperbarui secara konsisten beserta *timestamp* layanannya.

* \[ \] Pembatalan registrasi mewajibkan alasan dan tercatat pada `core_audit_logs`.

* \[ \] Seluruh *unit test* dan *integration test* modul `REG` lulus menggunakan data *dummy*.