# Architecture Specification — SIM Klinik Utama FKRTL

> **Document Status:** Approved Draft (Phase 1 — Foundational Architecture)  
> **Repository:** `sim-klinik-fkrtl`  
> **Reference Documents:** `README.md`, `docs/blueprint.md`  
> **Last Updated:** December 2026  

---

## 1. Purpose & Architectural Vision

Dokumen ini menetapkan arsitektur dasar (*foundational architecture*), batas modul (*bounded contexts*), konvensi data, standar keamanan, dan tata kelola pengembangan untuk **SIM Klinik Utama FKRTL**. Dokumen ini menjadi acuan tunggal (*single source of truth*) sebelum penulisan spesifikasi rinci per modul dan sebelum implementasi kode dimulai.

### 1.1 Tujuan Utama Arsitektur
* **Modular & Maintainable:** Memisahkan domain bisnis agar setiap modul dapat dikembangkan, diuji, dan diperluas secara independen tanpa merusak modul lain.
* **Centralized Patient Identity:** Menjamin satu identitas pasien terpusat (*single patient master*) yang terhubung lintas layanan rawat jalan, spesialis, farmasi, penagihan, hingga rujukan dan integrasi eksternal.
* **Interoperability-Ready:** Menyediakan lapisan adaptor terpisah (*anti-corruption layer*) untuk integrasi **BPJS Kesehatan** (VClaim, Antrean FKRTL, iCare, SEP) dan **SATUSEHAT** (FHIR R4) tanpa mencemari logika bisnis inti klinik.
* **Security & Compliance by Design:** Menerapkan kontrol akses berbasis peran (*Role-Based Access Control* / RBAC), jejak audit (*immutable audit trail*), perlindungan data sensitif, serta pemisahan ketat antara data *dummy* pengujian dan data produksi.
* **Future-Ready Expansion:** Menyiapkan struktur data kunjungan (*Encounter / Episode of Care*) dan layanan klinis agar siap diperluas ke layanan **Rawat Inap** (*Inpatient Services*), manajemen tempat tidur (*Bed Management*), dan dokumentasi keperawatan di fase mendatang.

---

## 2. High-Level System Architecture

Sistem menggunakan pendekatan **Modular Monolith** pada fase awal untuk menjaga efisiensi biaya infrastruktur, kemudahan *deployment*, konsistensi transaksi basis data (*ACID*), dan kecepatan pengembangan, namun dirancang dengan batas domain ketat agar siap dipecah menjadi layanan terpisah (*microservices* / *worker*) bila skala beban meningkat.

```text
+-----------------------------------------------------------------------------------+
|                              CLIENT / PRESENTATION LAYER                          |
|   [ Front Desk / Admisi ]   [ Poli & Dokter ]   [ Farmasi ]   [ Kasir ]   [ BI ]  |
+-----------------------------------------------------------------------------------+
                                         |
                                 HTTPS / REST JSON
                                         |
+-----------------------------------------------------------------------------------+
|                            API GATEWAY & SECURITY LAYER                           |
|       Authentication (JWT/Session)  |  RBAC Authorization  |  Audit Middleware    |
+-----------------------------------------------------------------------------------+
                                         |
+-----------------------------------------------------------------------------------+
|                         MODULAR CORE & DOMAIN APPLICATION                         |
|                                                                                   |
|  +---------------+  +---------------+  +---------------+  +--------------------+  |
|  |     CORE      |  |      PAT      |  |      REG      |  |        CLN         |  |
|  | User, Role,   |  | Patient,      |  | Registration, |  | Medical Record,    |  |
|  | Org, Master,  |  | Patient       |  | Appointment,  |  | Diagnosis, Proc,   |  |
|  | Audit Log     |  | Identity      |  | Queue         |  | Clinical Notes     |  |
|  +---------------+  +---------------+  +---------------+  +--------------------+  |
|                                                                                   |
|  +---------------+  +---------------+  +---------------------------------------+  |
|  |      PHA      |  |      BIL      |  |                  BI                   |  |
|  | Prescription, |  | Billing,      |  | Dashboard, Revenue, Patient &         |  |
|  | Dispensing,   |  | Payment,      |  | Operational Performance Analytics     |  |
|  | Inventory     |  | Invoice       |  | (Read-Optimized Views / Aggregations) |  |
|  +---------------+  +---------------+  +---------------------------------------+  |
+-----------------------------------------------------------------------------------+
                                         |
                         Internal Domain Events / Outbox
                                         |
+-----------------------------------------------------------------------------------+
|                        EXTERNAL INTEROPERABILITY ADAPTERS                         |
|                                                                                   |
|  +-----------------------------------+   +-------------------------------------+  |
|  |             INT-BPJS              |   |               INT-SS                |  |
|  | VClaim | Antrean FKRTL | iCare |  |   | SATUSEHAT (OAuth2, FHIR R4 Sync,    |  |
|  | SEP Management                    |   | Patient, Practitioner, Encounter, etc)|  |
|  +-----------------------------------+   +-------------------------------------+  |
+-----------------------------------------------------------------------------------+
                                         |
+-----------------------------------------------------------------------------------+
|                           DATA & INFRASTRUCTURE LAYER                             |
|       Primary Relational DB (PostgreSQL)   |   Object Storage   |   Queue/Cache   |
+-----------------------------------------------------------------------------------+
```

---

## 3. Domain Module Breakdown (Bounded Contexts)

Setiap modul memiliki tanggung jawab yang jelas dan hanya berinteraksi dengan modul lain melalui kontrak layanan internal (*service interfaces*) atau *domain events* yang terdefinisi.

### 3.1 `CORE` — Foundation, Security & Master Data
Modul fondasi yang menopang seluruh sistem.
* **Sub-modul:**
  * `User`: Manajemen akun staf klinik, kredensial, status aktif, dan profil pengguna.
  * `Role`: Definisi peran (Super Admin, Admin Pendaftaran, Dokter Spesialis, Dokter Umum, Perawat/Bidan, Apoteker/TTK, Kasir, Manajemen) dan matriks izin granular (*permissions*).
  * `Organization`: Profil fasilitas kesehatan (Klinik Utama FKRTL), kode faskes BPJS, kode organisasi SATUSEHAT, unit/poliklinik (Poli Kebidanan & Kandungan, Poli Anak, Poli Umum, dll.), serta data master tenaga medis (*Practitioner*) dan jadwal praktik.
  * `Audit Log` *(Foundational Cross-Cutting)*: Pencatatan aktivitas baca/ubah/hapus pada entitas kritis dan rekam medis.
  * `Master Reference` *(Foundational Reference)*: Master penjamin/cara bayar (Umum, BPJS, Asuransi), master tarif tindakan/layanan, dan kode referensi standar (ICD-10, ICD-9-CM, standar obat).

### 3.2 `PAT` — Patient Master & Identity Management
Pusat identitas pasien tunggal di seluruh klinik.
* **Sub-modul:**
  * `Patient`: Profil demografi inti pasien (nama lengkap, tanggal lahir, jenis kelamin, alamat, kontak, golongan darah, alergi dasar, status aktif) serta **Nomor Rekam Medis (No. RM)** unik.
  * `Patient Identity`: Penyimpanan dan pemetaan identitas eksternal terverifikasi (NIK, No. Kartu BPJS, ID IHS SATUSEHAT, nomor polis asuransi) untuk mencegah duplikasi data pasien dan mendukung pencarian cepat.

### 3.3 `REG` — Registration, Scheduling & Queue
Mengelola siklus kedatangan pasien hingga masuk ke ruang pemeriksaan.
* **Sub-modul:**
  * `Registration`: Pendaftaran kunjungan pasien (*Encounter / Visit*), pemilihan poli tujuan, dokter penanggung jawab, jenis kunjungan (baru/lama), dan jenis penjamin.
  * `Appointment`: Penjadwalan janji temu pasien rawat jalan/spesialis (walk-in maupun reservasi).
  * `Queue`: Manajemen nomor antrean pendaftaran dan antrean poliklinik secara *real-time*, selaras dengan status antrean BPJS FKRTL.

### 3.4 `CLN` — Clinical Services & Electronic Medical Record (EMR)
Mengelola seluruh dokumentasi klinis rawat jalan dan layanan spesialis (Obgyn, Anak, Umum).
* **Sub-modul:**
  * `Medical Record`: Ringkasan riwayat klinis pasien per kunjungan (*Encounter*), riwayat kunjungan sebelumnya, dan ringkasan medis.
  * `Clinical Notes`: Tanda-tanda vital (TTV), asesmen awal keperawatan/kebidanan, SOAP dokter, catatan khusus spesialis (seperti status obstetri/ginekologi atau tumbuh kembang anak), dan rencana tindak lanjut/rujukan.
  * `Diagnosis`: Pencatatan diagnosis utama dan sekunder berbasis standar **ICD-10**.
  * `Procedure`: Pencatatan tindakan medis/pemeriksaan penunjang berbasis standar **ICD-9-CM** dan kode tarif internal klinik.

### 3.5 `PHA` — Pharmacy & Medication Management
Mengelola peresepan elektronik hingga penyerahan obat dan pengendalian stok.
* **Sub-modul:**
  * `Prescription`: E-resep dari dokter (`CLN`), validasi telaah resep, obat racikan maupun non-racikan, aturan pakai (*signa*), dan peringatan alergi/interaksi dasar.
  * `Dispensing`: Penyiapan obat, verifikasi penyerahan obat ke pasien, serta pencetakan etiket.
  * `Inventory`: Master obat & alkes, kartu stok masuk/keluar, pelacakan nomor *batch*, pemantauan tanggal kedaluwarsa (*FEFO — First Expired, First Out*), dan stok minimum.

### 3.6 `BIL` — Billing, Payment & Finance
Mengelola perhitungan biaya layanan, penagihan pasien, dan rekonsiliasi keuangan.
* **Sub-modul:**
  * `Billing`: Akumulasi otomatis tagihan dari registrasi, konsultasi, tindakan medis (`CLN`), dan obat (`PHA`) berdasarkan tarif dan skema penjamin.
  * `Invoice`: Penerbitan rincian tagihan/kwitansi resmi, diskon/koreksi terotorisasi, dan pemisahan tagihan pasien umum vs klaim penjamin.
  * `Payment`: Pencatatan pelunasan pembayaran (tunai, non-tunai/QRIS/transfer, piutang penjamin) dan laporan tutup kasir harian.

### 3.7 `INT-BPJS` — BPJS Kesehatan Interoperability Adapter
Modul isolasi khusus untuk seluruh komunikasi dengan layanan web BPJS Kesehatan.
* **Sub-modul:**
  * `VClaim`: Cek kepesertaan, referensi diagnosa/poli/faskes, data rujukan masuk/keluar, dan dukungan pengajuan klaim.
  * `Antrean FKRTL`: Sinkronisasi jadwal dokter, kode booking antrean, dan pembaruan *task ID* waktu tunggu pelayanan.
  * `iCare`: Akses riwayat pelayanan kesehatan peserta BPJS untuk membantu pertimbangan klinis dokter.
  * `SEP`: Penerbitan, pembaruan, dan pembatalan Surat Eligibilitas Peserta (SEP) yang terhubung ke `REG`.

### 3.8 `INT-SS` — SATUSEHAT Interoperability Adapter
Modul isolasi khusus untuk pertukaran data kesehatan berbasis standar **HL7 FHIR R4** ke platform SATUSEHAT Kementerian Kesehatan.
* **Sub-modul:**
  * `SATUSEHAT`: Manajemen token OAuth2, pemetaan identitas organisasi/praktisi/pasien (IHS Number), pengiriman sumber daya FHIR (*Patient*, *Encounter*, *Condition*, *Observation*, *Procedure*, *MedicationRequest*, *MedicationDispense*), serta mekanisme *retry queue* untuk pengiriman asinkron.

### 3.9 `BI` — Management Dashboard & Operational Analytics
Menyajikan ringkasan kinerja klinik bagi manajemen tanpa membebani basis data transaksional utama.
* **Sub-modul:**
  * `Dashboard`: Ringkasan indikator harian/bulanan (kunjungan aktif, waktu tunggu rata-rata, okupansi poli).
  * `Revenue`: Laporan pendapatan per unit/poli, per penjamin (Umum vs BPJS), dan tren kas.
  * `Patient`: Statistik demografi pasien, kunjungan baru vs lama, dan distribusi penyakit terbanyak (10 besar ICD-10).
  * `Performance`: Kinerja layanan spesialis (Obgyn, Anak, Umum), produktivitas dokter, perputaran stok farmasi, dan tingkat keberhasilan sinkronisasi BPJS/SATUSEHAT.

---

## 4. End-to-End Core Clinical & Administrative Flow

Alur lintas modul berikut menjadi tulang punggung transaksi utama di klinik:

```text
[1. PAT] Cari / Buat Identitas Pasien (No. RM unik)
    │
    ▼
[2. REG] Buat Registrasi Kunjungan + Nomor Antrean (+ Penerbitan SEP jika BPJS via INT-BPJS)
    │
    ▼
[3. CLN] Pemeriksaan TTV (Perawat/Bidan) ──► Asesmen SOAP, Diagnosis ICD-10, Tindakan (Dokter)
    │                                                │
    │ (Jika ada resep)                               │ (Tindakan & Jasa)
    ▼                                                ▼
[4. PHA] Telaah Resep & Dispensing Obat ─────► [5. BIL] Agregasi Tagihan, Invoice & Pembayaran
                                                     │
                                                     ▼
                                     [6. INT-SS / INT-BPJS / BI]
                            Sinkronisasi FHIR SATUSEHAT & Pembaruan Analitik
```

---

## 5. Key Architecture Decisions (ADR Summary)

Keputusan arsitektur berikut mengikat seluruh pengembangan pada Fase 1 dan seterusnya:

| ID | Keputusan Arsitektur | Alasan & Dampak Teknis |
| :--- | :--- | :--- |
| **ADR-001** | **Modular Monolith sebagai Arsitektur Awal** | Menghindari kompleksitas jaringan *microservices* di tahap awal, menjamin transaksi atomik antar modul (`CLN`–`PHA`–`BIL`), serta meminimalkan biaya server. Batas antar modul dijaga ketat melalui folder domain terpisah. |
| **ADR-002** | **PostgreSQL sebagai Basis Data Relasional Utama** | Mendukung integritas referensial ketat, indeks komposit untuk pencarian pasien cepat, tipe data `JSONB` untuk metadata fleksibel (seperti payload log integrasi), dan partisi tabel *audit log*. |
| **ADR-003** | **Outbox Pattern & Queue Asinkron untuk `INT-BPJS` dan `INT-SS`** | Gangguan jaringan atau latensi API BPJS/SATUSEHAT tidak boleh memblokir pelayanan pasien di loket atau ruang dokter. Semua pengiriman eksternal dicatat ke tabel antrean (*outbox*) dan diproses ulang otomatis bila gagal. |
| **ADR-004** | **Pemisahan `PAT` (Identitas) dan `REG` (Kunjungan)** | Satu pasien memiliki satu No. RM permanen, namun dapat memiliki banyak kunjungan (`Encounter`). Struktur ini wajib agar riwayat medis longitudinal terjaga dan siap untuk ekspansi Rawat Inap. |
| **ADR-005** | **Immutable Append-Only Audit Trail** | Setiap akses baca/tulis pada data pasien (`PAT`), rekam medis (`CLN`), resep (`PHA`), dan koreksi tagihan (`BIL`) dicatat tanpa boleh diubah atau dihapus oleh pengguna aplikasi biasa. |
| **ADR-006** | **Data Konvensi & Penomoran Terstandar** | Seluruh entitas transaksional menggunakan UUID/ULID sebagai *primary key* internal dan nomor dokumen terformat untuk tampilan operasional (No. RM, No. Registrasi, No. Resep, No. Invoice). |

---

## 6. Data Conventions & Identification Standards

Untuk menjaga konsistensi lintas modul sejak awal pengembangan:

1. **Primary Key Internal:** Gunakan `UUID v7` (atau `UUID v4`) pada seluruh tabel utama agar aman dari tebakan urutan ID di URL/API (*IDOR prevention*) dan siap untuk sinkronisasi terdistribusi.
2. **Format Nomor Operasional (Human-Readable):**
   * **Nomor Rekam Medis (`PAT`):** `RM-XXXXXX` (6–8 digit sekuensial dengan *zero-padding*, unik per fasilitas).
   * **Nomor Registrasi (`REG`):** `REG-YYYYMMDD-XXXX` (contoh: `REG-20261202-0001`).
   * **Nomor Resep (`PHA`):** `RX-YYYYMMDD-XXXX`.
   * **Nomor Invoice (`BIL`):** `INV-YYYYMMDD-XXXX`.
3. **Standar Kode Klinis & Interoperabilitas:**
   * **Diagnosis:** ICD-10.
   * **Tindakan Medis:** ICD-9-CM (dipetakan ke master tarif internal klinik).
   * **Standar Pertukaran Data:** HL7 FHIR R4 (mengikuti profil *Indonesia Core / SATUSEHAT*).
4. **Standar Waktu & Mata Uang:**
   * Seluruh *timestamp* disimpan dalam format `UTC` (`TIMESTAMPTZ`) di basis data dan dikonversi ke zona waktu lokal klinik (`Asia/Jakarta` / WIB) pada lapisan antarmuka.
   * Nilai moneter (`BIL`, `PHA`) disimpan menggunakan tipe `NUMERIC(15,2)` atau satuan terkecil bilangan bulat untuk menghindari galat pembulatan *floating-point*.

---

## 7. Security, Privacy & Compliance Architecture

Selaras dengan prinsip keamanan pada `README.md` dan `docs/blueprint.md`:

* **Authentication & Session Security:** Autentikasi berbasis token berumur pendek (*short-lived access token*) dengan mekanisme rotasi *refresh token*, pembatasan percobaan login (*rate limiting*), dan kebijakan kata sandi kuat.
* **Granular RBAC (Role-Based Access Control):** Otorisasi diperiksa pada setiap *endpoint* API berdasarkan matriks `Role -> Permission` dan cakupan unit/poli (*least-privilege access*). Misalnya, staf kasir dapat melihat rincian tagihan (`BIL`), tetapi tidak dapat membaca catatan klinis detail (`CLN`).
* **Audit Logging:** Mencatat `actor_user_id`, `role`, `action` (`CREATE`, `READ`, `UPDATE`, `DELETE`, `EXPORT`), `module`, `resource_type`, `resource_id`, `ip_address`, `user_agent`, dan ringkasan perubahan nilai (*before/after*) pada data sensitif.
* **Secrets & Environment Management:** Seluruh kredensial basis data, *consumer key/secret* BPJS, dan *client ID/secret* SATUSEHAT disimpan exclusively di *environment variables* / *secret manager*, dan dilarang keras masuk ke repositori Git.
* **Development & Testing Data Policy:** Lingkungan pengembangan (*development* dan *staging*) **wajib menggunakan data *dummy* / sintetik**. Dilarang mengunggah atau menguji menggunakan NIK, nama, atau rekam medis pasien nyata.

---

## 8. Recommended Reference Repository Structure

Struktur direktori repositori GitHub diselaraskan langsung dengan kode domain arsitektur:

```text
sim-klinik-fkrtl/
├── README.md                        # Ringkasan proyek, tata kelola & alur tim AI
├── docs/
│   ├── blueprint.md                 # Master blueprint & strategi pengembangan
│   ├── architecture.md              # Dokumen arsitektur fondasi ini
│   ├── database-schema.md           # ERD & spesifikasi tabel lintas modul
│   ├── adr/                         # Catatan keputusan arsitektur (ADR-001, dst.)
│   └── specs/                       # Spesifikasi rinci 8-komponen per modul
│       ├── 01-core.md
│       ├── 02-pat.md
│       ├── 03-reg.md
│       ├── 04-cln.md
│       ├── 05-pha.md
│       ├── 06-bil.md
│       ├── 07-int-bpjs.md
│       ├── 08-int-ss.md
│       └── 09-bi.md
├── backend/
│   └── src/
│       ├── modules/
│       │   ├── core/                # User, Role, Organization, Master, Audit Log
│       │   ├── pat/                 # Patient, Patient Identity
│       │   ├── reg/                 # Registration, Appointment, Queue
│       │   ├── cln/                 # Medical Record, Diagnosis, Procedure, Clinical Notes
│       │   ├── pha/                 # Prescription, Dispensing, Inventory
│       │   ├── bil/                 # Billing, Payment, Invoice
│       │   ├── int-bpjs/            # VClaim, Antrean FKRTL, iCare, SEP
│       │   ├── int-ss/              # SATUSEHAT FHIR adapter
│       │   └── bi/                  # Dashboard, Revenue, Patient, Performance
│       └── shared/                  # Middleware RBAC, Audit Logger, Outbox Worker, Utils
├── frontend/
│   └── src/
│       ├── features/                # Modul UI selaras dengan domain (core, pat, reg, cln, dll.)
│       └── shared/                  # Komponen UI, auth guard, API client
└── tests/
    ├── fixtures/                    # Data dummy pasien, resep, tarif, & simulasi respons API
    └── integration/                 # Pengujian alur lintas modul
```

---

## 9. Phased Implementation Roadmap

Pengembangan dilakukan bertahap sesuai urutan ketergantungan modul untuk meminimalkan *rework* dan menjaga efisiensi sumber daya:

1. **Phase 1 — Foundation & Architecture Planning (Current Phase):**
   * Finalisasi `docs/blueprint.md` dan `docs/architecture.md`.
   * Penyusunan spesifikasi modul fondasi (`01-core.md`, `02-pat.md`, `03-reg.md`) dan skema basis data inti.
2. **Phase 2 — Core Patient & Registration MVP (`CORE` + `PAT` + `REG`):**
   * Implementasi autentikasi, RBAC, *audit log*, master poli/dokter/tarif, manajemen identitas pasien (No. RM), registrasi kunjungan, dan antrean klinik.
3. **Phase 3 — Outpatient & Specialist Clinical Core (`CLN`):**
   * Implementasi EMR rawat jalan, TTV, SOAP, diagnosis ICD-10, tindakan ICD-9-CM, serta form khusus Poli Kebidanan & Kandungan dan Poli Anak.
4. **Phase 4 — Pharmacy & Billing Integration (`PHA` + `BIL`):**
   * Implementasi e-resep, *dispensing*, manajemen stok/kedaluwarsa obat, serta penagihan terintegrasi dan pembayaran kasir.
5. **Phase 5 — National Healthcare Interoperability (`INT-BPJS` + `INT-SS`):**
   * Integrasi bertahap dengan BPJS Kesehatan (Antrean FKRTL, VClaim, SEP, iCare) dan SATUSEHAT FHIR R4 menggunakan *outbox worker*.
6. **Phase 6 — Management Analytics & Inpatient Expansion (`BI` + Future Inpatient):**
   * Pembangunan dasbor manajemen dan perluasan modul rawat inap (*inpatient admission*, manajemen tempat tidur, catatan keperawatan).

---

## 10. Governance & Change Control

* **Pre-Implementation Gate:** Tidak ada kode modul yang boleh ditulis sebelum dokumen spesifikasi 8-komponen modul tersebut (`docs/specs/XX-<module>.md`) selesai disusun dan ditinjau.
* **Architecture Change Review:** Setiap perubahan pada batas antar modul, skema identitas pasien terpusat, mekanisme keamanan/RBAC, atau pola integrasi eksternal wajib dicatat sebagai ADR baru di `docs/adr/` dan diperbarui di dokumen ini.
