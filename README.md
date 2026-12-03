# SIM Klinik Utama FKRTL

Sistem Informasi Manajemen Klinik Utama FKRTL (*Modular Monolith*) yang dirancang untuk mendukung pelayanan rawat jalan & spesialis (Kebidanan & Kandungan, Anak, Umum), administrasi pasien, farmasi, penagihan/kasir, interoperabilitas nasional (**BPJS Kesehatan** dan **SATUSEHAT**), serta pelaporan/dasbor manajemen, sekaligus disiapkan untuk ekspansi layanan rawat inap di masa mendatang.

---

## 1. Ringkasan & Tujuan Proyek

* **Layanan Terpadu:** Menghubungkan alur pendaftaran, rekam medis elektronik (EMR), e-resep & farmasi, penagihan/kasir, serta analitik manajemen dalam satu sistem terstruktur.
* **Layanan Spesialis & Ekspansi:** Mendukung pelayanan Poli Kebidanan & Kandungan, Poli Anak, dan Poli Umum sejak awal, dengan fondasi data yang siap diperluas ke rawat inap, manajemen tempat tidur, dan catatan keperawatan.
* **Interoperabilitas Standar:** Menyiapkan lapisan adaptor terisolasi untuk integrasi BPJS Kesehatan dan SATUSEHAT (FHIR R4) berbasis *outbox pattern* agar tidak menghambat pelayanan harian.
* **Efisiensi & Keamanan:** Menggunakan pendekatan *modular monolith* dengan TypeScript (`NestJS`, `Next.js`, `PostgreSQL` + `Prisma`), kontrol akses berbasis peran (`RBAC`), *append-only audit log*, dan pemisahan ketat data sintetik (*dummy*) selama pengembangan.

---

## 2. Pemetaan Modul & Kode Domain

Sistem dipisahkan ke dalam 9 modul inti sesuai spesifikasi arsitektur dan basis data:

| Kode Modul | Nama Domain | Cakupan Utama |
| :--- | :--- | :--- |
| **`CORE`** | Foundation, Security & Master Data | Autentikasi, peran & hak akses (`RBAC`), profil faskes, poli, tenaga medis, tarif layanan, dan *audit log* |
| **`PAT`** | Patient Master & Identity | Identitas pasien tunggal, No. RM otomatis (`RM-XXXXXX`), pencegahan duplikasi, multi-identitas, riwayat alergi |
| **`REG`** | Registration, Appointment & Queue | Janji temu, pendaftaran kunjungan (`REG-YYYYMMDD-XXXX`), nomor antrean harian per poli, status antrean |
| **`CLN`** | Clinical Services & EMR | TTV/antropometri, SOAP, asesmen spesialis (Obgyn & Anak), diagnosis ICD-10, tindakan, finalisasi & *addendum* |
| **`PHA`** | Pharmacy & Medication | E-resep (`RX-YYYYMMDD-XXXX`), telaah & *dispensing*, stok *batch* (`FEFO`), kedaluwarsa, mutasi stok |
| **`BIL`** | Billing, Invoice & Payment | Akumulasi biaya, penerbitan *invoice* (`INV-YYYYMMDD-XXXX`), pembayaran, status lunas/cicil, *void* berizin |
| **`INT-BPJS`** | BPJS Kesehatan Adapter | Lapisan adaptor terisolasi untuk layanan BPJS (kepesertaan/rujukan/SEP, Antrean FKRTL, iCare) via *outbox* |
| **`INT-SS`** | SATUSEHAT Adapter | Lapisan adaptor interoperabilitas HL7 FHIR R4, pemetaan ID sumber daya, dan pengiriman asinkron via *outbox* |
| **`BI`** | Management Dashboard & Analytics | Dasbor & laporan analitik *read-only* (kunjungan, pendapatan, 10 besar ICD-10, stok/kedaluwarsa, kinerja) |

---

## 3. Arsitektur & Stack Teknologi

* **Pola Arsitektur:** *Modular Monolith* dengan batas domain jelas dan *Anti-Corruption Layer* untuk integrasi eksternal.
* **Bahasa & Runtime:** TypeScript (`strict: true`) di atas Node.js LTS.
* **Backend & Database:** NestJS + PostgreSQL 16+ + Prisma ORM (dengan *PostgreSQL Outbox* untuk pengiriman asinkron).
* **Frontend:** Next.js (App Router) + React + Tailwind CSS / komponen UI modern.
* **Infrastruktur:** Docker Compose untuk pengembangan lokal/VPS efisien tanpa ketergantungan layanan berbayar mahal.

---

## 4. Peran AI & Tata Kelola Pengembangan

Karena pengembangan dilakukan secara *AI-assisted* dengan persetujuan manusia pada setiap tahap penting:

* **Gemini (Arsitek Sistem, Perencana & Pembuat Kode/Dokumen):** Menyusun dan menyelaraskan dokumentasi arsitektur, ADR, skema database, spesifikasi modul 8-komponen, kerangka/kode aplikasi (`NestJS` & `Next.js`), serta panduan langkah pengembangan.
* **Peran Pendukung / Reviewer Tambahan (Opsional):** Alat AI lain (seperti Claude atau *reviewer* terpisah) maupun pemeriksaan manusia dapat dimanfaatkan untuk *second-opinion review*, analisis *edge case*, atau pengecekan kualitas kode sebelum *merge* ke `main`.
* **Keputusan Manusia (*Human-in-the-Loop*):** Persetujuan perubahan arsitektur, pengujian dengan data *dummy*, dan persetujuan rilis/produksi selalu berada di tangan pemilik proyek.

---

## 5. Alur Kerja Pengembangan & Repositori

1. Menetapkan kebutuhan dan keputusan arsitektur (`docs/architecture.md`, `docs/architecture-decision.md`, `docs/database-schema.md`, `docs/technology-stack.md`).
2. Menyusun spesifikasi modul 8-komponen di `docs/specs/XX-<module>.md` sebelum implementasi modul tersebut.
3. Mengimplementasikan kode modul secara bertahap dimulai dari fondasi (`CORE` $\rightarrow$ `PAT` $\rightarrow$ `REG`, lalu `CLN`, `PHA`, `BIL`, `INT-BPJS`, `INT-SS`, `BI`).
4. Menguji fungsionalitas menggunakan data *dummy*, meninjau perubahan, lalu melakukan *commit* ke repositori GitHub.
5. Menjaga GitHub sebagai pusat dokumentasi, spesifikasi, kode sumber, dan riwayat perubahan.

---

## 6. Prinsip Keamanan & Kepatuhan Data

* **Data Dummy Wajib Selama Pengembangan:** Dilarang keras memasukkan data pasien asli (NIK, nomor kartu BPJS, nama/alamat pasien nyata, rekam medis asli) ke dalam *prompt* AI, *seed*, maupun *repository* pengembangan.
* **Perlindungan Kredensial:** Jangan pernah men-*commit* *password*, *secret key*, token, atau file `.env` berisi rahasia ke GitHub; gunakan kredensial *sandbox* saat pengujian integrasi.
* **Kontrol Akses & Audit:** Terapkan *least-privilege* (`RBAC`), validasi input ketat, dan *append-only audit log* (`core_audit_logs`) untuk aktivitas kritis.

### Konfigurasi API

Salin `apps/api/.env.example` menjadi `apps/api/.env`, isi `DATABASE_URL`, lalu buat secret JWT acak dengan `openssl rand -base64 48` dan tetapkan nilainya sebagai `JWT_SECRET`. API menolak untuk start jika secret kosong atau lebih pendek dari 32 byte. Jangan pernah menambahkan file `.env` ke Git.

---

## 7. Status Proyek Saat Ini

* **Fase 1 (Dokumentasi & Spesifikasi):** Dokumen fondasi dan spesifikasi 8-komponen modul (`01-core.md` s.d. `09-bi.md`) telah tersedia di `docs/` dan `docs/specs/`.
* **Fase 2 (Implementasi Bertahap):** Siap melanjutkan pembangunan kode aplikasi mulai dari fondasi `CORE`, `PAT`, dan `REG` di atas PostgreSQL + NestJS + Next.js.
