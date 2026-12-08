# rbac-prisma-reconciliation.md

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

Bukti utama `apps/api/prisma/schema.prisma`. Perubahan di bawah bersifat konseptual.

| Kebutuhan | Bukti | Klasifikasi | Rancangan |
|---|---|---|---|
| Identitas dan role tunggal | CoreUser:43, CoreRole:14 | Ada; policy aplikasi | Registry permission dan pemetaan baseline eksplisit. JSON permissions tidak menjadi bukti enforcement. |
| Multi-role / scoped grants | CoreUser:43 | Ekstensi + migrasi | UserRoleGrant dengan actor, role, fasilitas/unit, interval, approval dan indeks aktif; backfill role lama dengan review. |
| Unit / praktisi | CoreClinicUnit:27, RegAppointment:164, RegRegistration:191, ClnEncounter:251 | Policy + ekstensi | UnitAssignment, PractitionerCapability, CareTeamMembership; validasi status existing dan hubungan pasien/unit. |
| Identitas pasien | PatPatient:115, PatPatientIdentity:144 | Policy aplikasi | Proyeksi dan tujuan; jangan infer care relationship dari demographics. |
| Signed record dan addendum | ClnEncounter:251, ClnAddendum:350 | Policy + ekstensi bila butuh versi formal | Owner/state CAS, author per catatan, signed revision dan ledger transfer. |
| Apotek multi-lokasi | PhaStockBatch:391, PhaStockMovement:410, PhaPrescription:429 | Ekstensi + migrasi | StorageLocation, inventory ownership dan pharmacy assignment; backfill lokasi dengan bukti. |
| Pembayaran dan reversal | BilInvoice:476, BilPayment:523 | Ada untuk pembayaran; ekstensi dan kebijakan untuk refund | Pertahankan idempotency; RefundRecord/reversal linked ke pembayaran, approval dan alasan. |
| SEP/FHIR/outbox | BpjsSepRecord:547, IntOutboxEvent:600, IntSsMapping:620 | Policy + ekstensi bila aggregate tidak dapat diikat | Filter rantai objek; event/target dan receipt; worker claim. |
| Sesi dan audit | CoreAuthSession:69, CoreAuditLog:93 | Policy + ekstensi | Context version, revokedAt bila lifecycle memerlukan history, audit schema allowlist dan retention. |
| Emergency | CoreAuthSession:69 | Ekstensi + kebijakan | EmergencyGrant berbatas waktu, kontrol approval/review. |
| Inpatient | RegRegistration:191 | Modul masa depan | Admission, ward/bed assignment dan relasi DPJP/shift. |

Migrasi konseptual memerlukan backfill yang dapat diaudit, verifikasi orphan, constraint dan rollout dengan default deny untuk assignment ambigu. Perubahan database menunggu persetujuan terpisah.

## Constraint dan migrasi · Phase 2B.0.6

| Scope | Bukti schema / migrasi | Klasifikasi dan tindak lanjut |
|---|---|---|
| SELF | CoreAuthSession:69–78. Migrasi 20261205002000 menambah FK user, unique refresh_hash serta index user/expiry. | Policy untuk pemeriksaan sub/sid aktif. Extensi dan migrasi bila menyimpan revocation/version dan proof tombstone. |
| UNIT / ASSIGNED | RegAppointment:164–187, RegRegistration:191–222, RegQueue:226–243 memakai relasi unit/praktisi; unique appointmentId, registrationId dan nomor antrean per unit/hari. | Policy join cukup setelah grant tersedia. Relasi user→unit dan marker fasilitas eksplisit memerlukan ekstensi/migrasi. |
| CARE | ClnEncounter:251–279, satu encounter per registration, practitioner FK, status index; child data encounter-indexed:283–359. | Ownership awal bisa memakai FK dengan predicate. Care team, interval konsultasi, delegasi dan handover memerlukan ekstensi/migrasi. |
| PAT | PatPatientIdentity:144–156, unique identityType/identityNumber dan index pasien. | Policy/projection. Intake marker scoped yang belum ada memerlukan ekstensi bila registrasi belum tercipta. |
| PHA | PhaStockBatch:391–406 unique medicine/batch dan index expiry; PhaPrescription:429–449 via encounter. | FEFO existing. Lokasi dan approval memerlukan ekstensi/migrasi, termasuk peninjauan uniqueness batch di multi-lokasi. |
| BIL | BilInvoice:476–502 dan BilPayment:523–539. Migrasi 20261205004000 menegakkan satu invoice non-VOID dengan partial unique index; 20261205001000 menambah uniqueness idempotency per invoice. | Policy billing scope melalui registration. Refund ledger, approval dan kunci idempotency refund memerlukan ekstensi/migrasi. Pertahankan partial unique index SQL. |
| BPJS | BpjsSepRecord:547–575 dan BpjsQueueTask:579–596 melalui registration. Migrasi 20261205000000 menghapus kolom SEP registrasi lama. | Policy join scoped registration dan identitas verifikasi; jangan menghidupkan kembali kolom SEP tak terverifikasi. Status task dan key replay perlu dikaji terhadap constraint yang ada sebelum dispatch baru. |
| OUT / REF | IntOutboxEvent:600–616 dan IntSsMapping:620–629. Migrasi 20261204000000 menambah index poll, target, aggregate dan mapping unik per tipe + local ID. Relasi polymorphic tanpa FK ke setiap resource. | Policy resolver dengan allowlist tipe/target dan fail closed. Extensi/migrasi jika diperlukan FK terpisah atau idempotency key untuk lifecycle worker. |
| AGGREGATE | Query BI bukan model otorisasi. | Policy aplikasi untuk rollup dan suppression; persistence rilis lintas sesi memerlukan ledger/schema bila digunakan. |
| EMERGENCY / SYSTEM | Tidak ada grant emergency atau workload principal lengkap pada schema baseline. | Extensi, migrasi dan kebijakan expiry/expiry review untuk emergency. Worker terkontrol dan inpatient merupakan modul masa depan. |

Migrasi initial, outbox, throttle, remove SEP, payment idempotency, sessions, obstetri dan replacement invoice tetap baseline. Tidak ada migrasi yang diterapkan dalam audit ini. Reconciliation ini adalah pembacaan schema/DDL; parity deployment database tidak diperiksa.

## WS-01 · Invariant lintas relasi

FK pasien, unit dan praktisi pada appointment/registration menjamin referensi ke row yang ada. Kecocokan pasien, poli, appointment dan penugasan praktisi tidak dijamin oleh FK yang berdiri sendiri. `RegQueue.registrationId` unik dan queue menyimpan `polyclinicId` tersendiri, sehingga predicate queue harus memeriksa unit kedua row. `ClnEncounter.registrationId` unik dan child klinis memakai FK encounter dengan cascade. Penjagaan signed record memerlukan kontrol mutasi dan retensi, termasuk larangan penghapusan parent yang dapat memicu cascade oleh role aplikasi. `PhaStockMovement.batchId` dan `medicineId` memiliki FK terpisah; layanan wajib memvalidasi kesesuaian batch/medicine di transaksi. `IntOutboxEvent` dan `IntSsMapping` memakai relasi tipe/ID polimorfik, sehingga resolver allowlist di aplikasi atau FK terpisah masih diperlukan. `BpjsSepRecord` dan `BpjsQueueTask` mengikat operasi pada registration. Uniqueness kode eksternal saja tidak mengikatnya ke entitlement aktor. Bukti `schema.prisma:164–279,283–359,391–449,547–629`.

Klasifikasi operasional. Existing schema mendukung join objek dan uniqueness dasar; application policy membandingkan invariant lintas FK serta state. Entitlement efektif, lokasi, clinical membership, refund dan approval membutuhkan schema extension serta migrasi. Validasi parity DDL yang terpasang pada deployment di luar bukti source ini.
