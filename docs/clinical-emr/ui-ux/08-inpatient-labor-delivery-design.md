# Inpatient and Labor Delivery Design — SIM Klinik Utama FKRTL

Versi: 1.0 | Tanggal: 2026-12-12 | Branch: feature/clinical-emr-soap

Status: Konsep UI disetujui pemilik; spesifikasi implementasi menunggu EMR-01 dan rekonsiliasi. Acuan: [Unified EMR Architecture](../00-unified-emr-architecture.md). Tidak ada perubahan aplikasi atau database melalui dokumen ini.

## Status
Fase lanjutan, bukan prasyarat peluncuran rawat jalan. UI harus extensible tetapi tidak menampilkan fitur klinis yang belum diimplementasikan sebagai aktif. Kerja sama BPJS rawat inap bukan asumsi telah tersedia.

Patient Profile dan empat tab dipertahankan. Encounter Context rawat inap menyertakan admission, unit, ruang/bed, tim dan status berdasarkan backend yang tervalidasi. Active Encounter mengganti subworkspace menjadi asesmen masuk, CPPT multi-profesi, order dan instruksi, monitoring, obat, tindakan, handover dan resume pulang. Catatan berkala diautentikasi masing-masing penulis, bukan satu SOAP yang ditimpa sepanjang rawat inap.

Labor & Delivery: asesmen masuk VK, monitoring ibu/janin, partograf sesuai standar yang disahkan, tindakan, catatan persalinan, postpartum dan registrasi neonatus. Setiap catatan memiliki waktu/penulis; bayi mempunyai record sendiri, per kelahiran. Perpindahan poli ke VK tidak membuat master pasien baru; admission/encounter linkage dan perubahan lokasi melalui workflow resmi, bukan toggle UI bebas. Tautan data lahir mengikuti 06-family-neonatal-workspace.md.

## Gate
Sebelum coding: desain admission/transfer/discharge, CPPT, permission multi-profesi, order lifecycle, aturan klinis partograf dan neonatal, integrasi pembayaran/penjamin, serta acceptance criteria disetujui. Tidak mengubah workflow rawat jalan saat menyiapkan layout.
