# Architecture Decision Records (ADR) — SIM Klinik Utama FKRTL

> **Document Status:** Approved Draft (Phase 1 — Foundational Design)  
> **Repository:** `sim-klinik-fkrtl`  
> **Reference Documents:** `README.md`, `docs/blueprint.md`, `docs/architecture.md`  
> **Last Updated:** December 2026  

---

## 1. Purpose & Governance

Dokumen ini mencatat seluruh **Keputusan Arsitektur Utama (*Architecture Decision Records* / ADR)** untuk **SIM Klinik Utama FKRTL**. Sesuai aturan tata kelola pada `docs/blueprint.md`, setiap keputusan arsitektur wajib didokumentasikan sebelum implementasi kode dan ditinjau ulang apabila diusulkan perubahan besar.

### Format Status ADR
* **Proposed:** Masih dalam diskusi dan belum disetujui.
* **Accepted:** Disetujui dan wajib dipatuhi oleh seluruh modul/tim pengembang.
* **Superseded:** Digantikan oleh ADR yang lebih baru (tetap disimpan sebagai catatan historis).

---

## 2. Summary Index of ADRs

| ID | Judul Keputusan Arsitektur | Status | Domain Terdampak |
| :--- | :--- | :--- | :--- |
| **ADR-001** | Pola Arsitektur Modular Monolith pada Fase Awal | Accepted | Seluruh Sistem |
| **ADR-002** | Penggunaan PostgreSQL sebagai Basis Data Relasional Utama | Accepted | Seluruh Sistem |
| **ADR-003** | Outbox Pattern & Antrean Asinkron untuk Integrasi BPJS & SATUSEHAT | Accepted | `INT-BPJS`, `INT-SS`, `REG`, `CLN`, `PHA` |
| **ADR-004** | Pemisahan Entitas Identitas Pasien (`PAT`) dan Kunjungan (`REG`) | Accepted | `PAT`, `REG`, `CLN`, `BIL`, `INT-SS` |
| **ADR-005** | Immutable Append-Only Audit Trail untuk Kepatuhan Medis & Keuangan | Accepted | `CORE`, `PAT`, `CLN`, `PHA`, `BIL` |
| **ADR-006** | Strategi Penomoran Kunci Internal (UUID) & Nomor Operasional Terformat | Accepted | Seluruh Sistem |
| **ADR-007** | Isolasi Lapisan Adaptor Eksternal (*Anti-Corruption Layer*) | Accepted | `INT-BPJS`, `INT-SS` |
| **ADR-008** | Kebijakan Pemisahan Lingkungan & Data Sintetik (*Dummy Data Only*) | Accepted | Seluruh Sistem & QA |

---

## 3. Detailed Architecture Decision Records

### ADR-001: Pola Arsitektur Modular Monolith pada Fase Awal

* **Status:** Accepted
* **Context:**  
  SIM Klinik Utama FKRTL mencakup berbagai domain (pendaftaran, rekam medis spesialis, farmasi, kasir, integrasi BPJS/SATUSEHAT, hingga analitik). Memecah sistem menjadi *microservices* sejak hari pertama akan menambah kompleksitas jaringan, orkestrasi kontainer, transaksi terdistribusi, serta membengkakkan biaya infrastruktur dan waktu pengembangan.
* **Decision:**  
  Menggunakan pola **Modular Monolith** dengan pemisahan batas domain yang tegas (`CORE`, `PAT`, `REG`, `CLN`, `PHA`, `BIL`, `INT-BPJS`, `INT-SS`, `BI`). Komunikasi antar-modul di dalam aplikasi dilakukan melalui *service interface* internal atau *in-process domain events*, tanpa mengakses tabel milik modul lain secara langsung.
* **Consequences:**  
  * **Positif:** Transaksi lintas modul (seperti penyelesaian tindakan klinis, pemotongan stok farmasi, dan pembuatan tagihan) tetap atomik (*ACID*), lebih mudah di-*debug*, dan hemat biaya server.
  * **Negatif / Mitigasi:** Memerlukan disiplin ketat saat *code review* agar pengembang (atau AI *coding agent*) tidak membuat ketergantungan sirkular antar-folder modul.

---

### ADR-002: Penggunaan PostgreSQL sebagai Basis Data Relasional Utama

* **Status:** Accepted
* **Context:**  
  Sistem memerlukan integritas referensial yang tinggi untuk data medis, stok obat, dan transaksi keuangan, sekaligus membutuhkan fleksibilitas menyimpan payload JSON untuk pencatatan respons API eksternal (BPJS/SATUSEHAT) dan *audit trail*.
* **Decision:**  
  Menetapkan **PostgreSQL** sebagai satu-satunya mesin basis data relasional utama pada fase awal, dengan pemisahan skema logis atau awalan tabel berdasarkan modul (misalnya `core_*`, `pat_*`, `reg_*`, `cln_*`, `pha_*`, `bil_*`, `int_*`).
* **Consequences:**  
  * **Positif:** Mendukung penuh transaksi *ACID*, *row-level locking* (penting untuk mencegah perebutan stok obat di `PHA` dan nomor antrean di `REG`), indeks komposit untuk pencarian pasien cepat, serta tipe data `JSONB`.
  * **Negatif / Mitigasi:** Query analitik berat untuk modul `BI` harus menggunakan indeks teroptimasi atau *materialized views* agar tidak mengganggu performa operasional loket dan poli.

---

### ADR-003: Outbox Pattern & Antrean Asinkron untuk Integrasi BPJS & SATUSEHAT

* **Status:** Accepted
* **Context:**  
  Layanan eksternal seperti BPJS Kesehatan (VClaim, Antrean FKRTL, iCare, SEP) dan SATUSEHAT memiliki potensi latensi tinggi atau gangguan waktu henti (*downtime*) di luar kendali klinik. Proses pelayanan pasien di loket, poliklinik, dan farmasi tidak boleh terhenti total hanya karena API eksternal lambat atau gagal merespons.
* **Decision:**  
  Menerapkan **Transactional Outbox Pattern** dan *background worker* dengan mekanisme *exponential backoff retry* untuk pengiriman data yang bersifat pelaporan/sinkronisasi (seperti pengiriman *Encounter*, *Condition*, *Observation*, *Procedure*, dan *MedicationDispense* ke SATUSEHAT, serta pembaruan *task ID* Antrean FKRTL). Untuk proses yang membutuhkan validasi langsung di loket (seperti cek kepesertaan VClaim atau penerbitan SEP), sistem menyediakan *fallback* pencatatan tertunda (*pending sync*) yang dapat diproses ulang tanpa menghalangi triase darurat/pelayanan.
* **Consequences:**  
  * **Positif:** Ketahanan sistem (*resilience*) tinggi, tidak ada data sinkronisasi yang hilang saat koneksi terputus, dan waktu respons antarmuka pengguna tetap cepat.
  * **Negatif / Mitigasi:** Membutuhkan dasbor pemantauan antrean integrasi (*sync status monitor*) agar staf admin dapat melihat dan memicu ulang pengiriman yang gagal validasi data.

---

### ADR-004: Pemisahan Entitas Identitas Pasien (`PAT`) dan Kunjungan (`REG`)

* **Status:** Accepted
* **Context:**  
  Pasien klinik dapat berkunjung berulang kali ke berbagai poliklinik spesialis (Kebidanan & Kandungan, Anak, Umum) dan di masa depan dapat menjalani rawat inap. Menyimpan identitas pasien berulang di setiap transaksi pendaftaran akan memicu duplikasi Nomor Rekam Medis (No. RM) dan memecah riwayat klinis.
* **Decision:**  
  Memisahkan secara tegas entitas **Master Pasien (`PAT`)**—yang memegang satu No. RM unik permanen dan identitas eksternal terverifikasi (NIK, No. Kartu BPJS, ID IHS SATUSEHAT)—dari entitas **Kunjungan / Encounter (`REG`)**. Setiap kedatangan menciptakan catatan kunjungan baru yang merujuk ke `patient_id` yang sama, dengan atribut `service_type` (misalnya `OUTPATIENT`, dan siap untuk `INPATIENT` di masa depan).
* **Consequences:**  
  * **Positif:** Riwayat medis longitudinal pasien utuh lintas waktu dan poli, selaras dengan model sumber daya *Patient* dan *Encounter* pada HL7 FHIR R4 (SATUSEHAT), serta siap untuk ekspansi rawat inap.
  * **Negatif / Mitigasi:** Fitur pencarian dan deteksi duplikasi saat registrasi pasien baru harus ketat (validasi kombinasi NIK, nama, dan tanggal lahir) sebelum menerbitkan No. RM baru.

---

### ADR-005: Immutable Append-Only Audit Trail untuk Kepatuhan Medis & Keuangan

* **Status:** Accepted
* **Context:**  
  Rekam medis elektronik, peresepan obat, dan transaksi keuangan klinik memiliki risiko hukum, klinis, dan audit yang tinggi. Sistem harus mampu membuktikan siapa yang mengakses atau mengubah data sensitif dan kapan hal itu terjadi.
* **Decision:**  
  Membangun mekanisme *audit trail* terpusat di modul `CORE` yang bersifat **append-only** (hanya boleh ditambah, dilarang diubah atau dihapus melalui aplikasi). Perubahan pada data klinis yang sudah difinalisasi tidak menimpa catatan lama secara diam-diam, melainkan dicatat sebagai revisi/adendum dengan jejak waktu dan identitas tenaga medis.
* **Consequences:**  
  * **Positif:** Memenuhi standar akuntabilitas rekam medis elektronik dan memudahkan investigasi selisih kas atau stok obat.
  * **Negatif / Mitigasi:** Pertumbuhan ukuran tabel log akan cepat; diperlukan strategi pengarsipan atau partisi tabel berdasarkan bulan/tahun.

---

### ADR-006: Strategi Penomoran Kunci Internal (UUID) & Nomor Operasional Terformat

* **Status:** Accepted
* **Context:**  
  ID internal berurutan (*auto-increment integer*) mudah ditebak pada URL/API sehingga rentan terhadap celah keamanan *Insecure Direct Object Reference* (IDOR). Namun di sisi lain, staf klinik dan pasien membutuhkan nomor dokumen yang singkat, mudah dibaca, dan terstruktur untuk operasional harian.
* **Decision:**  
  Menggunakan **UUID** sebagai *primary key* internal pada seluruh tabel basis data dan parameter API, sambil menyediakan kolom terindeks khusus untuk **Nomor Operasional Terformat** yang dihasilkan secara atomik di sisi *backend* (contoh: `RM-000001`, `REG-20261202-0001`, `RX-20261202-0001`, `INV-20261202-0001`).
* **Consequences:**  
  * **Positif:** Keamanan API lebih kuat terhadap enumerasi ID, sekaligus menjaga kenyamanan operasional loket, poli, farmasi, dan kasir.
  * **Negatif / Mitigasi:** Pembuatan nomor sekuensial harian harus menggunakan mekanisme penguncian (*sequence/lock*) di PostgreSQL agar tidak terjadi nomor ganda saat dua loket mendaftarkan pasien di detik yang sama.

---

### ADR-007: Isolasi Lapisan Adaptor Eksternal (*Anti-Corruption Layer*)

* **Status:** Accepted
* **Context:**  
  Spesifikasi API BPJS Kesehatan (enkripsi LZString/AES, format payload khusus) dan SATUSEHAT (standar HL7 FHIR R4, terminologi SNOMED-CT/LOINC/KFA) sering mengalami pembaruan versi dari pihak regulator.
* **Decision:**  
  Menempatkan seluruh logika autentikasi eksternal, transformasi format data, pemetaan kode terminologi, dan pemanggilan HTTP eksternal secara eksklusif di dalam modul `INT-BPJS` dan `INT-SS`. Modul inti (`PAT`, `REG`, `CLN`, `PHA`) hanya bekerja dengan model data internal klinik.
* **Consequences:**  
  * **Positif:** Perubahan spesifikasi API BPJS atau SATUSEHAT cukup ditangani di dalam modul adaptor terkait tanpa menyentuh alur kerja dokter, perawat, atau kasir.
  * **Negatif / Mitigasi:** Memerlukan tabel pemetaan referensi kode (*terminology mapping table*) di `CORE` atau modul integrasi untuk menerjemahkan kode internal klinik ke standar eksternal.

---

### ADR-008: Kebijakan Pemisahan Lingkungan & Data Sintetik (*Dummy Data Only*)

* **Status:** Accepted
* **Context:**  
  Pengembangan aplikasi ini melibatkan kolaborasi dengan berbagai alat bantu AI dan pengujian lintas lingkungan. Kebocoran data pasien asli (NIK, diagnosis, nomor telepon) merupakan pelanggaran privasi dan regulasi perlindungan data pribadi.
* **Decision:**  
  Memisahkan secara fisik dan konfigurasi antara lingkungan **Development**, **Staging/Sandbox**, dan **Production**. Seluruh pengembangan, pengujian otomatis, maupun sesi tanya-jawab/review kode dengan AI **wajib menggunakan data sintetik (*dummy*)**. Kredensial API BPJS/SATUSEHAT pada tahap pengembangan hanya boleh mengarah ke server *development/sandbox* resmi.
* **Consequences:**  
  * **Positif:** Nol risiko paparan data pasien nyata selama siklus pengembangan perangkat lunak.
  * **Negatif / Mitigasi:** Tim pengembang perlu menyiapkan *seeder* data *dummy* yang realistis (mencakup skenario pasien umum, BPJS, poli Obgyn, poli Anak, dan stok farmasi) di direktori `tests/fixtures/`.
