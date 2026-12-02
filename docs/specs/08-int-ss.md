# Module Specification: `08-INT-SS` — SATUSEHAT Interoperability Adapter

> **Document Status:** Approved Draft (Phase 1 — Module Specification)
> **Module Code:** `INT-SS`
> **Repository:** `sim-klinik-fkrtl`
> **Reference Documents:** `docs/blueprint.md`, `docs/architecture.md`, `docs/architecture-decisions.md`, `docs/database-schema.md`, `docs/technology-stack.md`, `docs/specs/01-core.md`, `docs/specs/02-pat.md`, `docs/specs/03-reg.md`, `docs/specs/04-cln.md`, `docs/specs/05-pha.md`
> **Last Updated:** December 2026

## 1. Business Requirements

Modul **`INT-SS`** berfungsi sebagai lapisan adaptor interoperabilitas (*Anti-Corruption Layer*, `ADR-007`) untuk menghubungkan **SIM Klinik Utama FKRTL** dengan platform **SATUSEHAT Kementerian Kesehatan** berbasis standar **HL7 FHIR R4**.

### 1.1 Tujuan Bisnis
* Memetakan dan mengirimkan data identitas pasien (IHS Number), kunjungan (`Encounter`), tanda-tanda vital (`Observation`), diagnosis (`Condition`), tindakan (`Procedure`), peresepan (`MedicationRequest`), dan penyerahan obat (`MedicationDispense`) sesuai profil FHIR R4 SATUSEHAT.
* Menyimpan pemetaan ID sumber daya lokal terhadap ID sumber daya SATUSEHAT (`int_ss_mappings`) agar sinkronisasi berkelanjutan dan *idempotent*.
* Menjaga kelangsungan operasional klinik melalui antrean asinkron (`int_outbox_events`) dan mekanisme *retry* saat koneksi atau validasi FHIR mengalami kendala.

### 1.2 Aturan Bisnis Utama
1. **Isolasi FHIR R4 (`ADR-007`):** Seluruh pembentukan *payload* JSON HL7 FHIR R4, manajemen token OAuth2 SATUSEHAT, dan penerjemahan kode referensi berada di dalam modul `INT-SS`.
2. **Pengiriman Asinkron via Outbox (`ADR-003`):** Pengiriman sumber daya ke SATUSEHAT dilakukan melalui `int_outbox_events` (`target_system = 'SATUSEHAT'`) agar proses pemeriksaan dokter, farmasi, dan kasir tidak terhambat latensi eksternal.
3. **Idempotensi & Pemetaan ID:** Sebelum mengirim sumber daya turunan (misalnya `Condition` atau `Observation`), sistem memeriksa pemetaan `Encounter` dan `Patient` (IHS) pada `int_ss_mappings` agar tidak mengirim duplikat atau melanggar urutan referensi FHIR.
4. **Kepatuhan Sandbox / Data Uji (`ADR-008`):** Seluruh pengembangan dan pengujian wajib menggunakan kredensial *sandbox* SATUSEHAT dan data *dummy*.

## 2. Workflow Specification

### 2.1 Alur Autentikasi OAuth2 & Pencarian/Pemetaan IHS Pasien
1. Modul `INT-SS` meminta dan menyimpan *access token* OAuth2 SATUSEHAT secara terkelola (memperbarui token sebelum kedaluwarsa).
2. Untuk pasien yang belum memiliki identitas `SATUSEHAT_IHS` di `pat_patient_identities`, sistem melakukan *lookup* berdasarkan NIK ke layanan SATUSEHAT (atau memicu sinkronisasi `Patient` sesuai alur yang didukung) dan menyimpan IHS ID ke `pat_patient_identities` serta `int_ss_mappings`.

### 2.2 Alur Sinkronisasi Klinis & Farmasi ke SATUSEHAT
1. Saat *encounter* klinis (`CLN`) difinalisasi atau *dispensing* obat (`PHA`) selesai, modul terkait menerbitkan *event* ke `int_outbox_events` (`target_system = 'SATUSEHAT'`).
2. *Background worker* mengambil *event* berstatus `PENDING` atau `FAILED_RETRYABLE`, menyusun *payload* FHIR R4 yang sesuai, mengirimkannya ke *endpoint* SATUSEHAT, dan menyimpan ID sumber daya balasan ke `int_ss_mappings`.
3. Jika terjadi galat jaringan atau *rate limit*, status diperbarui menjadi `FAILED_RETRYABLE` dengan jadwal `next_retry_at` bertingkat; jika gagal validasi permanen setelah batas percobaan, ditandai `DEAD_LETTER` untuk ditinjau admin.

## 3. UI Specification

Antarmuka modul `INT-SS` berada di area `/admin/integrations/satusehat` menggunakan **Next.js + Tailwind CSS + shadcn/ui**:

1. **Dasbor Status Sinkronisasi SATUSEHAT (`/admin/integrations/satusehat`):**
   * Ringkasan metrik pengiriman (*Terkirim / Succeeded*, *Menunggu / Pending*, *Perlu Retry / Failed*, *Dead Letter*) serta status koneksi/token OAuth2.
   * Tabel log *outbox* SATUSEHAT dengan filter `event_type`, `status`, tanggal, pencarian `aggregate_id`, tombol *Retry*, dan panel detail `last_error` / *payload* tersanitasi.

2. **Pemetaan Sumber Daya FHIR (`/admin/integrations/satusehat/mappings`):**
   * Tabel `int_ss_mappings` menampilkan tipe sumber daya lokal, ID lokal, tipe FHIR R4, `satusehat_resource_id`, dan waktu sinkronisasi (`synced_at`).

## 4. Database Specification

Modul ini menggunakan dua tabel utama pada `docs/database-schema.md` (PostgreSQL 16+):

* **`int_ss_mappings`:** `id (UUID PK)`, `local_resource_type (VARCHAR(40))` (`PATIENT`, `ENCOUNTER`, `CONDITION`, `OBSERVATION`, `PROCEDURE`, `MEDICATION_REQUEST`, `MEDICATION_DISPENSE`), `local_resource_id (UUID)`, `fhir_resource_type (VARCHAR(40))`, `satusehat_resource_id (VARCHAR(64))`, `synced_at (TIMESTAMPTZ)`.
  * Indeks unik: `UNIQUE INDEX idx_ss_mapping_local ON int_ss_mappings(local_resource_type, local_resource_id)`.
* **`int_outbox_events`:** `id (UUID PK)`, `target_system (VARCHAR(20))` (`SATUSEHAT`), `event_type (VARCHAR(50))`, `aggregate_type (VARCHAR(40))`, `aggregate_id (UUID)`, `payload (JSONB)`, `status (VARCHAR(20))`, `retry_count (INTEGER)`, `next_retry_at (TIMESTAMPTZ)`, `last_error (TEXT NULL)`, `created_at`, `processed_at (TIMESTAMPTZ NULL)`.

## 5. API Specification

Seluruh *endpoint* berada di bawah prefix `/api/v1/int/satusehat`:

| Method | Endpoint | Izin Minimum (`Permission`) | Fungsi Utama |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/int/satusehat/patients/:patientId/sync` | `satusehat.patient.sync` | Memicu pencarian/sinkronisasi IHS & resource `Patient` |
| `POST` | `/api/v1/int/satusehat/encounters/:encounterId/enqueue` | `satusehat.encounter.sync` | Mengantrekan sinkronisasi *Encounter* & data klinis terkait ke *outbox* |
| `GET` | `/api/v1/int/satusehat/mappings` | `satusehat.mapping.read` | Melihat daftar pemetaan ID lokal ke `satusehat_resource_id` |
| `GET` | `/api/v1/int/satusehat/outbox` | `satusehat.outbox.read` | Melihat antrean & status pengiriman SATUSEHAT |
| `POST` | `/api/v1/int/satusehat/outbox/:id/retry` | `satusehat.outbox.retry` | Memicu ulang pengiriman *event* outbox yang gagal / *dead letter* |

## 6. Security Specification

* **Perlindungan Kredensial OAuth2:** `client_id` dan `client_secret` SATUSEHAT disimpan exclusively pada *environment variables* / *secret manager* dan tidak pernah dikirim ke *client* browser.
* **RBAC & Audit Trail (`ADR-005`):** Pemicuan sinkronisasi manual, *retry* outbox, serta akses pemetaan/status integrasi dicatat ke `core_audit_logs`.
* **Data Sintetik (`ADR-008`):** Seluruh pengujian menggunakan data uji/sintetik dan lingkungan *sandbox* SATUSEHAT.

## 7. Testing Specification

1. **Unit Tests (`Vitest`):**
   * Pembentukan *payload* FHIR R4 (`Patient`, `Encounter`, `Condition`, `Observation`, `Procedure`, `MedicationRequest`, `MedicationDispense`) dari data internal tervalidasi.
   * Perhitungan *exponential backoff* dan penanganan respons galat FHIR.

2. **Integration Tests (`Vitest` + `Supertest` + Test PostgreSQL):**
   * Mengantrekan *event* sinkronisasi ke `int_outbox_events` $\rightarrow$ menjalankan *worker* dengan *mock server* SATUSEHAT $\rightarrow$ memverifikasi `int_ss_mappings` terbentuk dan status *outbox* menjadi `SUCCEEDED`.
   * Menguji simulasi *error* 500/429 dari server eksternal dan memverifikasi *retry* serta *manual retry*.

3. **E2E Tests (`Playwright`):**
   * Alur membuka `/admin/integrations/satusehat`, memeriksa daftar pengiriman, memicu *retry* pada item gagal, dan melihat status pemetaan di `/admin/integrations/satusehat/mappings`.

## 8. Acceptance Criteria

Modul `08-INT-SS` dinyatakan selesai dan siap disetujui apabila seluruh kriteria berikut terpenuhi:

* [ ] *Payload* sumber daya FHIR R4 utama dapat dibentuk dan dikirim melalui *outbox worker* dengan pemetaan tersimpan di `int_ss_mappings`.
* [ ] Gangguan atau penolakan sementara dari API SATUSEHAT tidak menghambat alur pelayanan klinik dan dapat di-*retry* otomatis maupun manual.
* [ ] Kredensial OAuth2 terlindungi di konfigurasi server serta seluruh aksi penting tercatat di `core_audit_logs`.
* [ ] Pengujian berjalan menggunakan data *dummy* / *sandbox* (`ADR-008`).
* [ ] Seluruh *unit test* dan *integration test* modul `INT-SS` lulus.