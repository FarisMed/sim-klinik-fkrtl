# RBAC-MASTER-BLUEPRINT.md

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

**PARTIALLY COMPLETE — BLOCKERS REMAIN.** Phase 2B.0.5 mengikat otorisasi backend pada permission eksplisit, scope objek, proyeksi server dan state. Grant ADMIN tidak mencakup wewenang klinis secara otomatis. Role masa depan merupakan kandidat desain.

HEAD dan PR #16 menunjuk baseline pada metadata. Fetch remote FarisMed menghasilkan divergence 0/0. GitHub melaporkan PR terbuka. Catatan teknis mengukur 164 file dalam inventaris awal dan 98 file diekstrak; review lengkap belum terukur. Inventaris controller berisi 78 handler, dengan dua kandidat path rujukan yang belum diverifikasi di runtime. Register berisi 31 temuan, dan 250 skenario penerimaan masih usulan. Basis audit adalah snapshot Git; tidak ada perubahan source, database atau runtime.

Peralihan state klinis dan operasional harus dilacak terpisah. Appointment BOOKED menjadi CHECKED_IN secara atomik dengan pembuatan registration. Queue WAITING/CALLED/IN_SERVICE dapat selesai secara operasional tanpa mengubah registration menjadi COMPLETED. Encounter draft dapat ditandatangani oleh dokter pemilik aktif; addendum mempertahankan record awal. Pharmacy verify dan dispense mengikuti order yang sah; penolakan dispensing dicatat terpisah. Billing dapat mengeluarkan invoice dan menerima pembayaran secara idempoten; klinis dapat selesai berdasarkan kondisi klinis. Registration completion dievaluasi eksplisit pada kelayakan yang disepakati. Claim, admission dan discharge akan memerlukan pemodelan lifecycle lanjutan; tabel SEP/outbox bukan workflow claim lengkap.

## Indeks

- [inpatient-rbac-blueprint.md](../design/inpatient-rbac-blueprint.md)
- [phase-2b-rbac-architecture.md](../design/phase-2b-rbac-architecture.md)
- [rbac-implementation-roadmap.md](../design/rbac-implementation-roadmap.md)
- [rbac-prisma-reconciliation.md](../design/rbac-prisma-reconciliation.md)
- [phase-2b-architecture-consistency-review.md](../reviews/phase-2b-architecture-consistency-review.md)
- [phase-2b-final-owner-approval.md](../reviews/phase-2b-final-owner-approval.md)
- [phase-2b-final-technical-gate.md](../reviews/phase-2b-final-technical-gate.md)
- [rbac-break-glass-policy.md](rbac-break-glass-policy.md)
- [rbac-business-decisions.md](rbac-business-decisions.md)
- [rbac-clinical-authority.md](rbac-clinical-authority.md)
- [rbac-current-state-audit.md](rbac-current-state-audit.md)
- [rbac-domain-service-audit.md](rbac-domain-service-audit.md)
- [rbac-endpoint-inventory.md](rbac-endpoint-inventory.md)
- [rbac-endpoint-permission-matrix.md](rbac-endpoint-permission-matrix.md)
- [rbac-field-access-policy.md](rbac-field-access-policy.md)
- [rbac-object-scope-policy.md](rbac-object-scope-policy.md)
- [rbac-permission-catalog.md](rbac-permission-catalog.md)
- [rbac-risk-register.md](rbac-risk-register.md)
- [rbac-role-permission-matrix.md](rbac-role-permission-matrix.md)
- [rbac-separation-of-duties.md](rbac-separation-of-duties.md)
- [rbac-session-security.md](rbac-session-security.md)
- [rbac-source-audit-coverage.md](rbac-source-audit-coverage.md)
- [phase-2b-security-test-specification.md](../testing/phase-2b-security-test-specification.md)
- [rbac-risk-test-traceability.md](../testing/rbac-risk-test-traceability.md)

Keputusan pemilik telah tercatat. Penyelesaian penuh memerlukan audit per file, proyeksi per endpoint, traceability pada tingkat assertion dan penyelesaian parameter operasional yang tercatat. Status review independen belum diterbitkan.

## Snapshot terkini · Phase 2B.0.6

Gunakan lampiran 2B.0.6 sebagai hasil terbaru. Inventaris diperluas ke 176 file, semuanya diekstrak; review menyeluruh belum terverifikasi. 83 route efektif punya kebijakan TO-BE. Route referral lama hilang karena metadata dekorator yang bertumpuk; probe adapter yang terisolasi mengonfirmasi hasil ini. Rekalkulasi mempertahankan 31 temuan dan 250 skenario usulan. Kerangka completion, approval dan privacy telah ditetapkan dengan parameter BP-01–BP-07 masih tercatat. Gate kini 7 PASS dan 13 PARTIAL. Lihat [evaluasi teknis](../reviews/phase-2b-final-technical-gate.md).

## Final technical gate closure

Hasil akhir **12 PASS / 8 PARTIAL**. G10, G12, G13, G15 dan G16 ditutup pada tingkat desain sejak Phase 2B.0.6. Seluruh 83 route efektif memiliki entri izin, predicate atau public N/A, serta entri proyeksi. G11 tetap parsial untuk kelengkapan proyeksi wire per key dan kondisi. Audit per-file dan assertion baseline belum memiliki coverage semantik menyeluruh. [Register workstream dan gate](../reviews/phase-2b-final-technical-gate.md).

## Bukti G03 dan G04 · Phase 2B.0

- [Matriks transaksi, route dan helper service](rbac-service-transaction-matrix.md)
- [Matriks validator DTO, sink data dan input primitive](rbac-dto-dataflow-matrix.md)
- [Putusan technical gate](../reviews/phase-2b-final-technical-gate.md)
