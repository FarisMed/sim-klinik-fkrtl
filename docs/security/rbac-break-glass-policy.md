# rbac-break-glass-policy.md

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

Sesi aktif, kompetensi yang sesuai, tujuan darurat dan objek spesifik diperlukan. Simpan grant terpisah dengan scope tindakan, alasan, waktu mulai, expiry dan revokasi. Akses normal diperiksa dahulu. Fail closed jika expiry, eligibility atau audit belum dapat dipastikan. Audit aktivasi, keputusan akses, pemakaian, expiry/revokasi dan hasil peninjauan. Pisahkan review dari pemohon. Jangan beri hak ekspor massal, pemberian role atau tindakan finansial melalui jalur ini tanpa kebijakan khusus. Durasi, eligibility, workflow review dan retensi belum ditetapkan. Aktivasi runtime di luar tahap desain.
