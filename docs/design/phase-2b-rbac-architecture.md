# phase-2b-rbac-architecture.md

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

Setiap request mengikuti urutan identifikasi sesi, resolusi grant, keputusan konteks, validasi scope/relasi/state, eksekusi transaksi dan proyeksi. Endpoint publik ditandai eksplisit. Registry permission tervalidasi saat bootstrap; metadata yang hilang pada handler terlindung menyebabkan fail closed. Controller menyampaikan aktor terverifikasi dan resource selector ke service, service menyusun predicate, dan proyeksi diterapkan di server. Pembacaan saat transition dan audit mutasi berada dalam batas transaksi yang sama, gunakan lock order konsisten akses registration → invoice dan pertahankan invariant stok. Worker memakai identitas SYSTEM dan claim event idempoten.

Frontend menggunakan satu penyedia konteks server-backed. Registry UI mengikat nav, route, tombol dan fetch ke izin yang sama. Satu cache per sid, versi grant dan scope; saat perubahan konteks, batalkan, hapus dan tolak hasil lama. Implementasi bertahap mulai dari contract/proyeksi, provider sesi, migrasi dataset per panel, lalu penghapusan hardcoding role. Authorization di backend tetap otoritatif. Copilot lokal tetap placeholder; desain mendatang memeriksa izin pada retrieval, tool call, hasil, ekspor dan audit, tanpa menambahkan privilege.
