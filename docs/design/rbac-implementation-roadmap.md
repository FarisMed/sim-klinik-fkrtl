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

Sebelum implementasi, selesaikan gate parsial dan review independen. Tahap ini tidak mengerjakan Phase 2B.1.
