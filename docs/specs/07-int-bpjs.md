# Module Specification: `07-INT-BPJS` — BPJS Kesehatan Interoperability Adapter

> **Document Status:** Approved Draft (Phase 1 — Module Specification)
> **Module Code:** `INT-BPJS`
> **Repository:** `sim-klinik-fkrtl`
> **Reference Documents:** `docs/blueprint.md`, `docs/architecture.md`, `docs/architecture-decisions.md`, `docs/database-schema.md`, `docs/technology-stack.md`, `docs/specs/01-core.md`, `docs/specs/02-pat.md`, `docs/specs/03-reg.md`, `docs/specs/04-cln.md`
> **Last Updated:** December 2026

## 1. Business Requirements

Modul **`INT-BPJS`** berfungsi sebagai lapisan adaptor terisolasi (*Anti-Corruption Layer*, `ADR-007`) untuk mengintegrasikan **SIM Klinik Utama FKRTL** dengan layanan web **BPJS Kesehatan**, meliputi **VClaim** (cek kepesertaan, referensi, rujukan, SEP), **Antrean FKRTL** (jadwal dokter, kode booking, *task ID* antrean), dan **iCare** (riwayat pelayanan peserta untuk dukungan klinis).

### 1.1 Tujuan Bisnis
* Mempermudah petugas loket memverifikasi kepesertaan aktif BPJS, rujukan, dan menerbitkan/mengelola Surat Eligibilitas Peserta (SEP) yang terhubung langsung ke kunjungan pasien (`REG`).
* Menyelaraskan antrean klinik dan *task ID* pelayanan FKRTL dengan sistem Antrean BPJS Kesehatan.
* Menyediakan akses riwayat pelayanan iCare bagi tenaga medis berwenang tanpa mencemari logika inti modul klinis (`CLN`).

### 1.2 Aturan Bisnis Utama
1. **Isolasi Adaptor (`ADR-007`):** Seluruh logika autentikasi *signature/header* BPJS, dekripsi/enkripsi payload, serta pemetaan struktur respons BPJS berada di dalam modul `INT-BPJS`.
2. **Ketahanan Terhadap Gangguan Eksternal (`ADR-003`):** Pembaruan *task ID* Antrean FKRTL dan sinkronisasi asinkron diproses melalui `int_outbox_events` dengan *retry* otomatis agar gangguan jaringan/server BPJS tidak menghentikan pelayanan loket maupun poli.
3. **Keterikatan SEP dengan Registrasi:** Setiap SEP (`int_bpjs_seps`) terhubung ke `registration_id` pada `reg_registrations` dan mencatat status (`ACTIVE` atau `CANCELLED`).
4. **Lingkungan Sandbox / Uji Coba (`ADR-008`):** Selama pengembangan dan pengujian, kredensial dan *endpoint* hanya boleh mengarah ke lingkungan *development/sandbox* resmi BPJS menggunakan data uji.

## 2. Workflow Specification

### 2.1 Alur Cek Kepesertaan & Penerbitan SEP di Loket
1. Petugas loket memilih pasien BPJS (`payer_type = 'BPJS'`) pada registrasi (`REG`) dan memasukkan Nomor Kartu BPJS atau NIK serta nomor rujukan bila diperlukan.
2. Backend (`INT-BPJS`) memanggil layanan **VClaim** untuk memeriksa status aktif kepesertaan, kelas rawat/hak, dan informasi rujukan.
3. Petugas mengonfirmasi data rujukan, poli tujuan, dokter DPJP (`bpjs_doctor_code`), dan diagnosa awal (`initial_icd10`), lalu memicu penerbitan SEP.
4. Backend menyimpan nomor SEP resmi ke `int_bpjs_seps`, menautkannya ke `reg_registrations`, dan mencatat aktivitas ke `core_audit_logs`.

### 2.2 Alur Sinkronisasi Antrean FKRTL & Task ID
1. Saat pendaftaran, pemanggilan/pelayanan poli, atau penyelesaian layanan terjadi pada `REG`/`CLN`, sistem menulis *event* ke `int_outbox_events` (`target_system = 'BPJS_ANTREAN'`).
2. *Background worker* memproses antrean keluar secara asinkron, mengirim pembaruan jadwal/booking/*task ID* ke API Antrean FKRTL, dan memperbarui status *outbox* (`SUCCEEDED` atau `FAILED_RETRYABLE` dengan *backoff*).

### 2.3 Alur Akses Riwayat Pelayanan iCare
1. Dokter/petugas berwenang membuka fitur iCare pada pasien BPJS terkait.
2. Backend (`INT-BPJS`) meminta data riwayat pelayanan iCare dan mengembalikannya ke tampilan klinis, sekaligus mencatat akses tersebut ke `core_audit_logs` (`action = READ`, `module = INT-BPJS`).

## 3. UI Specification

Antarmuka modul `INT-BPJS` terintegrasi pada `/admisi` (panel/modal BPJS), `/antrean`, `/poli`, serta halaman pemantauan integrasi `/admin/integrations/bpjs`:

1. **Panel VClaim & SEP pada Registrasi (`/admisi`):**
   * Tombol *Cek Peserta BPJS* (menampilkan status aktif peserta, jenis peserta, dan rujukan), form *Terbitkan SEP* (`no. rujukan`, `tgl SEP`, `poli`, `DPJP`, `diagnosa awal`), nomor SEP aktif, dan tombol *Batalkan SEP*.
2. **Monitor Antrean & Log Integrasi BPJS (`/admin/integrations/bpjs`):**
   * Daftar antrean *outbox* (`int_outbox_events` untuk `BPJS_ANTREAN` / `BPJS_VCLAIM`) menampilkan `event_type`, `aggregate_id`, `status`, `retry_count`, `last_error`, dan tombol *Retry Sekarang* untuk item gagal.
3. **Panel Riwayat iCare (`/poli/encounters/:id`):**
   * Tombol/tab *Riwayat iCare* untuk meninjau riwayat pelayanan BPJS peserta saat pemeriksaan.

## 4. Database Specification

Modul ini menggunakan tabel berikut pada `docs/database-schema.md` (PostgreSQL 16+):

* **`int_bpjs_seps`:** `id (UUID PK)`, `registration_id (UUID UNIQUE FK -> reg_registrations.id)`, `sep_number (VARCHAR(30) UNIQUE)`, `bpjs_card_number (VARCHAR(20))`, `sep_date (DATE)`, `referral_number (VARCHAR(30) NULL)`, `initial_icd10 (VARCHAR(15))`, `raw_response (JSONB NULL)`, `status (VARCHAR(20) DEFAULT 'ACTIVE')`, `created_at`, `updated_at`.
* **`int_outbox_events`:** `id (UUID PK)`, `target_system (VARCHAR(20))` (`BPJS_ANTREAN`, `BPJS_VCLAIM`, `SATUSEHAT`), `event_type (VARCHAR(50))`, `aggregate_type (VARCHAR(40))`, `aggregate_id (UUID)`, `payload (JSONB)`, `status (VARCHAR(20) DEFAULT 'PENDING')`, `retry_count (INTEGER DEFAULT 0)`, `next_retry_at (TIMESTAMPTZ)`, `last_error (TEXT NULL)`, `created_at`, `processed_at (TIMESTAMPTZ NULL)`.

## 5. API Specification

Seluruh *endpoint* berada di bawah prefix `/api/v1/int/bpjs`:

| Method | Endpoint | Izin Minimum (`Permission`) | Fungsi Utama |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/int/bpjs/participants` | `bpjs.vclaim.read` | Cek kepesertaan BPJS berdasarkan nomor kartu atau NIK & tanggal SEP |
| `GET` | `/api/v1/int/bpjs/referrals` | `bpjs.vclaim.read` | Mencari data rujukan peserta BPJS |
| `POST` | `/api/v1/int/bpjs/seps` | `bpjs.sep.create` | Menerbitkan SEP baru & menyimpannya ke `int_bpjs_seps` |
| `DELETE` | `/api/v1/int/bpjs/seps/:sepId` | `bpjs.sep.cancel` | Membatalkan SEP aktif (`status = CANCELLED`) disertai alasan |
| `GET` | `/api/v1/int/bpjs/icare` | `bpjs.icare.read` | Mengambil riwayat pelayanan peserta melalui layanan iCare |
| `GET` | `/api/v1/int/bpjs/outbox` | `bpjs.outbox.read` | Melihat daftar antrean/log pengiriman BPJS (`status`, `target_system`) |
| `POST` | `/api/v1/int/bpjs/outbox/:id/retry` | `bpjs.outbox.retry` | Memicu ulang pengiriman *event* outbox BPJS yang gagal |

## 6. Security Specification

* **Perlindungan Kredensial & Rahasia API:** `cons_id`, `secret_key`, dan `user_key` BPJS disimpan exclusively pada *environment variables* / *secret manager* dan tidak boleh terekspos ke *frontend* maupun *response* publik.
* **Sanitasi Log & Payload:** Data sensitif atau kredensial tidak boleh dicatat ke *log* aplikasi; `raw_response` hanya menyimpan data respons layanan yang relevan dan aman.
* **RBAC & Audit Trail (`ADR-005`):** Penerbitan/pembatalan SEP, akses data kepesertaan/iCare, serta *manual retry* outbox dicatat pada `core_audit_logs`.

## 7. Testing Specification

1. **Unit Tests (`Vitest`):**
   * Pengujian pemetaan *request* dan *response* adaptor VClaim, SEP, Antrean FKRTL, dan iCare menggunakan *mock HTTP client* / *fixture* data uji.
   * Perhitungan jeda *exponential backoff* saat pengiriman outbox gagal.

2. **Integration Tests (`Vitest` + `Supertest` + Test PostgreSQL):**
   * Penerbitan SEP (`201 Created`) yang tersimpan di `int_bpjs_seps` dan tercatat di `core_audit_logs`, dilanjutkan pembatalan SEP (`status = CANCELLED`).
   * Pengujian *worker* memproses *outbox event* `BPJS_ANTREAN`, menangani kegagalan sementara (`FAILED_RETRYABLE` $\rightarrow$ `next_retry_at` bertambah), dan memicu *manual retry*.

3. **E2E Tests (`Playwright`):**
   * Alur pengecekan peserta & penerbitan SEP di `/admisi` (dengan *mock/sandbox* API) serta pemantauan/retry item gagal di `/admin/integrations/bpjs`.

## 8. Acceptance Criteria

Modul `07-INT-BPJS` dinyatakan selesai dan siap disetujui apabila seluruh kriteria berikut terpenuhi:

* [ ] Pengecekan kepesertaan/rujukan serta penerbitan dan pembatalan SEP berfungsi dan terhubung dengan `reg_registrations`.
* [ ] Pembaruan Antrean FKRTL berjalan melalui `int_outbox_events` tanpa menghambat proses pendaftaran dan pelayanan klinis bila API eksternal lambat/gagal.
* [ ] Akses iCare dan pengelolaan SEP/outbox terlindungi RBAC serta tercatat di `core_audit_logs`.
* [ ] Seluruh pengujian menggunakan kredensial/data *sandbox* atau *dummy* (`ADR-008`).
* [ ] Seluruh *unit test* dan *integration test* modul `INT-BPJS` lulus.