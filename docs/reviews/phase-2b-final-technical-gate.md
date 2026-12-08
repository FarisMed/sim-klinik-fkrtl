# phase-2b-final-technical-gate.md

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

**PARTIALLY COMPLETE — BLOCKERS REMAIN.**

| Metrik | Nilai |
|---|---|
| Inventaris awal file terlacak relevan | 164 |
| File diekstrak utuh | 98 (59.76%) |
| File yang lulus review lengkap / persentase review lengkap | Belum diukur; ekstraksi tidak dihitung sebagai review lengkap |
| Controller / handler / dekorator HTTP | 9 / 78 / 79 |
| Path kandidat / terkonfirmasi statis / kandidat bertumpuk | 84 / 82 / 2 |
| Route yang diuji saat runtime | 0 |
| Endpoint dipetakan | 78/78 handler (100% pada tingkat handler); kontrak per endpoint masih parsial |
| Permission | 70 untuk handler terpetakan, 8 aksi tambahan atau konseptual |
| Temuan | 31, terdiri dari 28 P1, 3 P2, 0 P0 teridentifikasi |
| Status temuan | 22 VERIFIED pada sumber, 9 STRUCTURAL RISK |
| Skenario usulan | 250 ID; nol eksekusi |
| Temuan dengan tautan kontrol/endpoint/uji/fase | 31/31; traceability tingkat assertion belum diterima |
| Konflik terbuka di register | 3 |
| Parameter terbuka | 7 |
| Gate | 5 PASS, 15 PARTIAL |

| Gate | Status | Bukti / batas |
|---|---|---|
| G01 | PASS | Fetch FarisMed berhasil, HEAD dan head PR #16 sama dengan baseline, divergence 0/0. PR terbuka. |
| G02 | PASS | 9 controller, 78 handler dan 79 dekorator HTTP direkonsiliasi dari deklarasi baseline. |
| G03 | PARTIAL | Service inti ditinjau pada jalur utama; audit writer, scheduler dan konsistensi semua efek samping belum tertelusur. |
| G04 | PARTIAL | 198 properti terindeks, belum ada trace lengkap property → controller → Prisma. |
| G05 | PARTIAL | Model dan kebutuhan ekstensi utama dipetakan; constraint dan histori migrasi belum direkonsiliasi menyeluruh. |
| G06 | PARTIAL | Panel dan keluarga endpoint dipetakan; direct fetch dan semua aksi belum diaudit per komponen. |
| G07 | PARTIAL | Client API terindeks, race dan sanitasi tiap client perlu verifikasi. |
| G08 | PARTIAL | 309 baris assertion terindeks, belum direkonsiliasi per test termasuk helper dan harness. |
| G09 | PARTIAL | 78 handler dipetakan, dua kandidat path rujukan menunggu pemeriksaan runtime. |
| G10 | PARTIAL | Delapan scope didefinisikan; scope per grant, semua relasi dan predicate belum final. |
| G11 | PARTIAL | Keluarga proyeksi telah disusun; allowlist field per route belum lengkap. |
| G12 | PARTIAL | Kepemilikan dan signed integrity terspesifikasi; handover dan delegasi pengganti masih perlu parameter. |
| G13 | PARTIAL | Aksi berisiko dipisahkan; threshold dan eligibility approver belum ditetapkan. |
| G14 | PASS | Kontrak sesi memuat revokasi, versi, serialisasi refresh, status auth dan isolasi respons. Validasi runtime adalah tugas berikut. |
| G15 | PARTIAL | Scope SEP, retry dan receipt ditentukan; alias dan exact response contracts belum selesai. |
| G16 | PARTIAL | Scope FHIR/outbox dan receipt ditentukan; allowlist per route belum selesai. |
| G17 | PASS | Ward/shift assignment, DPJP, handover dan trade-off role inpatient tercatat tanpa aktivasi. |
| G18 | PARTIAL | 31 finding dipetakan ke keluarga endpoint dan skenario; mapping assertion yang membuktikan masing-masing kontrol belum lengkap. |
| G19 | PARTIAL | AC-02, AC-05, AC-07 terbuka; detail per endpoint dan lifecycle belum konsisten penuh. |
| G20 | PASS | WP-05 dan batas otorisasi dicatat berdasarkan keputusan tertulis pemilik. |

Pemeriksaan pembanding ada di [cakupan sumber](../security/rbac-source-audit-coverage.md), [inventaris endpoint](../security/rbac-endpoint-inventory.md), [traceability](../testing/rbac-risk-test-traceability.md) dan [review konsistensi](phase-2b-architecture-consistency-review.md).

## Penilaian terbaru · Phase 2B.0.6

**PARTIALLY COMPLETE — BLOCKERS REMAIN.** Status di bawah menggantikan penilaian lama, yang dipertahankan untuk jejak audit. Ada **7 PASS dan 13 PARTIAL**. Repositori memiliki 187 file terlacak, 164 dalam filter historis dan 176 dalam inventaris diperluas. Seluruh 176 blob diekstrak, dan metrik review menyeluruh belum terverifikasi. Probe runtime metadata mengonfirmasi 83 route efektif dari 78 handler. Adapter Express terisolasi mengonfirmasi 16 route BPJS. Tidak ada request domain atau tes TO-BE yang dijalankan. Mapping kebijakan meliputi 83/83 path efektif (100% keberadaan kebijakan; detail kontrak ditinjau pada G10–G16). Rekalkulasi dokumen menemukan 231 test ID per endpoint dan 19 lintas domain, 250 total. Temuan 31, dengan 22 VERIFIED statis dan 9 STRUCTURAL RISK.

| Gate | Status | Bukti | File | Coverage | Blocker | Koreksi |
|---|---|---|---|---|---|---|
| G01 | PASS | HEAD dan branch FarisMed cocok; cek PR dari baseline tercatat | Git, catatan owner | 1 baseline | — | Pertahankan pin SHA saat review. |
| G02 | PASS | Dekorator, controller dan prototype metadata cocok | rbac-endpoint-inventory.md | 9/9 controller | — | Pertahankan pemeriksaan saat route berubah. |
| G03 | PARTIAL | Jalur transaksi domain dan 5 writer langsung dipetakan | rbac-domain-service-audit.md | 5 writer | Boundary failure/response belum lengkap per service method | Telusuri setiap caller serta return/throw sampai transaksi dan audit. |
| G04 | PARTIAL | Trace AST menautkan properti dan operasi storage | rbac-current-state-audit.md | 198 field, 74 consumer | Nested, inherited dan indirect dataflow | Telusuri wrapper dan nested fields sampai selector/patch Prisma per route. |
| G05 | PARTIAL | Constraint utama dan 8 migrasi dipetakan ke scope | rbac-prisma-reconciliation.md | 8 migrasi SQL | Kesetaraan detail kebutuhan per operasi dengan constraint historis belum dinyatakan lengkap | Review setiap predicate, FK dan unique predicate, buat checklist existing/extension per aksi. |
| G06 | PARTIAL | Frontend call site dan family endpoint dipetakan | rbac-current-state-audit.md | 38 call site | Action guard, request lifecycle dan prototype belum lengkap | Rekonsiliasi action, role, state/cache dan direct navigation per panel. |
| G07 | PASS | Credential, method, opsi transport, error, refresh/retry dan browser storage ditinjau pada semua fetch site | rbac-session-security.md | 37 site / 9 client | — untuk audit sumber client; perilaku UI lintas sesi dicakup G06 | Verifikasi AS-IS dan implementasi TO-BE melalui suite sesi dan UI yang diisolasi. |
| G08 | PARTIAL | Assertion baseline memiliki indeks dan sampling manual | rbac-current-state-audit.md | 309 baris pada indeks terdahulu | Helper integrasi/browser belum dipetakan per assertion | Bangun matrix actual assertion → security requirement per test dan fixture. |
| G09 | PASS | Matriks seluruh route metadata; BPJS referral disahkan adapter | rbac-endpoint-inventory.md | 83/83 (100%) | — | Jaga route array dan prefix saat perubahan controller. |
| G10 | PARTIAL | Predicate family dan relasi per handler ditambahkan | rbac-endpoint-permission-matrix.md | 78 handler | Grant fasilitas dan sejumlah assignment tidak terwakili pada schema | Finalisasi relasi entitlement dan fallback deny per family saat data belum tersedia. |
| G11 | PARTIAL | Kontrak TO-BE per handler ditambahkan | rbac-endpoint-permission-matrix.md | 78 handler | Nested DTO, AS-IS key set, dan conditional projection belum direkonsiliasi penuh | Cocokkan setiap return Prisma dan body error dengan allowlist exact. |
| G12 | PARTIAL | Completion dan clinical authority dipisahkan | phase-2b-architecture-consistency-review.md | AC-02 ditetapkan | Eligibilitas delegasi pengganti dan checklist operasional | Pastikan fail closed dan susun policy config BP-04/BP-05. |
| G13 | PARTIAL | Maker-checker dan transaksi refund/void ditetapkan | phase-2b-architecture-consistency-review.md | AC-05 ditetapkan | Kriteria risiko dan approver operasional | Definisikan BP-01/BP-06 sebelum cara pemberian grant diaktifkan. |
| G14 | PASS | Dokumen sesi berisi revocation, respons terlambat dan test barrier | rbac-session-security.md | SEC-RBAC-30 ditelusuri | — untuk spesifikasi | Gunakan SESSION-01 dan CONC-01 saat implementasi. |
| G15 | PARTIAL | Alias diselesaikan; SEP scope, receipt, retry ditetapkan | rbac-endpoint-permission-matrix.md | 16/16 route BPJS punya kontrak | Response upstream exact dan policy idempotency retry belum seluruhnya final | Review projection per operasi dan target state outbox saat tidak ada relasi sah. |
| G16 | PARTIAL | FHIR/OUT scope dan response receipt ditetapkan | rbac-endpoint-permission-matrix.md | 9/9 handler SS punya kontrak | Schema dan tipe resource mapping belum lengkap | Kunci type resolver, pilih identity policy dan validasi receipt per action. |
| G17 | PASS | Ward/shift/DPJP dan opsi scoped NURSE terdokumentasi | inpatient-rbac-blueprint.md | 7 role aktif dan 8 kandidat | — untuk review extensibility | Pertahankan kandidat nonaktif. |
| G18 | PARTIAL | 31 finding dipetakan ke kontrol dan ID terarah | rbac-risk-test-traceability.md | 31/31; 250 ID unik | Provider fixture dan exact body/status tiap variasi masih parsial | Lengkapi per-endpoint assertion dan tautkan ke tes baseline untuk retention. |
| G19 | PARTIAL | AC-02/05/07 mempunyai kerangka penyelesaian | phase-2b-architecture-consistency-review.md | 3/3 kerangka | Detail konfigurasi dan konsistensi proyeksi belum selesai | Tutup dependensi dan verifikasi scenario lintas domain sebelum independent gate. |
| G20 | PASS | Persetujuan yang benar-benar dinyatakan tercatat | phase-2b-final-owner-approval.md | Rentang RBAC-D19–D32, BD-F01–F18 dan WP-05 | Naskah per ID tidak tersedia untuk kutipan | Simpan provenance sebagai interpretasi ternormalisasi hingga naskah tersedia. |

## Final technical gate closure · hasil terbaru

**PARTIALLY COMPLETE — BLOCKERS REMAIN.** Penilaian ini mempertahankan bukti Phase 2B.0.6. G10 dan G12 lulus pada tingkat spesifikasi. Hasil kini **9 PASS dan 11 PARTIAL**.

### Register workstream

| WS | File/area ditinjau | Spesifikasi | Hasil | Batas |
|---|---|---|---|---|
| WS-01 | 11 service, controller/DTO terkait, Prisma dan DDL | Locator operasi, trace nested, invariant lintas FK | G03/G04/G05 PARTIAL | Dataflow, failure path dan DDL per operasi belum tuntas |
| WS-02 | Komponen app, dashboard dan client | Pemetaan panel plus 112 locator JSX | G06 PARTIAL | Role, rendering dan lifecycle per action |
| WS-03 | 10 suite baseline | 32 blok test dan locator assertion | G08 PARTIAL | Asersi helper/parametrik per fixture tidak lengkap |
| WS-04 | 83 route efektif dan relasi Prisma | Predicate dan projection policy per route | G10 PASS, G11 PARTIAL | Nama key nested dan conditional belum final |
| WS-05 | REG, CLN, PHA dan BIL | Transisi, scope, attribution, approval, audit dan acceptance tests | G12 PASS, G13 PARTIAL | Expiry/invalidation approval dan konfigurasi |
| WS-06 | Controller/service BPJS dan SS serta outbox | Per-route policy dan mode SYSTEM/read/retry | G15/G16 PARTIAL | Dedupe, reconcile dan resource-state detail |
| WS-07 | 31 finding, 83 route, 250 proposed ID | Join traceability dan penilaian delapan konflik | G18/G19 PARTIAL | Wire contract, browser cookie fencing dan retry state machine |

Bukti WS-01/02/04/06 ada pada dokumentasi Security yang ditautkan master. Bukti WS-03/07 ada pada spesifikasi dan traceability testing. WS-05 ditautkan dari kebijakan klinis dan pemisahan tugas.

### G01–G20

| Gate | Status | Bukti | File | Coverage | Blocker |
|---|---|---|---|---|---|
| G01 | PASS | Baseline Git, branch dan PR | rbac-endpoint-inventory.md | HEAD cocok, 0/0 divergence | Tidak ada untuk baseline audit. |
| G02 | PASS | Controller dan deklarasi | rbac-endpoint-inventory.md | 9 controller, 79 dekorator | Tidak ada. |
| G03 | PARTIAL | Operasi, storage, actor dan failure locator | rbac-domain-service-audit.md | 136 blok di 11 file service; jalur entry point untuk 78 handler | Per blok, belum dibuktikan urutan guard → read/write → commit → audit saat exception pada helper, terutama CLN signed-return dan BPJS write sebelum audit. |
| G04 | PARTIAL | Trace DTO termasuk nested dan inherited | rbac-current-state-audit.md | 198 deklarasi dan 74 konsumen AST | Belum ada disposisi field lengkap untuk null/undefined, coercion, seluruh query/param primitive, dan storage transitive untuk semua konsumen. |
| G05 | PARTIAL | Relasi, constraint dan histori migrasi | rbac-prisma-reconciliation.md | 8 migrasi SQL; invariant lintas FK ditambahkan | Belum tersedia matriks bukti constraint per operasi, khususnya set field tenant/grant yang belum ada dan semantics nullable unique untuk scope/replay. |
| G06 | PARTIAL | Aksi panel dan efek lifecycle | rbac-current-state-audit.md | 112 locator pada 12 komponen; 38 call site | Role predicate, disabled/loading, error message, field render dan stale response cabang per locator belum dipetakan lengkap; prototype/direct navigation belum diuji runtime. |
| G07 | PASS | Review client API | rbac-session-security.md | 37 fetch site / 9 client | Tidak ada untuk audit statis client. |
| G08 | PARTIAL | Tes baseline dan locator assertion | phase-2b-security-test-specification.md | 32 blok / 10 suite; 309 baris assertion indeks sebelumnya | Assertion helper dan fixture dijalankan oleh dua skrip integrasi belum ditautkan satu per satu ke property keamanan, finding dan missing coverage. Blok parametrik belum diurai menjadi kasus data. |
| G09 | PASS | Route metadata dan probe adapter BPJS | rbac-endpoint-inventory.md | 83 route efektif / 83 memiliki izin eksplisit atau publik | Tidak ada. Alias tertimpa adalah discrepancy implementasi. |
| G10 | PASS | Predicate konseptual objek per route publik/terlindungi | rbac-endpoint-permission-matrix.md | 83/83 route memiliki predicate atau public N/A | Tidak ada untuk spesifikasi scope. Entitlement yang belum didukung harus fail closed hingga diimplementasikan. |
| G11 | PARTIAL | Projection maksimum, masking dan error policy | rbac-endpoint-permission-matrix.md | 83/83 route memiliki entri projection | Wire contract belum lengkap pada nested CLN-DETAIL, kunci KPI/pasien per role, exact mask format, dan field kondisional pada error/replay. |
| G12 | PASS | Clinical authority dengan transisi, owner dan denial | rbac-clinical-authority.md | 10 operasi clinical/queue dengan boundary dan uji | Tidak ada untuk aturan teknik konservatif. Delegasi dan completion administratif terkait konfigurasi fail closed. |
| G13 | PARTIAL | Stock, finance, maker-checker | rbac-separation-of-duties.md | 6 operasi berdampak finansial/stock | Policy durasi/expiry dan invalidation approval belum final untuk objek yang berubah setelah approval; eligibility checker dan pemetaan refund/void per unit menunggu konfigurasi. |
| G14 | PASS | Session lifecycle dan barrier uji | rbac-session-security.md | Dua urutan logout/refresh dan respons lambat disiapkan | Tidak ada untuk spesifikasi sesi; AC-08 masih mencatat detail desain transport. |
| G15 | PARTIAL | Authorisasi BPJS dan profil mode | rbac-endpoint-permission-matrix.md | 16 route | Canonical retry/reconcile dan requirement idempotency key per operasi SEP/task belum menyatakan tuple hash yang final dan outcome ketika upstream ambigu. |
| G16 | PARTIAL | Authorisasi SATUSEHAT dan profil mode | rbac-endpoint-permission-matrix.md | 9 route | Allowlist resolver tipe lokal FHIR dan matriks source state untuk MedicationRequest vs MedicationDispense belum final; exact response schema per tipe ditunda. |
| G17 | PASS | Extensibility inpatient | inpatient-rbac-blueprint.md | Role dan assignment kandidat ditinjau | Tidak ada untuk scope desain inpatient. |
| G18 | PARTIAL | Join temuan, coverage route dan skenario | rbac-risk-test-traceability.md | 31/31 finding ditautkan; 250 ID; 78 handler dengan assertion utama | Exact response key set, successful replay status, dan asersi no-side-effects yang disesuaikan per workflow belum seluruhnya stabil. |
| G19 | PARTIAL | Register konsistensi dan default fail closed | phase-2b-architecture-consistency-review.md | 8 konflik diklasifikasikan | AC-08 transport proof/fencing, AC-06 dedup/reconcile dan projection nested/conditional tetap material. |
| G20 | PASS | Persetujuan owner dan provenance | phase-2b-final-owner-approval.md | WP-05 dan rentang ID tercatat | Naskah historis per ID tidak direkonstruksi; prinsip disetujui tetap utuh. |

### Denominator dan perubahan

176/176 blob terekstrak pada inventaris sebelumnya, dengan 9/9 controller tuntas untuk review metadata. Tidak ada angka terverifikasi untuk review penuh pada seluruh file atau seluruh assertion baseline. Kontrak izin, predicate atau public N/A, dan entri projection mencakup 83/83 route. Projection lengkap secara wire masih parsial. Register mempertahankan 31/31 temuan terhubung ke skenario dan 250 ID usulan. Tidak ada eksekusi skenario TO-BE. Artefak zip yang sudah ada di worktree berada di luar audit perubahan.

### Penyelesaian tambahan setelah pemeriksaan dependensi

Penilaian akhir menjadi **12 PASS dan 8 PARTIAL**. Baris G13, G15 dan G16 di atas merupakan status sebelum refinement berikut.

| Gate | Status akhir | Bukti penutupan spesifikasi | Dependensi penerapan |
|---|---|---|---|
| G13 | PASS | `rbac-separation-of-duties.md` kini mendefinisikan expiry, single-use, actor check, invalidation berdasarkan versi/role/scope, konsumsi dalam transaksi, dan receipt replay. | Parameter eligibility dan durasi wajib dikonfigurasi; operasi diblokir jika belum tersedia. Schema approval/refund tetap diperlukan. |
| G15 | PASS | `rbac-endpoint-permission-matrix.md` mencakup 16 route BPJS dengan key logical SEP create/cancel/task, dedupe, outcome ambiguity/reconciliation, audit dan receipt minimum. | Adapter aman, konfigurasi task vendor, batas retry dan worker belum diimplementasikan. |
| G16 | PASS | `rbac-endpoint-permission-matrix.md` mencakup sembilan route SS dengan canonical key, tipe objek allowlist, perbedaan source state MedicationRequest/MedicationDispense, minimum receipt dan eligibility retry. | Resolver, assignment dan worker adalah dependensi implementasi. Tidak ada klaim kesiapan produksi. |

Gate yang masih PARTIAL adalah **G03, G04, G05, G06, G08, G11, G18, dan G19**. G19 tetap terbuka karena trade-off wire transport cookie tanpa koordinasi lintas tab dan projection nested/conditional. Kerangka deduplikasi/reconciliation telah ditetapkan, sedangkan integrasi dengan adapter vendor masih pada fase implementasi. Verdict tidak berubah.

## Pemeriksaan tertarget G03/G04 · Phase 2B.0

Hasil keseluruhan tetap **12 PASS dan 8 PARTIAL**. HEAD direkonsiliasi terhadap `cf666107db23de2c7ecae52ddf75996917450268`. Status ini adalah gate desain.

| Gate | Putusan | Bukti baru | Syarat yang masih terbuka |
|---|---|---|---|
| G03 | PARTIAL | 136 blok pada 11 service (125 method dan 11 constructor); 78 handler, 83 route efektif; 30 baris profil/transaksi dengan pengelompokan operasi sejenis; 11 record operasi prioritas dan 11 record kegagalan yang masing-masing memuat 13 kondisi. Audit pasca-commit serta replay CLN, REG, BPJS dan kontrol atomik PHA/BIL/SS diperiksa. | Lengkapi record 25 atribut untuk 114 method di luar kelompok prioritas. Tutup hasil 13 kondisi untuk mutasi di luar kelompok prioritas, termasuk efek helper lintas service, perubahan state sebelum commit, dan respons pasca-commit. |
| G04 | PARTIAL | 198 deklarasi pada 40 class, 74 konsumen AST, 7 field inherited BI, 6 class nested, dan 52 input primitive eksplisit. | Tutup trace per pasangan field–consumer termasuk field yang diabaikan pada cabang tertentu, nilai null/omitted yang diteruskan sampai DB, dan precision/coercion untuk setiap sink yang relevan. |
| G05 | PARTIAL | Dependency G03/G04 meliputi identitas, state/version, FK practitioner, partial unique invoice, key payment, identitas booking/SEP, dedupe outbox dan mapping IHS. | Rekonsiliasi constraint per operasi dan histori migrasi tetap menjadi pekerjaan G05. |

Enam temuan tambahan dicatat sebagai bukti statis atau risiko struktural. Asersi baru di spesifikasi dan traceability bersifat usulan. Lihat [transaksi service](../security/rbac-service-transaction-matrix.md), [trace DTO](../security/rbac-dto-dataflow-matrix.md) dan [register risiko](../security/rbac-risk-register.md).
