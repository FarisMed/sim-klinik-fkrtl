# Branch Reconciliation Matrix — INT-01

Tanggal: 2026-12-09
Status: DRAFT — pemetaan Git terverifikasi; review statis rinci belum selesai.
Repository: FarisMed/sim-klinik-fkrtl

## 1. Baseline audit
| Parameter | Nilai |
|---|---|
| Source | feature/outpatient-prescription-checkout |
| Target | feature/ai-ready-healthcare-workspace |
| Source HEAD saat audit | 71776fa38e6e44fdfff18fffaf1ed511802e1cbe |
| Target HEAD saat audit | 13636a354dea7ce1cb54fd06b57dbccb85544dd5 |
| Common ancestor | 13636a354dea7ce1cb54fd06b57dbccb85544dd5 |
| Source ahead / behind | 10 / 0 |

Bukti: [GitHub Compare](https://github.com/FarisMed/sim-klinik-fkrtl/compare/13636a354dea7ce1cb54fd06b57dbccb85544dd5...71776fa38e6e44fdfff18fffaf1ed511802e1cbe).
Source adalah keturunan langsung target pada snapshot audit. Fast-forward secara historis memungkinkan saat audit, bukan bukti kompatibilitas runtime. Commit dokumen ini pada target akan mengubah topologi; periksa ulang HEAD dan common ancestor sebelum integrasi. Jangan force-push.

## 2. Keputusan sementara
ADOPT = ambil; ADAPT = sesuaikan; KEEP = pertahankan; COMBINE = rekonsiliasi; DEFER = tunda; REJECT = tolak. Semua keputusan berikut adalah usulan teknis, bukan persetujuan final atau bukti fitur berfungsi.

| Komponen / file relevan | Keputusan | Tahap | Syarat |
|---|---|---|---|
| prisma/schema.prisma | ADAPT | INT-02 | Relasi, constraint, kompatibilitas data |
| Lima migration baru | ADAPT | INT-02 | Urutan, dependensi, non-destruktif |
| master/master-catalogs.ts, master.module.ts, master.service.ts | ADAPT | INT-02 | Sumber data tunggal, validasi dan RBAC |
| master-settings.tsx, master-api.ts, master-settings.css | ADAPT | INT-02 | Katalog dan UI konsisten |
| core/unit-access.service.ts, core controller/service/module | COMBINE | INT-02 | Akses unit tidak melemahkan RBAC |
| reg.service.ts, reg.controller.ts, DTO registrasi/appointment | ADAPT | INT-03 | Status, kuota, duplikasi |
| service-queue.service.ts, queue-flow.ts, queue-flow.dto.ts | ADOPT | INT-03 | Transisi dan concurrency |
| service-queue-panel.tsx, queue-call-display.tsx, queue-flow-api.ts | ADOPT | INT-03 | Sinkronisasi status dan hak akses |
| registration-queue-panel.tsx, reg-api.ts | ADAPT | INT-03 | Alur registrasi dan antrean |
| cln.service.ts, cln.controller.ts, clinical-emr-panel.tsx, cln-api.ts | COMBINE | INT-03 | Kepemilikan encounter dan TTV |
| encounter-prescription-form.tsx, DTO resep | ADAPT | INT-03 | Validasi resep dan otorisasi |
| pha.service.ts, pha.controller.ts, pharmacy-panel.tsx, pha-api.ts | COMBINE | INT-03 | Stok, dispensing dan idempotensi |
| bil.service.ts, bil.controller.ts, billing-panel.tsx, bil-api.ts | COMBINE | INT-03 | Invoice, pembayaran, checkout |
| Perbaikan Group A | KEEP | Semua | Verifikasi tidak ada regresi |
| int-bpjs, bpjs-client.ts, bpjs-panel.tsx | DEFER | INT-04 | Bedakan mock dan live |
| int-ss, satusehat-client.ts, satusehat-panel.tsx | DEFER | INT-04 | Mapping FHIR dan status kirim |
| integration-worker.ts, integration-settings.ts, provider-http.ts, integration.module.ts | DEFER | INT-04 | Retry, idempotensi, konfigurasi aman |
| clinic-print-controls.tsx, clinic-print-documents.ts, clinic-print.ts | DEFER | INT-05 | Template, profil klinik, privasi |
| clinic-barcode.ts | DEFER | INT-05 | Identitas dan keterbacaan |
| dashboard/page.tsx, dashboard-sidebar.tsx, clinic-session-manager.tsx | COMBINE | INT-06 | Pertahankan workspace dan akses |
| Penghapusan apps/web/src/app/prototype dan aset terkait | DEFER | INT-06 | Pastikan tidak menghapus fungsi yang dibutuhkan |
| finance-export module/service/query/panel | DEFER | Evaluasi tambahan | Persetujuan cakupan dan akses data |
| README, TODO.md (dihapus), blueprint, spesifikasi integrasi, roadmap RBAC | COMBINE | Sesuai tahap | Jangan hilangkan catatan aktif |
| package.json, lockfile, .env.example, app.module.ts | ADAPT | Sesuai dependensi | Hindari secret, wiring konsisten |
| File test API dan browser | KEEP | INT-07 | Jangan dijalankan sebelum INT-01–03 selesai |

## 3. Database
Schema: +136/-1 baris. Migration baru (nama direktori di apps/api/prisma/migrations):
| Migration | Baris SQL baru | Fokus |
|---|---:|---|
| 20261209000000_outpatient_queues | 68 | Antrean |
| 20261209010000_bpjs_booking_task_key | 4 | Booking BPJS |
| 20261209020000_finance_csv_events | 240 | Finance |
| 20261209030000_core_unit_assignments | 19 | Akses unit |
| 20261209040000_admin_master_settings | 37 | Master klinik |

Total 368 baris SQL baru. Statistik bukan validasi SQL. INT-02 harus membaca seluruh migration dan schema, memeriksa dependensi lintas tahap, constraint, data lama, dan kesesuaian API. Jangan menjalankan migration.

## 4. Risiko awal
| ID | Risiko potensial (belum terbukti sebagai bug) | Prioritas |
|---|---|---|
| R-01 | Migration belum direkonsiliasi | P0 |
| R-02 | RBAC dan akses unit | P0 |
| R-03 | Tagihan ganda | P0 |
| R-04 | Integritas stok | P0 |
| R-05 | Kepemilikan encounter | P0 |
| R-06 | Kesiapan BPJS/SATUSEHAT nyata | P1 |
| R-07 | Penghapusan prototype | P1 |
| R-08 | Navigasi workspace | P1 |
| R-09 | Penghapusan TODO.md | P2 |
| R-10 | Finance export di luar cakupan awal | P2 |

## 5. Strategi dan gate
Gunakan branch kerja sementara berbasis source sebagai kandidat, bukan langsung merge. Rekonsiliasi perubahan target terbaru, pertahankan Group A, dan identifikasi dependensi modul yang ditunda. Bila memakai baseline source penuh, fitur DEFER sudah ada di baseline: jangan menganggap fitur tersebut belum masuk; isolasi atau nonaktifkan bila diperlukan sebelum integrasi target. Tidak ada force-push atau merge ke main. Strategi ini usulan, belum dieksekusi.

| Item INT-01 | Status |
|---|---|
| 01.01 HEAD | Selesai pada snapshot |
| 01.02 Common ancestor | Selesai |
| 01.03 Perbandingan commit/file | Selesai |
| 01.04 Inventaris fitur | Pemetaan berdasarkan file |
| 01.05 Frontend/backend | Pemetaan berdasarkan file |
| 01.06 Schema/migration | Identifikasi selesai; isi belum direview |
| 01.07 Konflik | Riwayat Git diperiksa; konflik semantik belum |
| 01.08 Kesetaraan fungsi | Terbuka |
| 01.09 Dependensi | Pemetaan awal; review rinci terbuka |
| 01.10 Matriks | Draft terdokumentasi |

INT-02 dan INT-03 belum dikerjakan. INT-04–08 ditahan. Selesaikan review statis dan pekerjaan INT-01–03 sebelum pengujian. Tidak menjalankan unit/integration/E2E test, build, migration, deployment atau menggunakan data pasien nyata. CI otomatis akibat push mungkin berjalan sesuai konfigurasi repository; tidak ada pemicu test manual. Dokumen ini bukan persetujuan merge atau sertifikasi kesiapan produksi.


## Baseline decision — 2026-12-09
Owner approved continuing from `feature/outpatient-prescription-checkout`. Reverse comparison at source SHA `71776fa38e6e44fdfff18fffaf1ed511802e1cbe` shows target-only change is this document (1 commit; source has 10 unique commits). INT-01–05 are the functional refinement phase; INT-06 UI/UX and INT-07 testing follow before INT-08 finalization. No main merge or deployment. Existing source changes are retained; deferred migrations are not authorized for execution. Static security regression review remains required; no claim of test success.
