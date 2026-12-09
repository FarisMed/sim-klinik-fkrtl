# Laporan UAT Phase 2A

## Ringkasan dan keputusan

**NOT READY FOR MERGE.** CI pada implementasi akhir meluluskan seluruh job dan 43 tes Chromium. UAT manusia serta verifikasi akses tingkat objek dan koleksi terisi tetap menjadi gate penerimaan. UAT mencakup shell dashboard, sesi tujuh role, antrean, Copilot pasif, dan isolasi infrastruktur pengujian. Tidak ada otorisasi merge atau deployment.

## Repositori dan lingkungan

| Item | Bukti |
|---|---|
| Repositori dan PR | FarisMed/sim-klinik-fkrtl, PR #16, base `main` |
| Branch | `feature/ai-ready-healthcare-workspace` |
| Baseline terverifikasi | `4ea8af5413639fb423a34f766a62bbd72a1811b1` |
| Commit implementasi yang diuji lokal | `58eddab667dde23db22ff30d9fe3653344d8f1fe` |
| Commit implementasi final yang diuji CI | `103ab517e270a8231f5f1cd5d5a079562b148c92` |
| Tanggal | 8 Desember 2026 |
| Lokal | Windows, Node.js 22.23.5, PostgreSQL 16.11, Next.js 15.5.29, Playwright 1.65.2, Axe-core 4.14.1, Chromium 159.0.8154.6 (build 1255) |
| Fixture | Tujuh akun sintetis, satu pasien, satu poli, satu kunjungan/antrean per tanggal klinik Asia/Jakarta. Tidak ada resep atau tagihan sintetis. |
| Database | Port 55432 loopback, database bertanda provisioning, schema `public`, pemeriksaan read-only sebelum migrasi. |
| Environment | API dan Next menggunakan allowlist OS, JWT acak, CORS lokal, BPJS mock dan penolakan file dotenv. |
| Jaringan | Route browser membatasi origin, Node TCP lokal dibatasi. CI menambahkan namespace Linux loopback-only untuk aplikasi dan database. |

## Disposisi 15 temuan

| ID | Prioritas | Masalah dan tindakan | Bukti | Status |
|---|---|---|---|---|
| SEC-UAT-01 | P1 | Migrasi mendahului pemeriksaan data. Periksa identitas, katalog, riwayat migrasi, drift dan seluruh tabel. | Bootstrap kosong dan pristine berhasil. Database sintetis yang sudah digunakan ditolak dengan digest schema dan data tetap sama. | Terverifikasi lokal |
| SEC-UAT-02 | P1 | Konfigurasi diwariskan. API dan Next memakai allowlist dan menolak dotenv. | Uji sentinel ENV-01–06 dan startup sintetis. | Terverifikasi lokal |
| SEC-UAT-03 | P1 | Backend dapat memakai jaringan host. Tambahkan batas socket Node dan namespace CI. | HTTP/Fetch sintetis diblokir lokal. CI #36 dan #37 lulus pemeriksaan interface dan rute sebelum startup. | Terverifikasi lokal dan CI |
| SEC-UAT-04 | P2 | Trace bisa merekam kredensial. Ganti unggahan dengan ringkasan status tujuh hari. | Field report lokal dan ZIP kegagalan #36 diperiksa. CI #38 menghasilkan ringkasan sukses dengan masa simpan tujuh hari. | Terverifikasi |
| QA-01 | P1 | Navigasi role lebih luas daripada guard. Buat karakterisasi tujuh role. | Matriks di bawah. | Karakterisasi Phase 2B |
| QA-02 | P2 | Pemeriksaan responsif terbatas. Tambah lima skenario perwakilan. | Matriks viewport. | Sebagian |
| QA-03 | P1 | Skenario autentikasi negatif belum tercakup. Tambah tes browser dan API. | AUTH-N01–10 termasuk kedaluwarsa sesi. | Terverifikasi lokal |
| QA-04 | P2 | Antrean berulang dan respons lama dapat menimpa state. Stabilkan dependensi dan abaikan respons lama. | Regresi GET, filter, refresh manual dan rerender. Respons lebih lama yang ditahan lalu dilepas tidak menimpa filter terbaru di CI #38. | Terverifikasi |
| ACC-01 | P1 | Review manual belum lengkap. Tambah navigasi keyboard dan Axe registrasi, periksa enam tangkapan layar. | Bagian aksesibilitas. | Sebagian |
| CI-01 | P1 | Status required checks belum dipastikan. Pertahankan nama job dan gate. | Ruleset Protect Main aktif. `browser-uat` belum menjadi required check. | Terverifikasi, keputusan owner |
| DOC-01 | P1 | Laporan akhir dibutuhkan. | Dokumen ini. | Tersedia |
| DOC-02 | P2 | Deskripsi PR menggambarkan fase awal. | Riwayat dan hasil Phase 2A.2 dicantumkan pada PR #16. | Diterbitkan |
| SEC-UI-01 | P1 | Link modul dapat terlihat meski API menyangkal. | Tujuh role sesuai guard selama baseline read. | Karakterisasi Phase 2B |
| SEC-UI-02 | P1 | Dashboard mengirim GET tanpa pemilihan role/modul. | 84 observasi GET awal. Semua denial sesuai kontrak dan memiliki bentuk error generik. | Karakterisasi Phase 2B |
| SEC-UI-03 | P1 | Data lama bisa dipertahankan ketika refresh gagal. | Ringkasan KPI dikosongkan pada 401/403/offline yang diinjeksikan. Koleksi lain masih dipertahankan dalam implementasi. | Sebagian |

## Hasil keamanan dan fungsional

| ID | Uji dan ekspektasi | Hasil dan bukti |
|---|---|---|
| DB-SAFE-01–04 | URL salah, host eksternal, nama DB atau user salah harus ditolak. | PASS, uji allowlist. |
| DB-SAFE-05–06 | Marker hilang atau versi di luar PostgreSQL 16 harus ditolak. | PASS, identitas tersimulasi. |
| DB-SAFE-07 | Baris di luar fixture harus ditolak sebelum penulisan. | PASS, uji mock read-only dan penolakan database sintetis bekas pakai. Digest schema/data sebelum dan sesudah sama. |
| DB-SAFE-08 | Database baru bertanda harus diterima. | PASS, 8 migrasi dan drift bersih. |
| DB-SAFE-09 | Database pristine yang telah disemai harus diterima. | PASS, bootstrap `--seed-only` kedua dan startup Playwright pertama. |
| DB-SAFE-10 | Objek atau schema tidak dikenal harus ditolak. | PASS pada mock katalog untuk tabel asing dan objek executable. |
| ENV-01–06 | Sentinel database, provider, proxy, endpoint, dan dotenv tidak memengaruhi runtime. | PASS untuk helper produksi-sintetis dengan nilai palsu. File uji ditolak berdasarkan nama. |
| ENV-07 | Aplikasi mulai dengan konfigurasi sintetis. | PASS, browser memuat dashboard dan health membaca database. |
| NET-01–02 | Browser hanya memakai origin lokal, API memakai PostgreSQL. | PASS dalam browser lokal dan boot Prisma. |
| NET-03–06 | HTTP eksternal, BPJS, SATUSEHAT dan AI harus diblokir. | PASS untuk HTTP Node dan Fetch pada nama `.example.invalid`. Namespace Linux dibuktikan melalui CI. |
| NET-07 | Copilot pasif tanpa request eksternal. | PASS, browser memantau origin selama interaksi. |
| AUTH positif | Login, restorasi dan logout. | PASS pada baseline lokal fase ini. |
| AUTH-N01–05, N07 | Password salah, user tidak dikenal, dashboard terlindungi, API tanpa token atau token salah, restorasi gagal. | PASS pada browser lokal, HTTP 401 untuk autentikasi negatif. |
| AUTH-N06, N08 | Rotasi dan logout menolak token/cookie sebelumnya. | PASS. Setelah logout, token akses juga menerima 401 karena guard memeriksa sesi persisten. |
| AUTH-N09 | Sesi persisten kedaluwarsa dengan JWT yang masih valid. | PASS. Token valid sebelum sesi diubah menjadi kedaluwarsa, lalu akses dan refresh menerima 401. Kedaluwarsa alami JWT 15 menit belum diuji. |
| AUTH-N10 | Limit akun sintetis dan `Retry-After`. | PASS. Percobaan salah ke-15 menghasilkan 429. |
| QUEUE-01–07 | Baris tersedia, loading selesai, refresh filter dan manual, rerender stabil. | PASS di CI #38. Tes memakai respons GET yang benar-benar diterima, batas request untuk seluruh rangkaian, dan jendela tenang setelah rerender. Uji respons tertunda juga lulus. |

Validasi Windows pada commit implementasi menjalankan 42 tes browser, terdiri dari 18 tes baseline dan 24 tambahan. Sebanyak 42 lulus, tanpa gagal atau skip. Kesebelas tes keamanan harness dan ketiga tes kontrak sumber web juga lulus. Build API dan web, pembuatan klien Prisma 5.22.0, serta dua suite integrasi backend lokal lulus.

CI #38 pada commit implementasi final menjalankan 18 tes browser baseline dan 25 tambahan. Sebanyak 43 lulus, 0 gagal, 0 skip. Sebelas tes keamanan harness dan tiga tes kontrak sumber web lulus. Job API meluluskan audit dependensi, Prisma validate/generate/migrate/status/drift, integrasi, preservasi upgrade, build dan smoke test startup/watch. Job web meluluskan instalasi, audit dependensi, tes kontrak dan build.

## Responsif dan aksesibilitas

| Modul | Viewport | Overflow dan clipping | Tindakan yang diuji | Status |
|---|---:|---|---|---|
| Ringkasan dan Copilot | 320, 375, 768, 1024, 1440, 1920 | Tanpa overflow halaman, panel bawah di 320/375 dan kanan pada empat lebar lain | Buka, tutup, layout stabil | PASS |
| Pasien | 320 | Tanpa overflow halaman, sel tabel dapat digulir | Cari pasien dan ubah pilihan jenis kelamin | PASS |
| Registrasi | 375 | Tanpa overflow halaman, kontrol masuk viewport saat digulir | Baris antrean, filter dan tombol daftar | PASS |
| Klinis | 768 | Tanpa overflow halaman ketika form SOAP dibuka | Pilih kunjungan, isi Subjective sintetis, lihat tombol simpan | PASS di CI #38 untuk kontrol. Penyimpanan dilakukan di suite integrasi backend. |
| Farmasi | 375 | Tanpa overflow halaman pada tabel kosong | Tabel dan refresh | PASS sebagian, aksi resep terisi belum tercakup |
| Billing | 768 | Tanpa overflow halaman pada tabel kosong | Tabel dan tombol Generate Invoice | PASS sebagian, pembayaran tagihan terisi belum tercakup |
| Manajemen | 1440 | Tanpa overflow halaman pada layar BI | Pemilih dataset dan tombol ekspor terlihat | PASS untuk layout dan akses kontrol |

Otomatis. Axe memeriksa overview dan Copilot di 375/1440 serta aturan nama kontrol pada registrasi 375. Chromium menguji Enter, Tab, Shift+Tab, Escape, fokus kembali, pembukaan ulang dan fokus latar yang dicegah modal. Uji login memeriksa elemen alert.

Visual. Enam tangkapan sintetis dengan Copilot terbuka diperiksa. Tombol tutup dan teks panel terlihat. Overlay mengaburkan area di belakangnya sesuai desain. Sidebar pada tangkapan 320/375 hanya terlihat sebagian karena posisi scroll saat membuka panel. Tangkapan layar ini tidak mencakup dropdown native, popover atau semua formulir.

Hasil Axe hanya mencakup aturan yang dijalankan. Pemeriksaan manual yang masih diperlukan:

- [ ] Screen reader mengumumkan nama dialog, perubahan status, dan pesan kesalahan.
- [ ] Navigasi keyboard lengkap per modul dan urutan fokus saat berpindah layar.
- [ ] Zoom browser dan keterbacaan teks aktif pada viewport kecil.
- [ ] Kontrol native serta clipping dropdown dan popover.
- [ ] Alur klinis dengan pengguna yang berwenang dan fixture sintetis.

## Matriks RBAC dan risiko

A = ADMIN, R = REGISTRATION, D = DOCTOR, N = NURSE, P = PHARMACY, C = CASHIER, M = MANAGEMENT. Kolom role memberi hasil GET aktual untuk endpoint dashboard awal. Semua role mengirim setiap GET di matriks. Angka 200 adalah akses yang diperbolehkan oleh guard saat ini dan 403 adalah denial generik. Tabel ini mencatat kontrak runtime yang diamati.

| Endpoint `/api/v1` | A | R | D | N | P | C | M |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| /core/units | 200 | 200 | 200 | 200 | 200 | 200 | 200 |
| /pha/medicines | 200 | 403 | 200 | 200 | 200 | 200 | 403 |
| /pha/prescriptions | 200 | 403 | 200 | 200 | 200 | 200 | 403 |
| /bil/invoices | 200 | 403 | 403 | 403 | 403 | 200 | 200 |
| /int-bpjs/vclaim/sep | 200 | 200 | 403 | 403 | 403 | 403 | 403 |
| /int-bpjs/antrean/tasks | 200 | 200 | 200 | 200 | 200 | 403 | 403 |
| /int-bpjs/logs | 200 | 403 | 403 | 403 | 403 | 403 | 403 |
| /int-ss/syncs | 200 | 403 | 200 | 403 | 200 | 403 | 200 |
| /bi/executive-summary | 200 | 403 | 403 | 403 | 403 | 403 | 200 |
| /bi/visits/by-polyclinic | 200 | 403 | 403 | 403 | 403 | 403 | 200 |
| /bi/diagnoses/top | 200 | 403 | 403 | 403 | 403 | 403 | 200 |
| /bi/revenue/breakdown | 200 | 403 | 403 | 403 | 403 | 403 | 200 |

| Modul | Sidebar teramati dan pintasan menurut sumber | Izin baca atau tindakan yang ditinjau |
|---|---|---|
| Overview | Semua | KPI A/M, daftar unit untuk semua sesi valid |
| Pasien | A/R/D/N/P/C | GET pasien untuk role tersebut, POST A/R |
| Registrasi | A/R/D/N | GET antrean A/R/D/N, GET registrasi juga P/C, POST A/R |
| Klinis | A/D/N | GET dan simpan encounter A/D/N, penandatanganan D |
| Farmasi | Semua | GET resep A/D/N/P/C, penyerahan P/A |
| Billing | Semua | GET tagihan A/C/M, perubahan A/C |
| BPJS | Semua | SEP A/R, antrean A/R/D/N/P, log A |
| SATUSEHAT | Semua | Daftar sinkronisasi A/D/P/M |
| BI | Semua | GET dataset, refresh dan ekspor A/M |

UI menampilkan lima modul bagi semua role, termasuk role yang ditolak oleh API untuk sebagian data modul itu. Dashboard juga mengambil koleksi yang diizinkan saat pengguna berada di overview. Kedua pola memperluas lokasi data yang disimpan di state dan menghasilkan denial yang dapat dihindari. Tidak ada payload data pada 403 dalam matriks. Fixture kosong membatasi kesimpulan untuk akses tingkat objek, tagihan, resep, payload integrasi, dan tindakan tulis.

Penolakan sesudah refresh gagal ditinjau dengan injeksi 401, 403 dan kegagalan jaringan ke ringkasan. State ringkasan dikosongkan. Pergantian REGISTRATION ke MANAGEMENT melalui logout menghapus layar pasien dan nama fixture dari DOM. Untuk koleksi lain, sumber `Promise.allSettled` hanya mengganti state pada respons sukses dan memiliki risiko data lama tanpa label, termasuk respons yang selesai tidak berurutan. Root dashboard menggunakan key ID pengguna. Investigasi refresh paralel, pergantian role pada ID pengguna yang sama dan koleksi terisi masih terbuka. Data yang teramati belum membuktikan insiden kerahasiaan.

Phase 2B perlu menyelaraskan navigasi, pintasan dan pengambilan data dengan kontrak per endpoint, menguji akses tingkat objek dengan fixture terisi, dan mendesain invalidasi state pada 401/403 serta perubahan sesi. Pemilik produk perlu mengonfirmasi kebutuhan baca klinis dan integrasi untuk role yang memiliki akses luas menurut guard sebelum mengubah kebijakan.

## CI, risiko tersisa dan gate penerimaan

| Workflow | Run | SHA | Bukti |
|---|---|---|---|
| Clinic application CI #35 | 47977565720 | `4ea8af5413639fb423a34f766a62bbd72a1811b1` | `api`, `web`, `browser-uat` lulus. Browser baseline mendefinisikan 18 tes. |
| Repository policy #10 | 47977565584 | `4ea8af5413639fb423a34f766a62bbd72a1811b1` | Workflow lulus. |
| Clinic application CI #36 | 47990558877 | `58eddab667dde23db22ff30d9fe3653344d8f1fe` | `api` dan `web` lulus. `browser-uat` menjalankan pemeriksaan namespace loopback dan 42 tes browser. Sebanyak 41 lulus dan satu regresi antrean gagal. Cleanup berhasil. [Ringkasan kegagalan](https://github.com/FarisMed/sim-klinik-fkrtl/actions/runs/47990558877/artifacts/16136662046). |
| Repository policy #11 | 47990558857 | `58eddab667dde23db22ff30d9fe3653344d8f1fe` | Workflow lulus. |
| Clinic application CI #37 | 47991002284 | `1bb8bdafce4c19e5dcedeadf3391af9a598b6b8d` | `api` dan `web` lulus. `browser-uat` mencatat 42 lulus dan satu gagal saat memeriksa antrean awal. Uji respons antrean terlambat dan verifikasi pintasan tujuh role lulus. [Ringkasan kegagalan](https://github.com/FarisMed/sim-klinik-fkrtl/actions/runs/47991002284/artifacts/16136263026). |
| Repository policy #12 | 47991002435 | `1bb8bdafce4c19e5dcedeadf3391af9a598b6b8d` | Workflow lulus. |
| Clinic application CI #38 | 47991546071 | `103ab517e270a8231f5f1cd5d5a079562b148c92` | `api`, `web`, dan `browser-uat` lulus. Browser 43 lulus, 0 gagal, 0 skip. [Ringkasan sukses](https://github.com/FarisMed/sim-klinik-fkrtl/actions/runs/47991546071/artifacts/16137836156). |
| Repository policy #13 | 47991546032 | `103ab517e270a8231f5f1cd5d5a079562b148c92` | Job `policy` lulus. |

Perubahan setelah SHA implementasi final hanya memperbarui dokumentasi bukti. Run di tabel melekat pada SHA masing-masing.

Ruleset [Protect Main](https://github.com/FarisMed/sim-klinik-fkrtl/rules/28849907) aktif pada branch default. Pemeriksaan baca-saja menunjukkan mode strict dengan `policy`, `web`, dan `api` sebagai required checks. `browser-uat` menggunakan nama job yang stabil dan masih perlu ditetapkan sebagai required check melalui keputusan pemilik. API branch protection administratif mengembalikan 403 kepada integrasi. Workflow mempertahankan trigger PR dan push `main`, dispatch manual serta izin `contents: read` untuk CI aplikasi.

Risiko tersisa mencakup batas egress Node lokal yang hanya mencakup socket Node, database sintetis yang harus dikhususkan untuk UAT tanpa penulis lain, serta bukti aksesibilitas dan keamanan tingkat objek yang belum lengkap. UAT manusia dan keputusan pemilik tetap diperlukan. Tidak ada perubahan pada kontrak API, izin role, schema produksi atau workflow Repository policy.

### Interpretasi temuan UI

Navigasi tanpa akses data dan refresh yang gagal tanpa indikasi yang jelas merupakan masalah kegunaan. Koleksi sukses yang tertahan saat refresh gagal merupakan risiko kesegaran data. Pelanggaran otorisasi memerlukan bukti bahwa data atau tindakan hanya tersedia bagi role tertentu namun berhasil diakses oleh role yang tidak berhak. Insiden kerahasiaan pasien memerlukan bukti pengungkapan data pasien di luar batas itu. Cakupan saat ini menunjukkan denial yang benar pada GET awal yang diuji, dengan keterbatasan untuk data terisi dan skenario akses lain.
