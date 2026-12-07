# SIM Klinik Utama FKRTL

Sistem Informasi Manajemen Klinik Utama FKRTL (*Modular Monolith*) yang dirancang untuk mendukung pelayanan rawat jalan dan spesialis (Kebidanan & Kandungan, Anak, Umum), administrasi pasien, farmasi, penagihan/kasir, interoperabilitas nasional (**BPJS Kesehatan** dan **SATUSEHAT**), serta pelaporan/dasbor manajemen. Ekspansi rawat inap merupakan tahap lanjutan, bukan prasyarat peluncuran awal.

---

## 1. Ringkasan & Tujuan Proyek

* **Layanan Terpadu:** Menghubungkan alur pendaftaran, rekam medis elektronik (EMR), e-resep dan farmasi, penagihan/kasir, serta analitik manajemen dalam satu sistem terstruktur.
* **Layanan Spesialis & Ekspansi:** Mendukung pelayanan Poli Kebidanan & Kandungan, Poli Anak, dan Poli Umum sejak awal, dengan fondasi data yang dapat diperluas ke rawat inap, manajemen tempat tidur, dan catatan keperawatan.
* **Interoperabilitas Standar:** Menyiapkan lapisan adaptor terisolasi untuk integrasi BPJS Kesehatan dan SATUSEHAT (FHIR R4) berbasis *outbox pattern* agar gangguan eksternal tidak menghentikan pelayanan lokal.
* **Efisiensi & Keamanan:** Menggunakan pendekatan *modular monolith* dengan TypeScript (`NestJS`, `Next.js`, `PostgreSQL` + `Prisma`), kontrol akses berbasis peran (`RBAC`), *audit log*, dan pemisahan ketat data sintetik (*dummy*) selama pengembangan.

---

## 2. Pemetaan Modul & Kode Domain

Sistem dibagi ke dalam sembilan modul inti sesuai spesifikasi arsitektur dan basis data:

| Kode Modul | Nama Domain | Cakupan Utama |
| :--- | :--- | :--- |
| **`CORE`** | Foundation, Security & Master Data | Autentikasi, peran & hak akses (`RBAC`), profil faskes, poli, tenaga medis, tarif layanan, dan *audit log* |
| **`PAT`** | Patient Master & Identity | Identitas pasien tunggal, No. RM otomatis (`RM-XXXXXX`), pencegahan duplikasi, multi-identitas, riwayat alergi |
| **`REG`** | Registration, Appointment & Queue | Janji temu, pendaftaran kunjungan (`REG-YYYYMMDD-XXXX`), nomor antrean harian per poli, status antrean |
| **`CLN`** | Clinical Services & EMR | TTV/antropometri, SOAP, asesmen spesialis (Obgyn & Anak), diagnosis ICD-10, tindakan, finalisasi & *addendum* |
| **`PHA`** | Pharmacy & Medication | E-resep (`RX-YYYYMMDD-XXXX`), telaah & *dispensing* FEFO, penerimaan dan penyesuaian stok, kedaluwarsa, mutasi stok |
| **`BIL`** | Billing, Invoice & Payment | Akumulasi biaya, penerbitan *invoice*, pembayaran, status lunas/cicil, *void* berizin |
| **`INT-BPJS`** | BPJS Kesehatan Adapter | Lapisan adaptor layanan BPJS (kepesertaan/rujukan/SEP, Antrean FKRTL, iCare) melalui *outbox* |
| **`INT-SS`** | SATUSEHAT Adapter | Interoperabilitas HL7 FHIR R4, pemetaan ID sumber daya, dan pengiriman asinkron melalui *outbox* |
| **`BI`** | Management Dashboard & Analytics | Dasbor & laporan *read-only* (kunjungan, pendapatan, diagnosis, stok/kedaluwarsa, kinerja) |

---

## 3. Arsitektur & Stack Teknologi

* **Pola Arsitektur:** *Modular Monolith* dengan batas domain jelas dan *Anti-Corruption Layer* untuk integrasi eksternal.
* **Bahasa & Runtime:** TypeScript (`strict: true`) di atas Node.js LTS.
* **Backend & Database:** NestJS + PostgreSQL 16+ + Prisma ORM (termasuk *outbox* PostgreSQL untuk pengiriman asinkron).
* **Frontend:** Next.js (App Router) + React + Tailwind CSS / komponen UI.
* **Infrastruktur:** Docker Compose untuk pengembangan lokal; staging dan produksi harus ditetapkan terpisah dengan backup dan kontrol akses.

---

## 4. Prototype UI Terpisah

Route [`/prototype`](apps/web/src/app/prototype/page.tsx) mengemas prototype interaktif sebagai halaman terpisah di frontend Next.js. Route ini memakai data fiktif dan state lokal browser saja; ia tidak memanggil API NestJS, tidak menulis ke database, dan tidak menggantikan dashboard `/dashboard` yang tetap memakai koneksi API yang sudah ada. Checklist perilaku UI demo dan gerbang integrasinya ada di [`TODO.md`](TODO.md), sebagai pelengkap dokumen ini dan [`docs/blueprint.md`](docs/blueprint.md)—bukan pengganti roadmap teknis, spesifikasi domain, atau kriteria go-live.

Gunakan hanya data sintetis di halaman prototype. Alur demo seperti resep, dispensing, tagihan, laboratorium, dan pengingat bukan transaksi klinik operasional; integrasi ke API memerlukan kontrak, otorisasi, pengujian, dan persetujuan terpisah.

---

## 5. Peran AI & Tata Kelola Pengembangan

Pengembangan dapat dibantu AI, dengan persetujuan manusia pada setiap tahap penting:

* **AI sebagai pendukung:** Membantu menyusun dokumentasi, spesifikasi, kode, uji, dan analisis.
* **Review tambahan:** Gunakan reviewer manusia atau alat lain untuk second opinion, edge case, keamanan, dan kualitas sebelum *merge*.
* **Keputusan manusia (*Human-in-the-Loop*):** Persetujuan perubahan arsitektur, hasil UAT klinik, perubahan integrasi eksternal, dan rilis produksi tetap berada pada pemilik proyek serta penanggung jawab klinik.

---

## 6. Alur Kerja Pengembangan & Repositori

1. Tetapkan kebutuhan, alur kerja nyata, keputusan arsitektur, dan definisi penerimaan (`docs/PRD.md`, `docs/architecture.md`, `docs/architecture-decision.md`, `docs/database-schema.md`, `docs/technology-stack.md`).
2. Susun dan validasi spesifikasi kesembilan domain di `docs/specs/` bersama penanggung jawab klinis dan administrasi.
3. Implementasikan bertahap berdasarkan dependensi: fondasi `CORE` → `PAT` → `REG` → `CLN` → `PHA`/`BIL` → `INT-BPJS`/`INT-SS` → `BI`.
4. Validasi migrasi, unit/integration/end-to-end test, keamanan, dan build pada data sintetik serta database disposable.
5. Tinjau setiap perubahan melalui PR yang terpisah per cakupan; jalankan CI dan security scanning sebelum *merge*.
6. Deploy ke staging, lakukan UAT dan simulasi prosedur operasional; produksi hanya setelah semua kriteria *go-live* disetujui.

---

## 7. Prinsip Keamanan & Kepatuhan Data

* **Data dummy selama pengembangan:** Dilarang memasukkan data pasien asli (NIK, nomor kartu BPJS, nama/alamat nyata, rekam medis) ke prompt AI, seed, fixture, log, atau repository pengembangan.
* **Perlindungan kredensial:** Jangan pernah men-*commit* password, secret key, token, atau file `.env` berisi rahasia. Gunakan secret store dan kredensial sandbox saat pengujian integrasi.
* **Kontrol akses dan audit:** Terapkan *least privilege* (`RBAC`), validasi input ketat, pembatasan akses rekam medis, serta audit log untuk aktivitas sensitif.
* **Pemindaian keamanan:** Otomatiskan pemindaian dependency, secret, dan kode sumber di CI; triase hasil sebelum rilis dan rotasi credential bila terpapar.

### Konfigurasi API lokal

Untuk PostgreSQL lokal, tetapkan `POSTGRES_PASSWORD` di environment atau file `.env` di akar repo sebelum menjalankan `docker compose up -d postgres`. Compose hanya membuka port PostgreSQL di `127.0.0.1`. Gunakan sandi yang sama pada `DATABASE_URL` di `apps/api/.env`. Pada volume lama, ubah sandi role di PostgreSQL secara terpisah karena variabel Compose hanya dipakai saat inisialisasi volume.

Salin `apps/api/.env.example` menjadi `apps/api/.env`, isi `DATABASE_URL`, lalu buat secret JWT acak dengan `openssl rand -base64 48` dan tetapkan nilainya sebagai `JWT_SECRET`. API menolak untuk start jika secret kosong atau lebih pendek dari 32 byte. Untuk provisioning admin pertama, isi `ADMIN_EMAIL` dan `ADMIN_PASSWORD` di environment seed; password harus minimal 16 karakter. Gunakan secret manager pada server dan jangan menaruh password nyata di file contoh, dokumentasi, log, atau Git. Seed menolak konfigurasi admin yang tidak lengkap sebelum menulis ke database, dan tidak mengganti password akun admin yang sudah ada ketika dijalankan ulang. Kredensial demo lama dinonaktifkan oleh seed. Jangan pernah menambahkan file `.env` ke Git.

Untuk deployment, tetapkan `NODE_ENV=production` dan isi `CORS_ALLOWED_ORIGINS` dengan daftar origin frontend HTTPS yang persis, dipisahkan koma. Frontend dan API harus berada dalam situs yang sama agar cookie refresh `SameSite=Strict` dapat dikirim. Untuk akses lokal, gunakan hostname yang sama untuk frontend dan API, misalnya `localhost` pada kedua layanan.

Isi `TRUSTED_PROXY_CIDRS` hanya dengan alamat reverse proxy yang menerima koneksi API, atau CIDR khusus proxy. Proxy di tepi jaringan harus membuang header forwarding dari klien sebelum menulis alamat klien dan protokol yang benar. Kosongkan pengaturan ini bila koneksi langsung ke API.

Terapkan migrasi Prisma sebelum menyalakan API baru. Access token berlaku 15 menit, sesi web dapat diperbarui hingga 8 jam sejak login, dan logout mencabut sesi di server. Pengguna dengan token versi lama perlu login kembali.

### Alur klinik OBGYN

- Seed baru menyediakan `POLI-OBGYN` (Poli Kebidanan dan Kandungan). Untuk membuat akun Sp.OG saat provisioning, isi `OBGYN_DOCTOR_EMAIL`, `OBGYN_DOCTOR_NAME`, dan `OBGYN_DOCTOR_PASSWORD`. Seed tidak mengubah akun dokter atau poli lama yang telah dipakai.
- Setelah migrasi Prisma, RME menyediakan HPHT, G/P/A, usia kehamilan, TFU, DJJ, dan temuan USG per kunjungan. Usia kehamilan diisi petugas klinis dan perubahan pasca-tanda tangan memakai addendum.
- Pada modul pendaftaran, buat atau pilih janji temu, konfirmasi persetujuan pasien, lalu salin draf pengingat untuk dikirim manual melalui WhatsApp. Draf memuat jadwal kunjungan. Pengiriman dan persetujuan tidak dicatat oleh aplikasi, dan alur ini belum terhubung ke WhatsApp Business API.

---

## 8. Roadmap Penyelesaian hingga Siap Diaplikasikan

Roadmap berikut adalah urutan kerja dan kriteria penerimaan, bukan pernyataan bahwa seluruh fitur sudah selesai. Status di bawah merupakan snapshot saat roadmap ditulis; ubah setelah setiap PR, UAT, atau keputusan klinik.

**Arti status:**
- **Tersedia sebagian:** kode atau dokumen awal ada, tetapi belum lulus seluruh kriteria penerimaan.
- **Perlu diselesaikan:** pekerjaan atau verifikasi penting masih terbuka.
- **Gerbang rilis:** tidak boleh dilewati sebelum bukti dan persetujuan yang diminta tersedia.

### Fase 0 — Kebutuhan, alur klinik, dan penerimaan bisnis

**Pekerjaan:** Validasi alur pasien baru/lama, umum/BPJS, kunjungan, spesialis, resep, tagihan, pembatalan/koreksi, laporan, dan skenario gangguan. Tetapkan peran pengguna, data wajib, tarif, jam layanan, kebijakan akses, retensi data, dan pemilik keputusan. Verifikasi spesifikasi BPJS/SATUSEHAT dari sumber resmi saat integrasi dimulai.

**Selesai bila:** Pemilik klinik dan perwakilan pendaftaran, tenaga klinis, farmasi, kasir, dan admin menyetujui proses serta kriteria penerimaan; kebutuhan konseptual ditandai jelas sebagai belum terverifikasi sampai disetujui.

**Status:** Dokumentasi kebutuhan/arsitektur tersedia, tetapi persetujuan operasional formal masih harus dipastikan.

### Fase 1 — Fondasi repo, build, dan migrasi database

**Pekerjaan:** Pertahankan build API/web yang dapat direproduksi, Prisma schema, baseline dan migrasi berurutan, CI, seed dummy, serta instruksi instalasi baru dan adopsi database existing.

**Selesai bila:** Instalasi database kosong berhasil; simulasi upgrade pada salinan mempertahankan data; schema setelah migrasi cocok dengan Prisma; backup/restore sudah diuji pada lingkungan non-produksi; CI lulus.

**Status saat ini:** PR #3 telah digabung ke `main` pada commit `9db7f64`; CI untuk head PR lulus. Build API/web, migrasi fresh/upgrade disposable, dan integration test awal PHA/BIL telah lulus. **Database existing hanya boleh di-baseline setelah kecocokan schema diverifikasi**; lihat `docs/database-migrations.md`. Temuan audit dependency API tetap ditriase terpisah.

### Fase 2 — Keamanan, identitas, dan tata kelola data

**Pekerjaan:** Uji login/session, RBAC pada setiap endpoint dan tindakan, pemisahan tenant/unit bila diperlukan, akses minimum, audit akses dan perubahan, masking log, kebijakan secret, pembatasan ekspor, serta prosedur insiden/rotasi kredensial. Tambahkan pemindaian dependency, secret, dan SAST di CI; tambahkan DAST sesuai ketersediaan aplikasi uji.

**Selesai bila:** Matriks role-to-action disetujui dan diuji; akses tanpa hak ditolak; temuan high/critical ditangani atau mendapat pengecualian formal yang terbatas; tidak ada secret/data pasien dalam repo atau log; prosedur backup dan pemulihan akses tersedia.

**Status saat ini:** Perubahan keamanan autentikasi telah digabungkan ke `main`; pengujian keamanan menyeluruh dan security scanning otomatis masih perlu dilengkapi.

### Fase 3 — Master pasien, pendaftaran, janji temu, dan antrean (`CORE`, `PAT`, `REG`)

**Pekerjaan:** Lengkapi master poli/dokter/jadwal/penjamin/tarif; pencarian dan pencegahan duplikasi pasien; registrasi pasien baru/lama; perubahan identitas dengan audit; janji temu, antrean, pembatalan, dan penanganan kunjungan berulang.

**Selesai bila:** Alur front desk dari pencarian pasien sampai antrean tercakup dalam end-to-end test untuk pasien umum dan BPJS (mock hingga integrasi sandbox tersedia); nomor operasional unik pada kondisi bersamaan; koreksi dan pembatalan meninggalkan audit trail.

**Status saat ini:** Modul fondasi dan domain awal tersedia; cakupan test end-to-end dan penerimaan petugas belum dibuktikan penuh.

### Fase 4 — Rekam medis elektronik dan alur klinis (`CLN`)

**Pekerjaan:** Validasi TTV/antropometri, SOAP, alergi/riwayat, ICD-10, tindakan, rujukan/kontrol, penguncian rekam medis, addendum, serta formulir Obgyn dan Anak sesuai kebutuhan klinik.

**Selesai bila:** Alur perawat/bidan → dokter → finalisasi/rujukan diuji per role; rekam medis terkunci tidak dapat ditimpa diam-diam; koreksi tercatat sebagai addendum; tenaga klinis menyetujui formulir dan urutannya.

**Status saat ini:** Modul awal tersedia; validasi klinis, spesialis, dan uji alur penuh masih perlu dilakukan.

### Fase 5 — Farmasi, stok, invoice, dan kasir (`PHA`, `BIL`)

**Pekerjaan:** Lengkapi master obat, penerimaan, batch/FEFO, stok opname/penyesuaian, telaah resep, dispensing, pembatalan/koreksi, invoice dari jasa/tindakan/obat, pembayaran multi-metode, diskon/void berizin, bukti pembayaran, rekonsiliasi shift, dan laporan kas.

**Selesai bila:** Transaksi stok dan uang konsisten pada kondisi gagal/bersamaan; perubahan dapat ditelusuri; hasil invoice dan rekonsiliasi cocok dengan skenario yang disetujui apoteker dan kasir; prosedur koreksi transaksi terdokumentasi.

**Status saat ini:** Alur awal PHA/BIL tersedia; integration test layanan PHA/BIL untuk FEFO, stok, audit, invoice, pembayaran, void, idempotensi dan konkurensi telah lulus. UAT UI, rekonsiliasi kas penuh, dan persetujuan pengguna tetap diperlukan.

### Fase 6 — Integrasi BPJS dan SATUSEHAT (`INT-BPJS`, `INT-SS`)

**Pekerjaan:** Konfirmasi spesifikasi resmi dan prasyarat klinik; siapkan credential sandbox melalui secret store; implementasikan autentikasi, mapping, payload, timeout, idempotensi, outbox worker, retry/backoff, dead-letter/manual retry, masking, monitoring, dan penanganan gangguan. Uji VClaim/SEP, Antrean FKRTL, iCare, serta resource FHIR yang diwajibkan dan disetujui.

**Selesai bila:** Contract test berjalan pada sandbox resmi menggunakan data dummy; setiap sukses/gagal dapat ditelusuri dan dikirim ulang dengan aman; prosedur manual saat provider down tersedia; pemilik integrasi menyetujui sebelum credential atau endpoint produksi dipakai.

**Status saat ini:** BPJS berada pada mode mock/outbox tanpa dispatcher live. SATUSEHAT membentuk payload dan antrean lokal; OAuth2, worker, dan pengiriman eksternal belum tersedia. Belum siap untuk transaksi live.

### Fase 7 — Dasbor, laporan, dan kontrol angka (`BI`)

**Pekerjaan:** Tetapkan definisi metrik bersama manajemen/keuangan; batasi data menurut role; validasi filter waktu, poli, dokter, penjamin, obat, dan diagnosis; uji ekspor dan rekonsiliasi terhadap sumber transaksi.

**Selesai bila:** Laporan dapat direkonsiliasi dengan buku kas/transaksi dan definisi disetujui; akses ekspor tercatat; waktu respons memenuhi target yang disepakati. Optimalkan indeks atau materialized view hanya berdasarkan pengukuran beban.

**Status saat ini:** Query/report awal tersedia, namun perhitungan masih langsung dan belum menjadi materialized view; validasi definisi dan beban belum selesai.

### Fase 8 — Jaminan kualitas, keamanan, performa, dan pemulihan

**Pekerjaan:** Tambahkan unit/integration/end-to-end test lintas alur, uji konkurensi dan batas akses, dependency review, secret scanning, SAST/DAST, pengujian beban, observability, alert, backup terjadwal, restore drill, dan prosedur respons insiden.

**Selesai bila:** Quality/security gate CI wajib pada PR; temuan berisiko ditriase; target performa dan pemulihan (RPO/RTO) disetujui dan diuji; log/telemetri tidak membocorkan data sensitif.

**Status saat ini:** CI dasar sudah memvalidasi Prisma, migrasi, PHA/BIL, dan build. Security scanning, cakupan E2E luas, load test, observability operasional, serta restore drill masih perlu ditambahkan.

### Fase 9 — Staging, pelatihan, dan UAT klinik (**gerbang rilis**)

**Pekerjaan:** Deploy versi kandidat ke staging terpisah; uji migrasi dan rollback; latih role pengguna; lakukan UAT memakai data sintetis atau data uji yang secara resmi disetujui dan diamankan; simulasikan koneksi provider gagal, pasien duplikat, koreksi rekam medis, stok kritis, selisih kas, dan pemulihan backup.

**Selesai bila:** Semua skenario penerimaan ditandatangani pemilik proses; tidak ada defect blocker/high yang terbuka; akun, credential, backup, monitoring, runbook, dukungan pengguna, dan rencana rollback telah diperiksa.

**Status saat ini:** Belum dinyatakan selesai; memerlukan lingkungan staging dan tim klinik untuk UAT.

### Fase 10 — Pilot dan go-live produksi (**gerbang rilis**)

**Pekerjaan:** Tetapkan tanggal/jendela rilis dan penanggung jawab; lakukan backup final dan verifikasi restore; terapkan migrasi yang telah dilatih; mulai dengan unit/layanan terbatas bila sesuai; pantau error, antrean integrasi, akses, transaksi, dan indikator klinik; siapkan prosedur penghentian/rollback.

**Selesai bila:** Pemilik klinik menyetujui hasil pilot dan risiko residual; data awal direkonsiliasi; dukungan/eskalasi berjalan; backup, keamanan, integrasi, dan kepatuhan diverifikasi untuk lingkungan produksi.

**Status saat ini:** Belum siap untuk go-live produksi. Keberhasilan build dan test pada database disposable tidak cukup untuk menyatakan aplikasi layak operasional.

### Fase 11 — Pengembangan lanjutan setelah layanan rawat jalan stabil

Pertimbangkan rawat inap, manajemen tempat tidur, CPPT multi-hari, gizi, klaim/INA-CBG, portal pasien, dan perluasan mobile hanya setelah kebutuhan, dampak klinis, biaya, serta tata kelola datanya disetujui. Jangan memasukkannya ke rilis awal tanpa scope dan acceptance criteria baru.

---

## 9. Urutan Prioritas Pekerjaan Berikutnya

1. Review dan selesaikan PR fitur yang memuat modul, baseline migrasi, integration test, serta CI; pertahankan PR keamanan terpisah dan merge hanya setelah review pemilik repo.
2. Tutup gap alur `CORE`/`PAT`/`REG`/`CLN` dengan test lintas modul dan validasi UI bersama petugas klinik.
3. Tambahkan security scanning otomatis ke CI serta tetapkan gate temuan dan proses pengecualian.
4. Lengkapi test/UAT `PHA`/`BIL`, termasuk rekonsiliasi kas, koreksi transaksi, dan alur UI.
5. Dengan persetujuan klinik, mulai integrasi BPJS/SATUSEHAT di sandbox resmi; jangan aktifkan pengiriman live sebelum kontrak, kredensial, mapping, dan prosedur gagal disetujui.
6. Siapkan staging, backup/restore drill, observability, pelatihan, dan dokumen operasi sebelum pilot.
7. Jadwalkan go-live hanya setelah gerbang Fase 9 dan 10 disetujui pemilik klinik.

**Status prioritas per 2026-12-04:** Prioritas 1 (PR #3) selesai setelah merge. Prioritas 2 sedang dikerjakan: integration test HTTP CORE/PAT/REG/CLN lulus pada PostgreSQL disposable baru; panel PAT/REG/CLN tersambung ke dashboard dan build web lulus. UAT bersama petugas klinik masih **belum dilakukan**. Gunakan [checklist UAT CORE/PAT/REG/CLN](docs/uat-core-pat-reg-cln.md); jangan menandai alur operasional selesai tanpa hasil serta persetujuan petugas.

## 10. Definisi “Siap Diaplikasikan”

Aplikasi baru dapat disebut siap operasional setelah seluruh syarat berikut dibuktikan, bukan hanya karena berhasil dibangun:

- Alur rawat jalan inti telah lulus test otomatis dan UAT semua role; keputusan klinis tetap berada pada tenaga kesehatan.
- Kontrol akses, audit, privasi, keamanan, secret handling, backup, pemulihan, dan logging telah diuji pada lingkungan target.
- Migrasi database baru maupun upgrade telah dilatih pada staging yang cocok; backup dan rollback terverifikasi.
- Integrasi eksternal hanya diaktifkan sesuai persetujuan dan hasil uji resmi; bila belum tersedia, status mock/pending dinyatakan jelas dan prosedur manual ada.
- Performa, pemantauan, alert, dukungan, pelatihan, runbook, dan penanggung jawab operasional tersedia.
- Pemilik klinik menyetujui hasil UAT, risiko residual, serta rencana go-live dan rollback.

**Peringatan:** Jangan menjalankan `migrate reset`, `prisma db push`, atau menandai baseline applied secara membabi buta pada database yang berisi data. Ikuti `docs/database-migrations.md`, pastikan kecocokan schema, dan lakukan backup serta uji pemulihan sebelum deployment.


### Runtime dan gerbang keamanan CI

Gunakan Node.js 22 LTS (`.nvmrc`). Backend tetap NestJS 11, tetapi build memakai `npm --prefix apps/api run build` (TypeScript compiler, tanpa Nest CLI). Jalankan hasil build dengan `npm --prefix apps/api start`; development dengan `npm run api:dev` (Node watch + ts-node). CI menguji startup dan restart watch menggunakan database sintetis, serta audit dependensi frontend/backend dengan ambang moderate.

Administrator repository: di Settings → Rules → Rulesets, lindungi `main` dengan pull request wajib, status checks `api` dan `web` wajib lulus, branch harus up-to-date, larang force push dan penghapusan, tanpa bypass rutin. Jika hanya satu maintainer, jangan mewajibkan approval dari reviewer yang tidak tersedia. Verifikasi ruleset aktif sebelum merge. Pengaturan ini tidak diterapkan oleh perubahan README.
