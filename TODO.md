# TODO — Pelengkap Prototype UI SIM Klinik

Dokumen ini mencatat hasil dan gerbang penerimaan untuk prototype UI pada route `/prototype`. Dokumen ini melengkapi roadmap pengembangan dan kesiapan operasional di [README.md](README.md) serta scope/arsitektur pada [docs/blueprint.md](docs/blueprint.md); tidak menggantikan spesifikasi domain di `docs/specs/`. Tanda selesai hanya berlaku untuk demonstrasi antarmuka, bukan untuk implementasi backend, transaksi klinik, UAT, atau kesiapan produksi.

## Route dan batas integrasi

- [x] Sediakan route terpisah `/prototype` di `apps/web` dengan navigasi yang bisa dicapai dari halaman utama dan dashboard.
- [x] Pertahankan route login `/`, dashboard `/dashboard`, komponen API-backed yang ada, serta API NestJS; halaman prototype tidak mengambil atau mengubah data dari jalur tersebut.
- [x] Gunakan hanya profil, resep, stok, invoice, order lab, statistik, dan kontak fiktif; aksi prototype mengubah state lokal sementara dan tidak membuat request ke API/layanan eksternal atau menyimpan data klinik.
- [x] Tampilkan peringatan bahwa prototype bukan sistem operasional dan tidak boleh digunakan untuk data pasien nyata maupun keputusan klinis.

## Pendaftaran, antrean, dan rekam medis

- [x] Tampilkan data antrean dan profil pasien sintetis, ringkasan klinis, alergi, riwayat, dan tanda vital sebagai contoh UI.
- [x] Sediakan SOAP dan tab Plan untuk rencana klinis, pilihan kode ICD-10/ICD-9-CM ilustratif, order laboratorium lokal, serta resep obat simulasi.
- [x] Pada Plan SOAP, resep hanya dapat memilih obat berkatalog yang memiliki stok bebas; jumlah dibatasi stok setelah reservasi resep aktif diperhitungkan, dan dokter harus mengisi aturan pakai sebelum resep dibuat.
- [x] Pemilihan pasien mengganti konteks draft; aksi demo tidak menyimpan catatan SOAP sebagai rekam medis permanen.

## Laboratorium dan Farmasi

- [x] Order dari Plan SOAP muncul pada antrean laboratorium lokal dengan pemeriksaan, spesimen, dan status contoh; tidak terkoneksi dengan LIS atau alat.
- [x] Resep SOAP masuk ke antrean Farmasi dengan item, jumlah, aturan pakai, dan biaya demonstrasi.
- [x] Saat resep terstruktur ditandai siap diserahkan, stok dikurangi sesuai jumlah item dari batch FEFO; aksi FEFO umum tidak mengonsumsi stok yang direservasi resep aktif.
- [x] Tampilkan batch dan indikator stok/FEFO sebagai data sintetis; perubahan stok hanya berlaku dalam sesi browser.

## Kasir dan billing

- [x] Item dan biaya resep SOAP ditambahkan ke invoice pasien yang cocok berdasarkan ID pasien; bila belum ada invoice, demo membuat invoice lokal.
- [x] Total invoice, deposit, pembayaran, sisa tagihan, dan status direkonsiliasi saat charge resep ditambahkan atau invoice ditandai lunas pada simulasi.
- [x] Tidak ada pembayaran nyata, invoice fiskal, atau pencatatan transaksi backend yang dibuat oleh route prototype.

## Modul demo pendukung

- [x] Sediakan papan tempat tidur/rawat inap, catatan keperawatan, laporan manajemen, dan status integrasi sebagai contoh UI dengan aksi lokal.
- [x] Sediakan tampilan pengingat WhatsApp berbasis kontak fiktif; simulasi kirim menolak kontak tanpa persetujuan dan tidak mengirim pesan.
- [x] Desain responsif desktop dan mobile, serta identitas visual prototype yang orisinal.

## Gerbang sebelum integrasi operasional

- [ ] Tentukan endpoint, DTO, state/persistensi, ID kunjungan, dan aturan otorisasi untuk setiap alur yang akan dipindah dari state prototype ke API; jangan menghubungkan halaman demo secara langsung ke endpoint tanpa kontrak domain.
- [ ] Tambahkan test unit/integration/end-to-end untuk alur SOAP → resep → reservasi/dispensing → invoice, termasuk stok habis, reservasi bersamaan, koreksi, dan rekonsiliasi pembayaran.
- [ ] Lakukan review keamanan, validasi klinis, serta UAT terpisah dengan pemilik proses; semua fixture dan test tetap memakai data sintetis.
- [ ] Update status roadmap dan blueprint setelah bukti implementasi serta persetujuan pemilik tersedia; keberadaan route `/prototype` tidak menyatakan aplikasi siap go-live.
