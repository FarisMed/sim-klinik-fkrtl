# Keluarga dan Neonatus — SIM Klinik Utama FKRTL

Versi: 1.0 | Tanggal: 2026-12-12 | Branch: feature/clinical-emr-soap

Status: Konsep UI disetujui pemilik; spesifikasi implementasi menunggu EMR-01 dan rekonsiliasi. Acuan: [Unified EMR Architecture](../00-unified-emr-architecture.md). Tidak ada perubahan aplikasi atau database melalui dokumen ini.

## Prinsip
Tab keluarga tersedia untuk semua poli; subsection neonatal kondisional. Hubungan keluarga bukan izin membaca rekam medis orang lain. Gunakan PatPatientRelatedPerson sebagai kandidat baseline; audit constraint, relationship enum, guardian, verified linkage dan provenance sebelum perubahan.

Daftar relasi: nama, tipe hubungan, kontak darurat, wali sah, penanggung biaya, status verifikasi, linked patient indicator. Link profil hanya bila target terdaftar dan pengguna berwenang; lakukan cek akses target di server dan konfirmasi pergantian patient context bila draft belum tersimpan. Jika tidak berhak, tampilkan informasi relasi minimum yang diizinkan, bukan seluruh profil.

Obgyn: ibu, episode kehamilan, hasil kelahiran, bayi per kelahiran. Anak: ibu/wali dan birth history. Bayi memperoleh identitas/RM sendiri; kehamilan multipel ditautkan per bayi. Data lahir terpilih (gestasi, BB/PB/LK, APGAR, resusitasi, metode dan komplikasi relevan) menggunakan provenance dan verifikasi; tidak menyalin SOAP ibu. Kelahiran luar klinik dapat dicatat manual dengan sumber.

## Penerimaan
Ibu dan bayi tidak berbagi RM; tautan salah pasien ditolak; akses lintas pasien tanpa izin ditolak; navigasi tidak membawa cache/copilot lama; data lahir bisa ditelusuri; relasi tak terverifikasi terlihat jelas.
