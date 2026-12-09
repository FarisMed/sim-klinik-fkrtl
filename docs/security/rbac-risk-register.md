# rbac-risk-register.md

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

VERIFIED berarti perilaku terlihat pada kode baseline, dengan dampak runtime belum diuji. STRUCTURAL RISK berarti desain memungkinkan risiko, sementara prasyarat dampak masih perlu dikonfirmasi. Tingkat P1 untuk kerahasiaan, integritas klinis/keuangan atau bypass policy, P2 untuk UX/coverage yang masih dibatasi backend. Tidak ada P0 teridentifikasi dalam bukti yang dicatat. Temuan dengan baris bukti terkait menggunakan SHA baseline pada metadata.

| ID | Severity | Status | Bukti | AS-IS | Dampak | Kontrol TO-BE | Fase |
|---|---|---|---|---|---|---|---|
| SEC-UI-01 | P2 | VERIFIED | apps/web/src/app/dashboard/page.tsx:121 | Pintasan dan mount sebagian modul tidak mengevaluasi role. | UI memperlihatkan aksi yang akan ditolak. | Gate UI berdasarkan izin dataset dan aksi. | I |
| SEC-UI-02 | P2 | VERIFIED | apps/web/src/app/dashboard/page.tsx:149 | Refresh dashboard menjalankan fan-out dengan token yang sama tanpa filter izin. | Permintaan terlarang dan noise audit. | Fetch hanya dataset yang diotorisasi. | I |
| SEC-UI-03 | P1 | VERIFIED | apps/web/src/app/dashboard/page.tsx:163 | Kegagalan sebagian fetch mempertahankan nilai lama. | Data lama dapat tampil setelah konteks berubah. | Kosongkan cache dan abaikan respons generasi lama. | I |
| QA-01 | P2 | VERIFIED | apps/web/test/browser/authorization.spec.mjs:24 | UAT memeriksa role dan guard pada read baseline, dengan cakupan negatif terbatas. | Regresi scope/write dapat lolos. | Jalankan matriks negatif per aksi. | I |
| SEC-RBAC-04 | P1 | VERIFIED | apps/api/src/modules/cln/cln.controller.ts:34 | Lookup klinis tidak meneruskan aktor ke service. | Scope objek klinis tidak ditegakkan pada lookup. | Filter menurut relasi perawatan. | II |
| SEC-RBAC-05 | P1 | STRUCTURAL RISK | apps/api/src/modules/core/guards/roles.guard.ts:16 | RolesGuard mengizinkan metadata role kosong. | Route baru berisiko memperoleh akses tanpa policy. | Require metadata publik atau izin eksplisit. | I |
| SEC-RBAC-06 | P1 | VERIFIED | apps/api/src/modules/cln/cln.service.ts:103 | Riwayat klinis dicari menurut pasien tanpa konteks aktor. | Riwayat lintas care team. | Filter care team serta proyeksi role. | II |
| SEC-RBAC-07 | P1 | VERIFIED | apps/api/src/modules/cln/cln.controller.ts:46 | ADMIN dapat masuk handler upsert klinis. | Pemisahan administrasi dan klinis terlanggar. | Terapkan kompetensi/praktisi aktif dan penugasan. | II |
| SEC-RBAC-08 | P1 | STRUCTURAL RISK | apps/api/src/modules/pat/pat.service.ts:22 | Presenter menggunakan masking berbasis role. | Masking belum memastikan scope dan minimum field semua workflow. | Whitelist per tujuan dan role. | II |
| SEC-RBAC-09 | P1 | VERIFIED | apps/web/src/app/dashboard/page.tsx:54 | Key dashboard memakai ID user. | Perubahan role user yang sama tidak meremount state. | Key per session dan versi otorisasi. | I |
| SEC-RBAC-10 | P1 | VERIFIED | apps/api/src/modules/pha/pha.controller.ts:88 | List/detail resep tanpa konteks aktor; role baca mencakup CASHIER. | Data resep di luar kebutuhan billing. | Batasi ke care team atau scope dispensing. | III |
| SEC-RBAC-11 | P1 | VERIFIED | apps/api/src/modules/bil/bil.controller.ts:58 | Role payment dan void identik. | Pemisahan wewenang bergantung pada role yang sama. | Grant payment, void dan refund terpisah. | III |
| SEC-RBAC-12 | P1 | STRUCTURAL RISK | apps/api/src/modules/int-bpjs/int-bpjs.controller.ts:124 | List dan retry dibatasi role, dengan policy scope/delegasi tersendiri belum tersedia. | Operasi integrasi terlalu luas. | Pisahkan grant read, retry dan diagnostik. | IV |
| SEC-RBAC-13 | P1 | STRUCTURAL RISK | apps/api/src/modules/cln/cln.service.ts:323 | Signing membaca encounter sebelum transaksi. | Perubahan state bersamaan dapat menabrak keputusan awal. | Ulangi predicate state/owner di transaksi. | II |
| SEC-RBAC-14 | P1 | VERIFIED | apps/api/src/modules/pha/pha.service.ts:491 | Alasan bebas disimpan sebagai metadata pembatalan. | Data sensitif dapat masuk audit. | Allowlist metadata dan kode alasan. | I |
| SEC-RBAC-15 | P1 | VERIFIED | apps/api/src/modules/reg/reg.service.ts:291 | List registration memakai filter dari request tanpa identitas aktor. | Akses lintas unit. | Tambahkan predicate unit aktif. | II |
| SEC-RBAC-16 | P1 | STRUCTURAL RISK | apps/api/src/modules/reg/reg.service.ts:92 | Practitioner berasal dari DTO. | FK saja tidak mewakili kompetensi atau penugasan. | Validasi role aktif, unit dan jadwal. | II |
| SEC-RBAC-17 | P1 | VERIFIED | apps/api/src/modules/reg/reg.service.ts:421 | Perubahan queue dapat menulis status registration. | Selesai antrean dapat menyelesaikan workflow lain. | Terapkan aksi completion terpisah. | II |
| SEC-RBAC-18 | P1 | VERIFIED | apps/api/src/modules/reg/reg.service.ts:195 | Flag forceDuplicateSameDay melewati pengecekan duplikasi aktif tanpa grant tambahan di service. | Jalur pengecualian memerlukan pemisahan izin dan audit. | Grant override terpisah dengan alasan dan bukti. | II |
| SEC-RBAC-19 | P1 | VERIFIED | apps/api/src/modules/pha/pha.service.ts:374 | Pemeriksaan pemilik prescription create dikondisikan pada role DOCTOR. | ADMIN dapat melewati syarat klinis tersebut. | Ikat order pada aktor klinis yang sah. | III |
| SEC-RBAC-20 | P1 | VERIFIED | apps/api/src/modules/pha/pha.controller.ts:77 | Adjustment stok memakai gate ADMIN/PHARMACY. | Approval terpisah tidak terwakili di endpoint. | Maker-checker bila klasifikasi berisiko tinggi. | III |
| SEC-RBAC-21 | P1 | VERIFIED | apps/api/src/modules/int-bpjs/int-bpjs.service.ts:164 | Create SEP menerima referensi pendaftaran tanpa grant unit sebagai argumen. | SEP dapat melintasi konteks unit. | Validasi pasien dan registrasi terhadap grant. | IV |
| SEC-RBAC-22 | P1 | VERIFIED | apps/api/src/modules/int-ss/int-ss.service.ts:156 | Sync encounter menerima ID dan atribusi aktor tanpa predicate penugasan. | Event integrasi lintas scope. | Validasi resource chain sebelum enqueue. | IV |
| SEC-RBAC-23 | P1 | VERIFIED | apps/api/src/modules/int-ss/int-ss.service.ts:242 | Respons sync mengandung FHIR Bundle. | Informasi klinis kembali ke browser operasional. | Hanya receipt dan status teredaksi. | IV |
| SEC-RBAC-24 | P1 | STRUCTURAL RISK | apps/api/src/modules/bi/bi.service.ts:116 | Data diagnosis dikelompokkan menurut periode/filter. | Kelompok kecil dan selisih agregat bisa membuka informasi. | Suppression dan kontrol differencing. | IV |
| SEC-RBAC-25 | P1 | STRUCTURAL RISK | apps/api/src/modules/bi/bi.service.ts:233 | Helper CSV mengutip cell dan menambahkan apostrof untuk awalan =, +, -, @, tab dan CR. | Efektivitas mitigasi pada parser spreadsheet tujuan dan normalisasi awalan belum diuji. | Pertahankan mitigasi dan uji file hasil dengan parser tujuan. | IV |
| SEC-RBAC-26 | P1 | VERIFIED | apps/api/src/modules/pha/pha.service.ts:476 | Pembatalan menilai status tanpa kepemilikan klinis. | Pembatalan di luar otoritas prescriber. | Validasi owner/delegasi klinis atomik. | III |
| SEC-RBAC-27 | P1 | STRUCTURAL RISK | apps/api/src/modules/pha/pha.service.ts:330 | Adjustment bekerja melalui medicine dan batch. | Tidak ada scope lokasi eksplisit dalam signature. | Scope farmasi pada stok dan resep. | III |
| SEC-RBAC-28 | P1 | VERIFIED | apps/api/src/modules/bil/bil.controller.ts:28 | MANAGEMENT memakai query invoice yang sama dengan CASHIER. | Detail finansial dan identitas melampaui kebutuhan agregat. | Hapus grant detail management. | III |
| SEC-RBAC-29 | P1 | VERIFIED | apps/api/src/modules/bil/bil.controller.ts:40 | Role mutation sama pada beberapa tindakan finansial. | Tidak ada grant granular per aksi. | Pisahkan generate, issue, payment, void dan refund. | III |
| SEC-RBAC-30 | P1 | STRUCTURAL RISK | apps/api/src/modules/core/auth-session.service.ts:78 | End menggunakan hash refresh saat ini; refresh merotasi hash. | Race lifecycle jika logout bersamaan dengan rotasi tanpa serialisasi yang efektif. | Terapkan revokasi pada identitas sesi stabil dan uji race. | I |

SEC-RBAC-04 dan SEC-RBAC-06 beririsan pada akses klinis; SEC-RBAC-11 dan SEC-RBAC-29 beririsan pada billing; SEC-UI-03 dan SEC-RBAC-09 beririsan pada state sesi. Pertahankan masing-masing ID untuk perbedaan kontrol. SEC-RBAC-30 adalah temuan struktural baru. Kondisi penerimaan defensif dan endpoint terkait ada di [traceability](../testing/rbac-risk-test-traceability.md).

## Rekonsiliasi Phase 2B.0.6

Hitung ulang baris temuan menghasilkan 19 P1 VERIFIED, 3 P2 VERIFIED, serta 9 P1 STRUCTURAL RISK. Seluruh 31 ID dipertahankan. Bukti routing BPJS menghilangkan ketidakpastian alias referral, tetapi temuan scope, granularity dan raw response tetap berlaku. Bukti source SEC-RBAC-30 konsisten dengan risiko struktural dari CAS refresh dan delete berbasis hash yang berlomba. Probe metadata/adapter tidak melibatkan endpoint autentikasi. Tidak ada klaim eksploitasi. Test acceptance terarah diperbarui pada [traceability](../testing/rbac-risk-test-traceability.md).

## Temuan tambahan · G03 dan G04

| Temuan | Severity | Status | Bukti baseline | Kesenjangan dan dampak potensial | Kontrol | Asersi |
|---|---|---|---|---|---|---|
| SEC-RBAC-31 | P2 | VERIFIED | int-bpjs/dto/antrean-icare.dto.ts:19–22; int-bpjs.service.ts:313–353; schema.prisma:581 | timestampMs melewati Type(Number)/IsInt tanpa safe-integer dan batas waktu, lalu menjadi BigInt. Unique kodeBooking berlaku untuk seluruh task pada satu booking, sedangkan kode alternatif berasal dari client. | Ikat booking dan task ke registrasi, cek safe integer dan aturan urutan waktu, simpan dedupe key berikat payload. | G04-08 |
| SEC-RBAC-32 | P1 | VERIFIED | core/audit.service.ts:20–34; cln.service.ts:170/305,350/379,411/431; reg.service.ts:84/109,191/272,325/348,421/446; int-bpjs.service.ts:185/210/223,267/276/289,319/358/371; pat.service.ts:115/146,235/267; core.service.ts:245/255 | Audit kritis terpisah dari commit. Kegagalan audit dapat menghalangi respons keberhasilan sambil membiarkan perubahan domain serta outbox task yang telah tersimpan. | TX-03/06/07/09/10. Pertahankan atomic audit PHA/BIL dan outbox SS. Perlakukan log diagnostik sesuai kebutuhan durabilitas. | G03-01 |
| SEC-RBAC-33 | P1 | STRUCTURAL RISK | reg.service.ts:312–349,392–446 dan cln.service.ts:350–376 | Pembatalan, completion dan perubahan queue dapat bersaing memakai snapshot lama. Update berdasarkan ID tidak mengulang predicate state. Endpoint queue juga tidak memeriksa matriks transisi state asal. | TX-01/02/04/06; boundary dan lock order konsisten, tolak transisi stale dengan 409 dan pisahkan otorisasi queue dari completion. | G03-04 |
| SEC-RBAC-34 | P1 | VERIFIED | int-bpjs.service.ts:164–234 dan schema.prisma:549 | Create SEP mock memakai nomor baru dan tidak mencari hasil request yang sama. Unique sepNumber tidak mengikat intent. Retry bisa menambah record, khususnya sesudah kegagalan log/audit pasca-commit. | TX-03/05/09; definisikan scope bisnis SEP, key dan payload binding, replay receipt, serta penanganan outcome upstream ambigu. | G03-06 |
| SEC-RBAC-35 | P2 | VERIFIED | pat/dto/update-patient.dto.ts:5–8; pat.service.ts:235–260; pha.service.ts:248–261; cln.service.ts:232–280 dan cln/dto/upsert-encounter.dto.ts:229–239 | Optional null lewat validator dan masuk ke jalur trim, Decimal, write nonnullable atau akses length, tergantung field. Semantik patch berbeda per field. | Kontrak omission/null per field. Tolak tipe dan null invalid sebelum write, cek bentuk nested, preserve clear pada field nullable yang disetujui. | G04-02 |
| SEC-RBAC-36 | P1 | VERIFIED | int-ss.service.ts:156–242 dan :22–49 | IHS override request dapat menentukan referensi Patient pada Bundle tanpa pembandingan ke mapping pasien encounter. Reuse outbox tidak membandingkan payload dan masih menjalankan audit enqueue. | Gunakan mapping pasien yang telah diverifikasi, ikat intent ke versi sumber dan payload, batasi receipt. TX-01/05/07/10. | G04-04/08 |

Total **37 temuan**. P1 VERIFIED 22, P1 STRUCTURAL RISK 10, P2 VERIFIED 5. Seluruh penambahan merupakan bukti statis atau risiko struktural; tidak ada insiden runtime yang dikonfirmasi.
