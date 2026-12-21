# FarisMed Design System — Referensi Visual Resmi

**Versi:** 1.0 (baseline visual)  
**Tanggal penetapan:** 21 Desember 2026  
**Status:** disetujui pemilik proyek sebagai referensi visual resmi.  
**Ruang lingkup:** modernisasi frontend SIM Klinik FKRTL. Tidak mengubah proses bisnis, API, RBAC, skema basis data, atau kesiapan produksi.

## 1. Sumber acuan

Halaman masuk Klinik Utama Faris Medika yang direalisasikan pada commit [`c1de0b1`](https://github.com/FarisMed/sim-klinik-fkrtl/commit/c1de0b133ec80831711ebb65d84c2eef3826d907) menjadi acuan visual resmi. Pemilik proyek telah meninjau tampilan aktual lokal (localhost:3000) dan menyetujui arah visualnya.

Sumber implementasi:
- [LoginScreen](../../apps/web/src/components/login-screen.tsx)
- [Stylesheet halaman masuk](../../apps/web/src/components/login-screen.module.css)
- [Halaman utama dan mekanisme sesi existing](../../apps/web/src/app/page.tsx)
- [Token global dan Tailwind CSS](../../apps/web/src/app/globals.css)
- [Rancangan workspace Phase 2](phase-2-ai-workspace.md)

Persetujuan visual bukan bukti lulus seluruh pengujian fungsi autentikasi, aksesibilitas, keamanan, atau UAT operasional. Logo tanda plus pada halaman masuk merupakan marka sementara; aset logo resmi klinik dapat menggantikannya setelah tersedia dan disetujui.

## 2. Prinsip desain yang ditetapkan

- Profesional, tenang, bersih, dan sesuai lingkungan pelayanan kesehatan.
- **Workflow-first** untuk pekerjaan petugas; **patient-centric** untuk ruang kerja klinis.
- Satu fokus utama per halaman. Bedakan tindakan utama (teal) dari tindakan sekunder atau destruktif.
- Gunakan ruang kosong, hierarki, dan jarak yang konsisten tanpa mengorbankan kepadatan informasi yang dibutuhkan petugas.
- Gunakan elemen visual seperlunya; dekorasi gradien pada halaman masuk tidak wajib disalin ke dashboard atau tabel operasional.
- Bahasa Indonesia baku dan istilah yang dipahami petugas. Hindari kode domain internal, enum, dan placeholder teknis pada tampilan operasional.
- Data yang tidak tersedia dibedakan dari angka nol, data kosong, data belum dimuat, dan kesalahan jaringan.

## 3. Palet warna referensi

Nilai berikut diambil dari stylesheet halaman masuk yang disetujui. Gunakan sebagai arah penyelarasan token secara bertahap, bukan sebagai perintah mengganti token global atau warna klinis pada checkpoint ini.

| Peran visual | Nilai referensi | Penggunaan |
|---|---|---|
| Primary teal | `#0B7469` | Tombol utama, aksen, status pilihan |
| Teal hover | `#075F57` | Interaksi tombol utama |
| Deep navy/teal | `#102E32` | Judul dan teks utama |
| Latar netral | `#F6F9F8` | Permukaan halaman |
| Putih | `#FFFFFF` | Kartu, formulir, tabel |
| Teks sekunder | `#526770` | Deskripsi, bantuan, metadata |
| Border kontrol | `#BCCDCA` | Garis tepi input |
| Aksen lembut | `#EAF3EF` | Hover ringan dan badge lingkungan |
| Ring fokus | `#36A59B` | Fokus keyboard yang terlihat |
| Teks kesalahan | `#B42318` | Pesan kesalahan |
| Latar kesalahan | `#FFF4F2` | Informasi kesalahan |

Gradien branding halaman masuk: `#133B3C` → `#0B5955` → `#0A7065`. Penggunaan gradien terbatas pada area branding atau konteks yang sesuai, bukan layar kerja padat.

Token global existing (misalnya `--primary: #11665C`, `--background: #F3F7F6`, `--foreground: #152B2B`) dan token klinis masih berlaku sampai harmonisasi disetujui dan diuji. Jangan mengganti makna warna alergi, draf, ditandatangani, perubahan, terkunci, atau kesalahan klinis. Kombinasikan label/ikon dengan warna; jangan mengandalkan warna saja.

## 4. Tipografi dan bahasa

- Font: `system-ui, sans-serif` melalui `--farismed-font-sans`.
- Hierarki: judul halaman jelas, subjudul secukupnya, label formulir mudah dibaca, metadata sekunder.
- Halaman masuk menggunakan heading branding 34–58 px dan judul masuk 36 px (32 px pada seluler). Ukuran besar ini khusus halaman masuk, bukan standar header workspace.
- Workspace operasional mengikuti token ukuran existing (judul 24 px, subjudul 20 px, isi 14 px sebagai baseline); besaran aktual disesuaikan dengan keterbacaan dan kepadatan.
- Kapitalisasi kata utama untuk judul branding, sebagaimana disetujui:
  **Sistem Informasi Klinik Terintegrasi**.
- Kata penghubung seperti *dan* serta *dalam* tetap huruf kecil dalam judul branding. Teks antarmuka biasa mengikuti kapitalisasi kalimat bahasa Indonesia.
- Istilah standar: **Masuk**, **Keluar**, **Nama pengguna atau surel**, **Kata sandi**, **Simpan**, **Batalkan**, **Cari**, **Muat ulang**, **Kunjungan aktif**.
- Jangan menampilkan `SELF_PAY`, `NEW_VISIT`, `ADMIN`, `02-PAT` sebagai label utama pengguna. Pemetaan tampilan tidak mengubah nilai API atau enum internal.

## 5. Komponen dan tata letak

Gunakan Tailwind CSS v4, shadcn/ui, serta komponen dan token existing dalam `apps/web/src/components/ui/`. CSS khusus harus terisolasi agar tidak memengaruhi modul lain.

| Elemen | Standar arah modernisasi |
|---|---|
| Header aplikasi | Ringkas; judul, pencarian/tindakan kontekstual, profil pengguna dan indikator lingkungan. Target 64–80 px pada desktop, fleksibel jika konten bertambah. |
| Sidebar | Konsisten, berdasarkan role, label fungsional, navigasi aktif jelas, tetap dapat diakses saat menggulir dan pada layar kecil. |
| Kartu | Permukaan putih/netral, border ringan, sudut konsisten, tanpa bayangan berlebihan. |
| Tombol | Tindakan utama teal; sekunder outline/ghost; destruktif eksplisit, dengan konfirmasi bila diperlukan. |
| Formulir | Label terlihat, input responsif, pengelompokan logis, validasi dekat field, indikator wajib, status simpan/gagal jelas. |
| Tabel | Header dan aksi mudah dipahami, status berlabel, sort/filter/pagination bila relevan; horizontal scroll terlokalisasi jika diperlukan. |
| Status | Badge dengan teks dan warna semantik; loading, empty, error, disabled, dan retry dibedakan. |
| AI Copilot | Kontekstual sesuai izin; tetap mengikuti kebijakan Phase 2, tidak mengirim data atau menjalankan AI tanpa persetujuan dan implementasi yang sesuai. |

Gunakan skala spasi existing (4, 8, 12, 16, 24, 32 px); ukuran kontrol mengikuti kebutuhan perangkat. Pada halaman masuk, input 51 px, tombol utama 52 px, dan radius sekitar 9 px telah menjadi contoh visual.

## 6. Responsivitas dan penerimaan

- Halaman masuk: dua kolom pada desktop, satu kolom pada lebar <= 820 px; identitas tetap terlihat pada seluler.
- Workspace: utamakan layar 1366×768 dan 1920×1080; uji juga 320, 375, 768, 1024, dan 1440 px. Tidak boleh ada overflow halaman yang tidak disengaja, teks terpotong tanpa alternatif, atau tindakan utama tersembunyi.
- Uji keterbacaan pada zoom 100% dan 200%, navigasi keyboard, fokus terlihat, nama aksesibel, label, semantik form, kontras, dan status yang terbaca.
- Pertahankan role/perizinan backend, pemisahan pasien dan kunjungan, alur draft/finalisasi, audit, dan integrasi non-live selama UAT. UI visibility bukan pengganti otorisasi backend.
- Gunakan data sintetis, tanpa data pasien atau kredensial di screenshot, fixture, dokumen, dan log.
- Sebelum menyatakan halaman diterima: validasi build, tes relevan sesuai perubahan, pemeriksaan screenshot aktual serta UAT manusia. Tidak ada klaim kepatuhan WCAG tanpa audit yang sesuai.

## 7. Urutan modernisasi

| Prioritas | Halaman | Status |
|---|---|---|
| 0 | Halaman masuk | Referensi visual resmi; validasi fungsi terpisah |
| 1 | Dashboard Administrator dan shell aplikasi | Desain disetujui, implementasi tersedia; UAT lokal belum diverifikasi |
| 2 | Master Pengaturan | Desain disetujui, implementasi tersedia; UAT lokal belum diverifikasi |
| 3 | Master Pasien | Desain disetujui, implementasi tersedia; UAT lokal belum diverifikasi |
| 4 | Pendaftaran dan Antrean | Desain disetujui, implementasi tersedia; UAT lokal belum diverifikasi |
| 5 | Dashboard Dokter dan EMR/SOAP | Redesign diusulkan |
| 6 | Farmasi, Inventori, Kasir, Billing | Redesign diusulkan |

Urutan ini merupakan rekomendasi kerja dan tidak otomatis mengotorisasi perubahan fitur, integrasi, produksi, atau merge ke `main`. Setiap rancangan halaman dan perubahan yang memengaruhi workflow/kontrak data perlu ditinjau serta disetujui sesuai tahapan proyek.

### Master Pengaturan — rancangan disetujui
Pemilik proyek menyetujui prototipe FarisMed Master Pengaturan. Implementasi memakai shell administrator existing, enam kelompok navigasi lipat dengan pencarian lintas kategori, profil fasilitas dalam tiga bagian, tabel katalog dengan status dan pencarian, serta dialog tambah/ubah data. Formulir, validasi, audit, sumber data domain, perizinan, dan konfigurasi integrasi tetap mengikuti API existing. Data contoh prototipe tidak dipindahkan ke aplikasi.

### Master Pasien — rancangan disetujui
Pemilik proyek menyetujui desain patient-centric workspace. Daftar pasien difokuskan pada pencarian dan filter status hasil (maksimal 30 hasil API), serta pindai dan cetak stiker sesuai izin existing. Profil individual memakai banner identitas ringkas, ringkasan, dan tab identitas, kontak, kepesertaan, penanggung jawab, dan klinis sesuai peran. Formulir tambah/ubah dan relasi menggunakan dialog dengan konfirmasi pembatalan perubahan. Tidak ada perubahan kontrak API atau skema database. Riwayat kunjungan masih berupa pemberitahuan bahwa integrasi belum tersedia, bukan data simulasi. Data contoh prototipe tidak dipindahkan ke aplikasi.

### Pendaftaran dan Antrean — rancangan disetujui
Ruang kerja memisahkan pendaftaran, antrean poli, janji temu dan jadwal/kuota. Pasien dan nomor loket dipilih eksplisit; verifikasi identitas dilakukan sebelum registrasi. Check-in memakai endpoint existing, tanpa pratinjau verifikasi kepesertaan/SEP. Janji temu menggunakan konteks pasien, poli dan penjamin yang dapat dipilih pada tab Janji Temu. Aksi klinis dan finalisasi mengikuti role serta tahap antrean existing; pengingat WhatsApp tetap draf dengan persetujuan. Ringkasan antrean mengikuti cakupan API dan filter poli. Tidak ada perubahan API atau skema database maupun data contoh prototipe.
