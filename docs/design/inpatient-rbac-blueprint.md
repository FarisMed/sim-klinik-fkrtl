# inpatient-rbac-blueprint.md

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

NURSE dengan grant nursing, ward assignment dan shift efektif adalah pilihan awal. DPJP adalah relasi penugasan klinis encounter/admission, dengan konsultasi tujuan terbatas, dan handover terdokumentasi tanpa mengubah author catatan. Penugasan memiliki interval efektif, unit, kapasitas klinis dan revocation. Admission mengikat pasien, fasilitas dan episode; perpindahan bangsal membuat assignment baru dan menutup assignment lama. Discharge klinis mempertahankan signed record; billing/claim berekonsiliasi melalui event dengan kebijakan exception yang eksplisit. Tidak ada aktivasi inpatient. PMIK, MIDWIFE, FINANCE, CASEMIX, AUDITOR dan INTEGRATION_OPERATOR membutuhkan grant terpisah berdasarkan kompetensi dan tujuan; SUPER_ADMIN tidak memberikan akses klinis. Controlled break-glass dan AI memakai mesin policy yang sama.
