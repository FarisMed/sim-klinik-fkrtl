# Module Specification: `02-PAT` — Patient Master & Identity Management

> **Document Status:** Approved Draft (Phase 1 — Module Specification)  
> **Module Code:** `PAT`  
> **Repository:** `sim-klinik-fkrtl`  
> **Reference Documents:** `docs/blueprint.md`, `docs/architecture.md`, `docs/architecture-decisions.md`, `docs/database-schema.md`, `docs/technology-stack.md`, `docs/specs/01-core.md`  
> **Last Updated:** December 2026  

---

## 1. Business Requirements

Modul **`PAT`** berfungsi sebagai pusat identitas pasien tunggal (*centralized patient identity*, `ADR-004`) di **SIM Klinik Utama FKRTL**. Setiap pasien memiliki satu **Nomor Rekam Medis (No. RM)** permanen dan dapat memiliki satu atau beberapa identitas terhubung (seperti NIK, Nomor Kartu BPJS, atau ID IHS SATUSEHAT) agar riwayat medis dan administrasinya tetap utuh lintas kunjungan maupun poliklinik.

### 1.1 Tujuan Bisnis
* Menjamin setiap pasien memiliki profil demografi dan No. RM unik yang tidak ganda.
* Mempercepat pencarian pasien di loket pendaftaran, poliklinik, farmasi, dan kasir berdasarkan No. RM, NIK, No. Kartu BPJS, nama, tanggal lahir, atau nomor telepon.
* Menyimpan informasi klinis dasar lintas kunjungan (golongan darah, rhesus, serta ringkasan alergi obat/makanan) dan mendukung pemisahan data sintetik (*dummy*) untuk pengembangan dan pengujian (`ADR-008`).

### 1.2 Aturan Bisnis Utama
1. **Satu Pasien, Satu No. RM Permanen:** Format No. RM mengikuti standar `RM-XXXXXX` (`ADR-006`) yang dibuat otomatis oleh sistem saat pasien baru didaftarkan dan tidak berubah sepanjang masa hidup pasien.
2. **Pencegahan Duplikasi Pasien:** Sebelum membuat data pasien baru, sistem memeriksa potensi duplikasi berdasarkan `NIK` (`identity_type = 'NIK'`) maupun kombinasi `full_name` + `birth_date`. Jika ditemukan kecocokan NIK, sistem mencegah pembuatan duplikat (`409 Conflict`) dan mengarahkan petugas ke profil pasien yang sudah ada.
3. **Multi-Identitas per Pasien:** Satu entitas `pat_patients` dapat memiliki banyak catatan di `pat_patient_identities` (`NIK`, `BPJS_CARD`, `SATUSEHAT_IHS`, `PASSPORT`, `INSURANCE`), dengan kombinasi `(identity_type, identity_number)` yang unik secara global di tabel identitas.
4. **Larangan Hard Delete:** Data pasien yang sudah terdaftar tidak boleh dihapus permanen (`DELETE`); perubahan status dilakukan melalui `is_active = false` disertai alasan dan tercatat di `core_audit_logs`.
5. **Kepatuhan Data Dummy:** Seluruh data uji di lingkungan non-produksi wajib menandai `is_dummy = true` (`ADR-008`).

---

## 2. Workflow Specification

### 2.1 Alur Pencarian Pasien Eksisting
1. Petugas (loket/poli/farmasi/kasir) memasukkan kata kunci pencarian (No. RM, NIK, No. BPJS, nama, tanggal lahir, atau nomor HP).
2. Backend melakukan pencarian terindeks pada `pat_patients` dan `pat_patient_identities`.
3. Sistem mengembalikan daftar kandidat pasien beserta ringkasan identitas utama (No. RM, NIK tersamarkan/terverifikasi, No. BPJS jika ada, usia/tanggal lahir, jenis kelamin, dan catatan alergi).
4. Akses pembacaan detail profil pasien dicatat ke `core_audit_logs` (`action = READ`, `module = PAT`).

### 2.2 Alur Pendaftaran Pasien Baru & Penerbitan No. RM
1. Petugas membuka form *Pasien Baru* dan mengisi data demografi wajib (`full_name`, `birth_date`, `gender`) serta identitas (`NIK`, `BPJS_CARD` jika peserta BPJS, alamat, kontak, alergi).
2. Backend memvalidasi format data (misalnya NIK 16 digit numerik jika diisi, tanggal lahir valid dan tidak di masa depan).
3. Backend memeriksa apakah `NIK` sudah terdaftar di `pat_patient_identities`. Jika sudah ada, sistem mengembalikan konflik beserta informasi ringkas pasien yang sudah terdaftar agar petugas tidak membuat data ganda.
4. Dalam satu transaksi basis data (`prisma.$transaction`), sistem menghasilkan `mr_number` baru (`RM-XXXXXX`) secara atomik, menyimpan record `pat_patients`, menyimpan identitas terkait di `pat_patient_identities`, dan menulis entri ke `core_audit_logs` (`action = CREATE`).

### 2.3 Alur Pembaruan Profil & Penambahan Identitas
1. Petugas berwenang membuka detail pasien dan memperbarui data demografi, kontak, catatan alergi, atau menambahkan nomor identitas baru (misalnya menambahkan `SATUSEHAT_IHS` setelah sinkronisasi atau menambahkan nomor polis asuransi).
2. Sistem memvalidasi keunikan `(identity_type, identity_number)`, menyimpan perubahan, dan mencatat `before_data` serta `after_data` ke `core_audit_logs` (`action = UPDATE`).

---

## 3. UI Specification

Antarmuka modul `PAT` dapat diakses melalui `/patients` (serta *modal/drawer* cepat di halaman `/admisi` / registrasi):

1. **Halaman Pencarian & Daftar Pasien (`/patients`):**
   * *Search bar* utama dengan filter cepat (*Semua*, *No. RM*, *NIK*, *No. BPJS*, *Nama / Tanggal Lahir*) dan tombol *+ Pasien Baru*.
   * Tabel hasil pencarian menampilkan: **No. RM**, **Nama Lengkap**, **NIK / No. BPJS**, **Jenis Kelamin & Usia/Tgl Lahir**, **No. Telepon**, **Alert Alergi**, dan aksi (*Lihat Detail*, *Edit*, *Daftarkan Kunjungan*).
2. **Form Tambah / Edit Pasien (`/patients/new` & `/patients/:id/edit`):**
   * Dikelompokkan menjadi bagian yang jelas:
     * *Identitas & Nomor Terkait* (NIK, No. Kartu BPJS, ID IHS SATUSEHAT bila ada).
     * *Data Demografi* (Nama lengkap, tempat/tanggal lahir, jenis kelamin, golongan darah & rhesus, status pernikahan).
     * *Kontak & Alamat* (No. HP, email, alamat lengkap, wilayah administratif).
     * *Kontak Darurat & Riwayat Alergi* (nama & telepon kontak darurat, catatan alergi obat/makanan yang disorot jelas).
3. **Halaman Detail Pasien (`/patients/:id`):**
   * Menampilkan ringkasan identitas utama, daftar seluruh identitas di `pat_patient_identities` (beserta status verifikasi), *badge* peringatan alergi, serta tab riwayat kunjungan (terhubung ke `REG` & `CLN` saat modul tersebut aktif).

---

## 4. Database Specification

Modul ini menggunakan dua tabel utama pada `docs/database-schema.md` (PostgreSQL 16+):

* **`pat_patients`:**
  * `id (UUID PK)`, `mr_number (VARCHAR(20) UNIQUE NOT NULL)`, `full_name (VARCHAR(150) NOT NULL)`, `birth_place (VARCHAR(100))`, `birth_date (DATE NOT NULL)`, `gender (VARCHAR(10) NOT NULL)`, `blood_type (VARCHAR(5))`, `rhesus (VARCHAR(10))`, `marital_status (VARCHAR(20))`, `phone_number (VARCHAR(30))`, `email (VARCHAR(120))`, `address_line (TEXT)`, `village_code`, `district_code`, `city_code`, `province_code`, `emergency_contact_name`, `emergency_contact_phone`, `allergy_notes (TEXT)`, `is_dummy (BOOLEAN NOT NULL DEFAULT FALSE)`, `is_active (BOOLEAN NOT NULL DEFAULT TRUE)`, `created_at`, `updated_at`, `created_by`, `updated_by`.
  * Indeks: `UNIQUE INDEX idx_pat_patients_mr_number (mr_number)`, `INDEX idx_pat_patients_name_dob (full_name, birth_date)`, `INDEX idx_pat_patients_phone (phone_number)`.
* **`pat_patient_identities`:**
  * `id (UUID PK)`, `patient_id (UUID NOT NULL FK -> pat_patients.id)`, `identity_type (VARCHAR(30) NOT NULL)`, `identity_number (VARCHAR(64) NOT NULL)`, `issuer_name (VARCHAR(100))`, `is_verified (BOOLEAN NOT NULL DEFAULT FALSE)`, `verified_at (TIMESTAMPTZ)`, `created_at`, `updated_at`.
  * Indeks: `UNIQUE INDEX idx_pat_identity_unique (identity_type, identity_number)`.

---

## 5. API Specification

Seluruh *endpoint* berada di bawah prefix `/api/v1/pat/patients` dan dilindungi autentikasi serta izin RBAC:

| Method | Endpoint | Izin Minimum (`Permission`) | Fungsi Utama |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/pat/patients` | `pat.patient.read` | Mencari & menampilkan daftar pasien (mendukung query `q`, `mr_number`, `nik`, `bpjs_number`, `page`, `limit`) |
| `GET` | `/api/v1/pat/patients/:id` | `pat.patient.read` | Mengambil detail lengkap pasien beserta daftar identitasnya |
| `POST` | `/api/v1/pat/patients` | `pat.patient.create` | Mendaftarkan pasien baru & menerbitkan No. RM (`RM-XXXXXX`) |
| `PATCH` | `/api/v1/pat/patients/:id` | `pat.patient.update` | Memperbarui profil demografi, kontak, alergi, atau status aktif pasien |
| `POST` | `/api/v1/pat/patients/:id/identities` | `pat.identity.manage` | Menambahkan atau memperbarui identitas eksternal (NIK, BPJS, IHS, Asuransi) |
| `DELETE` | `/api/v1/pat/patients/:id/identities/:identityId` | `pat.identity.manage` | Menghapus identitas tambahan yang belum terverifikasi/salah input (dicatat di audit log) |

---

## 6. Security Specification

* **Kontrol Akses Berbasis Peran (RBAC):** Hanya peran yang memiliki izin `pat.patient.*` / `pat.identity.*` yang dapat mengakses data pasien. Peran yang tidak relevan (misalnya `MANAGEMENT` pada data identitas detail individu) dibatasi sesuai kebutuhan.
* **Audit Trail Akses & Perubahan:** Pembuatan (`CREATE`), pembaruan (`UPDATE`), penghapusan identitas, serta akses detail/pencarian sensitif dicatat ke `core_audit_logs` (`ADR-005`).
* **Validasi Input Ketat:** Skema validasi DTO membatasi panjang string, memvalidasi format NIK/tanggal lahir, dan menolak karakter berbahaya.
* **Perlindungan Data Dummy (`ADR-008`):** Seluruh pasien uji wajib memiliki `is_dummy = true`; *seed* data awal hanya memuat pasien sintetik.

---

## 7. Testing Specification

1. **Unit Tests (`Vitest`):**
   * Pengujian generator nomor rekam medis (`RM-XXXXXX`) agar format konsisten dan bertambah urut.
   * Pengujian validasi format NIK (16 digit) dan tanggal lahir.
   * Pengujian logika deteksi duplikasi identitas (`NIK` yang sama pada pasien berbeda).
2. **Integration Tests (`Vitest` + `Supertest` + Test PostgreSQL):**
   * Membuat pasien baru (`201 Created`) dengan NIK dan No. BPJS, lalu memverifikasi No. RM terbentuk dan tercatat di `pat_patients`, `pat_patient_identities`, serta `core_audit_logs`.
   * Mencoba membuat pasien baru dengan `NIK` yang sudah ada (`409 Conflict`).
   * Mencari pasien berdasarkan No. RM, NIK, No. BPJS, dan nama.
   * Memperbarui catatan alergi pasien dan memverifikasi perubahan tersimpan beserta jejak audit.
3. **E2E Tests (`Playwright`):**
   * Alur petugas pendaftaran mencari pasien yang belum ada $\rightarrow$ membuat pasien baru $\rightarrow$ melihat No. RM baru muncul di daftar pasien $\rightarrow$ membuka halaman detail pasien.

---

## 8. Acceptance Criteria

Modul `02-PAT` dinyatakan selesai dan siap disetujui apabila seluruh kriteria berikut terpenuhi:

* [ ] Pasien baru dapat didaftarkan dengan No. RM unik (`RM-XXXXXX`) yang dihasilkan secara otomatis dan aman dari duplikasi.
* [ ] Sistem mendeteksi dan mencegah duplikasi `NIK` pada pasien berbeda.
* [ ] Pencarian pasien berjalan cepat dan akurat berdasarkan No. RM, NIK, No. BPJS, nama, atau nomor telepon.
* [ ] Satu pasien dapat menyimpan beberapa jenis identitas (`NIK`, `BPJS_CARD`, `SATUSEHAT_IHS`, `INSURANCE`) dan memperbarui profil serta informasi alerginya.
* [ ] Seluruh operasi pembuatan/perubahan/akses data pasien tercatat di `core_audit_logs` dan lulus *unit test* serta *integration test* menggunakan data *dummy*.