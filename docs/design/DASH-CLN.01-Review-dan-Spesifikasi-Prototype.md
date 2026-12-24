# DASH-CLN.01 — Review Landing Page Dokter
**FarisMed · SIM Klinik FKRTL**  
23 Desember 2026 | Status: Kandidat desain untuk persetujuan pemilik proyek

## 1. Ruang lingkup dan sumber
Review read-only terhadap commit `d5d0c77e2e0ec1cb9fd8fa4c37163582dd3f7c72` pada `FarisMed/sim-klinik-fkrtl`. Pemetaan sumber kode, bukan UAT aplikasi produksi. Tidak ada perubahan repository, API, basis data atau klinis.

- [FarisMed Design System v1.0](https://github.com/FarisMed/sim-klinik-fkrtl/blob/d5d0c77e2e0ec1cb9fd8fa4c37163582dd3f7c72/docs/design/farismed-design-system.md)
- [Dashboard page](https://github.com/FarisMed/sim-klinik-fkrtl/blob/d5d0c77e2e0ec1cb9fd8fa4c37163582dd3f7c72/apps/web/src/app/dashboard/page.tsx#L79-L82) dan [overview](https://github.com/FarisMed/sim-klinik-fkrtl/blob/d5d0c77e2e0ec1cb9fd8fa4c37163582dd3f7c72/apps/web/src/app/dashboard/page.tsx#L271-L310)
- [Registration queue panel](https://github.com/FarisMed/sim-klinik-fkrtl/blob/d5d0c77e2e0ec1cb9fd8fa4c37163582dd3f7c72/apps/web/src/components/registration-queue-panel.tsx)
- [Queue flow API](https://github.com/FarisMed/sim-klinik-fkrtl/blob/d5d0c77e2e0ec1cb9fd8fa4c37163582dd3f7c72/apps/web/src/lib/queue-flow-api.ts)
- [Queue call display](https://github.com/FarisMed/sim-klinik-fkrtl/blob/d5d0c77e2e0ec1cb9fd8fa4c37163582dd3f7c72/apps/web/src/components/queue-call-display.tsx)

## 2. Temuan dan rekomendasi
| ID | Temuan terverifikasi dari sumber | Usulan | Prioritas |
|---|---|---|---|
| D01 | Default tab overview; admin punya overview khusus, pengguna lain berbagi overview umum. | Halaman utama role DOCTOR khusus pelayanan. Tidak mengubah admin atau role lain. | P0 |
| D02 | Indikator umum bergantung pada izin BI dan akses cepat modul; antrean harian berada di modul pendaftaran. | Tampilkan jumlah pasien siap, pemeriksaan aktif, selesai, proses awal serta pasien berikutnya, sesuai cakupan dokter dan jadwal. | P0 |
| D03 | ClinicSession API memuat waktu, kapasitas, unit dan practitioner. | Reuse jadwal aktual; status kehadiran/sesi aktif-jeda-selesai perlu validasi domain backend sebelum implementasi. Jangan menyamakan login dengan mulai praktik. | P0 |
| D04 | Queue panel mengenal WAITING, CALLED, IN_SERVICE, DONE, SKIPPED dan pemeriksaan admisi/stage; dokter dapat memanggil pasien pada stage DOCTOR yang diadmisi. | Panggil → mulai pemeriksaan → buka encounter terikat → kembali setelah status finalisasi terverifikasi. Panggilan ulang dan terlewat perlu kontrak backend terverifikasi. | P0 |
| D05 | QueueCallDisplay memakai data queue-display dan polling 4 detik. | Pertahankan layar panggilan; evaluasi integrasi audio, kegagalan audio tanpa kegagalan pelayanan, deduplikasi event. | P1 |
| D06 | Dashboard menjaga clinicalDirty/masterDirty saat navigasi; sidebar berbasis akses. | Jangan menggantikan guard draft, RBAC, otorisasi unit, ownership encounter, lock, idempotency, audit. | P0 |
| D07 | FDS menetapkan workflow-first, patient-centric, primary teal dan bahasa Indonesia. | Dashboard ringkas, satu aksi utama kontekstual, warna + label, loading/empty/error berbeda. | P0 |

## 3. Rancangan perilaku yang diusulkan
| Kondisi | Aksi utama | Syarat / guard |
|---|---|---|
| Login tanpa sesi aktif | Mulai sesi praktik | Jadwal, penugasan, unit, dan izin dokter valid. |
| Sesi aktif, ada antrean siap | Panggil pasien berikutnya | Antrean terverifikasi, bukan admisi/skrining, tidak ada encounter aktif/panggilan aktif. Urutan dari server, bukan perkiraan UI. |
| Pasien sudah dipanggil | Mulai pemeriksaan | Kehadiran dan konteks pasien/registrasi terkonfirmasi. |
| Pemeriksaan aktif | Lanjutkan pemeriksaan | Buka encounter yang sama, jangan membuat duplikat. |
| Pasien tidak hadir | Panggil ulang / tandai terlewat | Konfirmasi status terlewat; requeue mengikuti kebijakan antrean yang disetujui. |
| Sesi istirahat | Lanjutkan sesi | Simulasi melarang jeda saat pasien dipanggil atau diperiksa. Aturan operasional perlu persetujuan. |
| Sesi selesai | Ringkasan akhir | RME belum selesai tidak boleh ditutup otomatis. Antrean tersisa memerlukan kebijakan alih layanan; tidak dihapus oleh UI. |
| Data gagal | Muat ulang | Angka tidak tersedia ditampilkan —, bukan 0. Tidak melakukan tindakan berbasis data usang. |

Definisi "siap dilayani" harus ditetapkan bersama backend dari status registrasi, admisi, tahap pelayanan, unit, practitioner, jadwal dan izin; label UI bukan enum baru. Penjamin umum/BPJS hanya informasi tampilan, bukan alasan memprioritaskan atau mengecualikan pasien. Jangan mengubah alur e-resep, kasir, BPJS, SATUSEHAT, atau farmasi.

## 4. DASH-CLN.02 — cakupan prototipe
Prototipe web privat terpisah dengan data sintetis (10 registrasi: 8 siap, 2 proses awal). Pilihan dokter umum, Obgyn, Anak mereset data simulasi; kondisi awal dapat diganti (login, pemeriksaan aktif, istirahat, selesai, kosong, gagal muat). Grafik progres dan hitungan berasal dari state antrean. Panggil/ulang/terlewat/requeue tidak memulai encounter. Mulai pemeriksaan membuka dialog placeholder konteks EMR; finalisasi memerlukan checkbox konfirmasi simulasi, tidak menandatangani dokumen nyata. Waktu tunggu bersifat contoh; audio memakai speech synthesis browser bila tersedia, hanya setelah diaktifkan. Refresh halaman mereset state; tidak ada penyimpanan permanen maupun integrasi server klinik.

## 5. Gate penilaian desain
- [ ] Pengguna segera mengenali jumlah siap dilayani dan pasien berikutnya.
- [ ] Aksi utama berubah sesuai sesi/kunjungan; tidak dapat memanggil pasien baru selama pemeriksaan aktif.
- [ ] Status proses awal, terlewat, dipanggil, aktif dan selesai berbeda.
- [ ] Lanjutkan pemeriksaan mempertahankan konteks pasien dalam prototipe.
- [ ] Sesi dapat dijeda, dilanjutkan, dan diakhiri melalui konfirmasi; antrean tersisa tidak hilang.
- [ ] Data kosong berbeda dari gagal muat, dengan kontrol pelayanan tidak aktif saat gagal.
- [ ] Uji keyboard, kontras dan layout 1366×768, 1920×1080 serta seluler sebelum persetujuan implementasi.
- [ ] Pemilik proyek menyetujui desain dan kebijakan operasional yang masih terbuka.

## 6. Batas tahap berikutnya
DASH-CLN.03–05 belum diotorisasi untuk mengubah repository. Verifikasi API scoping, lifecycle sesi, kebijakan dokter shift/overlap, status pasien tidak hadir, alih layanan, durabilitas, audio, dan integrasi EMR terlebih dahulu. Bila diperlukan migrasi atau kontrak API baru, ajukan desain dan persetujuan terpisah. Prototipe tidak membuktikan keamanan, integrasi, performa, atau kelayakan klinis aplikasi nyata.
