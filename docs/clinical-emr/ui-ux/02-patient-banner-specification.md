# Sticky Patient Banner — SIM Klinik Utama FKRTL

Versi: 1.0 | Tanggal: 2026-12-12 | Branch: feature/clinical-emr-soap

Status: Konsep UI disetujui pemilik; spesifikasi implementasi menunggu EMR-01 dan rekonsiliasi. Acuan: [Unified EMR Architecture](../00-unified-emr-architecture.md). Tidak ada perubahan aplikasi atau database melalui dokumen ini.

## Field dan sumber
| Field | Konteks / perilaku |
|---|---|
| Foto/inisial, nama, RM, tanggal lahir/umur, jenis kelamin | Master pasien; umur dihitung pada tanggal layanan jika relevan |
| NIK / IHS Number | Masked default; reveal berdasarkan izin; jangan tampil di URL/log |
| Golongan darah | Tampilkan sumber dan status verifikasi; unknown tidak diasumsikan |
| Penjamin | Penjamin encounter terpilih; tanpa encounter tampilkan coverage yang jelas labelnya |
| Alergi | Status diketahui, tidak ada alergi yang diketahui, atau belum dikaji dibedakan |
| Kehamilan | Episode aktif, G/P/A dan usia gestasi dari dating sah, waktu pembaruan |
| Lokasi dan status | Poli, dokter, status encounter; ruang/bed hanya jika rawat inap aktual |

Expanded saat masuk, compact ketika scroll; nama, RM, alergi dan konteks aktif tetap terlihat. Merah khusus peringatan keselamatan; status informatif netral/biru dengan label teks, tidak bergantung warna. Detail alergi mencakup zat, reaksi, keparahan dan sumber jika tersedia. Jangan tampilkan status hamil berdasarkan jenis kelamin atau poli saja.

## Penerimaan
Identitas selalu konsisten pada semua tab; alergi belum dikaji tidak diberi label aman; perubahan konteks tidak menampilkan data pasien sebelumnya; banner tidak menutupi kontrol saat zoom; reveal identitas tunduk izin dan audit sesuai kebijakan.
