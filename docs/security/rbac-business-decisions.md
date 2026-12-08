# rbac-business-decisions.md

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

Owner menyatakan RBAC-D19–D32 dan BD-F01–F18 disetujui. Paket prompt berisi prinsip dan keputusan substantif, tanpa mapping setiap kode ke teks versi sebelumnya. Rekonsiliasi kode individual menunggu naskah otoritatif; jangan mengarang pasangan kode dan keputusan.

| Kelompok | Kebijakan disetujui |
|---|---|
| Klinis | Care relationship untuk riwayat, owner untuk mutasi/sign, asesmen nursing tanpa transfer, resep/penolakan dispensing terpisah, ADMIN tanpa otoritas klinis otomatis. |
| Operasional | Praktisi aktif dan sah, lintas unit dengan assignment, override duplikasi dengan izin/alasan/audit, queue DONE terpisah dari completion. |
| Keuangan | Kasir minimum, management agregat, void dengan grant/alasan/audit, refund terpisah, stok risiko tinggi dengan approval independen. |
| Integrasi dan privasi | SEP cancel terotorisasi, payload raw default deny, respons FHIR minimal, export terpisah. |
| Tata kelola | Default deny, scope dan proyeksi server, anti-self-escalation, break-glass terbatas, AI mewarisi semua pembatasan. |

| ID | Parameter terbuka |
|---|---|
| BP-01 | Kriteria high-risk stock adjustment |
| BP-02 | Durasi dan kondisi eligibility break-glass |
| BP-03 | Ambang suppression agregat dan batas differencing |
| BP-04 | Kriteria completion operasional per workflow; kapan exception dibutuhkan |
| BP-05 | Eligibilitas delegasi klinis setelah transfer atau ketidakhadiran |
| BP-06 | Eligibilitas approver void/refund dan syarat reversal |
| BP-07 | Retensi audit, IP dan raw integration payload per tujuan |

Terapkan default deny pada fitur yang bergantung pada parameter yang belum tersedia. Persetujuan tata kelola dicatat di [rekaman pemilik](../reviews/phase-2b-final-owner-approval.md).

## WS-07 · Default teknis usulan

- Nonaktifkan break-glass sampai durasi, eligibility, reason dan audit dikonfigurasi.
- Tolak delegasi klinis sampai eligibility dan scope disahkan.
- Blok adjustment berisiko tinggi dan refund saat approval policy belum tersedia.
- Blok query agregat sensitif bila suppression policy yang dibutuhkan belum ditetapkan.
- Hindari penghapusan otomatis audit/payload sebelum kebijakan retensi tersedia, dengan kebutuhan privasi dan hukum tetap berlaku.

Default ini usulan teknis, dan tidak mewakili pernyataan historis pemilik. BP-01 hingga BP-07 tetap tercatat.
