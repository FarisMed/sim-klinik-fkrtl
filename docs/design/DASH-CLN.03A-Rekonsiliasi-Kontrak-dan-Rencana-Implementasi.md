# DASH-CLN.03A — Rekonsiliasi Kontrak Dashboard Dokter

**FarisMed · SIM Klinik FKRTL**  
23 Desember 2026 (WIB) | **Review statis selesai; kontrak usulan menunggu persetujuan**  
Repository: `FarisMed/sim-klinik-fkrtl`  
Branch: `feature/integrated-clinical-workspace`  
Remote HEAD terverifikasi: `d5d0c77e2e0ec1cb9fd8fa4c37163582dd3f7c72`

## 1. Tujuan dan batas

DASH-CLN.01–02 telah memperoleh persetujuan desain melalui simulasi sintetis. Dokumen ini merekonsiliasi desain tersebut dengan source code aktual, bukan mengganti alur kerja rawat jalan. Target: sesudah login dokter mengetahui antrean siap, sesi praktik, pasien berikutnya, dan pemeriksaan yang perlu dilanjutkan. Gunakan FarisMed Design System, bahasa Indonesia, satu aksi utama kontekstual, dan workspace dokter umum/Obgyn/Anak yang sudah ada.

Tidak ada perubahan kode, skema, migrasi, data, konfigurasi, credential, commit, push, merge, deployment, atau aktivasi WHO. Review dilakukan melalui akses GitHub read-only, bukan runtime atau database lokal. Tidak ada hasil pengujian baru. Approval desain bukan approval klinis atau perubahan produksi.

## 2. Matriks rekonsiliasi

| ID | Fakta terverifikasi pada baseline | Gap / keputusan usulan |
|---|---|---|
| R01 | `dashboard/page.tsx`: tab awal overview; overview khusus admin dan overview umum non-admin. | Buat overview khusus DOCTOR saja. Pertahankan shell, menu berbasis role, guard dirty dan desain existing. |
| R02 | `RegClinicSession` sudah memuat practitionerId (CoreUser), poli, tanggal, jam, kapasitas; tersedia pula field nullable scheduleId, exceptionId, doctorId (CoreDoctor), doctorUnitId, locationId, status, openedAt/By, closedAt/By. Komentar schema menyatakan field legacy tetap otoritatif hingga cutover. | Reuse model sesi aktual. Jangan menambah PracticeSession atau menjadikan jadwal mingguan sebagai sesi aktual. Null bukan otomatis OPEN. |
| R03 | `ClinicSessionStatus`: PLANNED, OPEN, CLOSED, CANCELLED; **tidak ada PAUSED**. GET/POST clinic-sessions dibatasi ADMIN/REGISTRATION. RegService create memeriksa jadwal bentrok dan reserve memeriksa poli/tanggal/dokter/kapasitas, belum memeriksa lifecycle status. | Tambah akses sesi milik dokter melalui kontrak khusus; lifecycle terpusat. Jangan memperluas route admin ke semua dokter. Penambahan PAUSED membutuhkan migrasi additive terpisah atau tunda fitur jeda; jangan menyalahgunakan CLOSED. |
| R04 | SDM: CoreDoctor via staff profile/user, CoreDoctorUnit memiliki rentang penugasan, CoreDoctorSchedule memiliki hari, jam, masa berlaku; CoreUnitAssignment merupakan grant akses runtime. | Jangan samakan CoreDoctor.id dengan CoreUser.id. Verifikasi pemetaan dan unit aktif; cocokkan metadata sesi bila ada. Tidak otomatis membuat/menautkan sesi dari jadwal tanpa kebijakan materialisasi. |
| R05 | `reg.service.ts:listQueues`: urut startsAt sesi, readyAt, poli, queueNumber. RegQueue memiliki clinicSessionId, stage, admittedAt, readyAt, triagedAt, calledAt, serviceStartAt/EndAt. Pendaftaran dengan sesi mulai TRIAGE; tanpa sesi stage null. | Angka siap harus dihitung di server dengan filter eksplisit sesi, dokter, hari, tahap dan kelayakan admisi. Legacy tidak digabung diam-diam. Gunakan readyAt lalu queueNumber lalu id sebagai tie-breaker stabil dalam satu sesi. |
| R06 | `queue-flow.ts:assertAdmitted`: staged queue memerlukan admittedAt; BPJS memerlukan SEP RJTL ACTIVE sesuai tanggal, sandbox mock hanya untuk dummy. Tahap TRIAGE hanya NURSE; DONE triase butuh tanda vital lalu menjadi DOCTOR/WAITING dan readyAt baru. | Jangan menghitung antrean admisi atau triase sebagai siap dokter. Jangan prioritaskan berdasarkan penjamin. Kelayakan SEP diperiksa kembali pada aksi server. |
| R07 | `updateQueueStatus`: active registration, scope unit, tahap role, practitioner, transisi WAITING→CALLED→IN_SERVICE; SKIPPED bisa kembali WAITING dengan readyAt baru. DONE dokter mensyaratkan encounter signed. Lock kunjungan dan advisory REG:POLI-CALL per sesi+tahap saat memanggil. Same-state staged return tanpa update. | Reuse transisi; belum ada call-next atomik berbasis urutan, panggil ulang bukan perubahan event pada same-state. Perlu koordinasi lintas sesi, close/pause, requeue, dan admission. Tidak cukup disabling tombol UI. |
| R08 | `unit-access.service.ts`: OUTPATIENT_ABAC_MODE default OFF; unitScope kosong/assertUnit no-op saat OFF. listQueues DOCTOR saat OFF mengizinkan stage null atau practitioner miliknya; saat ENFORCE pakai activeClinicalVisitScope. `clinic-care-scope.ts` mempertimbangkan encounter owner atau assignment jika owner null. | Endpoint workspace baru wajib menolak cakupan yang tidak terverifikasi, tanpa fallback ke seluruh poli saat OFF. Gunakan grant runtime yang benar-benar ditegakkan serta ownership/session assignment, bukan filter browser. Periksa konfigurasi/fixture UAT sebelum rollout; jangan ubah global mode tanpa analisis. |
| R09 | `clinical-emr-panel.tsx`: selectedRegId internal; requestVisit menjaga draft; validasi respons terhadap registrationId/patientId; generation guards, saveLock, version/idempotency. Dokter staged hanya dapat mencatat saat IN_SERVICE. | Hubungkan handoff menggunakan registrationId dari server dan jalur requestVisit yang sudah ada. Tidak membangun EMR baru, tidak memilih pasien pertama, tidak otomatis membuat encounter lewat tombol Mulai sesi/Panggil. |
| R10 | `cln.service.ts:signEncounter`: lock visit, role/owner, version, diagnosis PRIMARY, status IN_PROGRESS, staged harus DOCTOR/IN_SERVICE; USG draft harus final. Transaksi sign juga menutup queue DONE dan menerbitkan tiket kasir/farmasi sesuai alur. | Dashboard refresh setelah sign berhasil, tidak melakukan sign/queue completion/ticketing kedua. Jaga RME, resep, farmasi, billing, BPJS, SATUSEHAT, Obgyn dan Anak. |
| R11 | QueueCallDisplay dan polling sudah dipetakan DASH-CLN.01; same-state CALLED pada service tidak mengubah timestamp. | Jangan mengklaim recall audio sudah tersedia. Verifikasi event panggilan/display/polling, dedup antar tab, kegagalan audio tidak menggulung transaksi. Audio dapat ditunda hingga kontrak recall jelas. |

## 3. Kontrak domain usulan (belum diimplementasi)

### 3.1 Sumber kebenaran dan sesi

- Tanggal layanan dari `clinicDate()` (WIB); Prisma DATE direpresentasikan UTC midnight. Jangan gunakan tanggal browser sebagai dasar keputusan otoritatif.
- Login ≠ mulai praktik. Pilih sesi aktual hari ini dari sesi dokter sendiri, unit aktif, izin dan penugasan valid. Jika lebih dari satu, dokter pilih sesi eksplisit; jangan memilih otomatis berdasarkan jam. Sesi nol: tampilkan kosong + hubungi pendaftaran. Sesi null legacy: tampilkan perlu rekonsiliasi; jangan mengubah otomatis saat read/login.
- Usulan status PLANNED→OPEN→PAUSED→OPEN→CLOSED; CANCELLED dari aturan pembatalan terpisah oleh petugas berwenang. PAUSED memerlukan perubahan enum yang disetujui. CLOSED/CANCELLED tidak dapat dibuka ulang oleh dokter. Tidak membuat sesi kedua selama ada sesi OPEN/PAUSED lain miliknya; cek lintas hari untuk sesi tertinggal dan minta rekonsiliasi, bukan tutup otomatis.
- Mulai praktik boleh tanpa antrean jika sesi valid; simpan openedAt/By sekali dan audit. Jeda hanya tanpa CALLED/IN_SERVICE; admisi/triase tetap berjalan, dokter tidak menerima panggilan baru sampai resume.
- Selesai praktik hanya setelah tidak ada antrean nonterminal, panggilan aktif, pemeriksaan aktif, atau pekerjaan klinis tertunda terkait sesi, termasuk SKIPPED dan proses awal; periksa juga booking yang masih BOOKED. Bila ada, tampilkan jumlah dan alasan, selesaikan atau lakukan alih layanan/pembatalan melalui mekanisme existing yang berwenang. Tidak auto-sign, skip, cancel, pindah dokter, atau menghapus. Jangan menganggap alih layanan sudah memiliki kontrak lengkap. Closed/cancelled harus dicegah menerima registrasi/reservasi baru (termasuk race); existing booking check-in perlu aturan konsisten. Jam terjadwal informatif; tidak auto-close saat lewat jam; early/late opening perlu keputusan operasional.
- Draft RME (termasuk draft nurse triage) tidak identik dengan pemeriksaan dokter sedang berjalan. ACTIVE examination = queue DOCTOR/IN_SERVICE terverifikasi; bila draft lama/ownership berbeda/lebih dari satu active visit, tampilkan konflik dan blokir aksi baru. Jangan menyembunyikan pekerjaan terdahulu.

### 3.2 Definisi count yang dapat diuji

Scope semua item: sesi yang dipilih, hari layanan server, poli, practitioner/ownership dan grant valid. Exclude registrasi CANCELLED; status COMPLETED hanya dapat dihitung dalam selesai apabila data terminal konsisten. BEDAKAN total registrasi hari sesi dari jumlah booking belum hadir (booking terpisah, bukan pasien siap).

| Indikator | Predikat |
|---|---|
| Siap dilayani | registration REGISTERED/IN_PROGRESS; stage DOCTOR, status WAITING, admittedAt dan readyAt valid, triagedAt tersedia; BPJS SEP layak, konteks owner tidak konflik. |
| Proses awal | Registrasi aktif belum memenuhi admisi/triase; jangan masukkan status tidak konsisten sebagai siap. |
| Dipanggil | DOCTOR/CALLED. |
| Sedang diperiksa | DOCTOR/IN_SERVICE. |
| Selesai dokter | DOCTOR/DONE dengan encounter signed/valid amend (bukan otomatis selesai tagihan atau kunjungan). |
| Terlewat | SKIPPED pada tahap dokter; terlewat pada triase tetap terungkap sebagai proses awal/terlewat triase. |
| Perlu rekonsiliasi | Ketidaksesuaian stage/owner/waktu/SEP/status/RME, metadata sesi legacy yang tidak dapat diverifikasi. Tidak dipanggil. |

Kategori harus tidak tumpang tindih, jumlahnya konsisten terhadap total scope; registrasi yang dibatalkan tidak dicampur. Anomali akses tidak mengungkap identitas pasien di luar cakupan; bila server tidak dapat menjamin snapshot, tampilkan gagal muat, bukan nol. Next patient hanya kandidat pertama dalam ready list; urutan server readyAt asc, queueNumber asc, id asc, tanpa pengutamaan tipe penjamin/diagnosis buatan UI. Tidak menambahkan algoritme triase klinis; kebijakan jalur prioritas khusus di luar tahap ini.

### 3.3 Aksi dan handoff

| State | Aksi utama | Efek |
|---|---|---|
| PLANNED | Mulai sesi praktik | OPEN setelah validasi; tidak memanggil atau membuat encounter. |
| OPEN, ready > 0 tanpa active call/exam | Panggil pasien berikutnya | Server memilih kandidat tepat urutan dan mengubah WAITING→CALLED secara atomik. |
| CALLED | Mulai pemeriksaan | Konfirmasi kehadiran, revalidasi, CALLED→IN_SERVICE; respons memberikan registrationId dan patientId yang sesuai (encounterId jika sudah ada). |
| IN_SERVICE | Lanjutkan pemeriksaan | Buka ClinicalEmrPanel existing pada registrasi yang tepat via guard. Jika belum ada encounter, gunakan alur pencatatan existing. |
| CALLED, tidak hadir | Tandai terlewat (konfirmasi) | CALLED→SKIPPED; audit. Requeue via SKIPPED→WAITING, readyAt baru. Panggil ulang membutuhkan event eksplisit; jangan pakai toggle status palsu. |
| PAUSED | Lanjutkan sesi | OPEN melalui transaksi, pertahankan openedAt asli. |
| CLOSED | Ringkasan | Read-only. Tidak menutup registrasi atau mengaktifkan WHO. |
| Error / ambigu | Muat ulang / rekonsiliasi | Kontrol mutation disable hingga data valid, pertahankan draft existing. |

Jangan mengizinkan skip pasien IN_SERVICE sebagai pintasan untuk mengakhiri praktik; mekanisme existing yang mungkin mengizinkannya perlu aturan lintas alur sebelum enforcement baru. Handoff EMR hanya dengan target yang dikonfirmasi server; tidak memasukkan nama/diagnosis/patientId ke URL publik. Saat target tidak lagi tersedia, fail closed. Logout/refresh tidak mengubah lifecycle. Refresh dari server setelah mutation/sign, polling ringan bila tab aktif dan tanpa mengganggu draft. Jangan replay mutasi tanpa kunci atau hasil yang tervalidasi.

## 4. Kontrak API kandidat dan integritas (nama route ilustratif)

| Kandidat | Tujuan |
|---|---|
| GET /reg/doctor-workspace (sessionId opsional; tanggal hari ini di server) | Snapshot sesi sendiri, allowedActions, ringkasan count, kandidat next dan active visit, serverTime/clinicDate, konflik terkontrol. DTO minimal tanpa SOAP, alergi atau diagnosis yang tidak diperlukan. |
| POST /reg/clinic-sessions/:id/{open,pause,resume,close} | Command khusus dokter pemilik; transaksi, validasi lifecycle, concurrency guard, audit. |
| POST /reg/clinic-sessions/:id/call-next | Server memilih kandidat dan memanggil atomik; menerima expected candidate/version atau menolak snapshot basi dan meminta refresh. |
| Existing PATCH /reg/queues/:id/status | Reuse/ekstrak domain transisi untuk mulai pemeriksaan, skip/requeue. Periksa sesi dan ownership baru pada target yang berada dalam scope enforcement. |
| Recall | Desain command dan call event/dedup setelah review kontrak display. Tidak reset queue atau timestamps demi suara. |

Scope dibentuk dari actor token, bukan practitionerId/unitId dari UI. Revalidasi actor aktif DOCTOR, grant runtime aktif tanpa bypass OFF di endpoint baru, penugasan poli, practitionerId, owner encounter, sesi dan tanggal. API scoped read tidak membocorkan sesi orang lain. Actor/staf mapping transitional dan fixture harus diverifikasi; bila belum konsisten, hentikan rollout, jangan melemahkan validasi.

Gunakan transaksi, lock existing `lockClinicVisit`, advisory lock existing dan row lock sesuai kebutuhan. Perlu desain urutan lock konsisten untuk **semua writer** yang menyentuh visit, queue, sesi dan reservasi (termasuk pendaftaran/triase/sign/cancel); jangan membuat call-next memegang lock sesi sambil menunggu visit jika writer lain memegang visit sambil menunggu sesi. Audit urutan lock sebelum implementasi, lakukan re-read setelah lock, tangani deadlock/conflict tanpa duplicate call. Proteksi lintas sesi/aktor pada open dan call. Idempotency command per actor/sesi/action/request; replay tidak mengirim ulang suara atau memanggil pasien berikutnya. Audit singkat status lama/baru, actor, sesi, queue/registration ID yang perlu, tanpa PHI atau token. 401/403/404 sesuai policy, 409 state/stale, no-op deterministik untuk replay sah; 5xx tidak dianggap sukses.

Enforcement baru tidak boleh hanya berada pada route baru sehingga route existing dapat bypass. Rencanakan cutover kompatibel: rollout default nonaktif untuk dashboard/session enforcement; staged legacy tetap bekerja seperti sebelumnya sampai data dan gate siap. Jangan otomatis mengubah mode ABAC global atau menutup layanan lama. Bedakan mode legacy dan lifecycle-enabled secara eksplisit; pada workflow enabled null/unmapped ditolak. Uji batas flag/legacy, bukan menjadikan flag sebagai izin bypass. Tetapkan strategi migrasi dan rollout sebelum mengaktifkan enforcement.

## 5. Tahapan implementasi yang disarankan

### DASH-CLN.03B — Backend session dan queue contract

1. Verifikasi branch/HEAD lokal, diff/index, 20 migration checksums dari checkpoint, konfigurasi nonproduksi, target DB isolasi. Jika baseline maju, re-review delta; jangan reset perubahan pengguna.
2. Petakan seluruh writer dan lock ordering; verifikasi fixture sesi, practitioner, SDM, unit scope, status/owner/SEP. Putuskan strategi nullable legacy dan jadwal; jangan backfill massal.
3. Implementasikan minimal doctor-scoped snapshot, lifecycle serta call-next atomik dengan domain helper yang direuse, revalidasi legacy/enforcement. Jika PAUSED disetujui, migration enum additive baru (jangan edit migrasi lama), audit dan gate kompatibilitas.
4. Uji kontrak lokal: auth/unit/ownership, nol/gagal/ambigu, count, idempotency, race, admission/sign/close. Jangan memperluas module scope atau push/merge tanpa otorisasi.
5. Handoff DTO dan error contract ke 03C setelah targeted backend checks lulus.

### DASH-CLN.03C — Integrasi UI operasional

- Tambahkan overview DOCTOR dalam shell resmi, bukan dashboard terpisah dengan data hardcoded; reuse FDS, data query, API client, draft guard dan ClinicalEmrPanel.
- Jumlah siap paling menonjol, jadwal/poli/status sesi, berikutnya, indikator progres, antrean dan pemeriksaan aktif. Aksi dinamis, status/error/empty/skeleton yang berbeda, pesan konflik dalam bahasa Indonesia.
- Navigasi context-safe dari aksi server ke RME; pertahankan specialty workspace existing dan WHO preview disabled. Hindari tab/layout baru yang memfragmentasi EMR.
- Audio/recall hanya setelah kontrak diverifikasi. Uji keyboard/fokus, kontras, 1366×768, 1920×1080 dan layar kecil. Dashboard role lainnya tidak berubah.

### DASH-CLN.04–05 — Integrated UAT dan checkpoint (usulan)

| Kelompok | Gate minimal |
|---|---|
| Session | Login tidak membuka sesi; no session, multi sesi, open/reopen terlarang, pause/resume, close blocked, close sukses, refresh/multi-tab, batas WIB. |
| Queue | Admisi Umum/BPJS, triase dengan TTV, ready count tepat, unadmitted/SEP invalid tidak siap, FIFO dan tie-break, skip/requeue, cancelled, empty/error. |
| Concurrency | Dua tab call-next, dua sesi open, call vs close/pause, admission vs close, sign vs next, revoke grant vs mutation, replay/stale snapshot. Satu panggilan/aktif, no duplicate ticket, no lost update. |
| Scope | Dokter lintas poli, dokter dalam poli sama, dokter nonaktif/revoked, salah owner/ID, ADMIN/NURSE/REG tidak memperoleh akses dokter, flag legacy dan fail-closed baru. |
| Clinical | Exact registration/patient/encounter binding, draft guard, sign/version/idempotency, UI readback, Obgyn singleton/twin, Anak antropometri, resep dan routing kasir/farmasi; WHO preview tetap disabled. |
| Visual | Human review dengan data sintetis; dashboard tidak mengganggu pemeriksaan dan dapat dipahami dokter. |

UAT hanya dedicated DB sintetis. Jangan mengulang oracle WHO yang sudah lulus tanpa perubahan relevan. Simpan bukti sanitasi, migration integrity, hasil aktual dan keterbatasan. Checkpoint commit/push hanya setelah persetujuan, di branch integrated yang sama; human clinical UAT tetap menjadi gate terpisah sebelum aktivasi klinis.

## 6. Keputusan yang dimintakan sebelum 03B

| Keputusan | Rekomendasi |
|---|---|
| K1 — Jedakan praktik | Tambah PAUSED pada enum existing dengan migrasi additive khusus; atau tunda jeda jika tidak menyetujui migrasi. |
| K2 — Satu sesi dan pemeriksaan aktif | Satu OPEN/PAUSED per dokter, tanpa auto-claim atau auto-close; konflik harus diselesaikan. |
| K3 — Akhiri praktik | Blok selama pasien belum terselesaikan, terlewat/proses awal atau booking tersisa; alih layanan lewat petugas berwenang. |
| K4 — Legacy dan akses | Lifecycle baru default nonaktif sampai data/otorisasi terbukti; null dan scope ambigu fail closed pada mode baru. Tidak mengubah ABAC global. |
| K5 — Waktu praktik | Izinkan mulai lebih awal/terlambat pada hari sesi yang valid, jam dijadikan informasi; tidak auto-close, tidak menjangkau sesi lintas hari tanpa rekonsiliasi. |

K1–K5 adalah rekomendasi operasional, bukan keputusan yang sudah disetujui. Recall audio dan alih layanan lengkap belum tervalidasi kontraknya; jangan mengklaim fitur tersebut siap.

## 7. Sumber kode (pinned commit)

- [Prisma schema](https://github.com/FarisMed/sim-klinik-fkrtl/blob/d5d0c77e2e0ec1cb9fd8fa4c37163582dd3f7c72/apps/api/prisma/schema.prisma)
- [REG controller](https://github.com/FarisMed/sim-klinik-fkrtl/blob/d5d0c77e2e0ec1cb9fd8fa4c37163582dd3f7c72/apps/api/src/modules/reg/reg.controller.ts), [REG service](https://github.com/FarisMed/sim-klinik-fkrtl/blob/d5d0c77e2e0ec1cb9fd8fa4c37163582dd3f7c72/apps/api/src/modules/reg/reg.service.ts#L685-L835), [queue flow](https://github.com/FarisMed/sim-klinik-fkrtl/blob/d5d0c77e2e0ec1cb9fd8fa4c37163582dd3f7c72/apps/api/src/modules/reg/queue-flow.ts)
- [Unit access](https://github.com/FarisMed/sim-klinik-fkrtl/blob/d5d0c77e2e0ec1cb9fd8fa4c37163582dd3f7c72/apps/api/src/modules/core/unit-access.service.ts), [clinical visit scope](https://github.com/FarisMed/sim-klinik-fkrtl/blob/d5d0c77e2e0ec1cb9fd8fa4c37163582dd3f7c72/apps/api/src/clinic-care-scope.ts), [visit lock](https://github.com/FarisMed/sim-klinik-fkrtl/blob/d5d0c77e2e0ec1cb9fd8fa4c37163582dd3f7c72/apps/api/src/clinic-visit-lock.ts), [clinic date](https://github.com/FarisMed/sim-klinik-fkrtl/blob/d5d0c77e2e0ec1cb9fd8fa4c37163582dd3f7c72/apps/api/src/clinic-date.ts)
- [CLN sign encounter](https://github.com/FarisMed/sim-klinik-fkrtl/blob/d5d0c77e2e0ec1cb9fd8fa4c37163582dd3f7c72/apps/api/src/modules/cln/cln.service.ts#L772-L865)
- [Dashboard](https://github.com/FarisMed/sim-klinik-fkrtl/blob/d5d0c77e2e0ec1cb9fd8fa4c37163582dd3f7c72/apps/web/src/app/dashboard/page.tsx), [ClinicalEmrPanel](https://github.com/FarisMed/sim-klinik-fkrtl/blob/d5d0c77e2e0ec1cb9fd8fa4c37163582dd3f7c72/apps/web/src/components/clinical-emr-panel.tsx), [REG API client](https://github.com/FarisMed/sim-klinik-fkrtl/blob/d5d0c77e2e0ec1cb9fd8fa4c37163582dd3f7c72/apps/web/src/lib/reg-api.ts), [FDS](https://github.com/FarisMed/sim-klinik-fkrtl/blob/d5d0c77e2e0ec1cb9fd8fa4c37163582dd3f7c72/docs/design/farismed-design-system.md)
- Dokumen DASH-CLN.01 Review dan Spesifikasi Prototype, 23 Desember 2026.

**Gate 03A:** Pemetaan sumber selesai. Keputusan operasional masih terbuka; tidak ada aplikasi/migrasi yang diubah dan belum ada hasil runtime UAT. Simpan dokumen ini pada `docs/design/` di repo lokal sebagai handoff untuk Codex setelah review pemilik proyek.
