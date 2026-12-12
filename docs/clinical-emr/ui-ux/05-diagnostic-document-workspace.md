# Penunjang dan Dokumen — SIM Klinik Utama FKRTL

Versi: 1.0 | Tanggal: 2026-12-12 | Branch: feature/clinical-emr-soap

Status: Konsep UI disetujui pemilik; spesifikasi implementasi menunggu EMR-01 dan rekonsiliasi. Acuan: [Unified EMR Architecture](../00-unified-emr-architecture.md). Tidak ada perubahan aplikasi atau database melalui dokumen ini.

## Informasi
Tab longitudinal memuat hasil lab, USG/radiologi, resume, consent, SKL dan dokumen lain sesuai izin. Kelompokkan berdasarkan jenis, tanggal, encounter, penulis, status hasil dan versi. Filter dan paginasi; preview lampiran berizin, cetak/unduh bila berwenang. SKL muncul hanya bila dokumen aktual tersedia dan konteks kelahiran relevan.

Lab: kode LOINC jika mapping sah, nilai/unit, interval referensi dari sumber, flag abnormal, status preliminary/final/amended. USG/radiologi: laporan, citra, pengukuran, kesan, provenance; DICOM/PACS fase lanjutan. Jangan menduplikasi hasil pengukuran pada SOAP; tampilkan referensi.

Status klinis dan status sinkronisasi SATUSEHAT terpisah. Tampilkan pending/sent/failed/retry/reconciled sesuai status backend, timestamp, resource dan error aman tanpa token/PHI. Retry hanya untuk peran berwenang; idempotensi di server. Kegagalan sinkronisasi tidak membatalkan hasil lokal yang sudah sah.

## Penerimaan
Hasil dapat ditelusuri ke encounter; dokumen final/versioned terjaga; akses lampiran diuji termasuk URL langsung; kegagalan eksternal tidak menghalangi pembacaan lokal; status sync tidak dikarang ketika API tidak tersedia.
