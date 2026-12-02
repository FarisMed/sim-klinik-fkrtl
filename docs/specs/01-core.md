# Module Specification: `01-CORE` — Foundation, Security & Master Data

> **Document Status:** Approved Draft (Phase 1 — Module Specification)  
> **Module Code:** `CORE`  
> **Repository:** `sim-klinik-fkrtl`  
> **Reference Documents:** `docs/blueprint.md`, `docs/architecture.md`, `docs/architecture-decisions.md`, `docs/database-schema.md`, `docs/technology-stack.md`  
> **Last Updated:** December 2026  

---

## 1. Business Requirements

Modul **`CORE`** merupakan fondasi keamanan, identitas organisasi, hak akses, data master operasional, serta pencatatan jejak audit (*audit trail*) untuk **SIM Klinik Utama FKRTL**. Seluruh modul lain (`PAT`, `REG`, `CLN`, `PHA`, `BIL`, `INT-BPJS`, `INT-SS`, `BI`) bergantung pada ketersediaan dan integritas data pada modul ini.

### 1.1 Tujuan Bisnis
* Menyediakan autentikasi pengguna yang aman dan pengelolaan hak akses berbasis peran (*Role-Based Access Control* / RBAC) sesuai prinsip *least-privilege*.
* Menyimpan profil fasilitas kesehatan (Klinik Utama FKRTL), unit/poliklinik (termasuk Kebidanan & Kandungan, Anak, Umum), tenaga medis/kesehatan (*Practitioner*), serta tarif layanan/tindakan.
* Mencatat jejak audit (*append-only*) atas aktivitas kritis dan perubahan data sensitif untuk akuntabilitas operasional, kepatuhan regulasi, dan keamanan sistem.

### 1.2 Aturan Bisnis Utama
1. **Profil Organisasi Tunggal Awal:** Pada tahap awal, sistem melayani satu entitas fasilitas utama (`core_organizations`) beserta satu atau lebih unit/poliklinik (`core_polyclinics`).
2. **Peran Bawaan Sistem (`is_system = true`):** Sistem menyediakan peran bawaan yang tidak boleh dihapus secara sembarangan:
   * `SUPER_ADMIN`: Manajemen sistem, peran, pengguna, dan konfigurasi master.
   * `ADMIN_FRONT_DESK`: Manajemen pasien (`PAT`), registrasi & antrean (`REG`), dan administrasi dasar BPJS/SATUSEHAT.
   * `DOCTOR_SPECIALIST` / `DOCTOR_GP`: Pemeriksaan klinis, SOAP, diagnosis ICD-10, tindakan, dan e-resep (`CLN` & `PHA`).
   * `NURSE_MIDWIFE`: TTV/antropometri, asesmen awal keperawatan/kebidanan, dan pembaruan status antrean poli.
   * `PHARMACIST`: Telaah resep, penyerahan obat (*dispensing*), dan pengelolaan stok/batch farmasi (`PHA`).
   * `CASHIER`: Verifikasi tagihan, penerbitan kwitansi/invoice, dan pencatatan pembayaran (`BIL`).
   * `MANAGEMENT`: Akses baca dasbor manajemen dan laporan analitik (`BI`).
3. **Pencegahan Penghapusan Master Berelasi:** Data master (`core_polyclinics`, `core_practitioners`, `core_service_tariffs`, `core_users`) yang sudah memiliki riwayat transaksi atau relasi aktif tidak boleh dihapus permanen; cukup dinonaktifkan (`is_active = false`).
4. **Audit Log Immutable:** Catatan pada `core_audit_logs` bersifat *append-only* (`ADR-005`) dan tidak dapat diubah atau dihapus melalui antarmuka maupun *endpoint* aplikasi.

---

## 2. Workflow Specification

### 2.1 Alur Login & Otorisasi Sesi
1. Pengguna memasukkan `username`/`email` dan `password` pada halaman login.
2. Backend memverifikasi status aktif pengguna (`is_active = true`) dan mencocokkan *hash* kata sandi.
3. Jika gagal, sistem mencatat percobaan login gagal ke `core_audit_logs` (`action = LOGIN`, metadata gagal) dan mengembalikan pesan kesalahan umum (`401 Unauthorized`).
4. Jika berhasil, sistem menerbitkan *access token* berumur pendek dan *refresh token* aman, memperbarui `last_login_at`, mencatat peristiwa login sukses ke `core_audit_logs`, serta memuat daftar `permissions` milik peran pengguna.
5. Setiap permintaan API selanjutnya melewati *Auth Guard* dan *RBAC Permission Guard* sebelum masuk ke *service* modul tujuan.

### 2.2 Alur Pengelolaan Data Master (Poli, Tenaga Medis, Tarif)
1. Admin dengan izin terkait membuka menu Master Data (`Poliklinik`, `Tenaga Medis`, atau `Tarif Layanan`).
2. Sistem memvalidasi keunikan `code` (misalnya kode poli atau kode tarif) dan kelengkapan field wajib.
3. Saat data dibuat atau diubah, sistem menyimpan perubahan ke PostgreSQL dan menulis entri ke `core_audit_logs` lengkap dengan `before_data` dan `after_data` (setelah menyamarkan/menghilangkan field sensitif seperti `password_hash`).
4. Data aktif langsung tersedia sebagai pilihan pada modul `REG`, `CLN`, dan `BIL`.

---

## 3. UI Specification

Antarmuka modul `CORE` berada di area `/admin` (dengan *layout* khusus *Role Management / System Admin* dan *Master Data*) menggunakan **Next.js + Tailwind CSS + shadcn/ui**:

1. **Halaman Login (`/login`):**
   * Form input *Username / Email*, *Password* (dengan toggle lihat/sembunyikan), tombol *Masuk*, dan indikator status lingkungan (*Development / Staging* jika bukan produksi).
2. **Manajemen Pengguna & Peran (`/admin/users` & `/admin/roles`):**
   * Tabel daftar pengguna dengan filter peran dan status aktif, tombol *Tambah Pengguna*, aksi *Edit* / *Reset Password* / *Nonaktifkan*.
   * Matriks centang izin (*permissions*) per peran yang dikelompokkan berdasarkan kode modul (`CORE`, `PAT`, `REG`, `CLN`, `PHA`, `BIL`, `INT-BPJS`, `INT-SS`, `BI`).
3. **Profil Klinik & Master Data (`/admin/organization`, `/admin/polyclinics`, `/admin/practitioners`, `/admin/tariffs`):**
   * Form profil Klinik Utama FKRTL (termasuk kode FKRTL BPJS dan Organization ID SATUSEHAT).
   * Tabel master poliklinik, tenaga medis (menampilkan spesialisasi, STR/SIP, kode dokter BPJS/IHS, poli utama), dan tarif layanan/tindakan (`base_price` terformat Rupiah).
4. **Viewer Audit Log (`/admin/audit-logs`):**
   * Tabel baca-saja (*read-only*) dengan filter tanggal, aktor pengguna, modul, jenis aksi (`CREATE`, `READ`, `UPDATE`, `VOID`, `EXPORT`, `LOGIN`), dan `resource_id`, serta panel detail perbandingan `before_data` vs `after_data`.

---

## 4. Database Specification

Modul ini menggunakan tabel-tabel berikut pada `docs/database-schema.md` (PostgreSQL 16+):
* `core_organizations` — profil fasilitas kesehatan utama.
* `core_roles`, `core_permissions`, `core_role_permissions` — struktur RBAC.
* `core_users` — akun staf dan kredensial ter-hash.
* `core_polyclinics` — unit layanan/poliklinik (termasuk pemetaan kode BPJS & SATUSEHAT).
* `core_practitioners` — tenaga medis/kesehatan (dokter spesialis, dokter umum, bidan, perawat, apoteker).
* `core_service_tariffs` — master tarif konsultasi, registrasi, dan tindakan (`NUMERIC(15,2)`).
* `core_audit_logs` — log audit *append-only* (tanpa `updated_at`, dilengkapi indeks pada `(module, created_at)` dan `(actor_user_id, created_at)`).

---

## 5. API Specification

Seluruh *endpoint* berada di bawah prefix `/api/v1/core` (kecuali `/api/v1/auth/login` dan `/api/v1/auth/refresh`):

| Method | Endpoint | Izin Minimum (`Permission`) | Fungsi Utama |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/login` | Publik (tervalidasi kredensial) | Autentikasi pengguna & penerbitan token |
| `POST` | `/api/v1/auth/refresh` | Refresh token valid | Memperbarui *access token* |
| `POST` | `/api/v1/auth/logout` | Authenticated | Mencabut sesi / mencatat logout di audit log |
| `GET` | `/api/v1/core/organization` | `core.org.read` | Mengambil profil organisasi klinik |
| `PATCH` | `/api/v1/core/organization` | `core.org.update` | Memperbarui profil organisasi klinik |
| `GET` | `/api/v1/core/users` | `core.user.read` | Daftar pengguna dengan paginasi & filter |
| `POST` | `/api/v1/core/users` | `core.user.create` | Membuat akun pengguna baru |
| `PATCH` | `/api/v1/core/users/:id` | `core.user.update` | Mengubah peran/status aktif/profil pengguna |
| `GET` | `/api/v1/core/roles` | `core.role.read` | Daftar peran & izin terkait |
| `PUT` | `/api/v1/core/roles/:id/permissions` | `core.role.update` | Memperbarui pemetaan izin pada peran |
| `GET` | `/api/v1/core/polyclinics` | `core.master.read` | Daftar poliklinik |
| `POST` | `/api/v1/core/polyclinics` | `core.master.write` | Menambah poliklinik baru |
| `PATCH` | `/api/v1/core/polyclinics/:id` | `core.master.write` | Mengubah data/status poliklinik |
| `GET` | `/api/v1/core/practitioners` | `core.master.read` | Daftar tenaga medis/kesehatan |
| `POST` | `/api/v1/core/practitioners` | `core.master.write` | Menambah tenaga medis baru |
| `PATCH` | `/api/v1/core/practitioners/:id` | `core.master.write` | Mengubah data/status tenaga medis |
| `GET` | `/api/v1/core/tariffs` | `core.master.read` | Daftar master tarif layanan |
| `POST` | `/api/v1/core/tariffs` | `core.master.write` | Menambah tarif layanan baru |
| `PATCH` | `/api/v1/core/tariffs/:id` | `core.master.write` | Mengubah tarif atau status aktif layanan |
| `GET` | `/api/v1/core/audit-logs` | `core.audit.read` | Membaca log audit (filter & paginasi) |

---

## 6. Security Specification

* **Perlindungan Kredensial:** Kata sandi wajib di-*hash* dengan **Argon2** atau **Bcrypt**; `password_hash` tidak boleh pernah dikembalikan pada *response* API maupun ditulis ke `core_audit_logs`.
* **Rate Limiting & Brute-Force Protection:** Endpoint `/api/v1/auth/login` dibatasi jumlah percobaannya per IP dan per akun untuk meredam serangan *brute-force*.
* **Otorisasi Granular (RBAC):** Setiap *controller/handler* memeriksa izin spesifik (`permission code`). Pengguna non-admin tidak dapat mengakses endpoint manajemen peran atau membaca seluruh log audit.
* **Integritas Audit Log:** *Service* `AuditLogService` hanya mengekspos operasi `create()` dan `query()`. Tidak ada operasi `update()` maupun `delete()` untuk `core_audit_logs`.
* **Data Sintetik pada Pengembangan:** *Seed* awal pengguna/dokter/poli untuk pengembangan wajib menggunakan data *dummy* (`ADR-008`).

---

## 7. Testing Specification

1. **Unit Tests (`Vitest`):**
   * Pengujian *hashing* dan verifikasi kata sandi.
   * Pengujian evaluasi matriks izin peran (`hasPermission`).
   * Pengujian sanitasi field sensitif (`password_hash`) sebelum perekaman `before_data` / `after_data` di audit log.
2. **Integration Tests (`Vitest` + `Supertest` + Test PostgreSQL):**
   * Login sukses (`200`), login gagal karena salah sandi (`401`), dan akses ditolak karena kurang izin RBAC (`403`).
   * Pembuatan & pembaruan master poliklinik, tenaga medis, dan tarif layanan, serta verifikasi terbentuknya catatan baru di `core_audit_logs`.
   * Validasi penolakan duplikasi `code` unik (`409 Conflict`).
3. **E2E Tests (`Playwright`):**
   * Alur login admin $\rightarrow$ membuat poli baru & tenaga medis $\rightarrow$ melihat data muncul di daftar master $\rightarrow$ memeriksa entri tercatat di halaman Audit Log.

---

## 8. Acceptance Criteria

Modul `01-CORE` dinyatakan selesai dan siap disetujui apabila seluruh kriteria berikut terpenuhi:

* [ ] Pengguna dapat login dan me-refresh sesi secara aman, serta gagal masuk dengan pesan error wajar bila kredensial salah atau akun nonaktif.
* [ ] *RBAC guard* menolak akses ke *endpoint* terproteksi (`403 Forbidden`) bagi peran yang tidak memiliki izin terkait.
* [ ] Profil organisasi, peran & izin, pengguna, poliklinik, tenaga medis, dan master tarif dapat dikelola melalui API dan UI dengan validasi input yang ketat.
* [ ] Setiap pembuatan/perubahan entitas inti dan aktivitas login tercatat secara otomatis di `core_audit_logs` dan tidak dapat diubah/dihapus melalui API.
* [ ] Seluruh *unit test* dan *integration test* modul `CORE` lulus dengan data *dummy*.
