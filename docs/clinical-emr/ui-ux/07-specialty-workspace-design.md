# Specialty Workspace Design — SIM Klinik Utama FKRTL

Versi: 1.0 | Tanggal: 2026-12-12 | Branch: feature/clinical-emr-soap

Status: Konsep UI disetujui pemilik; spesifikasi implementasi menunggu EMR-01 dan rekonsiliasi. Acuan: [Unified EMR Architecture](../00-unified-emr-architecture.md). Tidak ada perubahan aplikasi atau database melalui dokumen ini.

## Registry
Registry memilih workspace dari konteks encounter sah, tipe pelayanan dan kemampuan pengguna. Shared SOAP, diagnosis, tindakan, TTV, resep, dokumen dan audit digunakan bersama. UI tidak menduplikasi sumber data atau menjadikan registry sebagai RBAC.

| Workspace | Summary | Form/tab spesifik |
|---|---|---|
| Umum | Problem list, obat, TTV | SOAP standar, pemeriksaan fisik, kronis/akut |
| Obgyn ANC | G/P/A, dating, HPL, risiko | ANC, TFU, DJJ, Leopold sesuai indikasi, USG dan biometri per janin |
| Obgyn ginekologi/KB/fertilitas/PNC | Riwayat relevan | Pemeriksaan dan asesmen sesuai tipe layanan; tidak wajib episode hamil |
| Anak | Usia, BB/PB/TB/LK, status pertumbuhan | Neonatal, antropometri, nutrisi, perkembangan, imunisasi |

Pregnancy Dashboard longitudinal menampilkan tren TD ibu, TFU, EFW, riwayat kunjungan dan USG. Growth Dashboard menampilkan grafik BB/U, PB/TB/U, BB/PB atau BB/TB, IMT/U bila sesuai usia, z-score dan usia koreksi bila relevan. Jangan memakai grafik ilustrasi sebagai kurva klinis. Formula, referensi, metode, unit dan versi harus disetujui dokter dan diuji sebelum aktif. Pengukuran diambil dari sumber bersama; interpretasi disimpan/ditautkan dengan provenance. Data wajib bergantung pada jenis pemeriksaan, bukan seluruh field spesialis.

## Penerimaan
Umum tidak diwajibkan field spesialis; ANC dan ginekologi berbeda; multiple fetus tidak tercampur; anak memiliki kurva tervalidasi sebelum fitur aktif; perpindahan tab tidak mengubah identitas atau practitioner; data historis read-only sesuai status.
