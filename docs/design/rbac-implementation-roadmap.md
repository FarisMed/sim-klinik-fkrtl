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
