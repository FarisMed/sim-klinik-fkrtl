# rbac-object-scope-policy.md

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

Evaluasi principal aktif, grant efektif, fasilitas dan konteks sebelum query. Terapkan predicate yang sama di count, pagination, export dan lookup relasi. Gunakan update bersyarat atau lock dan pembacaan ulang dalam transaksi.

| Scope | Keputusan |
|---|---|
| SELF | sub sama dengan pemilik sesi atau akun. Tidak memberi akses otomatis ke pasien. |
| ASSIGNED | Penugasan aktif dan spesifik untuk objek, aksi, unit dan periode. Untuk tulisan klinis juga cocokkan pemilik encounter. |
| CARE_TEAM | Relasi perawatan aktif dengan pasien/episode dan tujuan sah. Riwayat lintas praktisi memerlukan pengungkapan minimum. |
| UNIT | Unit objek ada pada daftar grant unit aktif principal; assignment lintas unit memerlukan bukti episode. |
| FACILITY | Fasilitas trusted dari konteks server; grant eksplisit untuk resource operasional. |
| AGGREGATE | Dataset dan dimensi yang diotorisasi, dengan suppression dan pengendalian selisih. |
| EMERGENCY | Grant temporer terikat principal, objek dan aksi, dengan alasan serta audit. |
| SYSTEM | Identitas workload khusus, izin event/target terbatas, tanpa scope browser. |

| Objek | Model | Predicate dan batas mutasi |
|---|---|---|
| Pasien | PatPatient, PatPatientIdentity | exists episode yang terlihat atau konteks intake. Identitas dan patientId harus menunjuk pasien yang sama. |
| Appointment / registration | RegAppointment, RegRegistration | polyclinic pada grant aktif; cocokkan pasien, unit, appointment, dan praktisi. |
| Queue | RegQueue | registration yang terlihat; validasi queue dan registration satu unit dan transisi sah. |
| Encounter | ClnEncounter | registration terlihat untuk care team, owner + state untuk mutasi dokter, assignment nursing untuk asesmen. |
| Resep | PhaPrescription | encounter sesuai owner saat order/cancel atau assignment pharmacy saat verify/dispense. |
| Stok | PhaStockBatch, PhaStockMovement | Lokasi dispensing berada dalam grant; batch cocok dengan obat dan lokasi. |
| Billing | BilInvoice, BilPayment | registration dalam unit kerja, payment cocok dengan invoice; grant berbeda untuk void/refund. |
| SEP | BpjsSepRecord | registration dalam unit dan patient/card cocok dengan identitas terverifikasi. |
| FHIR / outbox | IntSsMapping, IntOutboxEvent | target + aggregateType + aggregateId mengarah ke objek yang terlihat; dispatcher claim hanya event milik target. |
| Audit | CoreAuditLog | Filter fasilitas/modul/tujuan; grant investigasi terpisah. |
| BI | Query BiService | Predicate fasilitas/unit pada basis agregasi, kemudian suppression sebelum respons. |

Model dan ketergantungan konseptual ada di [rekonsiliasi Prisma](../design/rbac-prisma-reconciliation.md).
