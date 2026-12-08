# Phase 2B.1 · Finalisasi Kelompok A

Baseline `cb0c257902573ee9a99199bd906c019b4aeb9162`, branch `feature/ai-ready-healthcare-workspace`, repository `FarisMed/sim-klinik-fkrtl`. Preflight mengonfirmasi branch FarisMed sejajar dengan HEAD dan tidak ada perubahan terlacak. Arsip ZIP lokal dipertahankan. CI baseline lulus untuk `policy`, `api`, `web` dan `browser-uat`.

## Status temuan

| ID | Status | Bukti penerimaan |
|---|---|---|
| SEC-UI-01 | CLOSED | Browser UAT tujuh role memeriksa menu, pintasan, panel, tindakan billing/BPJS/SATUSEHAT dan tampilan KPI. |
| SEC-UI-02 | CLOSED | Browser UAT mengamati permintaan yang diizinkan dan menguji akses langsung 403 untuk dataset yang dilarang. |
| SEC-UI-03 | CLOSED | UAT menyuntikkan 401/403/offline, menahan respons dataset saat logout lintas tab dan memastikan data sesi lama tidak muncul. |
| SEC-RBAC-09 | CLOSED | UAT mengubah role user yang sama pada database sintetis dan memastikan navigasi serta tampilan pasien lama hilang. |
| SEC-RBAC-30 | CLOSED | UAT dan integrasi menguji rotasi, cookie stale, logout bersamaan dengan refresh, penolakan token setelah revokasi dan kompatibilitas opaque. |
| SEC-RBAC-05 | CLOSED | Integrasi menguji 401 tanpa autentikasi dan 403 untuk ADMIN pada handler uji tanpa metadata, serta regresi endpoint CORE publik dan akses role. |
| SEC-RBAC-35 | CLOSED | Integrasi menguji penolakan null yang invalid, preservasi field omitted, clear kontak nullable, array nested invalid, properti asing dan tidak adanya mutasi encounter. |
| QA-01 | CLOSED | Dua suite integrasi, Browser UAT 47/47, build API/web, dan audit dependensi lulus. |

## Implementasi

- Kebijakan dashboard terpusat mengikuti role backend yang aktif. Sidebar, pintasan, panel, tombol mutasi, KPI dan permintaan dataset memakai izin sesuai aksi. Home memakai kebijakan yang sama untuk panel dan audit log.
- Dashboard dan Home mengisolasi tampilan menurut ID sesi, user dan role. Refresh dashboard memakai generasi request dan mengosongkan dataset yang gagal. Peristiwa login/logout lintas tab membawa sinyal saja. Pemeriksaan sesi foreground menyegarkan konteks ketika role berubah dan backend tetap memeriksa role aktif pada setiap request.
- Access token dan refresh cookie tetap terpisah. Refresh memakai compare-and-set terhadap hash yang aktif. Cookie bertanda tangan menyertakan bukti revokasi untuk ID sesi stabil. Cookie lama yang sudah dirotasi tidak dapat mengeluarkan access token baru atau membaca data. Migrasi aditif menyimpan satu hash revokasi nullable untuk sesi opaque dari versi lama saat rotasi pertamanya agar transisi versi juga aman. Tidak ada perubahan cookie path, HttpOnly, SameSite, Secure, atau pemeriksaan origin.
- Inventaris controller mencakup 78 handler pada sembilan controller. Peta route dipertahankan. Empat handler CORE memiliki public policy eksplisit (health, login, refresh, logout), dan 74 memiliki role policy. JWT dan role guard global memeriksa request sebelum handler. Handler tanpa policy ditolak.
- DTO PAT, PHA dan CLN membedakan penghilangan field dari null yang invalid. Field kontak pasien dan field lain yang memang nullable tetap dapat dibersihkan sesuai kontrak. Validasi memastikan objek nested dan anggota array berada pada bentuk yang dipakai service. Whitelist tetap berlaku.

## Bukti pengujian

- Build TypeScript API, generate Prisma Client dan build produksi Next.js lulus.
- Integrasi API CORE/PAT/REG/CLN dan PHA/BIL lulus pada PostgreSQL 16 loopback dengan fixture sintetis. Cakupan mencakup login, refresh, logout, CORS, throttle, default-deny dengan controller uji, validasi null/omitted/nested, pemeriksaan tanpa write, registrasi/antrean, TTV, SOAP/sign/addendum, stok FEFO, pembayaran, void dan idempotensi.
- Browser UAT Chromium lulus **47/47** pada build produksi terakhir. Seluruh role aktif diuji, termasuk akses API langsung, perubahan konteks, aksi yang dibatasi, kontrol antrean, viewport 320–1920 px dan Axe. Putaran awal menemukan locator alert login yang ambigu. Asersi kini memeriksa pesan login yang tepat di dalam main.
- Audit dependensi npm mengembalikan 0 advisori untuk API dan web. Pemeriksaan perubahan dan secret scan mencakup source, migrasi, tes, dan laporan.
- Seluruh migrasi berlaku pada database pengujian baru. Browser bootstrap memeriksa kesetaraan schema dengan migrasi serta fixture sintetis. Kasus upgrade sesi menguji format hash lama yang valid sebelum rotasi serta revokasi setelah rotasi.

## CI dan risiko residual

CI baseline lulus 4/4. Pada revision awal Kelompok A, tiga pemeriksaan lulus dan Browser UAT mencatat timeout dalam skenario logout lalu login role lain. [Job awal](https://github.com/FarisMed/sim-klinik-fkrtl/actions/runs/48082582081/job/147534319903) UI kini menutup data segera dan baru menampilkan tautan masuk setelah request logout selesai. Asersi menahan request untuk memeriksa kedua tahap tersebut. Status CI revision terbaru dapat diverifikasi di [checks PR #16](https://github.com/FarisMed/sim-klinik-fkrtl/pull/16/checks). Verdict COMPLETE mensyaratkan empat pemeriksaan kandidat tersebut lulus.

Perubahan role dari luar browser terdeteksi saat tab kembali terlihat atau melalui pemeriksaan foreground berkala. Ketika browser memblokir penyimpanan lintas tab, pemeriksaan sesi tetap berjalan selama tab aktif dan backend tetap memutuskan izin. Jika jaringan terputus saat logout, dashboard tetap menyembunyikan data dan menawarkan percobaan ulang hingga revokasi terkonfirmasi. Cookie yang telah dirotasi dapat mencabut sesi yang sama sampai kedaluwarsa, sesuai fungsi revokasinya. Hash kompatibilitas opaque ikut terhapus saat sesi dicabut atau dibersihkan. Migrasi produksi, merge, dan deployment tidak dilakukan.

## File yang berubah

- `apps/api/prisma/migrations/20261208000000_core_session_legacy_revocation/migration.sql`
- `apps/api/prisma/schema.prisma`
- `apps/api/src/modules/bi/bi.controller.ts`
- `apps/api/src/modules/bil/bil.controller.ts`
- `apps/api/src/modules/cln/cln.controller.ts`
- `apps/api/src/modules/cln/dto/upsert-encounter.dto.ts`
- `apps/api/src/modules/core/auth-session.service.ts`
- `apps/api/src/modules/core/core.controller.ts`
- `apps/api/src/modules/core/core.module.ts`
- `apps/api/src/modules/core/decorators/roles.decorator.ts`
- `apps/api/src/modules/core/guards/jwt-auth.guard.ts`
- `apps/api/src/modules/core/guards/roles.guard.ts`
- `apps/api/src/modules/int-bpjs/int-bpjs.controller.ts`
- `apps/api/src/modules/int-ss/int-ss.controller.ts`
- `apps/api/src/modules/pat/dto/create-patient.dto.ts`
- `apps/api/src/modules/pat/dto/update-patient.dto.ts`
- `apps/api/src/modules/pat/pat.controller.ts`
- `apps/api/src/modules/pha/dto/create-prescription.dto.ts`
- `apps/api/src/modules/pha/dto/update-medicine.dto.ts`
- `apps/api/src/modules/pha/pha.controller.ts`
- `apps/api/src/modules/reg/reg.controller.ts`
- `apps/api/test/integration-core-pat-reg-cln.ts`
- `apps/web/src/app/dashboard/page.tsx`
- `apps/web/src/app/page.tsx`
- `apps/web/src/components/billing-panel.tsx`
- `apps/web/src/components/bpjs-panel.tsx`
- `apps/web/src/components/dashboard-sidebar.tsx`
- `apps/web/src/components/pharmacy-panel.tsx`
- `apps/web/src/components/registration-queue-panel.tsx`
- `apps/web/src/components/satusehat-panel.tsx`
- `apps/web/src/lib/core-api.ts`
- `apps/web/src/lib/dashboard-access.ts`
- `apps/web/src/lib/use-core-session.ts`
- `apps/web/test/browser/auth.spec.mjs`
- `apps/web/test/browser/authorization.spec.mjs`
- `docs/reviews/phase-2b1-group-a-finalization.md`

## Tahap berikutnya

Pertahankan keputusan merge dan deployment sebagai tindakan terpisah. Pada deployment yang nanti diotorisasi, terapkan migrasi CORE sebelum menjalankan aplikasi baru. Kelompok B menunggu otorisasi berikutnya. Severity dan ID temuan historis dipertahankan.
