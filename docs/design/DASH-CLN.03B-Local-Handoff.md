# DASH-CLN.03B — Penyelesaian backend praktik dokter

Pemilik proyek menyetujui checkpoint lokal pada 24 Desember 2026. Mode bawaan tetap `DOCTOR_WORKSPACE_MODE=OFF`. Mode ENFORCE memerlukan ABAC rawat jalan aktif.

## Lingkup implementasi

| Fitur | Implementasi |
|---|---|
| Lifecycle | Reuse RegClinicSession; PLANNED → OPEN → PAUSED → OPEN → CLOSED; satu sesi OPEN/PAUSED per dokter lintas tanggal via index unik parsial dan lock. |
| Riwayat jeda | RegClinicSessionPause; waktu jeda/resume, actor, optional reason terstruktur REST/EMERGENCY/OTHER tanpa catatan klinis bebas. Unique open pause per sesi; openedAt tidak ditimpa. |
| Ringkasan | Snapshot sesi aktual dokter hari WIB, seluruh kategori antrean yang mutually exclusive, booking terpisah, next patient, active visit, durasi, allowedActions dan allowedQueueActions. |
| Pemanggilan | FIFO readyAt, queueNumber, id. Command CALL_NEXT dengan expectedQueueId dan UUID requestId, transaksi, re-read dan reuse updateQueueStatusTx. Replay tidak memanggil lagi. |
| Integritas | Lock lifecycle pertama sebelum lock existing pada writer REG, CLN save/sign dan admisi SEP terkait. Lock global hanya pada mode ENFORCE untuk menjamin correctness awal; ukur contention dan deadlock di UAT. |
| Otorisasi | DOCTOR aktif, CoreStaffProfile/CoreDoctor aktif, assignment dokter-poli valid, unit grant ENFORCE, practitioner/encounter owner, tanggal, sesi. Pasien yang inkonsisten tidak dikirim ke client. |
| Audit | Existing AuditService untuk lifecycle dan queue update, durable command receipt scope/hash tanpa cached PHI. |

## Validasi lokal yang disetujui

Pemilik proyek menjalankan validasi melalui PowerShell lokal dan menerima hasil berikut.

- Integritas SQL migrasi lama lulus 20/20. Identitas dan penanda keamanan basis data sekali pakai terverifikasi. Basis data awal berhasil diarsipkan. Seluruh 22 migrasi berhasil diterapkan pada basis data baru (22/22), status mutakhir dan tanpa perbedaan skema.
- Validasi skema dan pembuatan Prisma Client berhasil. Versi Prisma tetap 5.22.0. Build TypeScript backend berhasil.
- Uji kebijakan dokter lulus 7/7 dan uji integrasi dokter lulus. Peringatan modul Node.js tidak menghambat pengujian.
- BPJS menggunakan SANDBOX_MOCK, SATUSEHAT OFF dan worker integrasi nonaktif. Konfigurasi uji sementara telah dibersihkan. Data sintetis tetap tersimpan di basis data sekali pakai.

## Tindak lanjut DASH-CLN.04

Backend siap untuk pengembangan frontend DASH-CLN.04A. Sebelum aktivasi, uji alur terintegrasi di browser dari admisi dan triase hingga panggilan, pemeriksaan, tanda tangan RME dan tiket kasir. Verifikasi pembatasan akses lintas dokter, jeda berulang, konkurensi, pengulangan perintah dan penutupan sesi. Dokter dan petugas terkait perlu menjalankan UAT dan menyetujui alur kerja sebelum peluncuran.
