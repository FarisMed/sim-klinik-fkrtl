# Patient Overview — SIM Klinik Utama FKRTL

Versi: 1.0 | Tanggal: 2026-12-12 | Branch: feature/clinical-emr-soap

Status: Konsep UI disetujui pemilik; spesifikasi implementasi menunggu EMR-01 dan rekonsiliasi. Acuan: [Unified EMR Architecture](../00-unified-emr-architecture.md). Tidak ada perubahan aplikasi atau database melalui dokumen ini.

## Isi landing
Demografi, kontak darurat/wali, General Consent (versi, tanggal, penandatangan, status dan dokumen), clinical problem list aktif, obat rutin, alergi, tren TTV dan timeline kunjungan. Ringkasan spesialis muncul bila data relevan: pregnancy overview atau growth/development summary; tidak berdasarkan poli semata.

Problem list berbeda dari riwayat diagnosis encounter; status aktif/resolved perlu provenance dan aturan rekonsiliasi. Obat rutin berbeda dari resep historis; tampilkan sumber, status dan waktu rekonsiliasi. General Consent bukan persetujuan tindakan spesifik. Data belum tersedia ditandai eksplisit, jangan inferensi dari teks SOAP.

Timeline mengurutkan waktu pelayanan, menampilkan poli, tipe, dokter, status dan tautan catatan yang diizinkan. Filter tanggal/poli/jenis dokumen; paginasi server. Grafik pengukuran menampilkan unit, waktu dan sumber; jangan menghubungkan data hilang seolah terukur. Akses lintas poli tunduk otorisasi.

## Penerimaan
Dokter melihat riwayat lintas poli yang diizinkan tanpa duplikasi; klik timeline membuka encounter benar dan catatan final read-only; data kosong dan error dibedakan; grafik dan problem list dapat ditelusuri ke sumber.
