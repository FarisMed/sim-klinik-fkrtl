# GitHub Documentation Sync Report — SIM Klinik Utama FKRTL

| Atribut | Nilai |
|---|---|
| Dokumen | docs/reviews/github-documentation-sync-report.md (hanya di workspace Emergent, **belum di-commit**) |
| Tanggal pemeriksaan | 2026-11-30 |
| Repository | `muhikhsan1072-glitch/sim-klinik-fkrtl` |
| Branch | `main` (satu-satunya branch, tidak diproteksi) |
| **HEAD terverifikasi** | **`939ecd0bd4204584449395b8b86abebd6711de79`** |
| Metode | GitHub API (list branches, list isi `docs/`), dibandingkan dengan blob SHA (`git hash-object`) dan header versi file di workspace `/app/docs` |
| Tindakan | Tidak ada perubahan dokumen sumber dan tidak ada commit baru |

---

## 1. Riwayat HEAD

| Commit | Isi | Status |
|---|---|---|
| `939ecd0` (HEAD `main`) | `docs: add architecture proposal v0.1 (draft for review)` — menambahkan `docs/architecture.md` v0.1 (Bahasa Indonesia, usulan MongoDB) | Terverifikasi |
| `769190f` (parent) | Commit awal pemilik (README.md, docs/blueprint.md) | Terverifikasi (HEAD sebelum commit Emergent) |

Tidak ada commit lain dari Emergent setelah `939ecd0`. Semua kartu commit berikutnya **belum disetujui**.

---

## 2. Isi Aktual GitHub `main` @ `939ecd0`

| Path | Blob SHA (GitHub) | Ukuran | Versi |
|---|---|---|---|
| `README.md` | `5ed8763130912a2b957c6bb606f6a85089df5565` | 4.585 B | Dokumen pemilik |
| `docs/blueprint.md` | `eb4c53272b61835ee60a13a393e1f4476840e0d0` | 1.238 B | Dokumen pemilik |
| `docs/architecture.md` | `5195eb91aecd9f4803d4f8ced960f5884213d055` | 22.763 B | **v0.1** (ID, MongoDB) |

Tidak ada `docs/architecture-decisions.md`, `docs/database-design.md`, `docs/integration-specification.md`, `docs/technology-stack.md`, atau folder `docs/reviews/` di GitHub.

---

## 3. Perbandingan dengan Workspace Emergent

| Dokumen | Workspace: versi / ukuran / blob | GitHub | Status sinkron |
|---|---|---|---|
| `docs/architecture.md` | v0.3 / 31.796 B / `8eace48` | v0.1 / `5195eb9` | **BERBEDA** |
| `docs/architecture-decisions.md` | v0.2.2 / 12.612 B / `a2e9a3a` | tidak ada | **BELUM DI-COMMIT** |
| `docs/database-design.md` | v0.3.1 / 40.005 B / `54008c0` | tidak ada | **BELUM DI-COMMIT** |
| `docs/integration-specification.md` | v0.3.1 / 20.017 B / `5048b69` | tidak ada | **BELUM DI-COMMIT** |
| `docs/technology-stack.md` | v0.3 / 8.756 B / `c7d7e3f` | tidak ada | **BELUM DI-COMMIT** |
| `docs/reviews/consistency-review-stage2.md` | 10.572 B / `3710156` | tidak ada | **BELUM DI-COMMIT** |
| `docs/reviews/consistency-review-stage2-evaluation.md` | 14.902 B / `ddb0eca` | tidak ada | **BELUM DI-COMMIT** (kartu persetujuan tertunda) |
| `docs/reviews/github-documentation-sync-report.md` | dokumen ini | tidak ada | Belum di-commit (sesuai instruksi) |
| `README.md`, `docs/blueprint.md` | tidak diubah | ada | Sinkron (sumber pemilik) |

---

## 4. Temuan Tambahan — Ketidaksesuaian Isi `architecture.md`

| ID | Temuan | Dampak |
|---|---|---|
| SY-01 | Kartu commit `architecture.md` terakhir yang tertunda memuat v0.3 **dengan** koreksi D-02/D-03/D-05 (PHA pemilik resep, ekstensi `pg_trgm`+`btree_gist`, rujukan lifecycle, banner "working draft"). Namun file `architecture.md` di workspace **masih v0.3 tanpa koreksi tersebut** (blob `8eace48`). | Evaluasi Stage 2 (§3, S-01) menyatakan koreksi "sudah ada di salinan kerja"; pernyataan itu **hanya benar untuk payload kartu commit yang tertunda**, bukan untuk file di workspace. Harus diselaraskan sebelum sinkronisasi |
| SY-02 | Bahasa dokumen: GitHub v0.1 berbahasa Indonesia; dokumen workspace v0.2+ berbahasa Inggris, kecuali evaluasi Stage 2 dan laporan ini (Indonesia). ADR-011 masih Open | Inkonsistensi bahasa |
| SY-03 | Kartu commit yang tertunda (architecture v0.3, database v0.2, architecture-decisions v0.2, evaluasi Stage 2) sudah usang terhadap workspace, kecuali kartu evaluasi | Jangan setujui kartu lama; buat ulang saat sinkronisasi |

---

## 5. Rencana Sinkronisasi (menunggu persetujuan pemilik)

1. Selaraskan file `architecture.md` di workspace dengan koreksi D-02/D-03/D-05 (SY-01).
2. Commit, satu file per persetujuan, ke `main` (atau ke branch `docs/stage2-sync` lalu PR, jika pemilik menginginkan review oleh Claude):
   `architecture.md` → `architecture-decisions.md` → `database-design.md` → `integration-specification.md` → `technology-stack.md` → `reviews/consistency-review-stage2.md` → `reviews/consistency-review-stage2-evaluation.md` → `reviews/github-documentation-sync-report.md`.
3. Setelah setiap commit: verifikasi blob SHA di GitHub sama dengan `git hash-object` di workspace, lalu catat SHA commit di laporan ini.

Tidak ada sinkronisasi yang dilakukan sampai pemilik proyek menyetujuinya.
