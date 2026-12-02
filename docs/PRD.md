# Product Requirements Document (PRD) — SIM Klinik Utama FKRTL

> **Document Status:** Approved Draft (Phase 1 — Foundation & Requirements)  
> **Repository:** `sim-klinik-fkrtl`  
> **Reference Documents:** `README.md`, `docs/blueprint.md`, `docs/architecture.md`, `docs/architecture-decisions.md`  
> **Last Updated:** December 2026  

---

## 1. Product Overview & Problem Statement

### 1.1 Latar Belakang
**Klinik Utama FKRTL** menyelenggarakan pelayanan kesehatan spesialistik rawat jalan (seperti Kebidanan dan Kandungan, Anak, serta layanan Umum) yang menuntut kecepatan alur pasien, kelengkapan rekam medis elektronik, ketepatan pengelolaan stok farmasi, transparansi penagihan, serta kepatuhan integrasi dengan ekosistem kesehatan nasional (**BPJS Kesehatan** dan **SATUSEHAT**).

Pengelolaan yang terpisah-pisah atau semi-manual berisiko menimbulkan duplikasi Nomor Rekam Medis (No. RM), antrean yang menumpuk, kesalahan pembacaan resep, selisih stok obat, kebocoran penagihan tindakan/obat, serta keterlambatan pelaporan klaim maupun data interoperabilitas.

### 1.2 Visi Produk
Membangun **SIM Klinik Utama FKRTL** sebagai sistem informasi klinik terpadu yang modular, aman, dan mudah digunakan oleh seluruh unit layanan klinik—mulai dari pendaftaran hingga dasbor manajemen—serta siap diperluas untuk layanan rawat inap di masa mendatang.

### 1.3 Sasaran Keberhasilan Produk (*Success Metrics*)
* **Identitas Pasien Tunggal:** 100% pasien terdaftar memiliki satu No. RM unik tanpa duplikasi identitas aktif.
* **Efisiensi Alur Pelayanan:** Waktu pendaftaran hingga masuk antrean poli terkendali dengan status antrean *real-time* yang transparan.
* **Kelengkapan Rekam Medis & E-Resep:** 100% kunjungan rawat jalan terdokumentasi dengan TTV, asesmen klinis, diagnosis terstandar (ICD-10), dan alur resep elektronik ke farmasi.
* **Akurasi Penagihan & Stok:** Seluruh tindakan klinis dan obat yang diserahkan otomatis terakumulasi ke tagihan (`BIL`) dan mengurangi stok batch (`PHA`) secara akurat.
* **Kesiapan Interoperabilitas:** Tingkat keberhasilan sinkronisasi data kunjungan dan klinis ke layanan BPJS Kesehatan dan SATUSEHAT termonitor dan dapat dipulihkan otomatis bila terjadi gangguan jaringan.

---

## 2. Target Users & Personas

| Peran (*Role*) | Modul Utama yang Diakses | Kebutuhan Utama & Tanggung Jawab |
| :--- | :--- | :--- |
| **Super Admin / IT Klinik** | `CORE`, `INT-BPJS`, `INT-SS` | Mengelola akun pengguna, peran & hak akses (RBAC), profil klinik, master poli/dokter/tarif, serta memantau log audit dan antrean integrasi. |
| **Staf Pendaftaran / Admisi** | `PAT`, `REG`, `INT-BPJS` | Mencari atau mendaftarkan pasien baru (No. RM), memverifikasi identitas/kepesertaan BPJS, membuat janji temu, mengelola antrean, dan menerbitkan SEP. |
| **Perawat / Bidan** | `REG`, `CLN` | Memanggil antrean poli, mencatat tanda-tanda vital (TTV), skrining awal, serta membantu dokumentasi keperawatan/kebidanan. |
| **Dokter Spesialis & Dokter Umum** | `CLN`, `PHA`, `INT-BPJS` | Melihat riwayat medis pasien (termasuk riwayat iCare BPJS bila relevan), mengisi asesmen SOAP & form spesialis (Obgyn/Anak), menetapkan diagnosis ICD-10 & tindakan ICD-9-CM, serta menerbitkan e-resep dan rujukan. |
| **Apoteker & Tenaga Teknis Kefarmasian (TTK)** | `PHA` | Menerima e-resep masuk, melakukan telaah resep, menyiapkan & menyerahkan obat (*dispensing*), mencetak etiket, serta mengelola stok masuk/keluar dan tanggal kedaluwarsa. |
| **Staf Kasir / Keuangan** | `BIL` | Memverifikasi rincian tagihan tindakan & obat, menerbitkan *invoice*, memproses pembayaran (tunai/non-tunai/penjamin), dan melakukan tutup kasir harian. |
| **Manajemen / Pimpinan Klinik** | `BI` | Memantau volume kunjungan pasien, kinerja poli spesialis, pendapatan klinik, tren penyakit, serta indikator kepatuhan operasional. |

---

## 3. Scope of Product

### 3.1 In-Scope (Cakupan Pembangunan Bertahap)
1. **Fondasi Sistem & Keamanan (`CORE`):** Autentikasi, RBAC granular, profil organisasi/poli/tenaga medis, master penjamin & tarif, serta *immutable audit trail*.
2. **Manajemen Pasien Terpusat (`PAT`):** Registrasi identitas demografi, penerbitan No. RM otomatis, pemetaan identitas eksternal (NIK, No. Kartu BPJS, IHS SATUSEHAT), dan pencarian cepat.
3. **Registrasi, Janji Temu & Antrean (`REG`):** Pendaftaran kunjungan rawat jalan, penjadwalan praktik dokter, manajemen nomor antrean loket & poli.
4. **Layanan Klinis & EMR (`CLN`):** Dokumentasi TTV, SOAP dokter, form khusus Kebidanan & Kandungan (Obgyn) serta Anak (Pediatri), diagnosis ICD-10, tindakan ICD-9-CM, dan surat rujukan.
5. **Farmasi & Inventori (`PHA`):** E-resep terintegrasi, *dispensing* (non-racikan & racikan), manajemen batch & FEFO (*First Expired, First Out*), serta peringatan stok menipis/kedaluwarsa.
6. **Billing & Keuangan (`BIL`):** Kalkulasi tagihan otomatis dari pelayanan & farmasi, *invoice*, pencatatan pembayaran multi-metode, dan rekonsiliasi harian.
7. **Integrasi BPJS Kesehatan (`INT-BPJS`):** Integrasi VClaim, Antrean FKRTL, iCare, dan pengelolaan SEP sesuai spesifikasi resmi yang berlaku.
8. **Integrasi SATUSEHAT (`INT-SS`):** Pertukaran data pasien, kunjungan, kondisi klinis, observasi, tindakan, dan obat berbasis HL7 FHIR R4.
9. **Dasbor Manajemen (`BI`):** Laporan visual indikator kunjungan, pendapatan, performa layanan spesialis, dan farmasi.

### 3.2 Out-of-Scope pada Fase Awal (Future Expansion)
* **Layanan Rawat Inap (*Inpatient Services*):** Manajemen tempat tidur (*bed management*), admisi rawat inap, CPPT multi-hari, dan gizi rawat inap (disiapkan secara arsitektural pada `REG` dan `CLN`, namun diimplementasikan pada Fase 6).
* **Aplikasi Mobile Mandiri Pasien:** Portal pasien mandiri berbasis aplikasi Android/iOS (pada fase awal pemesanan janji temu dikelola melalui loket/integrasi antrean).

---

## 4. Core User Journeys (Alur Kerja Utama)

### Journey 1: Pendaftaran Pasien Baru & Kunjungan Rawat Jalan
1. Pasien datang ke bagian admisi. Staf mencari data pasien berdasarkan NIK, No. RM, atau nama + tanggal lahir.
2. Jika belum terdaftar, staf melengkapi profil demografi pasien (`PAT`), sistem memvalidasi keunikan NIK, lalu menerbitkan **No. RM** unik.
3. Staf membuat pendaftaran kunjungan (`REG`), memilih poli tujuan (misalnya Poli Kebidanan & Kandungan), dokter praktik, dan penjamin (Umum atau BPJS).
4. Jika pasien BPJS, staf memverifikasi kepesertaan dan menerbitkan **SEP** melalui `INT-BPJS`.
5. Sistem menerbitkan nomor antrean poli dan menempatkan pasien pada daftar tunggu pemeriksaan.

### Journey 2: Pemeriksaan Klinis Spesialis & Peresepan Elektronik
1. Perawat/Bidan memanggil pasien dari antrean poli dan menginput **Tanda-Tanda Vital (TTV)** serta skrining awal pada kunjungan aktif (`CLN`).
2. Dokter membuka rekam medis kunjungan, meninjau riwayat alergi dan kunjungan sebelumnya, lalu mencatat asesmen **SOAP** (serta form khusus Obgyn seperti HPHT/usia kehamilan atau form Anak seperti berat/tinggi badan & riwayat imunisasi).
3. Dokter memilih **Diagnosis (ICD-10)** dan **Tindakan Medis (ICD-9-CM)**; item tindakan otomatis masuk ke draf tagihan (`BIL`).
4. Jika memerlukan obat, dokter membuat **E-Resep** (`PHA`) dan menyelesaikan pemeriksaan. Status kunjungan berpindah ke antrean farmasi/kasir.

### Journey 3: Pelayanan Farmasi & Penyelesaian Pembayaran
1. Apoteker/TTK melihat e-resep masuk pada antrean farmasi (`PHA`), melakukan verifikasi obat, dosis, dan alergi pasien.
2. Petugas menyiapkan obat berdasarkan stok batch FEFO, mencetak etiket, dan mengonfirmasi penyerahan obat (*dispensing*). Stok berkurang otomatis dan biaya obat masuk ke draf tagihan (`BIL`).
3. Pasien menuju kasir (`BIL`). Kasir memeriksa rincian tagihan tindakan + obat, menerbitkan *invoice*, dan mencatat pelunasan pembayaran (untuk pasien umum) atau memverifikasi komponen penjaminan (untuk pasien BPJS/asuransi).
4. Setelah kunjungan selesai, sistem memicu sinkronisasi data klinis dan obat secara asinkron ke **SATUSEHAT (`INT-SS`)** serta memperbarui agregasi **Dasbor Manajemen (`BI`)**.

---

## 5. Functional Requirements per Module

### 5.1 `CORE` — Foundation, Access Control & Master Data
* **FR-CORE-01:** Sistem harus menyediakan login pengguna dengan autentikasi aman dan pengelolaan sesi.
* **FR-CORE-02:** Admin dapat mengatur peran (*Role*) dan matriks izin akses (*Permission*) untuk setiap modul dan tindakan (lihat, tambah, ubah, hapus, cetak/ekspor).
* **FR-CORE-03:** Sistem menyimpan profil klinik utama, daftar poliklinik/unit layanan, jadwal praktik, dan data master tenaga medis (termasuk nomor STR/SIP dan ID eksternal).
* **FR-CORE-04:** Sistem menyimpan master cara bayar/penjamin serta master tarif tindakan dan jasa konsultasi.
* **FR-CORE-05:** Sistem mencatat setiap aktivitas kritis (akses rekam medis, perubahan data pasien, penghapusan/koreksi tagihan) ke dalam *append-only audit log*.

### 5.2 `PAT` — Patient Master & Identity Management
* **FR-PAT-01:** Sistem menghasilkan Nomor Rekam Medis (No. RM) unik secara otomatis untuk setiap pasien baru.
* **FR-PAT-02:** Sistem mendukung penyimpanan dan pencarian berdasarkan No. RM, NIK, No. Kartu BPJS, nama lengkap, tanggal lahir, dan nomor telepon.
* **FR-PAT-03:** Sistem menampilkan peringatan potensi duplikasi data apabila ditemukan kesamaan NIK atau kombinasi nama lengkap + tanggal lahir.
* **FR-PAT-04:** Sistem mencatat informasi alergi obat/makanan dan riwayat penyakit kronis dasar pada profil utama pasien agar selalu terlihat di layar klinis dan farmasi.

### 5.3 `REG` — Registration, Appointment & Queue
* **FR-REG-01:** Staf pendaftaran dapat membuat kunjungan baru yang terhubung ke satu identitas pasien (`PAT`), poli tujuan, dokter, dan penjamin.
* **FR-REG-02:** Sistem mendukung penjadwalan janji temu (*appointment*) berdasarkan kuota dan jadwal praktik dokter.
* **FR-REG-03:** Sistem menghasilkan nomor antrean pendaftaran dan nomor antrean per poliklinik secara otomatis, serta melacak perubahan status antrean (`Menunggu`, `Dipanggil`, `Diperiksa`, `Farmasi`, `Kasir`, `Selesai`, `Batal`).

### 5.4 `CLN` — Clinical Services & Medical Record
* **FR-CLN-01:** Perawat/Bidan dapat mencatat TTV (tekanan darah, nadi, suhu, laju napas, berat badan, tinggi badan, saturasi oksigen) dan keluhan utama.
* **FR-CLN-02:** Dokter dapat mengisi catatan SOAP terstruktur dan riwayat perjalanan penyakit.
* **FR-CLN-03:** Sistem menyediakan templat khusus layanan spesialis minimal untuk **Kebidanan & Kandungan** (riwayat obstetri GPA, HPHT, HPL, pemeriksaan ANC/USG) dan **Anak** (grafik/catatan antropometri tumbuh kembang dan riwayat imunisasi).
* **FR-CLN-04:** Dokter dapat mencari dan menetapkan diagnosis utama/sekunder menggunakan referensi **ICD-10** serta tindakan menggunakan **ICD-9-CM**.
* **FR-CLN-05:** Dokter dapat membuat surat rujukan eksternal atau rencana kontrol ulang pasien.
* **FR-CLN-06:** Rekam medis kunjungan yang telah dikunci (*finalized*) tidak dapat ditimpa langsung; perbaikan hanya dapat dilakukan melalui mekanisme **adendum/revisi tercatat**.

### 5.5 `PHA` — Pharmacy & Inventory
* **FR-PHA-01:** Dokter dapat mengirim e-resep (obat satuan maupun racikan) langsung ke antrean farmasi.
* **FR-PHA-02:** Layar farmasi menampilkan peringatan otomatis apabila obat yang diresepkan berbenturan dengan catatan alergi pasien di `PAT`.
* **FR-PHA-03:** Sistem mengelola master obat/alkes, penerimaan barang (*stock in*), penyesuaian stok (*stock opname*), pelacakan nomor *batch*, dan tanggal kedaluwarsa dengan rekomendasi **FEFO**.
* **FR-PHA-04:** Sistem memberikan indikator visual untuk stok di bawah batas minimum dan obat yang mendekati tanggal kedaluwarsa.

### 5.6 `BIL` — Billing, Invoice & Payment
* **FR-BIL-01:** Sistem secara otomatis menghimpun komponen biaya dari pendaftaran, konsultasi dokter, tindakan medis (`CLN`), dan penyerahan obat (`PHA`) sesuai penjamin pasien.
* **FR-BIL-02:** Kasir dapat menerbitkan *invoice* terformat, menerapkan diskon/koreksi yang memiliki otorisasi, dan mencatat pembayaran parsial maupun lunas.
* **FR-BIL-03:** Sistem menyediakan laporan rekapitulasi penerimaan kas harian per shift/kasir dan per metode pembayaran.

### 5.7 `INT-BPJS` — BPJS Kesehatan Interoperability
* **FR-BPJS-01:** Sistem mendukung pengecekan status kepesertaan dan rujukan pasien melalui layanan **VClaim**.
* **FR-BPJS-02:** Sistem mendukung penerbitan, pembaruan, dan pembatalan **SEP** yang tertaut langsung ke data registrasi kunjungan (`REG`).
* **FR-BPJS-03:** Sistem menyinkronkan jadwal praktik dokter, kode booking antrean, dan pengiriman *task ID* waktu pelayanan ke **Antrean FKRTL**.
* **FR-BPJS-04:** Dokter dapat mengakses informasi riwayat pelayanan peserta melalui integrasi **iCare** sesuai hak akses klinis.

### 5.8 `INT-SS` — SATUSEHAT Interoperability
* **FR-SS-01:** Sistem mengelola autentikasi OAuth2 dan pemetaan ID IHS untuk organisasi, lokasi/poli, tenaga medis, dan pasien.
* **FR-SS-02:** Sistem mengirimkan sumber daya HL7 FHIR R4 (*Encounter*, *Condition*, *Observation*, *Procedure*, *MedicationRequest*, *MedicationDispense*) secara asinkron melalui *outbox queue* setelah kunjungan berjalan/selesai.
* **FR-SS-03:** Admin dapat memantau status sinkronisasi per kunjungan dan memicu pengiriman ulang apabila terjadi kegagalan validasi.

### 5.9 `BI` — Management Dashboard & Reporting
* **FR-BI-01:** Sistem menampilkan ringkasan harian dan rentang tanggal untuk jumlah kunjungan pasien (baru vs lama) dan distribusi per poliklinik.
* **FR-BI-02:** Sistem menyajikan laporan pendapatan berdasarkan poliklinik, dokter, dan jenis penjamin.
* **FR-BI-03:** Sistem menampilkan daftar 10 besar diagnosis (ICD-10) serta indikator pemakaian obat terbanyak di farmasi.

---

## 6. Non-Functional Requirements (NFR)

| Kategori | Persyaratan Teknis & Operasional |
| :--- | :--- |
| **Keamanan & Privasi** | Kontrol akses berbasis peran (RBAC) di setiap *endpoint* API; enkripsi komunikasi menggunakan HTTPS/TLS; penyimpanan kredensial sensitif terenkripsi; kepatuhan larangan penggunaan data pasien nyata pada lingkungan pengembangan/pengujian. |
| **Auditabilitas** | Seluruh operasi baca/tulis pada rekam medis dan transaksi keuangan tercatat lengkap beserta identitas pengguna, waktu kejadian, dan rincian perubahan. |
| **Keandalan (*Reliability*)** | Gangguan pada layanan eksternal (BPJS/SATUSEHAT) tidak boleh menghentikan transaksi pendaftaran, pemeriksaan klinis, farmasi, maupun kasir internal klinik. |
| **Performa** | Pencarian data pasien berdasarkan No. RM atau NIK harus memberikan hasil dalam waktu kurang dari **1 detik**; pemuatan layar operasional utama kurang dari **2 detik** pada jaringan lokal klinik. |
| **Maintainability** | Kode mengikuti struktur modular pada `docs/architecture.md`, dilengkapi dokumentasi spesifikasi per modul (`docs/specs/`) dan pengujian otomatis untuk alur kritis. |
| **Skalabilitas Masa Depan** | Skema basis data kunjungan (`REG`) dan catatan klinis (`CLN`) dirancang siap menampung alur rawat inap (*inpatient*) tanpa merombak tabel master pasien (`PAT`). |

---

## 7. Release Milestones & Prioritization

Sesuai strategi bertahap pada `docs/blueprint.md` dan `docs/architecture.md`:

* **Milestone 1 (Foundation & Patient Core):** `CORE` + `PAT` + `REG` (Login, RBAC, Master Poli/Dokter/Tarif, No. RM, Pendaftaran & Antrean).
* **Milestone 2 (Clinical & Specialist EMR):** `CLN` (TTV, SOAP, Form Obgyn & Anak, ICD-10, ICD-9-CM, Rujukan).
* **Milestone 3 (Pharmacy & Billing):** `PHA` + `BIL` (E-Resep, Dispensing, Stok FEFO, Invoice & Pembayaran).
* **Milestone 4 (National Interoperability):** `INT-BPJS` + `INT-SS` (VClaim, Antrean FKRTL, SEP, iCare, dan SATUSEHAT FHIR R4).
* **Milestone 5 (Analytics & Inpatient Readiness):** `BI` (Dasbor Manajemen) serta persiapan ekspansi modul Rawat Inap.

---

## 8. Open Risks & Mitigation

1. **Risiko Duplikasi Data Pasien:** Ditangani melalui validasi NIK/identitas saat registrasi (`PAT`) dan fitur penggabungan catatan (*patient merge*) terotorisasi oleh admin.
2. **Risiko Selisih Stok Obat:** Ditangani melalui transaksi atomik pemotongan stok berbasis batch (`FEFO`) saat konfirmasi *dispensing* dan pembatalan resep yang diaudit.
3. **Risiko Perubahan Spesifikasi API Eksternal:** Ditangani melalui isolasi penuh pada modul `INT-BPJS` dan `INT-SS` (`ADR-007`) serta pengiriman asinkron berbasis *outbox* (`ADR-003`).