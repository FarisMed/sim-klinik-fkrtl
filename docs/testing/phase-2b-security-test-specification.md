# phase-2b-security-test-specification.md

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

Seluruh skenario adalah spesifikasi usulan. Jalankan hanya pada lingkungan isolasi dengan adapter no-network dan fixture sintetis. Route alias diuji terpisah menggunakan kontrak kanonik. Verifikasi response status, proyeksi, db before/after, outbox, audit dan jumlah network call sesuai kasus.

| Kondisi | Kontrak usulan |
|---|---|
| Sesi hilang, kedaluwarsa atau revoked | 401, tanpa body sensitif. Logout idempoten 204 dan cookie dibersihkan. |
| Sesi sah dengan grant aksi tidak tersedia | 403 generik sebelum lookup atau efek samping. |
| Objek hilang / di luar scope ketika grant ada | 404 seragam. List mengecualikan semua objek tersaring. |
| Bentuk input salah / field di luar allowlist | 400, tanpa echo nilai sensitif. |
| Transisi tidak sah atau konflik versi | 409 dengan kode state umum setelah otorisasi objek. |
| Penolakan mutasi | Tidak ada perubahan objek, stok, saldo atau enqueue/dispatch; audit penolakan sesuai policy. |

Fixture. Buat satu akun sintetis per tujuh role dan akun tambahan DOCTOR-B/NURSE-B. Seed dua unit, dua pasien, appointment dan registrasi per unit, queue, encounter draft dan signed, resep ordered dan dispensed, batch, invoice unpaid dan paid, payment ber-idempotency key, SEP, mapping, outbox dan audit. Existing schema mendukung unit dan relasi praktisi, objek domain dan sesi. Grant temporal, care team eksplisit, dua lokasi farmasi, versi otorisasi, approval, reversal dan break-glass memerlukan ekstensi. Tetap gunakan timestamp sintetis dan external adapter mock.

## Skenario per handler

P adalah aktor sah dalam scope yang menerima 200 pada read, 201 pada create (kecuali kontrak eksplisit), dan status sesuai mutation contract. N adalah aktor sah tanpa permission (403), atau kasus kredensial tidak valid pada auth. U adalah request tanpa auth terhadap handler protected (401); health/login dan logout idempoten memiliki kontrak khusus. Periksa body dan efek samping sesuai tabel. Daftar berisi 78 P, 78 N dan 75 U. Alias diuji sebagai variasi data dari skenario kanonik.

| Endpoint | P | N | U | Scope dan proyeksi |
|---|---|---|---|---|
| EP-BI-01 | T-EP-BI-01-P | T-EP-BI-01-N | T-EP-BI-01-U | AGGREGATE / FP-BI |
| EP-BI-02 | T-EP-BI-02-P | T-EP-BI-02-N | T-EP-BI-02-U | AGGREGATE / FP-BI |
| EP-BI-03 | T-EP-BI-03-P | T-EP-BI-03-N | T-EP-BI-03-U | AGGREGATE / FP-BI |
| EP-BI-04 | T-EP-BI-04-P | T-EP-BI-04-N | T-EP-BI-04-U | AGGREGATE / FP-BI |
| EP-BI-05 | T-EP-BI-05-P | T-EP-BI-05-N | T-EP-BI-05-U | AGGREGATE / FP-BI |
| EP-BI-06 | T-EP-BI-06-P | T-EP-BI-06-N | T-EP-BI-06-U | AGGREGATE / FP-BI |
| EP-BI-07 | T-EP-BI-07-P | T-EP-BI-07-N | T-EP-BI-07-U | AGGREGATE / FP-BI |
| EP-BI-08 | T-EP-BI-08-P | T-EP-BI-08-N | T-EP-BI-08-U | FACILITY / FP-BI |
| EP-BIL-01 | T-EP-BIL-01-P | T-EP-BIL-01-N | T-EP-BIL-01-U | ASSIGNED / FP-BIL |
| EP-BIL-02 | T-EP-BIL-02-P | T-EP-BIL-02-N | T-EP-BIL-02-U | ASSIGNED / FP-BIL |
| EP-BIL-03 | T-EP-BIL-03-P | T-EP-BIL-03-N | T-EP-BIL-03-U | ASSIGNED / FP-BIL |
| EP-BIL-04 | T-EP-BIL-04-P | T-EP-BIL-04-N | T-EP-BIL-04-U | ASSIGNED / FP-BIL |
| EP-BIL-05 | T-EP-BIL-05-P | T-EP-BIL-05-N | T-EP-BIL-05-U | ASSIGNED / FP-BIL |
| EP-BIL-06 | T-EP-BIL-06-P | T-EP-BIL-06-N | T-EP-BIL-06-U | ASSIGNED / FP-BIL |
| EP-BIL-07 | T-EP-BIL-07-P | T-EP-BIL-07-N | T-EP-BIL-07-U | UNIT/AGGREGATE / FP-BIL |
| EP-CLN-01 | T-EP-CLN-01-P | T-EP-CLN-01-N | T-EP-CLN-01-U | CARE_TEAM / FP-CLN |
| EP-CLN-02 | T-EP-CLN-02-P | T-EP-CLN-02-N | T-EP-CLN-02-U | CARE_TEAM / FP-CLN |
| EP-CLN-03 | T-EP-CLN-03-P | T-EP-CLN-03-N | T-EP-CLN-03-U | CARE_TEAM / FP-CLN |
| EP-CLN-04 | T-EP-CLN-04-P | T-EP-CLN-04-N | T-EP-CLN-04-U | ASSIGNED / FP-CLN |
| EP-CLN-05 | T-EP-CLN-05-P | T-EP-CLN-05-N | T-EP-CLN-05-U | ASSIGNED / FP-CLN |
| EP-CLN-06 | T-EP-CLN-06-P | T-EP-CLN-06-N | T-EP-CLN-06-U | ASSIGNED / FP-CLN |
| EP-CORE-01 | T-EP-CORE-01-P | T-EP-CORE-01-N | — | — / FP-CORE |
| EP-CORE-02 | T-EP-CORE-02-P | T-EP-CORE-02-N | — | — / FP-CORE |
| EP-CORE-03 | T-EP-CORE-03-P | T-EP-CORE-03-N | T-EP-CORE-03-U | SELF / FP-CORE |
| EP-CORE-04 | T-EP-CORE-04-P | T-EP-CORE-04-N | — | SELF / FP-CORE |
| EP-CORE-05 | T-EP-CORE-05-P | T-EP-CORE-05-N | T-EP-CORE-05-U | SELF / FP-CORE |
| EP-CORE-06 | T-EP-CORE-06-P | T-EP-CORE-06-N | T-EP-CORE-06-U | FACILITY / FP-CORE |
| EP-CORE-07 | T-EP-CORE-07-P | T-EP-CORE-07-N | T-EP-CORE-07-U | FACILITY / FP-CORE |
| EP-CORE-08 | T-EP-CORE-08-P | T-EP-CORE-08-N | T-EP-CORE-08-U | FACILITY / FP-CORE |
| EP-INT-BPJS-01 | T-EP-INT-BPJS-01-P | T-EP-INT-BPJS-01-N | T-EP-INT-BPJS-01-U | UNIT/CARE_TEAM / FP-INT-BPJS |
| EP-INT-BPJS-02 | T-EP-INT-BPJS-02-P | T-EP-INT-BPJS-02-N | T-EP-INT-BPJS-02-U | UNIT/CARE_TEAM / FP-INT-BPJS |
| EP-INT-BPJS-03 | T-EP-INT-BPJS-03-P | T-EP-INT-BPJS-03-N | T-EP-INT-BPJS-03-U | UNIT/CARE_TEAM / FP-INT-BPJS |
| EP-INT-BPJS-04 | T-EP-INT-BPJS-04-P | T-EP-INT-BPJS-04-N | T-EP-INT-BPJS-04-U | UNIT/CARE_TEAM / FP-INT-BPJS |
| EP-INT-BPJS-05 | T-EP-INT-BPJS-05-P | T-EP-INT-BPJS-05-N | T-EP-INT-BPJS-05-U | UNIT/CARE_TEAM / FP-INT-BPJS |
| EP-INT-BPJS-06 | T-EP-INT-BPJS-06-P | T-EP-INT-BPJS-06-N | T-EP-INT-BPJS-06-U | UNIT/CARE_TEAM / FP-INT-BPJS |
| EP-INT-BPJS-07 | T-EP-INT-BPJS-07-P | T-EP-INT-BPJS-07-N | T-EP-INT-BPJS-07-U | UNIT/CARE_TEAM / FP-INT-BPJS |
| EP-INT-BPJS-08 | T-EP-INT-BPJS-08-P | T-EP-INT-BPJS-08-N | T-EP-INT-BPJS-08-U | UNIT/CARE_TEAM / FP-INT-BPJS |
| EP-INT-BPJS-09 | T-EP-INT-BPJS-09-P | T-EP-INT-BPJS-09-N | T-EP-INT-BPJS-09-U | UNIT/CARE_TEAM / FP-INT-BPJS |
| EP-INT-BPJS-10 | T-EP-INT-BPJS-10-P | T-EP-INT-BPJS-10-N | T-EP-INT-BPJS-10-U | UNIT/CARE_TEAM / FP-INT-BPJS |
| EP-INT-BPJS-11 | T-EP-INT-BPJS-11-P | T-EP-INT-BPJS-11-N | T-EP-INT-BPJS-11-U | UNIT/CARE_TEAM / FP-INT-BPJS |
| EP-INT-BPJS-12 | T-EP-INT-BPJS-12-P | T-EP-INT-BPJS-12-N | T-EP-INT-BPJS-12-U | UNIT/CARE_TEAM / FP-INT-BPJS |
| EP-INT-BPJS-13 | T-EP-INT-BPJS-13-P | T-EP-INT-BPJS-13-N | T-EP-INT-BPJS-13-U | UNIT/CARE_TEAM / FP-INT-BPJS |
| EP-INT-BPJS-14 | T-EP-INT-BPJS-14-P | T-EP-INT-BPJS-14-N | T-EP-INT-BPJS-14-U | UNIT/CARE_TEAM / FP-INT-BPJS |
| EP-INT-BPJS-15 | T-EP-INT-BPJS-15-P | T-EP-INT-BPJS-15-N | T-EP-INT-BPJS-15-U | FACILITY / FP-INT-BPJS |
| EP-INT-SS-01 | T-EP-INT-SS-01-P | T-EP-INT-SS-01-N | T-EP-INT-SS-01-U | FACILITY / FP-INT-SS |
| EP-INT-SS-02 | T-EP-INT-SS-02-P | T-EP-INT-SS-02-N | T-EP-INT-SS-02-U | UNIT/CARE_TEAM / FP-INT-SS |
| EP-INT-SS-03 | T-EP-INT-SS-03-P | T-EP-INT-SS-03-N | T-EP-INT-SS-03-U | UNIT/CARE_TEAM / FP-INT-SS |
| EP-INT-SS-04 | T-EP-INT-SS-04-P | T-EP-INT-SS-04-N | T-EP-INT-SS-04-U | UNIT/CARE_TEAM / FP-INT-SS |
| EP-INT-SS-05 | T-EP-INT-SS-05-P | T-EP-INT-SS-05-N | T-EP-INT-SS-05-U | UNIT/CARE_TEAM / FP-INT-SS |
| EP-INT-SS-06 | T-EP-INT-SS-06-P | T-EP-INT-SS-06-N | T-EP-INT-SS-06-U | UNIT/CARE_TEAM / FP-INT-SS |
| EP-INT-SS-07 | T-EP-INT-SS-07-P | T-EP-INT-SS-07-N | T-EP-INT-SS-07-U | FACILITY / FP-INT-SS |
| EP-INT-SS-08 | T-EP-INT-SS-08-P | T-EP-INT-SS-08-N | T-EP-INT-SS-08-U | UNIT/CARE_TEAM / FP-INT-SS |
| EP-INT-SS-09 | T-EP-INT-SS-09-P | T-EP-INT-SS-09-N | T-EP-INT-SS-09-U | UNIT/CARE_TEAM / FP-INT-SS |
| EP-PAT-01 | T-EP-PAT-01-P | T-EP-PAT-01-N | T-EP-PAT-01-U | CARE_TEAM/UNIT/ASSIGNED / FP-PAT |
| EP-PAT-02 | T-EP-PAT-02-P | T-EP-PAT-02-N | T-EP-PAT-02-U | CARE_TEAM/UNIT/ASSIGNED / FP-PAT |
| EP-PAT-03 | T-EP-PAT-03-P | T-EP-PAT-03-N | T-EP-PAT-03-U | CARE_TEAM/UNIT/ASSIGNED / FP-PAT |
| EP-PAT-04 | T-EP-PAT-04-P | T-EP-PAT-04-N | T-EP-PAT-04-U | CARE_TEAM/UNIT/ASSIGNED / FP-PAT |
| EP-PHA-01 | T-EP-PHA-01-P | T-EP-PHA-01-N | T-EP-PHA-01-U | FACILITY / FP-PHA |
| EP-PHA-02 | T-EP-PHA-02-P | T-EP-PHA-02-N | T-EP-PHA-02-U | FACILITY / FP-PHA |
| EP-PHA-03 | T-EP-PHA-03-P | T-EP-PHA-03-N | T-EP-PHA-03-U | FACILITY / FP-PHA |
| EP-PHA-04 | T-EP-PHA-04-P | T-EP-PHA-04-N | T-EP-PHA-04-U | ASSIGNED / FP-PHA |
| EP-PHA-05 | T-EP-PHA-05-P | T-EP-PHA-05-N | T-EP-PHA-05-U | ASSIGNED / FP-PHA |
| EP-PHA-06 | T-EP-PHA-06-P | T-EP-PHA-06-N | T-EP-PHA-06-U | ASSIGNED / FP-PHA |
| EP-PHA-07 | T-EP-PHA-07-P | T-EP-PHA-07-N | T-EP-PHA-07-U | ASSIGNED / FP-PHA |
| EP-PHA-08 | T-EP-PHA-08-P | T-EP-PHA-08-N | T-EP-PHA-08-U | ASSIGNED / FP-PHA |
| EP-PHA-09 | T-EP-PHA-09-P | T-EP-PHA-09-N | T-EP-PHA-09-U | ASSIGNED / FP-PHA |
| EP-PHA-10 | T-EP-PHA-10-P | T-EP-PHA-10-N | T-EP-PHA-10-U | ASSIGNED / FP-PHA |
| EP-PHA-11 | T-EP-PHA-11-P | T-EP-PHA-11-N | T-EP-PHA-11-U | ASSIGNED / FP-PHA |
| EP-PHA-12 | T-EP-PHA-12-P | T-EP-PHA-12-N | T-EP-PHA-12-U | ASSIGNED / FP-PHA |
| EP-PHA-13 | T-EP-PHA-13-P | T-EP-PHA-13-N | T-EP-PHA-13-U | ASSIGNED / FP-PHA |
| EP-REG-01 | T-EP-REG-01-P | T-EP-REG-01-N | T-EP-REG-01-U | UNIT/ASSIGNED / FP-REG |
| EP-REG-02 | T-EP-REG-02-P | T-EP-REG-02-N | T-EP-REG-02-U | UNIT/ASSIGNED / FP-REG |
| EP-REG-03 | T-EP-REG-03-P | T-EP-REG-03-N | T-EP-REG-03-U | UNIT/ASSIGNED / FP-REG |
| EP-REG-04 | T-EP-REG-04-P | T-EP-REG-04-N | T-EP-REG-04-U | UNIT/ASSIGNED / FP-REG |
| EP-REG-05 | T-EP-REG-05-P | T-EP-REG-05-N | T-EP-REG-05-U | UNIT/ASSIGNED / FP-REG |
| EP-REG-06 | T-EP-REG-06-P | T-EP-REG-06-N | T-EP-REG-06-U | UNIT/ASSIGNED / FP-REG |
| EP-REG-07 | T-EP-REG-07-P | T-EP-REG-07-N | T-EP-REG-07-U | UNIT/ASSIGNED / FP-REG |
| EP-REG-08 | T-EP-REG-08-P | T-EP-REG-08-N | T-EP-REG-08-U | UNIT/ASSIGNED / FP-REG |

## Skenario lintas endpoint

| ID | Pemeriksaan |
|---|---|
| AUTH-01 | Expiry sesi dan bearer, rotasi refresh, revoke dan body 401 minimal. |
| PERM-01 | Default deny untuk route baru tanpa metadata; izin read tidak mengizinkan action. |
| OBJ-01 | Lintas pasien/dokter/unit, identifier substitution dan objek hilang mengembalikan 404 setara. |
| FIELD-01 | Assert allowlist list/detail/search/export/mutation dengan canary sintetis pada field terlarang. |
| DTO-01 | Reject properti tambahan, owner/practitioner/actor palsu, tipe, nested, date, UUID dan amount invalid; no write. |
| CLN-01 | Care team boleh baca riwayat; dokter bukan pemilik tidak boleh update/sign/cancel; nurse record vital tanpa transfer ownership. |
| STATE-01 | Queue DONE tidak menutup registration; signed tidak dapat diubah, addendum menjaga snapshot. |
| SOD-01 | Maker tidak menyetujui sendiri; cashier dengan payment grant tidak bisa refund/void; tidak ada self-escalation. |
| SESSION-01 | Logout pending, tab lain refresh, role berubah pada user sama, versi lama ditolak dan cache kosong. |
| UI-01 | Direct navigation dan semua action visibility; data-fetch mengikuti izin, pelepasan respons tertunda ditolak. |
| PHA-01 | Lokasi salah ditolak; dispensing/rejection mempertahankan klinis; rollback saldo dan FEFO. |
| BIL-01 | Invoice scoped, nominal tervalidasi, duplicate key identik aman, mismatch konflik, after-void payment ditolak. |
| BPJS-01 | Patient/SEP silang dan retry tanpa grant ditolak; tidak ada call eksternal; response minimal. |
| SS-01 | Encounter/prescription silang dan retry ditolak, bundle/raw tidak muncul di body atau log operasional. |
| AUDIT-01 | Atribusi aktor, waktu dan reason code; redaksi; failure transaksi rollback; baca terpisah. |
| CONC-01 | Barrier untuk sign/update, verify/dispense/cancel, payment/void, duplikasi registrasi dan refresh/logout; hanya transisi sah commit. |
| PRIV-01 | Small group dan differencing disuppress pada dashboard dan export. |
| EXPORT-01 | Uji canary formula di CSV terunduh, quote delimiters dan export permission. |
| REGRESSION-01 | Pertahankan auth, queue, FEFO, pembayaran idempoten, reconciliation dan mock bridge yang sah. |

Pertahankan UAT auth yang menguji 401, expiry, rotasi, throttle dan logout. Ubah ekspektasi autorisasi UI yang secara eksplisit menerima fan-out 403. Uji yang hanya memeriksa indikator UI harus dilengkapi dengan assertion side effect per endpoint. Status sukses per mutasi khusus, variasi scope/proyeksi setiap route dan mapping assertion ke test requirement masih perlu dirinci.

## Asersi deterministik untuk SESSION-01 / CONC-01

Jalankan skenario penjadwalan dengan barrier pada mock repository/transport dan transaksi sintetis. Jangan memakai sleep sebagai ordering. Variasi ini bagian dari ID yang sudah tercatat.

| Kasus | Urutan deterministik | Asersi TO-BE |
|---|---|---|
| Refresh commit lebih dahulu | Tahan respons refresh setelah CAS commit; request logout dengan konteks sesi yang masih mengidentifikasi sid; selesaikan logout; lepaskan respons refresh. | Logout 204 dan sid revoked; bearer lama dan baru 401; cookie yang tiba terlambat tidak memulihkan sesi; UI epoch lama dibuang. |
| Logout commit lebih dahulu | Tahan refresh sebelum CAS; commit revoke; lanjutkan CAS. | Refresh 401, tanpa Set-Cookie yang sah; tidak ada sesi baru; cache kosong. |
| Logout dan sign-in berbeda | Barrier respons logout, lakukan sign-in pada konteks browser terisolasi, lepaskan respons lama. | Revokasi terikat sid lama; client mengabaikan respons generasi lama. Periksa juga serialisasi perubahan cookie pada tab yang berbagi cookie jar. |
| Sign vs update | Kedua request baca draft yang sama; sign mendapatkan lock dahulu, lalu update melanjutkan. Ulangi dengan urutan terbalik. | Snapshot signed dan signer utuh; write kedaluwarsa 409; tepat satu transisi ke signed dan satu audit aksi. |
| Dispense vs cancel | Kedua request memegang versi resep semula; transaksi yang menang komit; transaksi kedua menilai ulang status. | Mutasi yang kalah 409; FEFO dan saldo akhir konsisten; tidak ada reconcile invoice yang terduplikasi. |
| Payment / void / replay | Serentakkan dua key identik, lalu jadwalkan race antara payment dan void di invoice lain. | Replay payload sama mengembalikan receipt awal; payload berbeda 409; effect keuangan maksimal satu; void/payment yang kalah ditolak sesuai state. |
| Queue/registration | Bekukan dua update dengan expected state yang sama; lanjutkan satu transaksi lalu yang lain. | Hanya state transition sah tercatat; queue DONE tidak menyelesaikan registration; tidak ada pembatalan siluman. |

FIELD-01 memeriksa key set pada sukses dan error dengan canary sintetis berbeda untuk NIK, nomor asuransi, clinical note, harga beli dan billing. MANAGEMENT ditolak pada patient/invoice detail (403) dan hanya melihat output AGG yang lolos privacy. CASHIER menerima field invoice dan referensi minimal; PHARMACY menerima item resep untuk dispensing dalam lokasi; REGISTRATION menerima identitas untuk intake yang dibenarkan; DOCTOR/NURSE hanya data scope care yang diperlukan, dengan nursing-only write. Periksa absent key, bukan sekadar nilai tersembunyi pada UI. Denial 404 untuk objek di luar scope harus sulit dibedakan dari objek tidak ada. Untuk endpoint integrasi, test harness perlu menghitung enqueues dan network calls secara terpisah.

## WS-03 · Locator assertion suite baseline

Tabel memisahkan blok atau skrip test dari assertion yang ditemukan dalam intervalnya. Test parametrik dan callback dinamis tetap satu deklarasi pada denominator tabel. Asersi literal tersedia pada indeks [audit AS-IS](../security/rbac-current-state-audit.md). Baris berlabel helper/loop membutuhkan resolusi helper; nomor test tidak boleh dijadikan bukti coverage.

| File:line | Deklarasi atau alur | Baris assertion dalam interval | Klasifikasi |
|---|---|---|---|
| apps/api/test/browser/safety.test.mjs:18 | ]) test(&#96;DB-SAFE-${id} rejects an unexpected URL&#96;, () => assert.throws(() => requireUatDatabase({ UAT_DATABASE_URL: value }))); | 18 | Infrastruktur |
| apps/api/test/browser/safety.test.mjs:20 | test('DB-SAFE-05/06 rejects invalid server identity', () => { | 22, 29, 31, 32, 36 | Infrastruktur |
| apps/api/test/browser/safety.test.mjs:43 | test('DB-SAFE-07 rejects data in a non-fixture table with read-only operations', async () => { | 44 | Infrastruktur |
| apps/api/test/browser/safety.test.mjs:47 | test('DB-SAFE-08 recognizes a fresh marked database', async () => { | 48 | Infrastruktur |
| apps/api/test/browser/safety.test.mjs:51 | test('DB-SAFE-10 rejects an unknown table or executable object with read-only operations', async () => { | 52, 55 | Infrastruktur |
| apps/api/test/browser/safety.test.mjs:58 | test('ENV-01 through ENV-05 isolate synthetic sentinel values', () => { | 65, 66 | Infrastruktur |
| apps/api/test/browser/safety.test.mjs:70 | test('ENV-06 rejects local files without loading their contents', () => { | 73, 75 | Infrastruktur |
| apps/api/test/browser/safety.test.mjs:82 | test('NET-03 through NET-06 reject HTTP and fetch to synthetic destinations', () => { | 91, 92, 95 | Infrastruktur |
| apps/api/test/integration-core-pat-reg-cln.ts:1 | Alur skrip integrasi | 12, 20, 80, 100, 186, 187, 192, 193, 194, 218, 234, 260, 261, 262, 264, 266, 267, 268, 269, 278, 281, 289, 360, 395, 396, 397, 398, 407, 420, 449, 450, 451, 458, 465, 471, 486, 502, 504, 505, 506, 507, 508, 509, 510, 520, 521, 529, 545, 552, 553, 569, 576, 577, 588, 589, 598, 599, 608, 610, 611, 612, 638, 639, 640, 641, 642, 662, 697, 699, 749, 750, 751, 752, 764, 765, 780, 781, 782, 785, 797, 808, 809, 816, 817, 818, 819, 820, 821, 864, 865, 866, 867, 874, 875, 876, 877, 899, 913, 914, 915, 944, 945, 946, 953, 970, 982, 984 | Integrasi / regresi |
| apps/api/test/integration-modules.ts:1 | Alur skrip integrasi | 13, 17, 113, 114, 116, 119, 122, 123, 124, 126, 129, 130, 131, 132, 133, 135, 136, 137, 139, 140, 155, 156, 159, 160, 162, 163, 169, 170, 173, 174, 177, 183, 198, 199, 202, 203, 204, 211, 212, 213, 214, 223, 224, 240, 241, 242, 252, 253, 254, 255, 258, 262, 269, 270, 275, 276, 277, 283, 284, 285, 286, 288, 296, 297, 298, 299, 309, 310, 312, 315, 316, 319 | Integrasi / regresi |
| apps/api/test/startup-smoke.sh:1 | Alur skrip integrasi | helper/loop, cek body | Infrastruktur |
| apps/web/test/browser/auth.spec.mjs:11 | test(&#96;${id} denies invalid browser credentials&#96;, async ({ page }) => { | 17, 18, 19 | Autentikasi / negatif |
| apps/web/test/browser/auth.spec.mjs:23 | test('AUTH-N03/N07 dashboard requires login after failed session restoration', async ({ page, context }) => { | 27, 28, 29 | Autentikasi / negatif |
| apps/web/test/browser/auth.spec.mjs:32 | test('AUTH-N04/N05 protected API denies missing and invalid access tokens', async ({ request }) => { | 34 | Autentikasi / negatif |
| apps/web/test/browser/auth.spec.mjs:38 | test('AUTH-N06/N08 rotated and logged-out credentials are rejected', async ({ request, page, signIn, context }) => { | 45, 47, 49, 53, 54, 55 | Autentikasi / negatif |
| apps/web/test/browser/auth.spec.mjs:58 | test('AUTH-N10 isolated synthetic account is throttled with Retry-After', async ({ request }) => { | 62, 63 | Autentikasi / negatif |
| apps/web/test/browser/auth.spec.mjs:67 | test('AUTH-N09 session expiration rejects an otherwise unexpired access token and refresh', async ({ request }) => { | 72, 74, 79, 84, 85, 86 | Autentikasi / negatif |
| apps/web/test/browser/authorization.spec.mjs:24 | test(&#96;SEC-UI-01/02 ${role} navigation and baseline dashboard reads match the guard contract&#96;, async ({ page, signIn }) => { | 31, 35, 38, 39, 40, 49, 50 | Karakterisasi / negatif |
| apps/web/test/browser/authorization.spec.mjs:57 | test(&#96;SEC-UI-03 overview clears its API summary on injected ${failure}&#96;, async ({ page, signIn }) => { | 60, 65 | Karakterisasi / negatif |
| apps/web/test/browser/authorization.spec.mjs:69 | test('SEC-UI-03 patient screen is removed across a logout and role change', async ({ page, signIn }) => { | 72, 74, 76, 77 | Karakterisasi / negatif |
| apps/web/test/browser/queue.spec.mjs:4 | test('QUEUE-01 through QUEUE-07 queue stabilizes and refreshes on demand', async ({ page, signIn }) => { | 19, 20, 21, 22, 29, 30, 31, 36, 37, 38, 43, 45, 46, 51, 58 | Regresi browser/source |
| apps/web/test/browser/queue.spec.mjs:62 | test('QUEUE delayed response does not overwrite the latest filter', async ({ page, signIn }) => { | 66, 87, 91, 93, 94 | Regresi browser/source |
| apps/web/test/browser/responsive.spec.mjs:22 | test(&#96;QA-02 ${role} core controls fit at ${width}px&#96;, async ({ page, signIn }) => { | 30, 34, 37, 39, 44, 49, 51 | Regresi browser/source |
| apps/web/test/browser/workspace.spec.mjs:32 | test(&#96;${role} can open its workspace module&#96;, async ({ page, signIn }) => { | 37, 38, 40, 43 | Regresi browser/source |
| apps/web/test/browser/workspace.spec.mjs:49 | test('browser restores the session and logout revokes it', async ({ page, signIn }) => { | 51, 54, 56, 58 | Regresi browser/source |
| apps/web/test/browser/workspace.spec.mjs:62 | test(&#96;workspace and Copilot fit a ${width}px viewport&#96;, async ({ page, signIn }) => { | 70, 72, 74, 75, 77, 78, 79, 82, 83, 89 | Regresi browser/source |
| apps/web/test/browser/workspace.spec.mjs:93 | test('patient search, table and form stay usable at 320px', async ({ page, signIn }) => { | 100, 103, 105 | Regresi browser/source |
| apps/web/test/browser/workspace.spec.mjs:109 | test('Copilot supports keyboard entry, focus containment and Escape', async ({ page, signIn }) => { | 114, 119, 120, 122, 123, 124, 126, 130, 134, 135, 136, 138, 140, 142 | Regresi browser/source |
| apps/web/test/browser/workspace.spec.mjs:146 | test(&#96;workspace and open Copilot pass Axe at ${width}px&#96;, async ({ page, signIn }) => { | 149, 153, 156, 157 | Regresi browser/source |
| apps/web/test/workspace-hardening.test.mjs:7 | test('Copilot uses native modal and restores trigger focus on close', () => { | 8, 9, 10, 11, 12 | Regresi browser/source |
| apps/web/test/workspace-hardening.test.mjs:14 | test('Copilot does not resize workspace and has mobile bottom drawer', () => { | 15, 16, 17, 18, 19 | Regresi browser/source |
| apps/web/test/workspace-hardening.test.mjs:21 | test('Copilot remains inactive and displays readable module labels', () => { | 22, 23, 24, 26 | Regresi browser/source |

| Keluarga | Coverage baseline yang diperiksa | Batas / finding |
|---|---|---|
| auth.spec.mjs:11–86 | Login invalid 401, revoke, refresh rotation replay 401, login throttle 429, expiry sesi menolak refresh dan bearer | Tidak menjadwalkan race refresh/logout dengan barrier; SEC-RBAC-30. |
| authorization.spec.mjs:24–77 | Role read 200/403, bentuk body deny tanpa nama pasien, nav dan summary fallback, logout lalu login role berbeda | Menerima fan-out deny AS-IS; tidak menguji perubahan grant pada sesi yang sama. SEC-UI-01–03, SEC-RBAC-09, QA-01. |
| safety.test.mjs:18–95 | Tolak identitas DB/objek asing, environment sentinel, egress HTTP/fetch | Isolasi harness, bukan bukti kebijakan domain aplikasi. |
| workspace-hardening.test.mjs:7–21 | Assertion sumber untuk modal/fokus, ukuran dan Copilot inactive | Bukan bukti bahwa grant klinis atau API ditegakkan. |
| integration-core-pat-reg-cln.ts, integration-modules.ts | Assertion skrip dan helper ditautkan di atas serta indeks baseline | Trace langkah fixture, predicate, denial dan side effect per assertion integrasi belum diklasifikasikan penuh. QA-01. |

## Asersi usulan tertarget G03 dan G04

Status seluruh asersi di bagian ini **usulan, belum dijalankan**. Verifikasi DB menggunakan fixture terisolasi dan snapshot sebelum/sesudah. Pada uji race, tahan transaksi di boundary yang dituju dan hitung row, audit serta outbox per intent.

| ID | Kasus | Hasil kontrak yang diharapkan |
|---|---|---|
| G03-01 | Inject kegagalan audit wajib setelah domain write tetapi sebelum commit TO-BE pada CLN sign/addendum/upsert, REG create/cancel/queue/appointment, BPJS SEP/task, PAT create/update dan CORE unit. Sertakan kontrol regresi PHA/BIL/SS dengan audit tx yang sudah ada. | Respons gagal. Row domain, audit dan outbox terkait sama dengan snapshot awal. Untuk task, tidak ada row task atau event yang tersisa. Uji juga kegagalan outbox dalam tx BPJS task dan SS enqueue. |
| G03-02 | Role kurang atau aktor ber-role benar tetapi di luar unit, encounter atau scope dispensing pada write CLN/REG/PHA/BIL/integrasi. | 403 atau 404 sesuai aturan endpoint. Tidak ada domain write atau outbox. Audit keamanan denial, jika diwajibkan, tidak mencatat payload klinis. |
| G03-03 | Dua request final sign atas encounter IN_PROGRESS milik dokter dengan PRIMARY; jalankan juga sign vs update/cancel. | Tepat satu sign commit. Request stale 409 dan signedAt/signedBy pertama tetap. Tidak ada perubahan diagnosis pasca-sign atau status registrasi/queue yang menabrak completion. |
| G03-04 | REG cancel vs completion dan cancel vs cancel; check-in dua kali dengan appointment sama; queue DONE yang tidak memenuhi source-state. | Hanya transisi yang sah commit. Stale 409, satu audit untuk transisi sukses, satu registrasi/queue per appointment, dan status final konsisten. |
| G03-05 | Dua pembayaran concurrent untuk invoice sama. Pertama lakukan replay key + payload identik, lalu ubah amount/reference dengan key sama dan uji key berbeda yang melebihi saldo. | Replay mengembalikan invoice dengan payment yang sudah ada, tanpa payment/audit baru. Key dengan payload berbeda 409; key baru melebihi sisa 400. Saldo dan status rekonsiliasi. |
| G03-06 | Replay SEP dengan key sama setelah simulasi response failure sesudah commit; variasikan payload dengan key lama. Uji juga kegagalan bridge log setelah commit sesuai kontrak TO-BE. | Satu SEP bisnis, satu audit wajib, receipt yang sama untuk payload sama; mismatch 409. Outcome committed dapat diambil tanpa menerbitkan ulang. Untuk dispatch live mendatang, timeout ambigu menunggu reconciliation upstream. |
| G03-07 | CORE refresh concurrent, refresh vs logout, error JWT/cookie setelah perubahan sesi, login audit gagal setelah throttle. | Satu refresh winner dengan CAS. Logout efektif merevokasi sesi stabil; token lama/baru tidak dapat mengakses sesi yang telah direvokasi. Percobaan login invalid tetap diperhitungkan dan throttled tetap 429 dengan Retry-After. |
| G04-01 | Tambahkan key asing pada root DTO dan anggota array valid seperti diagnoses, identities, prescription items, atau object obstetricAssessment; coba actorId/status awal pada body yang tidak mendeklarasikannya. | 400 sebelum handler dan tidak ada DB/audit/outbox domain. Producer internal tetap mengisi field derived dari konteks sah. |
| G04-02 | PAT patch fullName/isActive null atau omitted, phone null; PHA patch unitPrice/code null; CLN diagnoses/procedures null atau [], temperatureC null, obstetric nullable; vitalSign berupa array. | Field required yang dihilangkan dari patch dipertahankan, null invalid 400. Null yang disetujui mengosongkan field nullable, [] mengosongkan daftar hanya jika kontrak mengizinkan. Array vitalSign ditolak. |
| G04-03 | Nilai numeric kosong, boolean, NaN/Infinity bila bisa dibentuk di boundary, overprecision, overflow aman integer; tanggal invalid dan date-only dengan offset; query berulang atau berbentuk objek; UUID salah. | Hanya representasi yang didefinisikan per field diterima. Input salah memberi 400 sebelum mutation. Uji nilai batas presisi/rentang DB dan peralihan hari klinik. |
| G04-04 | Ganti patient/registration/unit atau appointment/practitioner dengan ID valid dari objek lain, SS IHS pasien lain, atau BPJS noKartu/NIK lain. | Relasi tidak cocok atau scope ditolak sebelum perubahan; tidak ada D/O. Untuk assignment ke user nonpraktisi, nonaktif atau unit berbeda, tolak dengan 400 bila mismatch input atau 403 bila tidak berwenang. |
| G04-05 | Adjustment kuantitas nol, expired write-off positif atau batch belum expired, batch dari medicine lain, dan pengurangan melampaui stok. | DTO/domain invalid 400, pasangan batch yang tidak ditemukan 404 sesuai kontrak, saldo kurang 409. Tidak ada perubahan batch, movement, invoice atau audit adjustment. |
| G04-06 | Pembayaran decimal > 2 tempat, amount nol, noncash tanpa reference setelah trim, dan dua representasi nominal yang setara pada replay. | Payload invalid 400. Nominal yang dikanonisasi dengan nilai identik tidak menggandakan efek pembayaran. |
| G04-07 | BI filter tanggal dengan alias bersamaan, limit 0/101, filter unit di luar izin, kelompok di bawah suppression threshold, dan ekspor CSV. | Alias diputus konsisten atau konflik ditolak sesuai kontrak final; limit di luar 1–100 memberi 400. Filter pemohon tidak memperluas scope. Export mewarisi proyeksi/suppression query dan quoting formula diuji pada parser tujuan. |
| G04-08 | BPJS timestamp di luar safe integer atau urutan task; retry outbox status beralih ke PROCESSING; enqueue SS event sama dengan IHS/payload berbeda. | Timestamp/task invalid 400 dan tidak ada D/O. CAS retry menolak status stale. Reuse hanya untuk intent/payload identik dengan receipt teredaksi. |
