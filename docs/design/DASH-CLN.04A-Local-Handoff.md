# DASH-CLN.04A — Penyelesaian dashboard dokter (baca saja)

Pemilik proyek menerima hasil DASH-CLN.04A.01 dan DASH-CLN.04A.02 pada 24 Desember 2026. Baseline DASH-CLN.03B: `3941f42723026a2c0cf9014632581b8df9c063b8`.

## Lingkup

- Endpoint GET /reg/doctor-workspace menambahkan specialty dan location per sesi, masing-masing nullable dengan id, code dan name. Specialty berasal dari profil dokter kanonik. Lokasi sesi didahulukan, dengan fallback hanya dari jadwal terhubung yang berlaku dan pemetaan lokasi-unit yang aktif, sesuai tanggal dan organisasi.
- Overview DOCTOR menggunakan respons API terotorisasi untuk identitas, jadwal, sesi, antrean, pasien berikutnya dan pemeriksaan aktif. Pemilihan sesi eksplisit, muat ulang, pembatalan permintaan usang, serta kondisi loading, kosong, akses ditolak dan konflik tersedia.
- Lima kontrol praktik tetap nonaktif. RBAC, alur RME/SOAP dan dashboard lain dipertahankan. Mode bawaan DOCTOR_WORKSPACE_MODE=OFF menampilkan overview lama saat endpoint menyatakan fitur nonaktif.

## Validasi yang diterima pemilik proyek

| Pemeriksaan | Hasil |
|---|---|
| TypeScript backend (--noEmit) | PASS |
| Uji kontrak baca backend (mock transaksi Prisma) | 7/7 PASS |
| TypeScript frontend (--noEmit) | PASS |
| Uji frontend terfokus (fixture sintetis, render komponen dan API mock) | 6/6 PASS |
| RBAC, kompatibilitas respons dan flag | PASS pada pemeriksaan terfokus |
| Database, migrasi dan dependensi | Tidak ada perubahan |

## Batas kontrak dan tindak lanjut

Penjamin dan status RME rinci tidak tersedia pada respons ringkasan. UI menampilkan keterbatasan tersebut. Spesialisasi atau lokasi yang tidak tersedia tetap null. Geist digunakan bila tersedia secara lokal, dengan font FarisMed existing sebagai fallback. Jumlah menunggu berasal dari status WAITING pada antrean yang ditampilkan dan dapat mencakup kategori siap.

DASH-CLN.04B siap untuk implementasi command dan integrasi aksi yang disetujui. Uji browser terintegrasi dan UAT manusia masih diperlukan untuk alur admisi, triase, praktik, pemeriksaan, sign RME, kasir, akses lintas dokter/unit, konkurensi, serta tampilan desktop/tablet sebelum aktivasi.
