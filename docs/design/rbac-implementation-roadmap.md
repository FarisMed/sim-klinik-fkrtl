# rbac-implementation-roadmap.md

| Metadata | Nilai |
|---|---|
| Versi | 1.0 |
| Tanggal | 2026-12-08 |
| Baseline | cf666107db23de2c7ecae52ddf75996917450268 |
| Status | Draf teknis untuk penelaahan independen |
| Scope | Phase 2B.0.5, audit dan desain |
| Dokumen terkait | [Master blueprint](../security/RBAC-MASTER-BLUEPRINT.md) |
| Bukti | Snapshot Git baseline dan referensi lini dalam dokumen terkait |
| Persetujuan | Prinsip WP-05 disetujui menurut catatan pemilik |
| Batas | Pemeriksaan statis. Tidak ada pengujian TO-BE yang dijalankan. |

| Fase | Dependensi dan hasil desain |
|---|---|
| I | Registry policy, kontrak error, audit dan konteks sesi. Verifikasi route metadata serta inventaris. |
| II | Assignment, scope pasien/registrasi/klinis, ownership, dan proyeksi. Selesaikan parameter completion dan delegasi. |
| III | Scope farmasi/billing, pemisahan tugas dan transaksi. Pertahankan lock, FEFO, idempotency dan rekonsiliasi. |
| IV | Object scope BPJS/FHIR, receipt minimal, requeue, BI suppression dan export. |
| V | Ekstensi inpatient, care team multi-role dan break-glass setelah eligibility/expiry disahkan. |

Sebelum implementasi, selesaikan gate parsial dan review independen. Dokumen awal ini mendahului implementasi Phase 2B.1.


## Lanjutan Phase 2B.2 untuk rawat jalan

| Prioritas | Paket | Kriteria penerimaan |
|---|---|---|
| 1 | E-resep terintegrasi | Dokter pemilik encounter menyimpan SOAP, mengirim e-resep, lalu menandatangani RME. Farmasi dapat memverifikasi resep dan menyiapkan obat. |
| 1 | Rawat jalan umum | Kasir menerbitkan satu tagihan setelah RME ditandatangani, dengan jasa konsultasi, tindakan, dan item resep. Farmasi hanya dapat menyerahkan obat setelah tagihan yang mencakup resep lunas. Penyerahan tidak menambah tagihan kedua. |
| 1 | Rawat jalan BPJS reguler | Pendaftaran mengaitkan SEP aktif dengan registrasi. Farmasi dapat menyerahkan obat setelah RME ditandatangani dan SEP rawat jalan aktif, tanpa pembayaran pasien di kasir. Bridge BPJS untuk tahap ini tetap menggunakan mock. |
| 2 | Penunjang dan tindak lanjut | Permintaan lab atau radiologi dan Surat Kontrol, jika diperlukan, terhubung ke kunjungan yang sama. |
| 3 | Pengecualian biaya BPJS | Aktifkan alur penagihan mandiri setelah dasar pembebanan dan kebijakan klinik ditetapkan. Item di luar Fornas memerlukan telaah sebelum keputusan penagihan. |

Untuk UAT berikutnya, gunakan pasien sintetis dan BPJS mock. Cakupan minimum meliputi alur pasien umum sampai bukti pelunasan, penolakan penyerahan sebelum tagihan lunas, alur BPJS tanpa kasir, dan penolakan penyerahan tanpa SEP aktif. Status pengujian paket ini menunggu kesiapan sistem.


## Antrean rawat jalan untuk online dan walk-in

| Tahap | Perilaku yang disiapkan |
|---|---|
| Jadwal | Petugas membuka sesi dokter dengan kuota gabungan booking dan walk-in. Booking yang dibatalkan sebelum check-in mengembalikan kuota. |
| Online | Petugas memasukkan kode booking internal atau kode Mobile JKN yang telah dicatat, lalu memverifikasi identitas dan kehadiran. Check-in ulang mengembalikan nomor poli yang sama. |
| Walk-in | Petugas mengeluarkan nomor loket umum atau BPJS dari dashboard. Nomor dikaitkan pada kunjungan setelah petugas memanggil dan mulai melayani. Pasien yang ternyata sudah punya booking menggunakan jalur check-in booking. |
| Poli | Setelah admisi, perawat memanggil dan mencatat tanda vital, lalu meneruskan nomor yang sama ke dokter pada sesi yang dituju. Nomor yang terlewat bisa diantrekan ulang. |
| Pasca pemeriksaan | Final Sign menutup tahap dokter, membuka antrean kasir untuk pasien umum dan membuat tiket farmasi untuk resep aktif. Farmasi memverifikasi resep dan memilih racikan atau non-racikan. Penyerahan menutup tiket farmasi. Kasir menutup tiket saat tagihan lunas. |
| Monitor | Layar panggilan di dashboard memperlihatkan nomor antrean dan tujuan, tanpa nama, nomor rekam medis, atau nomor SEP. |

Alur antrean baru diterapkan saat registrasi dikaitkan ke sesi dokter. Registrasi lama tanpa sesi mempertahankan alur lama. Integrasi Mobile JKN live, APM/fingerprint, cetak SEP otomatis, antrean lab/radiologi, dan Surat Kontrol berada di tahap berikutnya. Penanda SEP mock tetap untuk data sintetis. Berlakukan migrasi antrean bersama versi API dan web baru pada saat lingkungan siap. Uji integrasi lokal dengan data sintetis memverifikasi jalur walk-in umum dan check-in Mobile JKN simulasi hingga penyerahan obat, termasuk tahap perawat dan dokter, pembayaran pasien umum, dan SEP simulasi untuk BPJS.


## Cetak dan pindai barcode rawat jalan

- **Loket** dapat mencetak tiket loket, struk poli dan stiker identitas pasien. Barcode tiket loket mencari tiket pada jalur yang sesuai. Stiker pasien membuka data pasien. Petugas tetap memverifikasi identitas sebelum registrasi atau pelayanan.
- **Poli** memindai struk kunjungan pada antrean yang tersedia bagi petugas. Dokter dapat mencetak tiket farmasi setelah Final Sign untuk resep bertiket aktif pada encounter miliknya.
- **Kasir** memindai struk poli atau bukti pembayaran untuk membuka kunjungan umum atau tagihan. Bukti pembayaran dicetak per transaksi. Bukti pelunasan penuh hanya tersedia saat tagihan berstatus PAID.
- **Farmasi** dapat memindai tiket, struk poli atau bukti bayar untuk mencari e-resep. Cetak etiket per item resep setelah verifikasi. Tindakan pembayaran dan penyerahan tetap menggunakan kontrol yang sudah ada.

Dokumen menggunakan dialog cetak browser dan layout untuk kertas termal 80 mm. Barcode **Code 128** berisi tipe referensi dan ID internal. Pemindai USB yang berfungsi sebagai keyboard mengisi kolom pemindaian dan dapat mengirim Enter. Nomor kode juga tercetak untuk entri manual. Identitas yang perlu dibaca petugas muncul sebagai teks pada label saja. Akses data tetap mengikuti otorisasi endpoint. Cetak ulang memakai nomor dan transaksi yang sama.

Cetak SEP resmi dan APM menunggu integrasi VClaim live. Label spesimen, slip pengambilan hasil, serta surat pengantar penunjang menunggu modul order, spesimen, dan hasil yang beroperasi. Surat Kontrol tetap pada paket tindak lanjut. Build web dan uji Chromium memverifikasi dialog cetak struk poli dan simulasi masukan pemindai di RME. UAT printer dan pemindai fisik masih diperlukan.

## Persiapan koneksi bridging

Konfigurasi per lingkungan disimpan di server. VClaim menyiapkan operasi baca. Outbox memproses Task ID Antrean yang dijadwalkan petugas dan pencarian IHS pasien SATUSEHAT ketika diaktifkan. Penerbitan SEP resmi, callback Mobile JKN, pemicu Task ID otomatis, Aplicares, dan pengiriman FHIR klinis masih memerlukan implementasi dan verifikasi kontrak penyedia. Lihat [spesifikasi integrasi](../integration-specification.md#runtime-konfigurasi-bridging).

## Ekspor transaksi Finance

Paket ZIP berisi CSV invoice, baris tarif, pembayaran, mutasi farmasi, dan total kontrol. Akses awal melalui ADMIN dari Kasir, Farmasi, dan BI. Penutupan shift, klaim, jasa medis, dan transaksi pemasok mengikuti modul sumber masing-masing. Lihat [kontrak ekspor Finance](../specs/10-finance-export.md).

## Fondasi cakupan poli pada rawat jalan

Migrasi `20261209030000_core_unit_assignments` menambah penugasan petugas ke unit dengan peran saat penugasan, waktu mulai, waktu berakhir opsional, dan pencabutan. Sesi poli dan dokter penanggung jawab yang sudah ada tetap menjadi sumber hubungan perawatan. Migrasi tidak membuat penugasan dari riwayat pengguna.

API administrasi penugasan memerlukan peran `ADMIN`. Pemberian dan pencabutan tercatat di audit CORE.

| API | Kegunaan |
|---|---|
| `GET /api/v1/core/unit-assignments?userId=<UUID>` | Lihat penugasan pengguna dan status pencabutan. |
| `POST /api/v1/core/unit-assignments` | Buat penugasan dengan `userId`, `unitId`, `startsAt`, dan opsional `endsAt`. Tanggal memakai ISO 8601 dengan zona waktu. |
| `PATCH /api/v1/core/unit-assignments/<UUID>/revoke` | Cabut penugasan. Permintaan ulang tidak menggandakan audit. |

`OUTPATIENT_ABAC_MODE=OFF` adalah default dan mempertahankan alur saat ini. Setelah migrasi di lingkungan uji, isi penugasan yang telah diverifikasi untuk peran `REGISTRATION`, `DOCTOR`, dan `NURSE`. Petugas loket pusat dapat ditugaskan secara eksplisit ke lebih dari satu poli. Setelah data penugasan siap, gunakan `OUTPATIENT_ABAC_MODE=ENFORCE` di lingkungan uji. Petugas tanpa penugasan aktif tidak memperoleh akses unit. Perubahan peran tidak membawa penugasan lama ke peran baru. Pengaturan ini berlaku di API dan pilihan poli web mengikuti daftar yang diberikan server.

Pada mode `ENFORCE`, cakupan diterapkan pada katalog unit petugas, sesi, registrasi, jadwal, antrean poli, data pasien bagi petugas klinis, baca/tulis RME, serta akses resep oleh dokter dan perawat. Untuk dokter, akses kunjungan juga mengikuti dokter penanggung jawab. Riwayat menampilkan catatan final dari unit yang dapat diakses dokter jika dokter memiliki hubungan perawatan aktif dengan pasien. Addendum tetap mengikuti aturan penanggung jawab dan penugasan unit.

Tim perawatan lintas unit, akses darurat, aturan bangsal, serta perluasan cakupan ke modul integrasi dan keuangan dibahas pada tahap berikutnya. Pengelolaan penugasan tahap ini tersedia melalui API admin.
