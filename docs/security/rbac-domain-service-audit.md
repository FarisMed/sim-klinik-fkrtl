# rbac-domain-service-audit.md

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

| Domain | Bukti dan kontrol saat ini | Kesenjangan |
|---|---|---|
| CORE | JwtAuthGuard memeriksa user, expiry, session binding dan role DB. CoreService menangani login throttle. | RolesGuard mengizinkan metadata kosong; sesi belum memiliki versi otorisasi. |
| PAT | pat.service.ts:22 masking presentasi, :115 create transaction, :163 search, :211 detail. | Proyeksi belum menjadi whitelist spesifik workflow; pemilihan objek harus dibatasi care context. |
| REG | reg.service.ts:84 appointment BOOKED, :191 registration/queue transaction, :233 check-in, :421 coupling queue. | Bind practitioner/appointment/unit; override duplikasi dan completion perlu izin tersendiri. |
| CLN | cln.service.ts:130 membatasi field dokter untuk nurse, :190 predicate owner/state untuk jalur tertentu, :350 sign transaction, :411 addendum. | Read lintas care team dan race transisi masih terbuka; validasi actor/assignment dalam transaksi. |
| PHA | pha.service.ts:95/102 row locks; :342 lock batch; :521 FEFO; :551 status dispense. | Query dan mutasi memerlukan lokasi serta izin klinis owner untuk cancel. |
| BIL | bil.service.ts:132 lock registration, :158 reconcile invoice lock, :330 lock payment, :334 key, :397 void lock. | Scope invoice/payment dan pemisahan hibah. Preserve rollback, saldo dan idempotency. |
| BPJS | int-bpjs.service.ts:36 mode, :57 redaction, :319 antrean transaction, :460 requeue lokal. | Granularity, referensi unit dan registrasi. Raw payload perlu allowlist dan penyimpanan terbatas. |
| SATUSEHAT | int-ss.service.ts:137 outbox transaction dan :242 receipt berisi Bundle; :362 retry lokal. | Bundle tidak boleh keluar ke browser; mapping dan outbox harus terikat objek. Mock bukan bukti kesiapan produksi. |
| BI | bi.service.ts:35/44 filter periode/unit, :116 grup diagnosis, :233 CSV dengan prefix apostrof untuk karakter formula yang dikenal dan quoting standar. | Suppression, differencing, validasi mitigasi pada parser tujuan dan grant export. |

## Audit

`core/audit.service.ts:20` menyimpan actorId nullable, modul/aksi, entityType/entityId, metadata JSON, IP dan user agent. Waktu pencatatan memakai default model `CoreAuditLog` (schema:93). Controller autentikasi memasok IP request dengan trust proxy dari konfigurasi. `core.controller.ts:117` membatasi audit read ke ADMIN/MANAGEMENT. Service farmasi, finansial dan integrasi memiliki writer langsung pada Prisma sehingga inventaris writer tidak cukup dari referensi AuditService saja. Billing dan pharmacy mencatat sejumlah mutasi dalam transaksi. Jika writer dipanggil setelah commit, kegagalan pencatatan perlu dikaji sebagai error setelah efek persisten. Contoh metadata sensitif yang terlihat adalah alasan bebas pembatalan resep, referensi registrasi BPJS dan identifier entitas audit. Audit read perlu proyeksi serta scope investigasi. Tidak ditemukan route edit/delete audit pada sembilan controller. Retensi, kontrol DBA, append-only enforcement, eksposur tiap call site dan kegagalan per operasi belum diverifikasi.

## Input ke storage

`core.service.ts:272–286` membatasi audit read ke 1–200 hasil, mengurutkan timestamp menurun, dan menyertakan ID, username serta nama aktor. Query memakai include tanpa allowlist audit row, sehingga metadata, IP dan user agent yang tersimpan ikut terambil. Client type yang lebih sempit tidak mengubah respons JSON.

`reg.service.ts:195–208` menerima forceDuplicateSameDay untuk melewati pemeriksaan duplikasi pada pasien/poli/hari di dalam transaksi advisori. `:224–233` memvalidasi appointment BOOKED terhadap pasien dan poli sebelum perubahan; match praktisi dan grant override perlu ditambahkan sebagai prasyarat desain.

Registration dan appointment memakai DTO practitionerId pada write; foreign key tidak menguji role atau kecocokan unit. Queue status menulis status yang diminta setelah aturan transisi. Encounter membedakan role pada subset field dan memakai patient/registration dari relasi. Payment memakai nominal yang dikirim dengan domain checks dan nilai decimal di transaksi, serta kunci idempotency. BPJS SEP dan sync menerima referensi objek dari DTO/param; validasi bentuk terpisah dari kontrol relasi. Perlu trace lengkap terhadap semua field optional, nested, error dan hasil Prisma untuk menerima G04.

## Writer dan transaksi · Phase 2B.0.6

| Jalur | Bukti | Batas commit |
|---|---|---|
| CORE login/throttle dan unit | core.service.ts:65,80,103,255; audit.service.ts:21 | Writer Prisma di luar transaksi mutasi domain; penolakan login dan sukses mempunyai outcome berbeda. |
| Patient create/search/detail/update | pat.service.ts:146,194,213,267 | Writer terpisah dari transaksi create. Audit akses bertaut actor dan entity, payload perlu allowlist. |
| Appointment, registration, cancel, queue | reg.service.ts:109,272,348,446 | Writer berjalan setelah commit mutasi yang tercatat. |
| Clinical upsert, sign, addendum | cln.service.ts:305,379,431 | Writer setelah commit; butuh audit atomik atau durable audit event. |
| Pharmacy | pha.service.ts:80,221,230,265,321,359,414,468,489,554 | Writer memakai tx yang memegang perubahan domain; metadata alasan bebas perlu redaksi. |
| Billing | bil.service.ts:54,185,293,317,377,409 | Writer dalam tx; propagate rollback jika audit gagal. |
| BPJS | int-bpjs.service.ts:99,223,289,371,478 | Retry mencatat dalam tx. Writer AuditService terpisah untuk lookup, SEP dan task, sehingga error audit dapat muncul setelah efek domain. |
| SATUSEHAT | int-ss.service.ts:17,104,142,233,292,364 | Enqueue/retry dan audit tertentu dalam transaksi yang sama. |
| BI | bi.service.ts:271 | Refresh mencatat mode query-on-read; belum ada bukti event worker terjadwal. |

Pencarian writer pada source API menemukan lima lokasi `coreAuditLog.create`: AuditService, PHA, BIL, BPJS dan SS. Tidak ditemukan writer `coreAuditLog.update/delete` atau dekorator scheduler yang dicari pada source API. Ini membatasi kesimpulan pada aplikasi yang diperiksa, termasuk kegagalan ekspor yang terjadi setelah data dibaca dan perilaku operator database yang belum diuji.

## WS-01 · Indeks operasi dan batas bukti

Nomor baris pada kolom kontrol menunjuk file pada baris yang sama. Tabel memisahkan bukti storage, titik keputusan, aktor, transaksi, audit/outbox, failure dan return. Hasil berasal dari pembacaan blob service utuh serta indeks AST. Kemunculan `where`, `if` atau `updateMany` belum membuktikan bahwa predicate otorisasi tertentu ditegakkan. Helper lintas-method harus dibaca dalam jalur pemanggil.

| Service dan interval | Method / entry point | DTO dan penggunaan langsung | Operasi storage | Aktor | Keputusan / query | Transaksi / race | Audit / efek | Error | Return |
|---|---|---|---|---|---|---|---|---|---|
| apps/api/src/modules/cln/cln.service.ts:46–50 | constructor | — | — | — | — | — | — | — | — |
| apps/api/src/modules/cln/cln.service.ts:51–67 | generateEncounterNumber | — | tx.clnEncounter.findUnique:59 | — | 54,60,61,63 | — | — | — | 63 |
| apps/api/src/modules/cln/cln.service.ts:68–91 | listEncounters / EP-CLN-01 | — | this.prisma.clnEncounter.findMany:84 | — | 69,70,72,74,79,88 | — | — | 75 | 84 |
| apps/api/src/modules/cln/cln.service.ts:92–102 | getByRegistrationId / EP-CLN-02 | — | this.prisma.clnEncounter.findUnique:93 | — | 94,95,97 | — | — | 98 | 100 |
| apps/api/src/modules/cln/cln.service.ts:103–118 | getPatientClinicalHistory / EP-CLN-03 | — | this.prisma.patPatient.findUnique:104, this.prisma.clnEncounter.findMany:109 | — | 104,105,110,115 | — | — | 106 | 109 |
| apps/api/src/modules/cln/cln.service.ts:119–322 | upsertEncounter / EP-CLN-04 | UpsertEncounterDto (subjective,objective,assessment,plan,clinicalInstruction,followUpPlan,diagnoses,procedures,obstetricAssessment,registrationId,vitalSign) | this.prisma.regRegistration.findUnique:134, tx.clnEncounter.create:175, tx.clnEncounter.updateMany:189, tx.clnObstetricAssessment.upsert:210, tx.clnVitalSign.create:233, tx.clnDiagnosis.deleteMany:253, tx.clnDiagnosis.createMany:255, tx.clnProcedure.deleteMany:268, tx.clnProcedure.createMany:270, tx.regRegistration.update:284, tx.regQueue.update:290 | 119,149,160,183,184,194,246,286,306 | 130,135,136,139,142,149,153,173,180,190,197,202,209,211,218,232,252,253,254,267,268,269,283,285,286,289,291,293,300,301 | 170,189 | 305 | 131,140,143,150,154,198 | 299,320 |
| apps/api/src/modules/cln/cln.service.ts:323–395 | signEncounter / EP-CLN-05 | — | this.prisma.clnEncounter.findUnique:328, tx.regRegistration.update:351, tx.regQueue.update:357, tx.clnEncounter.update:366 | 323,339,353,370,372,373,380 | 324,329,330,332,336,339,342,345,352,353,356,358,360,367,369,375 | 350 | 379 | 325,337,340,343,346 | 366,393 |
| apps/api/src/modules/cln/cln.service.ts:396–447 | createAddendum / EP-CLN-06 | CreateAddendumDto (reason,addendumNote) | this.prisma.clnEncounter.findUnique:397, tx.clnAddendum.create:412, tx.clnEncounter.update:421 | 396,404,417,422,425,432 | 398,401,404,407,422,424,427 | 411 | 431 | 402,405,408 | 421,444 |
| apps/api/src/modules/core/auth-session.service.ts:19–23 | constructor | — | — | — | — | — | — | — | — |
| apps/api/src/modules/core/auth-session.service.ts:24–27 | hash | — | createHash('sha256').update:25 | — | — | — | — | — | 25 |
| apps/api/src/modules/core/auth-session.service.ts:28–46 | credentials | — | — | — | — | — | — | — | 29 |
| apps/api/src/modules/core/auth-session.service.ts:47–57 | start | — | this.prisma.coreAuthSession.deleteMany:51, this.prisma.coreAuthSession.create:52 | — | 51 | — | — | — | 55 |
| apps/api/src/modules/core/auth-session.service.ts:58–77 | refresh / EP-CORE-03 | — | this.prisma.coreAuthSession.findUnique:62, this.prisma.coreAuthSession.updateMany:70 | — | 59,63,64,66,71,74 | 70 | — | 59,67,74 | 75 |
| apps/api/src/modules/core/auth-session.service.ts:78–82 | end / EP-CORE-02, EP-CORE-04 | — | this.prisma.coreAuthSession.deleteMany:79 | — | 79 | — | — | — | — |
| apps/api/src/modules/core/core.service.ts:26–32 | constructor | — | — | — | — | — | — | — | — |
| apps/api/src/modules/core/core.service.ts:33–41 | getHealth / EP-CORE-01 | — | — | — | 36 | — | — | — | 35 |
| apps/api/src/modules/core/core.service.ts:42–116 | login / EP-CORE-02 | — | this.prisma.coreUser.findFirst:56, this.prisma.coreLoginThrottle.deleteMany:94, this.prisma.coreUser.update:98 | 81,104 | 57,60,63,73,78,90,95,99 | — | 65,80,103 | 74,91 | 114 |
| apps/api/src/modules/core/core.service.ts:117–122 | loginThrottleKey | — | createHmac('sha256', secret).update:120 | — | 119 | — | — | 119 | 120 |
| apps/api/src/modules/core/core.service.ts:123–132 | cleanupExpiredLoginThrottleBuckets | — | this.prisma.coreLoginThrottle.deleteMany:128 | — | 125,129 | — | — | — | 125 |
| apps/api/src/modules/core/core.service.ts:133–149 | rejectIfLoginThrottled | — | this.prisma.coreLoginThrottle.findMany:137 | — | 138,139,141 | — | — | — | 141 |
| apps/api/src/modules/core/core.service.ts:150–190 | recordFailedLogin | — | this.prisma.coreLoginThrottle.findMany:180 | — | 181,182,184 | — | — | — | 184,185 |
| apps/api/src/modules/core/core.service.ts:191–199 | throwLoginRateLimit | — | — | — | — | — | — | 193 | — |
| apps/api/src/modules/core/core.service.ts:200–227 | getCurrentUser / EP-CORE-05 | — | this.prisma.coreUser.findUnique:201 | — | 202,203,212,221 | — | — | 222 | 225 |
| apps/api/src/modules/core/core.service.ts:228–234 | listClinicUnits / EP-CORE-06 | — | this.prisma.coreClinicUnit.findMany:229 | — | 230 | — | — | — | 229 |
| apps/api/src/modules/core/core.service.ts:235–271 | createClinicUnit / EP-CORE-07 | CreateClinicUnitDto (code,name,unitType,bpjsCode,isActive) | this.prisma.coreClinicUnit.findUnique:237, this.prisma.coreClinicUnit.create:245 | 235,256 | 238,241 | — | 255 | 242 | 269 |
| apps/api/src/modules/core/core.service.ts:272–289 | listAuditLogs / EP-CORE-08 | — | this.prisma.coreAuditLog.findMany:274 | — | 277,279 | — | — | — | 274 |
| apps/api/src/modules/pat/pat.service.ts:12–16 | constructor | — | — | — | — | — | — | — | — |
| apps/api/src/modules/pat/pat.service.ts:17–21 | maskIdentityNumber | — | — | — | 18 | — | — | — | 18,19 |
| apps/api/src/modules/pat/pat.service.ts:22–32 | presentPatient | — | — | — | 23 | — | — | — | 23,24 |
| apps/api/src/modules/pat/pat.service.ts:33–38 | findPatientById | — | this.prisma.patPatient.findUnique:34 | — | 34,35 | — | — | 35 | 36 |
| apps/api/src/modules/pat/pat.service.ts:39–55 | generateNextMrn | — | tx.patPatient.findUnique:45 | — | 46,47,49 | — | — | — | 50 |
| apps/api/src/modules/pat/pat.service.ts:56–101 | assertIdentitiesAvailable | — | tx.patPatientIdentity.findUnique:62, tx.patPatientIdentity.findUnique:86 | — | 61,63,69,70,74,84,87,94 | — | — | 75,84,95 | — |
| apps/api/src/modules/pat/pat.service.ts:102–162 | createPatient / EP-PAT-01 | CreatePatientDto (identities,birthDate,fullName,gender,phone,email,addressLine,city,bloodType,rhesus,allergiesNote,isDummy) | tx.patPatient.create:119 | 102,134,135,147 | 111,140 | 115,116 | 146 | 112 | 119,160 |
| apps/api/src/modules/pat/pat.service.ts:163–210 | searchPatients / EP-PAT-02 | — | this.prisma.patPatient.findMany:166 | 163,195 | 171,191 | — | 194 | — | 208 |
| apps/api/src/modules/pat/pat.service.ts:211–227 | getPatientById / EP-PAT-03 | — | — | 211,214 | — | — | 213 | — | 225 |
| apps/api/src/modules/pat/pat.service.ts:228–284 | updatePatient / EP-PAT-04 | UpdatePatientDto (isActive,deactivatedReason,fullName,gender,phone,email,addressLine,city,bloodType,rhesus,allergiesNote) | this.prisma.patPatient.update:235 | 228,262,268 | 231,236,264 | — | 267 | 232 | 281 |
| apps/api/src/modules/reg/reg.service.ts:18–22 | constructor | — | — | — | — | — | — | — | — |
| apps/api/src/modules/reg/reg.service.ts:23–33 | normalizeDateOnly | — | — | — | 25 | — | — | 26 | 31 |
| apps/api/src/modules/reg/reg.service.ts:34–38 | buildQueuePrefix | — | — | — | — | — | — | — | 36 |
| apps/api/src/modules/reg/reg.service.ts:39–54 | generateRegistrationNumber | — | tx.regRegistration.findUnique:46 | — | 41,47,48,50 | — | — | — | 50 |
| apps/api/src/modules/reg/reg.service.ts:55–70 | generateAppointmentCode | — | tx.regAppointment.findUnique:62 | — | 57,63,64,66 | — | — | — | 66 |
| apps/api/src/modules/reg/reg.service.ts:71–125 | createAppointment / EP-REG-01 | CreateAppointmentDto (patientId,polyclinicId,scheduledDate,practitionerId,scheduledTime,payerType,bookingSource,notes) | this.prisma.patPatient.findUnique:72, this.prisma.coreClinicUnit.findUnique:77, tx.regAppointment.create:87 | 71,99,100,110 | 72,73,77,78,97,102,103,104 | 84,85 | 109 | 74,79 | 87,123 |
| apps/api/src/modules/reg/reg.service.ts:126–146 | listAppointments / EP-REG-02 | — | this.prisma.regAppointment.findMany:135 | — | 127,128,131,139,140,141,142 | — | — | — | 135 |
| apps/api/src/modules/reg/reg.service.ts:147–175 | checkInAppointment / EP-REG-03 | — | this.prisma.regAppointment.findUnique:148 | 147,171 | 149,150,153,156 | — | — | 154,157 | 160 |
| apps/api/src/modules/reg/reg.service.ts:176–290 | createRegistration / EP-REG-04 | CreateRegistrationDto (patientId,polyclinicId,registrationDate,forceDuplicateSameDay,appointmentId,practitionerId,visitType,payerType,chiefComplaint) | this.prisma.patPatient.findUnique:177, this.prisma.coreClinicUnit.findUnique:182, tx.regRegistration.findFirst:196, tx.regQueue.aggregate:213, tx.regAppointment.updateMany:225, tx.regRegistration.create:238 | 176,233,252,253,273 | 177,178,182,183,195,197,201,204,214,224,226,228,233,235,250,260,264,265,266 | 191,193,225 | 272 | 179,184,205,235 | 238,288 |
| apps/api/src/modules/reg/reg.service.ts:291–311 | listRegistrations / EP-REG-05 | — | this.prisma.regRegistration.findMany:300 | — | 292,293,296,304,305,306 | — | — | — | 300 |
| apps/api/src/modules/reg/reg.service.ts:312–363 | cancelRegistration / EP-REG-06 | CancelRegistrationDto (cancelReason) | this.prisma.regRegistration.findUnique:313, tx.regQueue.update:327, tx.regRegistration.update:333 | 312,338,349 | 314,315,318,321,326,328,329,334,336,340,341,342 | 325 | 348 | 319,322 | 333,361 |
| apps/api/src/modules/reg/reg.service.ts:364–391 | listQueues / EP-REG-07 | — | this.prisma.regQueue.findMany:373 | — | 366,369,376,377,379,384,385 | — | — | — | 373 |
| apps/api/src/modules/reg/reg.service.ts:392–463 | updateQueueStatus / EP-REG-08 | UpdateQueueStatusDto (status) | this.prisma.regQueue.findUnique:393, tx.regRegistration.update:423, tx.regQueue.update:429 | 392,425,447 | 394,395,398,401,407,411,413,416,422,424,425,430,432,433,435,438,439 | 421 | 446 | 399,402 | 429,460 |
| apps/api/src/modules/bi/bi.service.ts:12–13 | constructor | — | — | — | — | — | — | — | — |
| apps/api/src/modules/bi/bi.service.ts:14–22 | parseDay | — | — | — | 15,17 | — | — | 15,18 | 20 |
| apps/api/src/modules/bi/bi.service.ts:23–34 | period | BiQueryDto (fromDate,startDate,toDate,endDate) | — | — | 30,31 | — | — | 30,31 | 32 |
| apps/api/src/modules/bi/bi.service.ts:35–43 | registrationWhere | BiQueryDto (polyclinicId,payerType) | — | — | 38 | — | — | — | 36 |
| apps/api/src/modules/bi/bi.service.ts:44–54 | paymentWhere | BiQueryDto (payerType,polyclinicId) | — | — | 48 | — | — | — | 45 |
| apps/api/src/modules/bi/bi.service.ts:55–58 | amount | — | — | — | — | — | — | — | 56 |
| apps/api/src/modules/bi/bi.service.ts:59–93 | getSummary / EP-BI-01 | BiQueryDto () | this.prisma.regRegistration.findMany:65, this.prisma.bilInvoice.aggregate:71, this.prisma.bilPayment.aggregate:72 | — | 62,65,66,67,68,69,70,71,72,73,74 | — | — | — | 76 |
| apps/api/src/modules/bi/bi.service.ts:94–115 | getVisitsByPolyclinic / EP-BI-02 | BiQueryDto () | this.prisma.regRegistration.findMany:96 | — | 97,98,109 | — | — | — | 113 |
| apps/api/src/modules/bi/bi.service.ts:116–140 | getTopDiagnoses / EP-BI-03 | BiQueryDto (limit) | this.prisma.clnDiagnosis.groupBy:123, this.prisma.clnDiagnosis.groupBy:127 | — | 119,128 | — | — | — | 133 |
| apps/api/src/modules/bi/bi.service.ts:141–162 | getRevenueBreakdown / EP-BI-04 | BiQueryDto () | this.prisma.bilInvoiceItem.groupBy:145, this.prisma.bilPayment.groupBy:150 | — | 147,152 | — | — | — | 156 |
| apps/api/src/modules/bi/bi.service.ts:163–190 | getPatientAnalytics / EP-BI-05 | BiQueryDto () | this.prisma.patPatient.findMany:165 | — | 166,167,178 | — | — | — | 182 |
| apps/api/src/modules/bi/bi.service.ts:191–232 | getPerformance / EP-BI-06 | BiQueryDto () | this.prisma.phaMedicine.findMany:197, this.prisma.intOutboxEvent.groupBy:202, this.prisma.bpjsBridgeLog.groupBy:203 | — | 198,199,210,226 | — | 195,202,226 | — | 210,211,221 |
| apps/api/src/modules/bi/bi.service.ts:233–238 | csvCell | — | — | — | 235 | — | — | — | 236 |
| apps/api/src/modules/bi/bi.service.ts:239–246 | toCsv | — | — | — | 240 | — | — | — | 240,242 |
| apps/api/src/modules/bi/bi.service.ts:247–269 | exportCsv / EP-BI-07 | ExportBiQueryDto (dataset) | — | — | — | — | — | 266 | 252,255,257,260 |
| apps/api/src/modules/bi/bi.service.ts:270–286 | refresh / EP-BI-08 | — | — | 270,272 | 280 | — | 271 | — | 279 |
| apps/api/src/modules/bil/bil.service.ts:43–44 | constructor | — | — | — | — | — | — | — | — |
| apps/api/src/modules/bil/bil.service.ts:45–66 | audit | — | tx.coreAuditLog.create:54 | 47,56 | — | — | 54 | — | — |
| apps/api/src/modules/bil/bil.service.ts:67–76 | parseDate | — | — | — | 68,69,71 | — | — | 69,72 | 68,74 |
| apps/api/src/modules/bil/bil.service.ts:77–87 | nextInvoiceNumber | — | tx.bilInvoice.findUnique:82 | — | 79,82,83 | 78 | — | — | 83 |
| apps/api/src/modules/bil/bil.service.ts:88–98 | nextReceiptNumber | — | tx.bilPayment.findUnique:93 | — | 90,93,94 | 89 | — | — | 94 |
| apps/api/src/modules/bil/bil.service.ts:99–124 | listInvoices / EP-BIL-01 | InvoiceQueryDto (status,payerType,date,q) | this.prisma.bilInvoice.findMany:117 | — | 100,101,102,103,108,109,121 | — | — | 109 | 117 |
| apps/api/src/modules/bil/bil.service.ts:125–130 | getInvoice / EP-BIL-02 | — | this.prisma.bilInvoice.findUnique:126 | — | 126,127 | — | — | 127 | 128 |
| apps/api/src/modules/bil/bil.service.ts:131–134 | lockRegistration | — | — | — | — | 132 | — | — | — |
| apps/api/src/modules/bil/bil.service.ts:135–155 | dispensedMedicationRows | — | tx.phaPrescriptionItem.findMany:136 | — | 137,140,142 | — | — | — | 144 |
| apps/api/src/modules/bil/bil.service.ts:156–194 | syncDispensedMedication | — | tx.bilInvoice.update:173 | 156,180,185 | 160,162,171,174,183 | 158 | 185 | — | 160,171,192 |
| apps/api/src/modules/bil/bil.service.ts:195–215 | reconcileDispensing | — | tx.bilInvoice.findFirst:203 | 198,201,213 | 197,201,204,206,208,210 | — | — | — | 201,208,210 |
| apps/api/src/modules/bil/bil.service.ts:216–220 | issuedStatus | — | — | — | 217 | — | — | — | 217,218 |
| apps/api/src/modules/bil/bil.service.ts:221–255 | generateInvoice / EP-BIL-03 | GenerateInvoiceDto (registrationId,registrationFee,discountAmount,notes) | tx.regRegistration.findUnique:227 | 221,224,251 | 225,228,229,231,232,236 | 222 | — | 231,232 | 222,225,250 |
| apps/api/src/modules/bil/bil.service.ts:256–304 | createInvoice | — | tx.bilInvoice.create:272 | 261,287,288,293 | 267,284,291 | — | 293 | 267 | 302 |
| apps/api/src/modules/bil/bil.service.ts:305–321 | issueInvoice / EP-BIL-04 | — | tx.bilInvoice.findUnique:308, tx.bilInvoice.update:314 | 305,314,317 | 308,309,310,311,313,314,318 | 306,307 | 317 | 309,310 | 306,318 |
| apps/api/src/modules/bil/bil.service.ts:322–387 | recordPayment / EP-BIL-05 | CreatePaymentDto (amount,notes,referenceNumber,paymentMethod,idempotencyKey) | tx.bilInvoice.findUnique:331, tx.bilPayment.findUnique:333, tx.bilPayment.create:360, tx.bilInvoice.update:373 | 322,370,375,377 | 326,331,332,334,336,337,345,348,349,352,353,374,384 | 329,330,334,365 | 377 | 327,332,343,348,349,352,353 | 329,345,384 |
| apps/api/src/modules/bil/bil.service.ts:388–416 | voidInvoice / EP-BIL-06 | — | tx.bilInvoice.findUnique:394, tx.bilInvoice.findUnique:398, tx.bilInvoice.update:404 | 388,406,409 | 390,394,395,398,399,400,401,405,406,407 | 393,397 | 409 | 391,395,399,400,402 | 393,413 |
| apps/api/src/modules/bil/bil.service.ts:417–446 | dailySummary / EP-BIL-07 | — | this.prisma.bilInvoice.findMany:421, this.prisma.bilPayment.findMany:425 | — | 422,423,426,427 | — | — | — | 437 |
| apps/api/src/modules/int-bpjs/int-bpjs.service.ts:30–35 | constructor | — | — | — | — | — | — | — | — |
| apps/api/src/modules/int-bpjs/int-bpjs.service.ts:36–41 | getBridgeMode | — | — | — | 38 | — | — | 39 | 38 |
| apps/api/src/modules/int-bpjs/int-bpjs.service.ts:42–49 | assertMockMode | — | — | — | 43 | — | — | 44 | — |
| apps/api/src/modules/int-bpjs/int-bpjs.service.ts:50–54 | maskIdentifier | — | — | — | — | — | — | — | 52 |
| apps/api/src/modules/int-bpjs/int-bpjs.service.ts:55–68 | redact | — | — | — | 56,57,58,63 | — | — | — | 56,57,59,64,66 |
| apps/api/src/modules/int-bpjs/int-bpjs.service.ts:69–97 | logBridge | — | this.prisma.bpjsBridgeLog.create:81 | 79,93 | — | — | — | — | — |
| apps/api/src/modules/int-bpjs/int-bpjs.service.ts:98–108 | auditRead | — | — | 98,100 | — | — | 99 | — | — |
| apps/api/src/modules/int-bpjs/int-bpjs.service.ts:109–126 | lookupPesertaByKartu / EP-INT-BPJS-01, EP-INT-BPJS-02 | — | — | 109,121,123 | — | — | — | — | 124 |
| apps/api/src/modules/int-bpjs/int-bpjs.service.ts:127–144 | lookupPesertaByNik / EP-INT-BPJS-01, EP-INT-BPJS-03 | — | — | 127,139,141 | — | — | — | — | 142 |
| apps/api/src/modules/int-bpjs/int-bpjs.service.ts:145–163 | lookupRujukan / EP-INT-BPJS-04 | — | — | 145,156,158 | — | — | — | — | 159 |
| apps/api/src/modules/int-bpjs/int-bpjs.service.ts:164–235 | createSep / EP-INT-BPJS-06 | CreateSepDto (registrationId,noKartu,nik,pesertaNama,hakKelas,jenisPelayanan,poliTujuan,ppkRujukan,noRujukan,tglRujukan,diagAwal,catatan) | this.prisma.regRegistration.findUnique:167, this.prisma.bpjsSepRecord.create:185 | 164,205,206,220,224 | 168,169,171,182,201 | — | 223 | 172 | 233 |
| apps/api/src/modules/int-bpjs/int-bpjs.service.ts:236–257 | listSeps / EP-INT-BPJS-05 | — | this.prisma.bpjsSepRecord.findMany:237 | — | 240,242,244,245,253 | — | — | — | 250 |
| apps/api/src/modules/int-bpjs/int-bpjs.service.ts:258–301 | deleteSep / EP-INT-BPJS-07, EP-INT-BPJS-08 | DeleteSepDto (deleteReason) | this.prisma.bpjsSepRecord.findUnique:261, this.prisma.bpjsSepRecord.update:267 | 258,272,286,290 | 261,262,265,268,270 | — | 289 | 263,265 | 299 |
| apps/api/src/modules/int-bpjs/int-bpjs.service.ts:302–386 | updateAntreanTask / EP-INT-BPJS-10 | UpdateAntreanTaskDto (registrationId,kodeBooking,timestampMs,taskId) | this.prisma.regRegistration.findUnique:305, tx.bpjsQueueTask.create:320, tx.intOutboxEvent.create:339 | 302,336,368,372 | 306,308,350 | 319 | 339,371 | 309 | 355,381 |
| apps/api/src/modules/int-bpjs/int-bpjs.service.ts:387–406 | listAntreanTasks / EP-INT-BPJS-09 | — | this.prisma.bpjsQueueTask.findMany:388 | — | 389,392,394,396 | — | — | — | 401 |
| apps/api/src/modules/int-bpjs/int-bpjs.service.ts:407–428 | validateIcare / EP-INT-BPJS-11, EP-INT-BPJS-12 | IcareValidateDto (noKartu) | — | 407,418,420 | 409,421 | — | — | 409,422 | 424 |
| apps/api/src/modules/int-bpjs/int-bpjs.service.ts:429–438 | listLogs / EP-INT-BPJS-15 | — | this.prisma.bpjsBridgeLog.findMany:430 | — | — | — | — | — | 431 |
| apps/api/src/modules/int-bpjs/int-bpjs.service.ts:439–459 | listOutbox / EP-INT-BPJS-13 | — | this.prisma.intOutboxEvent.findMany:440 | — | 441,444,450 | — | 439,440 | — | 440 |
| apps/api/src/modules/int-bpjs/int-bpjs.service.ts:460–500 | retryOutbox / EP-INT-BPJS-14 | — | tx.intOutboxEvent.findFirst:462, tx.intOutboxEvent.update:469, tx.coreAuditLog.create:478 | 460,480 | 463,465,466,470,472,491 | 461 | 460,462,465,469,478,482,483 | 465,467 | 461,489 |
| apps/api/src/modules/int-ss/int-ss.service.ts:14–15 | constructor | — | — | — | — | — | — | — | — |
| apps/api/src/modules/int-ss/int-ss.service.ts:16–21 | audit | — | tx.coreAuditLog.create:17 | 16,18 | — | — | 17 | — | — |
| apps/api/src/modules/int-ss/int-ss.service.ts:22–51 | enqueue | — | tx.intOutboxEvent.findFirst:28, tx.intOutboxEvent.create:38 | — | 29,33,37,45 | 27 | 28,38 | — | 37,38 |
| apps/api/src/modules/int-ss/int-ss.service.ts:52–73 | syncRecord | — | — | — | — | — | — | — | 62 |
| apps/api/src/modules/int-ss/int-ss.service.ts:74–77 | maskNik | — | — | — | — | — | — | — | 75 |
| apps/api/src/modules/int-ss/int-ss.service.ts:78–132 | resolveIhs / EP-INT-SS-02 | ResolveIhsDto (patientId,nik) | this.prisma.patPatient.findUnique:80, this.prisma.patPatient.findFirst:81, this.prisma.intSsMapping.findUnique:90 | 78,104 | 80,82,83,85,87,91 | 99 | 100,104 | 85,87 | 107,113 |
| apps/api/src/modules/int-ss/int-ss.service.ts:133–155 | syncPatient / EP-INT-SS-03 | — | this.prisma.patPatient.findUnique:134 | 133,142 | 134,135,143 | 137 | 138,142 | 135 | 145,147 |
| apps/api/src/modules/int-ss/int-ss.service.ts:156–244 | syncEncounter / EP-INT-SS-04, EP-INT-SS-05 | SyncEncounterDto (encounterId,ihsPatientId) | this.prisma.clnEncounter.findUnique:157 | 156,233 | 158,159,160,166,170,175,198,199,200,201,202,206,219,234 | 228 | 229,233,242 | 166,170 | 236,242 |
| apps/api/src/modules/int-ss/int-ss.service.ts:245–306 | syncMedication / EP-INT-SS-06 | — | this.prisma.phaPrescription.findUnique:246 | 245,292 | 247,248,249,250,253,254,257,266,277,293 | 287 | 257,288,292,303 | 253,254,257 | 295,297 |
| apps/api/src/modules/int-ss/int-ss.service.ts:307–315 | listMappings / EP-INT-SS-07 | — | this.prisma.intSsMapping.findMany:309 | — | 308,310 | — | — | 308 | 309 |
| apps/api/src/modules/int-ss/int-ss.service.ts:316–330 | listOutbox / EP-INT-SS-08 | — | this.prisma.intOutboxEvent.findMany:319 | — | 318,320,323,325 | — | 316,318,319 | 318 | 328 |
| apps/api/src/modules/int-ss/int-ss.service.ts:331–352 | listSyncs / EP-INT-SS-01 | — | this.prisma.intSsMapping.findMany:333, this.prisma.intOutboxEvent.findMany:334 | — | 335,336 | — | 334 | — | 350 |
| apps/api/src/modules/int-ss/int-ss.service.ts:353–378 | retryOutbox / EP-INT-SS-09 | — | tx.intOutboxEvent.findFirst:355, tx.intOutboxEvent.update:360 | 353,364 | 355,356,357,361,362,369 | 354 | 353,355,356,360,364 | 356,358 | 354,367 |
| apps/api/src/modules/pha/pha.service.ts:64–68 | constructor | — | — | — | — | — | — | — | — |
| apps/api/src/modules/pha/pha.service.ts:69–92 | audit | — | tx.coreAuditLog.create:80 | 72,82 | — | — | 80 | — | — |
| apps/api/src/modules/pha/pha.service.ts:93–99 | lockMedicine | — | — | — | 97 | 95 | — | 97 | — |
| apps/api/src/modules/pha/pha.service.ts:100–105 | lockPrescription | — | — | — | — | 102 | — | — | — |
| apps/api/src/modules/pha/pha.service.ts:106–123 | generatePrescriptionNumber | — | tx.phaPrescription.findUnique:115 | — | 110,116,117,119 | 108 | — | — | 119 |
| apps/api/src/modules/pha/pha.service.ts:124–164 | listMedicines / EP-PHA-01 | — | this.prisma.phaMedicine.findMany:127 | — | 126,128,139,141,142 | — | — | 126 | 159,161 |
| apps/api/src/modules/pha/pha.service.ts:165–247 | createMedicine / EP-PHA-02 | CreateMedicineDto (code,initialBatchNumber,initialExpiredDate,initialQty,purchasePrice,kfaCode,name,genericName,dosageForm,strength,unit,unitPrice,minStock,isFornas) | tx.phaMedicine.create:180, tx.phaStockBatch.create:198, tx.phaStockMovement.create:208 | 165,218,222,231 | 167,169,172,176,197,241 | 179 | 221,230 | 167,170,173,176,240,242,244 | 179,238 |
| apps/api/src/modules/pha/pha.service.ts:248–281 | updateMedicine / EP-PHA-03 | UpdateMedicineDto (code,kfaCode,name,genericName,dosageForm,strength,unit,unitPrice,minStock,isFornas,isActive) | tx.phaMedicine.update:264 | 248,266 | 250,251,252,253,254,255,256,257,258,259,260,261,264,272,275 | 263 | 265 | 261,271,273,276,278 | 263,269 |
| apps/api/src/modules/pha/pha.service.ts:282–329 | receiveStock / EP-PHA-04, EP-PHA-05 | ReceiveStockDto (expiredDate,batchNumber,quantity,purchasePrice,notes) | tx.phaStockBatch.findUnique:288, tx.phaStockBatch.update:296, tx.phaStockBatch.create:301, tx.phaStockBatch.aggregate:312, tx.phaStockMovement.create:314 | 282,318,322 | 284,289,292,293,297,312 | 286 | 321 | 284,294 | 325,327 |
| apps/api/src/modules/pha/pha.service.ts:330–367 | adjustStock / EP-PHA-06 | AdjustStockDto (movementType,quantityChange,batchId,reason) | tx.phaStockBatch.findFirst:336, tx.phaStockBatch.findUnique:345, tx.phaStockBatch.update:349, tx.phaStockBatch.aggregate:350, tx.phaStockMovement.create:352 | 330,356,360 | 331,336,337,338,344,345,346,348,349,350 | 334,342 | 359 | 332,337,339,344,346,348 | 334,364 |
| apps/api/src/modules/pha/pha.service.ts:368–421 | createPrescription / EP-PHA-09 | CreatePrescriptionDto (encounterId,items,notes) | this.prisma.clnEncounter.findUnique:369, this.prisma.phaMedicine.findMany:381, tx.phaPrescription.create:389 | 368,374,392,394,415 | 370,371,373,374,377,381,382,393,412 | 387 | 414 | 373,375,378,382 | 387,399,418 |
| apps/api/src/modules/pha/pha.service.ts:422–452 | listPrescriptions / EP-PHA-07 | — | this.prisma.phaPrescription.findMany:433 | — | 423,427,429,434,435,449 | — | — | 424,427 | 433 |
| apps/api/src/modules/pha/pha.service.ts:453–458 | getPrescription / EP-PHA-08 | — | this.prisma.phaPrescription.findUnique:454 | — | 454,455 | — | — | 455 | 456 |
| apps/api/src/modules/pha/pha.service.ts:459–475 | verifyPrescription / EP-PHA-10 | — | tx.phaPrescription.findUnique:462, tx.phaPrescription.update:465 | 459,466,469 | 462,463,464,466 | 460 | 468 | 463,464 | 460,472 |
| apps/api/src/modules/pha/pha.service.ts:476–496 | cancelPrescription / EP-PHA-12 | — | tx.phaPrescription.findUnique:483, tx.phaPrescription.update:486 | 476,487,490 | 478,483,484,485,487 | 481 | 489 | 479,484,485 | 481,493 |
| apps/api/src/modules/pha/pha.service.ts:497–567 | dispensePrescription / EP-PHA-11 | — | tx.phaPrescription.findUnique:501, tx.phaStockBatch.findMany:519, tx.phaStockBatch.updateMany:531, tx.phaStockBatch.aggregate:536, tx.phaStockMovement.create:537, tx.phaPrescriptionItem.update:548, tx.phaPrescription.update:550 | 497,542,551,555,562 | 502,503,505,506,507,510,512,513,520,524,529,532,535,536,547,548,551,552 | 499,531 | 554 | 505,507,508,510,513,525,535,547 | 563,565 |
| apps/api/src/modules/pha/pha.service.ts:568–594 | listStockMovements / EP-PHA-13 | — | this.prisma.phaStockMovement.findMany:579 | — | 570,571,572,576,577,578,580,588,589,590 | — | — | 570,576 | 579 |
| apps/api/src/modules/pha/pha.service.ts:595–600 | parseExpiry | — | — | — | 597 | — | — | 597 | 598 |
| apps/api/src/modules/pha/pha.service.ts:601–607 | assertUuid | — | — | — | 602 | — | — | 603 | — |
| apps/api/src/modules/core/audit.service.ts:18–19 | constructor | — | — | — | — | — | — | — | — |
| apps/api/src/modules/core/audit.service.ts:20–35 | record | — | this.prisma.coreAuditLog.create:21 | 23 | — | — | 21 | — | — |

## Review tertarget G03 · Phase 2B.0

[Matriks transaksi service](rbac-service-transaction-matrix.md) merekonsiliasi operasi, route, handler, role, input, helper dan storage. Matriks membedakan commit domain, audit, log bridge, outbox dan respons. Seluruh referensi CLN/REG/BPJS pada mandat cocok dengan baseline. Tambahan penting, `reg.service.ts:399–402` memeriksa keberadaan queue dan registrasi CANCELLED. `updateQueueStatus` menerima anggota enum dan memilih efek status, tanpa guard state asal queue. `core/audit.service.ts:20–34` memakai Prisma yang diinjeksi, dan `configure-http.ts:52` mengatur ValidationPipe global. Risiko berdasarkan urutan source, tanpa klaim insiden runtime.

TX-01/04 berlaku pada lookup dan write atas state mutable. Pertahankan CAS upsert encounter/check-in, lock prefix dan MRN, lock resep dan batch, FEFO, lock billing dan payment replay. TX-02/03/06/07 menyatukan perubahan domain dan efek yang diperlukan secara atomik. TX-05 mengikat key ke operasi, objek dan payload. TX-08/09 membedakan retry lokal dari dispatch eksternal dan outcome ambigu. TX-10 membatasi metadata. Login throttle, read audit dan pengiriman eksternal memakai profil tersendiri.

G03 **PARTIAL**. Ledger merekonsiliasi 136 blok, 11 di antaranya constructor. Sebelas record prioritas menghubungkan keputusan, boundary, failure dan tes. Penutupan record individual untuk 114 method lain, termasuk helper lintas service, read dengan efek dan exception pasca-commit, masih terbuka. Constructor hanya menyatakan wiring.
