# PRD — SIM Klinik Utama FKRTL (fase dokumentasi)

## Original problem statement
Review dokumentasi GitHub `muhikhsan1072-glitch/sim-klinik-fkrtl` (branch main) dan susun arsitektur, database, tech stack, integrasi BPJS/SATUSEHAT, keamanan, roadmap modular. Jangan implementasi skala besar, jangan deploy, jangan data pasien nyata, jangan ubah arsitektur inti / set ADR Accepted tanpa persetujuan pemilik.

## Status (2026-11-30)
- GitHub main HEAD terverifikasi: 939ecd0bd4204584449395b8b86abebd6711de79 (hanya README.md, docs/blueprint.md, docs/architecture.md v0.1).
- Workspace /app/docs: architecture v0.3, architecture-decisions v0.2.2, database-design v0.3.1, integration-specification v0.3.1, technology-stack v0.3, reviews/consistency-review-stage2.md, reviews/consistency-review-stage2-evaluation.md, reviews/github-documentation-sync-report.md — semua BELUM di-commit.
- Temuan SY-01: architecture.md workspace belum memuat koreksi D-02/D-03/D-05 (hanya ada di payload kartu commit tertunda).
- Kartu commit evaluasi Stage 2 tertunda (approval 76c90b98-...); kartu lama lainnya usang.

## Backlog
- P0: sinkronisasi dokumen ke GitHub (setelah persetujuan), paket spesifikasi CORE/PAT, lingkup Obgyn, feasibility test ADR-001/008/010, register verifikasi BPJS.
- P1/P2: lihat docs/reviews/consistency-review-stage2-evaluation.md §13.
