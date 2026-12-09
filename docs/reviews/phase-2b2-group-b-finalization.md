# Phase 2B.2 · Group B Clinical & Operational Safety

Baseline `d29ada4499ab238da9d8a974d4e06ee5c7f90534`. Repository FarisMed/sim-klinik-fkrtl, branch `feature/ai-ready-healthcare-workspace`. HEAD lokal dan FarisMed sejajar pada preflight, empat check Group A lulus, serta PR #16 terbuka. Arsip lokal dipertahankan.

## Status temuan

| ID | Status | Perubahan dan bukti |
|---|---|---|
| SEC-RBAC-04 | CLOSED | CLN menerima aktor dari JWT. Detail dan koleksi memakai predicate kunjungan serta pemilik encounter. Dokter di luar hubungan aktif tidak memperoleh encounter yang ditugaskan kepada dokter lain. Asersi detail 404 dan koleksi terfilter lulus. |
| SEC-RBAC-06 | CLOSED | Dokter dengan kunjungan aktif yang ditugaskan dapat membaca riwayat relevan lintas dokter. Pratinjau intake tanpa penugasan hanya membuka TTV kunjungan aktif hari ini. Tes riwayat lintas dokter dan penolakan history tanpa hubungan lulus. |
| SEC-RBAC-07 | CLOSED | ADMIN dikeluarkan dari akses CLN. TTV perawat tetap memakai identitas penulis dan mempertahankan pemilik. Dokter hanya dapat mengubah catatan miliknya. Claim awal dibatasi pada intake aktif hari ini tanpa pemilik. Tes penolakan ADMIN, pemilik tetap, TTV dan addendum lulus. |
| SEC-RBAC-08 | CLOSED | PAT memfilter hubungan menurut pekerjaan dan memproyeksikan field secara eksplisit. Kontak serta identitas disajikan untuk intake, sedangkan data klinis dan alergi mengikuti kebutuhan role. Dokter tanpa hubungan ditolak dan tes proyeksi dokter terkait lulus. |
| SEC-RBAC-19 | CLOSED | Order resep memerlukan dokter aktif dan pemilik encounter aktif. Pasien diturunkan dari relasi encounter, dan DTO menolak patientId tambahan. Tes dokter pemilik, dokter lain, ADMIN dan identitas tambahan lulus. |
| SEC-RBAC-16 | CLOSED | Registrasi dan appointment memvalidasi dokter aktif. Check-in mengikat pasien, unit, dan tanggal. Substitusi dokter yang dipilih eksplisit tervalidasi tanpa mengganti rencana appointment. Tes role yang salah, dokter nonaktif, jadwal manual dan substitusi lulus. |
| SEC-RBAC-17 | CLOSED | Status antrean berdiri sendiri. Final sign mempertahankan status antrean dan registrasi. Aksi PATCH `/reg/registrations/:id/complete` untuk REGISTRATION/ADMIN menutup registrasi setelah catatan final dan antrean terminal. Tes DONE sebelum sign dan penyelesaian eksplisit lulus. |
| SEC-RBAC-18 | CLOSED | Override ditolak backend sampai ada pemberi override yang disetujui. Advisory lock dan pemeriksaan registrasi aktif duplikat tetap berjalan. Tes override ADMIN dan hitungan row lulus. |
| SEC-RBAC-13 | CLOSED | Final sign memeriksa dokter aktif, pemilik, PRIMARY, state dan versi encounter di dalam transaksi. Versi diperlukan untuk final sign dan perubahan field dokter pada catatan yang sudah dimiliki. Tes stale SOAP, versi sign yang hilang dan dua final sign bersamaan lulus. |
| SEC-RBAC-32 | CLOSED | PAT, REG, CLN, CORE unit dan mutasi BPJS terkait menulis audit wajib di transaksi yang sama. Bridge log BPJS sesudah commit bersifat diagnostik. Injeksi gagal audit PAT dan BPJS membuktikan rollback domain serta outbox. |
| SEC-RBAC-33 | CLOSED | Writer CLN dan REG menggunakan lock registrasi sebelum menyentuh antrean atau encounter. Aksi pesaing membaca ulang state serta kewenangan. Tes cancellation vs completion dan dua sign memastikan tidak ada perubahan state parsial. |
| SEC-RBAC-14 | CLOSED | Alasan pembatalan resep tetap di resep. Audit hanya menyimpan reference dan kode alasan. Jalur PAT/REG/CLN/BPJS terkait juga membuang narasi atau identifier pasien yang berlebihan. Tes memverifikasi narasi tetap pada resep, metadata persis sesuai allowlist dan atribusi aktor tetap ada. |

## Verifikasi

- Build produksi API dan Next.js lulus. Integrasi PostgreSQL lulus **2/2 suite**, mencakup alur Group A dan Group B, BPJS mock, SATUSEHAT local enqueue, stok FEFO, billing, serta pembayaran.
- Browser UAT Chromium lulus **47/47**, termasuk regresi sesi lintas tab, navigasi tujuh role, antrean, responsivitas, dan aksesibilitas.
- Audit npm menghasilkan **0 advisori** pada masing-masing paket API dan web. Diff dan pemindaian staged additions mencakup source, tes dan laporan. Nomor kartu semua-nol di fixture BPJS adalah data sintetis.
- CI baseline lulus 4/4. Status kandidat dan pemeriksaan `policy`, `api`, `web`, dan `browser-uat` tersedia melalui [checks PR #16](https://github.com/FarisMed/sim-klinik-fkrtl/pull/16/checks).

Prisma memakai sembilan migrasi baseline pada PostgreSQL 16 loopback sintetis. Tidak ada perubahan skema atau migrasi baru. Jalur status saat ini memakai string pada model Prisma. Tidak ada state tambahan, migrasi produksi, merge, atau deployment. PHA, BIL dan SATUSEHAT mempertahankan transaksi atomiknya.

## Keputusan dan risiko residual

- Peran yang boleh melakukan override duplikasi masih memerlukan keputusan pemilik. Sampai itu disetujui, backend menolak override.
- Model satu klinik belum merepresentasikan jadwal dokter per poli atau penugasan perawat individual. Dokter aktif dapat dijadwalkan manual dan diganti saat check-in. Perawat aktif bekerja pada antrean kunjungan aktif hari ini. Jika penugasan perawat individual dibutuhkan, tambahan terkecil adalah relasi perawat–kunjungan dengan waktu berlaku.
- Mesin tidak menuntut pharmacy, billing, atau integrasi selesai sebelum penutupan administratif. Produk klien selain web perlu mengirim nilai versi encounter yang dibaca pada header `If-Match` untuk final sign dan edit dokter yang sudah memiliki catatan.
- Audit lama tetap historis. Perubahan metadata berlaku pada penulisan baru. Pengerjaan Group C/D menunggu otorisasi pemilik.

## File yang berubah

- `apps/api/src/clinic-care-scope.ts`
- `apps/api/src/clinic-visit-lock.ts`
- `apps/api/src/configure-http.ts`
- `apps/api/src/modules/cln/cln.controller.ts`
- `apps/api/src/modules/cln/cln.service.ts`
- `apps/api/src/modules/core/audit.service.ts`
- `apps/api/src/modules/core/core.service.ts`
- `apps/api/src/modules/int-bpjs/int-bpjs.service.ts`
- `apps/api/src/modules/pat/pat.service.ts`
- `apps/api/src/modules/pha/pha.controller.ts`
- `apps/api/src/modules/pha/pha.service.ts`
- `apps/api/src/modules/reg/reg.controller.ts`
- `apps/api/src/modules/reg/reg.service.ts`
- `apps/api/test/integration-core-pat-reg-cln.ts`
- `apps/api/test/integration-modules.ts`
- `apps/web/src/components/clinical-emr-panel.tsx`
- `apps/web/src/components/registration-queue-panel.tsx`
- `apps/web/src/lib/cln-api.ts`
- `apps/web/src/lib/dashboard-access.ts`
- `apps/web/src/lib/reg-api.ts`
- `apps/web/test/browser/authorization.spec.mjs`
- `docs/reviews/phase-2b2-group-b-finalization.md`
