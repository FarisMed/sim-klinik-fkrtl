# rbac-source-audit-coverage.md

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

Inventaris snapshot sebelum analisis. Status awal di bawah menunjukkan file terinventarisasi; hasil pengukuran penelaahan disajikan pada gate teknis.

Reproduksi inventaris dengan `git ls-tree -r cf666107db23de2c7ecae52ddf75996917450268` dan ambil blob pada path yang termasuk tabel. Filter meliputi source/test/Prisma API dan web, docs, workflow, pre-push dan script security. CSS, paket dan lockfile, file konfigurasi di luar direktori ini, serta aset tidak masuk denominator ini. Relevansi launcher/konfigurasi di luar filter perlu diperiksa sebelum denominator dianggap final.

164 file masuk inventaris awal dan 98 diekstrak utuh (59.76%). Ekstraksi bukan penelaahan lengkap. Per-file extraction tersedia pada tabel di bawah.

| Path | Blob | Klasifikasi | Status awal | Relevansi | Temuan | Batas |
|---|---|---|---|---|---|---|
| .githooks/pre-push | c023412d68510e0833e51fcec9ce67060c08edd7 | pre-push | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| .github/workflows/branch-guard.yml | a5d5de49938d4a0d80780fae49ad38231f724a7c | branch-guard.yml | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| .github/workflows/ci.yml | 8bbc7a7cabe1052e1cb2ffe7bc7b922bc6805dfd | ci.yml | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/prisma/migrations/20261203000000_initial_schema/migration.sql | 9d99f34c6013c2180ea23983d94c0cce2c825248 | migration.sql | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/prisma/migrations/20261204000000_integration_outbox_and_ss_mappings/migration.sql | 52ae2a573f4358885412a079e89f772489a9befd | migration.sql | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/prisma/migrations/20261204073000_core_login_throttle/migration.sql | e31ac2a4d4dfcc0a65198820f01deff10df001d5 | migration.sql | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/prisma/migrations/20261205000000_remove_unverified_registration_sep/migration.sql | 56497994c52f38fc70d29c51c9021c00d1e207fc | migration.sql | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/prisma/migrations/20261205001000_payment_idempotency/migration.sql | 66340909543131abd48a975008d56d091ff2af2b | migration.sql | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/prisma/migrations/20261205002000_core_auth_sessions/migration.sql | c0f0a7416ddb2c39f58644639139e0a929c58e4b | migration.sql | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/prisma/migrations/20261205003000_obstetric_assessment/migration.sql | e33ac85bf0aa66e2c2ad67ace8b70bf7abaa167f | migration.sql | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/prisma/migrations/20261205004000_allow_void_invoice_replacement/migration.sql | 0d5f31e9b1edf10ba0c46cd0cc21c668688f7645 | migration.sql | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/prisma/migrations/migration_lock.toml | 8e104f9e6b40027929898c200d85134ab5191e75 | migration_lock.toml | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/prisma/schema.prisma | df9314538ed14c67916d6ea23c24531e30f1a0df | schema.prisma | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/prisma/seed.ts | 768cb4a1f69f0f2f5946a8e68dc138dc5e697089 | seed.ts | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/app.module.ts | 83c403bf9b064fc5fe3d2a90d6fdf8a222c2a002 | module.ts | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/clinic-date.ts | 60556ef292312fff9883afdb4deb932477685640 | clinic-date.ts | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/configure-http.ts | 1ae889b7519fd178c963362659146cace1ba0778 | configure-http.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/main.ts | 345df46b6357db101662f5ce54810b17ecb24f08 | main.ts | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/bi/bi.controller.ts | b19194abd82a16d67127267a4a258b3e9a92c107 | controller.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/bi/bi.module.ts | a44859de9adff5b1c72c66be84f99979d90a502e | module.ts | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/bi/bi.service.ts | dd0ccb336d4dbb75a49c3f406ac0d284c1815001 | service.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/bi/dto/bi-query.dto.ts | ef969e6c54da5175b29d31bcc151c8c9f9c9973d | DTO | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/bil/bil.controller.ts | cd53f01806491eff68d619663f16d67a9628c0e8 | controller.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/bil/bil.module.ts | cd6a2504a5d1cb255d81b257bfaa590a066f693e | module.ts | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/bil/bil.service.ts | 34356ca4d8b74bdc7e75779398454c71b6cd8d7e | service.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/bil/dto/create-payment.dto.ts | 7e2ec4a2a3d836e785d255f294a29cf77f40901e | DTO | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/bil/dto/generate-invoice.dto.ts | 90e9f9bf8d118df98c6ad1e8cdddc73b9c33437d | DTO | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/bil/dto/invoice-query.dto.ts | 3dc3fdc84fb8ac47e444dadacb86e30b210ab393 | DTO | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/bil/dto/void-invoice.dto.ts | afc61a31436c68912a7cd43dbd9c54301d4664c1 | DTO | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/cln/cln.controller.ts | 7374fe1dec85dbee22b7b1f9e593ebd3f511ed29 | controller.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/cln/cln.module.ts | 133e2bc61785b3e6c367b64bae2e711b8d839fd7 | module.ts | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/cln/cln.service.ts | ec876377357bfeb1a8bc296cd2203a255100396e | service.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/cln/dto/create-addendum.dto.ts | 97c1ec56c909064e7cf8621fa4775458b21e6aa4 | DTO | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts | 0f969ae5c5c4e4bd9851514d1fc52a6382256437 | DTO | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/core/audit.service.ts | 38db31761e0aa1c7e6b95d50cc802b0638c7325e | service.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/core/auth-session.service.ts | 36705326dfd1f146c818de1b0faf5d1d96653369 | service.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/core/core.controller.ts | a842939ba53976bbea6eec983cb53e9ffe2fc343 | controller.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/core/core.module.ts | 659df00605bebf083c89c98cd2e94ad1c41e8a66 | module.ts | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/core/core.service.ts | be6031c6cbce2d045143fb3bb751f5c6634df30b | service.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/core/decorators/roles.decorator.ts | 95e875f212867e903ecbd4a265f78c4aa1ee70e5 | decorator.ts | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/core/dto/create-clinic-unit.dto.ts | 3287c073f742ffe9b7b097c277d506fa2fcd315b | DTO | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/core/dto/login.dto.ts | e567539b8ae1bfb99d18f1b83ff0322ac4aabc52 | DTO | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/core/guards/jwt-auth.guard.ts | 7f7149c8acc2537c0c9c661b6551875e528ffab5 | guard.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/core/guards/roles.guard.ts | 79e1b0da49bca203e80459d1980986decb497812 | guard.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/int-bpjs/dto/antrean-icare.dto.ts | 4e868957e7fac92a7daf5b885a841c2667fcd5c9 | DTO | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/int-bpjs/dto/create-sep.dto.ts | 8ed1483d37ae4105ffef84efeed02cbef8fea073 | DTO | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/int-bpjs/dto/peserta-query.dto.ts | 088963b1bc3845e401e3cffea72db1dda5a71b12 | DTO | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/int-bpjs/int-bpjs.controller.ts | 8889cbea7093b257d9e923bb87c556084855c5ec | controller.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/int-bpjs/int-bpjs.module.ts | 63841a469cff8a1cace7a1635159232bf4b4578f | module.ts | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/int-bpjs/int-bpjs.service.ts | 23c3bba9b690125a34d784fa720c1d0d20ee1bf1 | service.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/int-ss/dto/resolve-ihs.dto.ts | 1cb43e9576df73ef607a99d420367fc1e3de1540 | DTO | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/int-ss/dto/sync-resource.dto.ts | 97f4fe1c56292362c5f514db27811e42b311957a | DTO | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/int-ss/int-ss.controller.ts | 73373ba2195e21622b900f522abb1e71cf4c7358 | controller.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/int-ss/int-ss.module.ts | d4afaf79828761e6f3db4557288be5cf8355393f | module.ts | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/int-ss/int-ss.service.ts | 95c03cdb602ca4ebc900b1deb809217220b522af | service.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/pat/dto/create-patient.dto.ts | becbdc0c047445cecc0dd066629c695f48cf1d7e | DTO | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/pat/dto/update-patient.dto.ts | bfea347eacc324938e812a4ed02d2cd86987ba5e | DTO | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/pat/pat.controller.ts | c35003be3d5b71f1846635163cd919365f86fc50 | controller.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/pat/pat.module.ts | 62cb57db15996a706ef7257138412d80accfaacb | module.ts | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/pat/pat.service.ts | 99c74966ee6c56e0f45677bbea68b9e9a53deeaa | service.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/pha/dto/adjust-stock.dto.ts | a83ee9ce63ced7ee5d9262837d61c677e150ea11 | DTO | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/pha/dto/cancel-prescription.dto.ts | 7f02285d005154da0e32d6719c719024b36e13bf | DTO | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/pha/dto/create-medicine.dto.ts | 2306d4239c13bb2c6695d600a1bd4923065d7e60 | DTO | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/pha/dto/create-prescription.dto.ts | 4456bff5455231f9e7d59ab67f12e37193e211d0 | DTO | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/pha/dto/receive-stock.dto.ts | 16b8e733de612a8824f33a6cb79987a09c62c196 | DTO | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/pha/dto/stock-in.dto.ts | 50b97a1fd6a788b2260c22168bc9c80777b14a8d | DTO | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/pha/dto/update-medicine.dto.ts | 8e112127aae82714ca3bfa74a9e9f4d3f60b7409 | DTO | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/pha/pha.controller.ts | 95542fc16f9aad11e8ac7e518be34ed47728d1af | controller.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/pha/pha.module.ts | edc2b66fc0aed56e8368d0f3a724e1f4d836017a | module.ts | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/pha/pha.service.ts | 492088ab8465624e7d30238c0389ed3483917a3a | service.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/reg/dto/cancel-registration.dto.ts | bc0973f345b61f74c622cfae7b36107086a15ec0 | DTO | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/reg/dto/create-appointment.dto.ts | a6f000ec1b727b16e8947b47d02c1bfd27d63b6d | DTO | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/reg/dto/create-registration.dto.ts | b812ec0d0480ef0fd752cd0a3169b8d8e642899c | DTO | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/reg/dto/update-queue-status.dto.ts | eaa05dca1f521d4630868f024f29f89ebabc3803 | DTO | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/reg/reg.controller.ts | 4b2f2b622eacad4157835aa0c3727aad2042739e | controller.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/reg/reg.module.ts | 8768f832c04b90afaacbe54ac83e35f10c12a361 | module.ts | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/modules/reg/reg.service.ts | 79c7412f56c3f7126395801c6ed75710137dda92 | service.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/prisma/prisma.module.ts | 7207426f6047cbbb1a10ea157db19a17442f4b0b | module.ts | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/src/prisma/prisma.service.ts | bb6565f3785cfbfae4c4da9be9a4cad166f1e981 | service.ts | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/test/browser/ci-isolated.sh | 82772e0868f2cd7d48b5d321e5ec5919fd925c06 | Test | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/test/browser/database-init.sql | d1363af634f15244e1c8c61ac986e9c1634edffd | Test | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/test/browser/database-safety.mjs | 73470b48ca47c0c7923780f84f1b2943b64a366f | Test | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/test/browser/network.mjs | 239dddd6c9a690b7c758255df3db1e7627184fd7 | Test | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/test/browser/safety.test.mjs | 7bfbd9ccb368621a1988216e78aa92676d6138ee | Test | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/test/browser/start.mjs | daa91698c0fb839920ac2146e460eeac2c4f7dea | Test | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/test/integration-core-pat-reg-cln.ts | ec6928c6e8dab9c778095b7fcce097bf92503fb5 | Test | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/test/integration-modules.ts | 55cdf3d9413d7198650fded63ee44f3bb013e73f | Test | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/api/test/startup-smoke.sh | b8e68e154e9d1ceff2cbccfec231d337005ea4df | Test | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/app/dashboard/page.tsx | bacb6d3336bdbdc03f84cfd8e1ab8db79bcc1499 | page.tsx | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/app/layout.tsx | c2aeaee3a945a6b4cb2b2d394c0611a98bc09b24 | layout.tsx | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/app/page.tsx | aabf23cd951242da0a61409985c97764dc232eb2 | page.tsx | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/app/prototype/PrototypeApp.tsx | 6ca215e9063abb8bdb0aee89d28dc8bb60caf9de | PrototypeApp.tsx | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/app/prototype/components/Shared.tsx | 45896bde09d97957329467bfd8d1721e8ab5016c | Shared.tsx | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/app/prototype/data.ts | 65bef4011851e35357c40daf52a6c7cf508ee786 | data.ts | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/app/prototype/page.tsx | 703e4c517270f0e3d7e24e023ee3b4d51cc071de | page.tsx | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/app/prototype/pages/Admissions.tsx | 2c77b01017b3709d86cbcd886a123a626670397d | Admissions.tsx | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/app/prototype/pages/Billing.tsx | 74c0c7b1a9dd00bf4d1daba892bbd406f24070bc | Billing.tsx | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/app/prototype/pages/Inpatient.tsx | 03680880be4a4e200cbe87a4042c41d94f261f1f | Inpatient.tsx | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/app/prototype/pages/Integrations.tsx | ac58af9574955c1b4a95af4395f8bc7184074682 | Integrations.tsx | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/app/prototype/pages/Laboratory.tsx | 64d54bad7be7155e18f6e7bb6ae6926b8518f07d | Laboratory.tsx | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/app/prototype/pages/Nursing.tsx | 43cb925dadfe7c39381106eb9c0c79b2e857b8e3 | Nursing.tsx | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/app/prototype/pages/Overview.tsx | 6468ba8a5adaed1597f972c0678080746f996e05 | Overview.tsx | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/app/prototype/pages/Pharmacy.tsx | f713c417bfe2611988a270f985c65c436a5b5f45 | Pharmacy.tsx | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/app/prototype/pages/Records.tsx | f71d3fe8a5b076b32b5500091730b9aa7aabf1a9 | Records.tsx | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/app/prototype/pages/Reports.tsx | 1c829d400d63070780e97e507d22cf70e3d77b2b | Reports.tsx | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/app/prototype/pages/WhatsApp.tsx | 26e32b6a6726cd0d7ea72e6b09490c8e7b9611fe | WhatsApp.tsx | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/components/appointment-reminders.tsx | fb290c2adb961b86a6c9e7e147252d7fee3955c0 | appointment-reminders.tsx | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/components/bi-panel.tsx | cb782a2810140755364470b6d28f566ac71ff737 | bi-panel.tsx | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/components/billing-panel.tsx | f5c157beeea79d60b2f4197742ae88143df443c9 | billing-panel.tsx | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/components/bpjs-panel.tsx | 75f394d746c0f62275a080b2576a460a72958388 | bpjs-panel.tsx | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/components/clinical-emr-panel.tsx | 0cd4482b43038e62d2daa3cfbfcc5e456c46a125 | clinical-emr-panel.tsx | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/components/dashboard-sidebar.tsx | 38a648c04b7617c2d5cc6fb3fd40f9c8e0d93a70 | dashboard-sidebar.tsx | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/components/obstetric-fields.tsx | 6fae0052526ecbda780f7e439837ee17a740c662 | obstetric-fields.tsx | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/components/patient-panel.tsx | d4c091205feabecab24ac0c14911231f1f3e1c5a | patient-panel.tsx | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/components/pharmacy-panel.tsx | db898d184e4f32e0c66ba4250d047e31a970fe01 | pharmacy-panel.tsx | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/components/registration-queue-panel.tsx | a3ca686b47f685b3cbf64009eabb2c5348a0a89a | registration-queue-panel.tsx | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/components/satusehat-panel.tsx | 589f6438fe1130c9f544958b3b1649054d94580a | satusehat-panel.tsx | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/lib/bi-api.ts | 209f4c59d1ac26db9ef9f172c6f4e9abe22d56a8 | bi-api.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/lib/bil-api.ts | 5b8970f4f32c2dd751d6684862c73c1d54f0416f | bil-api.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/lib/bpjs-api.ts | dcd57946b419f7bfdb7b6364fa8cc5d6ce283f46 | bpjs-api.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/lib/clinic-date.ts | e6123d8834d6e725c419b88e6e60633a6686e32e | clinic-date.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/lib/cln-api.ts | 8ccbd4ac049c08dd9d218731e633b7aed026f9d5 | cln-api.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/lib/core-api.ts | 7ae0c316593ca5a9649296faeefd003b77fe71b0 | core-api.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/lib/pat-api.ts | c3077e4f86ef5d7cab6e54e8839fdc2f19ab0bf3 | pat-api.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/lib/pha-api.ts | 7e2f9b5de0d11a65ca042da3e183b9c562aa6338 | pha-api.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/lib/reg-api.ts | 1a3436fde1730715450cca5e40f47f9e5935f931 | reg-api.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/lib/ss-api.ts | e14847a6c9e6a500a9c3102f80a885ade02eda0c | ss-api.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/src/lib/use-core-session.ts | a81a94ce53bb49664a4522265bbc22e6ac04388f | use-core-session.ts | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/test/browser/auth.spec.mjs | 7b54e85cd2bcf642e9dd4e6a44cfe53e7ef6ccde | Test | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/test/browser/authorization.spec.mjs | ed3258a96e5a3996dc154e991c1317da530432fd | Test | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/test/browser/environment.mjs | d61a7b493577c597c04d3a3f303f16404d5839ec | Test | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/test/browser/fixtures.mjs | fc43eacd7b7e983b2a7d5107c7cf42b789a0365f | Test | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/test/browser/queue.spec.mjs | cbd89bb98d86f8ba974ad18cadb7a038ea449ee2 | Test | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/test/browser/responsive.spec.mjs | 6e0a9b285eee7bb9ce62d2c1113ff08d1ef5ec1e | Test | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/test/browser/run.mjs | 49f6f796491e50da0be541eb5567f0a4cbe29e27 | Test | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/test/browser/safe-reporter.mjs | 07b50f5da39fc82f186a25a4ad101948619fd541 | Test | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/test/browser/web.mjs | 35161be2a0107e5196e723a80045967ae20ef257 | Test | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/test/browser/workspace.spec.mjs | c2e03be8d4c25f163db703aca33ce63029502230 | Test | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| apps/web/test/workspace-hardening.test.mjs | c8f7300fac64dd814f9aab8bf4cb69cdea08f875 | Test | Diekstrak; review bervariasi | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| docs/PRD.md | 178e311bdedb395f4040d4a35651c9a207525b56 | Referensi | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| docs/architecture-decisions.md | 4ce5bfd553a525e19f808e4508a9b54e5a98d1db | Referensi | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| docs/architecture.md | 9835e625c28808f2f5b0cf544f7a73fe5a3069c2 | Referensi | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| docs/blueprint.md | a149fd552d184929d4ae5319e008dc7ddd4ed0bd | Referensi | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| docs/database-migrations.md | ae4c12997359256b8db810aff2be8969664390ca | Referensi | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| docs/database-schema.md | ba15e9746f7756cb957bfb5c1d40c736e9fa256d | Referensi | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| docs/design/phase-2-ai-workspace.md | 94acb3ede45cebb2a3392d96232574affb0651da | Referensi | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| docs/integration-specification.md | 3c3747abf15300f9bcb9303b5d7e709a7e3513a8 | Referensi | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| docs/reviews/master-data-runtime-reconciliation.md | b4675054772917f7ebe93ef5d27871dc530cf6f7 | Referensi | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| docs/security/repository-security.md | f4b4d9a0da33dd29c314fe543a436964d365e5bf | Referensi | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| docs/specs/01-core.md | 5163d9934efa16ba062fbb9b28029d425aac954b | Referensi | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| docs/specs/02-pat.md | 8d570f937e8eb7c81e62111854da2fd2364c2106 | Referensi | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| docs/specs/03-reg.md | e0ef31e8cd1d48dd6f91fa61221dc5eb66c335ec | Referensi | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| docs/specs/04-cln.md | 1d964b12f09125c59db4b467b63ccc13d87794cc | Referensi | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| docs/specs/05-pha.md | 1f1339b17e90e479bb53a09144f79213ba5f7b52 | Referensi | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| docs/specs/06-bil.md | 252d0bf8ec3d07c8b39ec2e666a749af53b16402 | Referensi | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| docs/specs/07-int-bpjs.md | 2dce8ebf6bb2f3843480d01a23839ab4a208c88f | Referensi | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| docs/specs/08-int-ss.md | 6f3c17dd78aeffb58900731d1ba2963fe05c81bb | Referensi | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| docs/specs/09-bi.md | 1c8cc7c8ba994d0f7e54495b83c1e30f22d77fd0 | Referensi | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| docs/specs/admin-master-data-technical-draft.md | 13748ccee4a9a0a5b58fdff7228099f7971d3b4e | Referensi | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| docs/technology-stack.md | c40be023291ca8fccaa75c91324dfba2e5663daf | Referensi | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| docs/testing/browser-uat.md | 2fc73b2602d3a8881c6096ad25e2ee0f07cbb400 | Referensi | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| docs/testing/phase-2a-uat-report.md | a4161dad1ac431ca39e295bc66c6bbd0456b3c5e | Referensi | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| docs/uat-core-pat-reg-cln.md | 000d22c3719e82f9d583383306197bc5265de1f9 | Referensi | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |
| scripts/security/controlled-merge.mjs | bdec0543e1ab8af77014da067d573430eaf99efb | controlled-merge.mjs | Inventaris saja | Kontrak, kontrol, atau bukti historis | Lihat register | Tidak ada eksekusi |

## Rekalkulasi Phase 2B.0.6

`git ls-files` dan `git ls-tree -r HEAD` masing-masing mengembalikan 187 path dan tidak berselisih. Filter historis menghasilkan 164 file. Cakupan security evidence diperluas menjadi **176** dengan menambahkan metadata dependency dan konfigurasi build/UAT berikut. Secret-bearing environment, aset, CSS, instruksi pengembangan umum dan generated output di luar scope ini. Probe memakai `git show HEAD:<path>` untuk seluruh 176 blob dan selesai tanpa kegagalan ekstraksi (100%).

| Tambahan inventaris | Blob | Tujuan | Status |
|---|---|---|---|
| apps/api/nest-cli.json | f9aa683b1ad5cffc76da9ad4b77c562ac4c2b399 | Dependency, konfigurasi runtime atau isolasi tes | Diekstrak; belum dinilai menyeluruh |
| apps/api/package-lock.json | c4c54d1c032bd5da9f061c76a32bf43d33a9e4cb | Dependency, konfigurasi runtime atau isolasi tes | Diekstrak; belum dinilai menyeluruh |
| apps/api/package.json | f34b957234d7aef30df82a98aeef9fb65829df9f | Dependency, konfigurasi runtime atau isolasi tes | Diekstrak; belum dinilai menyeluruh |
| apps/api/tsconfig.json | 8e9fa1ee5737bef0620c20852f7e259269485e5f | Dependency, konfigurasi runtime atau isolasi tes | Diekstrak; belum dinilai menyeluruh |
| apps/web/next.config.mjs | e558afbb1f77bd46b830c77ea800d6f3ed946027 | Dependency, konfigurasi runtime atau isolasi tes | Diekstrak; belum dinilai menyeluruh |
| apps/web/package-lock.json | 75506f5f515eb627e0607f8a9467987879df7feb | Dependency, konfigurasi runtime atau isolasi tes | Diekstrak; belum dinilai menyeluruh |
| apps/web/package.json | 8a691895548570e41c6912d8166de5dcd059a524 | Dependency, konfigurasi runtime atau isolasi tes | Diekstrak; belum dinilai menyeluruh |
| apps/web/playwright.config.mjs | 4497de9aa466145670e92bb66d329d41b5ee2b85 | Dependency, konfigurasi runtime atau isolasi tes | Diekstrak; belum dinilai menyeluruh |
| apps/web/tsconfig.json | 8c91c86f495d72555f14e2b74d13c7fc434616fb | Dependency, konfigurasi runtime atau isolasi tes | Diekstrak; belum dinilai menyeluruh |
| docker-compose.browser-uat.yml | c8e2de067977007e0fa088680a5b4039490f262a | Dependency, konfigurasi runtime atau isolasi tes | Diekstrak; belum dinilai menyeluruh |
| docker-compose.yml | 309ebb48e5fbf3d3f819eb9bbd0ff026d9df841a | Dependency, konfigurasi runtime atau isolasi tes | Diekstrak; belum dinilai menyeluruh |
| package.json | daa70dfcf4fd0358c1d710d6619eafbce19db9dd | Dependency, konfigurasi runtime atau isolasi tes | Diekstrak; belum dinilai menyeluruh |

| Unit review | Jumlah | Bukti yang dihitung |
|---|---|---|
| File yang melewati ekstraksi penuh | 176/176 | Git show per blob. |
| Review controller lengkap pada dimensi routing/metadata | 9/9 | 79 dekorator, 78 handler dan 83 method/path efektif. |
| DTO | 198 deklarasi, 74 konsumen parameter pada AST | Deklarasi/properti yang dirujuk, partial untuk dataflow transitif dan penggunaan field. |
| Frontend | 38 call site exported client pada JSX/TSX | Pemetaan statis call site; action/role dan perilaku runtime masih parsial. |
| Audit | 5 writer Prisma langsung | Writer, lokasi call dan boundary transaksi dibandingkan pada [audit domain](rbac-domain-service-audit.md). |
| Review menyeluruh per file | Belum ada angka tervalidasi lintas semua kelas | Jangan gunakan cakupan ekstraksi 100% sebagai cakupan review. |

Kolom status terdahulu mendokumentasikan snapshot Phase 2B.0.5. Ekstraksi diperluas pada fase ini tetapi tidak mengubah status manual setiap file.

## WS-01 · Completion record service per file

Status di bawah menunjukkan review operasi terindeks. Kolom batas adalah syarat agar file dapat dihitung sebagai complete untuk audit keamanan menyeluruh. Denominator inventaris tetap 176, ekstraksi 176/176. Review routing tuntas untuk 9/9 controller pada dimensi metadata. Jangan menjumlahkan grade review berbeda sebagai persentase file yang selesai.

| File | Blok operasi terindeks | Bukti | Completion |
|---|---|---|---|
| apps/api/src/modules/cln/cln.service.ts | 8 | Indeks WS-01 pada rbac-domain-service-audit.md | PARTIAL · failure/return dan predicate lintas helper belum diverifikasi per blok |
| apps/api/src/modules/core/auth-session.service.ts | 6 | Indeks WS-01 pada rbac-domain-service-audit.md | PARTIAL · failure/return dan predicate lintas helper belum diverifikasi per blok |
| apps/api/src/modules/core/core.service.ts | 12 | Indeks WS-01 pada rbac-domain-service-audit.md | PARTIAL · failure/return dan predicate lintas helper belum diverifikasi per blok |
| apps/api/src/modules/pat/pat.service.ts | 10 | Indeks WS-01 pada rbac-domain-service-audit.md | PARTIAL · failure/return dan predicate lintas helper belum diverifikasi per blok |
| apps/api/src/modules/reg/reg.service.ts | 13 | Indeks WS-01 pada rbac-domain-service-audit.md | PARTIAL · failure/return dan predicate lintas helper belum diverifikasi per blok |
| apps/api/src/modules/bi/bi.service.ts | 16 | Indeks WS-01 pada rbac-domain-service-audit.md | PARTIAL · failure/return dan predicate lintas helper belum diverifikasi per blok |
| apps/api/src/modules/bil/bil.service.ts | 18 | Indeks WS-01 pada rbac-domain-service-audit.md | PARTIAL · failure/return dan predicate lintas helper belum diverifikasi per blok |
| apps/api/src/modules/int-bpjs/int-bpjs.service.ts | 19 | Indeks WS-01 pada rbac-domain-service-audit.md | PARTIAL · failure/return dan predicate lintas helper belum diverifikasi per blok |
| apps/api/src/modules/int-ss/int-ss.service.ts | 13 | Indeks WS-01 pada rbac-domain-service-audit.md | PARTIAL · failure/return dan predicate lintas helper belum diverifikasi per blok |
| apps/api/src/modules/pha/pha.service.ts | 19 | Indeks WS-01 pada rbac-domain-service-audit.md | PARTIAL · failure/return dan predicate lintas helper belum diverifikasi per blok |
| apps/api/src/modules/core/audit.service.ts | 2 | Indeks WS-01 pada rbac-domain-service-audit.md | PARTIAL · failure/return dan predicate lintas helper belum diverifikasi per blok |

WS-02 melokalisasi 112 event/effect di 12 komponen runtime yang memiliki pola tercatat, dengan 38 call site client dari iterasi sebelumnya. WS-03 mengindeks 32 deklarasi/blok di 10 file suite, termasuk skrip tanpa deklarasi test runner. Angka ini mengukur indeks audit. Jumlah assertion yang terverifikasi secara semantik per file belum tersedia.

## Rekonsiliasi target G03/G04

| Denominator | Hasil Git baseline | Interpretasi |
|---|---:|---|
| Service files domain/shared | 11 | 9 service domain dan 2 service shared CORE. PrismaService infrastruktur di luar denominator ini. |
| Blok service | 136 | 125 method dan 11 constructor. |
| Controller handlers | 78 | 83 route efektif menurut probe terdahulu. AST menangkap 84 deklarasi/alias karena dua dekorator referral berbagi satu handler. |
| DTO | 40 class / 198 deklarasi | 7 aplikasi field inherited pada ExportBiQueryDto dilacak tanpa menduplikasi deklarasi. |
| Konsumen DTO | 74 | Situs parameter AST pada controller dan service. |
| Primitive | 52 | 48 query/path, 1 header bernama, 3 pembacaan cookie refresh. |
| Migrasi SQL | 8 | Dependensi constraint saja. |

Bukti dan batas review tercatat pada [matriks service](rbac-service-transaction-matrix.md) dan [matriks DTO](rbac-dto-dataflow-matrix.md). Hitungan locator, deklarasi dan binding tidak berlaku sebagai jumlah record yang sudah memenuhi kriteria penerimaan.
