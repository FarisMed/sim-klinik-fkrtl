# Checklist UAT UI — CORE / PAT / REG / CLN

Dokumen ini adalah instrumen untuk validasi bersama petugas klinik. Checklist **belum merupakan bukti UAT** dan tidak boleh ditandai lulus sampai skenario dijalankan oleh perwakilan pengguna yang berwenang serta hasilnya dicatat.

## Pengamanan dan prasyarat

- Jalankan hanya pada lokal/disposable atau staging non-produksi yang disetujui. Jangan memakai NIK, nomor BPJS, nama, tanggal lahir, alergi, atau rekam medis pasien nyata.
- Siapkan akun uji terpisah untuk `REGISTRATION`, `NURSE`, dan `DOCTOR`, serta master poli sintetis. Akses `ADMIN` hanya untuk skenario administrasi.
- Gunakan identitas dummy yang jelas tidak menyerupai nomor identitas nyata, misalnya `UAT-DUMMY-<kode-sesi>`; masukkan `isDummy=true` jika tersedia.
- Buka `/dashboard`, masukkan JWT hasil login di CORE, dan pastikan aplikasi menampilkan role sesi yang benar. Token adalah rahasia sesi; jangan ditempel ke tangkapan layar, catatan UAT, tiket, atau repository.
- Uji peran dengan akun masing-masing, bukan dengan mengganti label role pada browser. API tetap sumber otorisasi utama.

## Skenario lintas alur

| ID | Peran | Langkah di UI | Hasil yang diharapkan | Status / catatan petugas |
|---|---|---|---|---|
| UAT-01 | REGISTRATION | Buka **02-PAT**, buat pasien fiktif dengan nama dummy, tanggal lahir uji, identitas dummy, serta catatan alergi sintetis. Cari pasien dengan No. RM dan identitas. | No. RM terbentuk; identitas dan alergi tampil sesuai kewenangan; pasien mudah ditemukan; pesan sukses/kesalahan jelas. | Belum diuji |
| UAT-02 | REGISTRATION | Buka **03-REG**, pilih pasien dan poli, buat kunjungan rawat jalan dengan penjamin/keluhan dummy. | Nomor registrasi dan antrean tampil; poli, pasien, penjamin, tanggal, dan status antrean benar. Duplikasi aktif pada hari/poli yang sama ditolak dengan pesan yang dapat dipahami. | Belum diuji |
| UAT-03 | REGISTRATION | Panggil antrean pasien dari daftar antrean. | Nomor antrean yang benar berubah menjadi `CALLED`; tindakan tidak mengubah kunjungan lain. | Belum diuji |
| UAT-04 | NURSE | Login sebagai perawat, buka **04-CLN**, pilih antrean yang sama, catat TTV dummy, lalu simpan. | Ringkasan menunjukkan pasien/No. RM/poli yang benar dan alergi; TTV tersimpan; antrean/kunjungan bergerak ke pelayanan. Field SOAP/diagnosis dokter tidak dapat diubah oleh perawat. | Belum diuji |
| UAT-05 | DOCTOR | Login sebagai dokter, buka kunjungan yang sama, lengkapi SOAP, diagnosis ICD-10 primer dan tindakan sesuai skenario dummy; simpan draft. | Encounter dan data klinis tersimpan pada kunjungan/pasien yang benar; TTV tetap ada; hasil dapat dibuka kembali. Uji format dan urutan yang sesuai kebiasaan kerja klinik. | Belum diuji |
| UAT-06 | DOCTOR | Coba final sign tanpa diagnosis primer pada kunjungan uji terpisah, kemudian lengkapi diagnosis primer dan sign kunjungan valid. | Sign tanpa diagnosis primer ditolak dengan pesan yang jelas; sign valid mengunci catatan, menutup kunjungan/antrean sesuai kebijakan klinik. | Belum diuji |
| UAT-07 | DOCTOR | Setelah sign, coba edit SOAP, kemudian lakukan koreksi melalui addendum dengan alasan. | Edit langsung ditolak; addendum tersimpan sebagai koreksi append-only dan dapat dilihat kembali. | Belum diuji |
| UAT-08 | Petugas lintas role | Ulangi pencarian, pembukaan detail, dan perpindahan pasien/kunjungan; uji tombol kembali/refresh dan sesi tidak valid/kedaluwarsa. | Tidak ada data pasien yang tertukar atau tertinggal di form; pesan sesi/API jelas; role tanpa hak tidak dapat melakukan tindakan terlarang. | Belum diuji |

## Kriteria berhenti dan eskalasi

Hentikan skenario dan tandai **gagal** jika identitas pasien/kunjungan tertukar, catatan alergi hilang atau salah, role dapat mengubah catatan di luar kewenangannya, sign mengizinkan kondisi yang seharusnya diblokir, perubahan hilang setelah refresh, atau data uji terlihat oleh role yang tidak berhak. Catat langkah reproduksi tanpa menyertakan identitas nyata maupun token.

## Rekaman penerimaan

- Lingkungan dan build/commit: ____________________
- Tanggal pelaksanaan: ____________________
- Perwakilan pendaftaran: ____________________
- Perwakilan perawat/bidan: ____________________
- Perwakilan dokter: ____________________
- Pengamat/penanggung jawab: ____________________
- Skenario gagal, risiko, atau keputusan alur yang perlu ditindaklanjuti: ____________________
- Hasil akhir (diterima / diterima dengan tindak lanjut / ditolak): ____________________
- Persetujuan pemilik proses/klinik: ____________________

Persetujuan pada dokumen ini tidak menggantikan uji akses, keamanan, backup/restore, migrasi pada staging representatif, maupun gerbang rilis lain dalam roadmap.
