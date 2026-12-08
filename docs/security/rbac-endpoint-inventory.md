# rbac-endpoint-inventory.md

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

9 controller, 78 handler, 79 deklarasi dekorator dan 84 path kandidat. 82 path ditetapkan secara statis dari dekorator tunggal atau array. Dua path rujukan berada pada satu handler dengan metadata bertumpuk. Pada evaluasi dekorator TypeScript terluar ditulis terakhir jika dekorator Nest menulis kunci metadata yang sama. Route efektif dan status alternatif masih memerlukan observasi runtime. Tidak ada callback inbound yang terdeklarasi di controller ini. Prefix berasal dari `apps/api/src/configure-http.ts`.

| ID | Metode | Path kandidat | Sumber | Handler → service | DTO | Autentikasi | Role AS-IS |
|---|---|---|---|---|---|---|---|
| EP-BI-01 | GET | /api/v1/bi/executive-summary | apps/api/src/modules/bi/bi.controller.ts:24 | summary → getSummary | BiQueryDto | JWT | ADMIN, MANAGEMENT |
| EP-BI-01 | GET | /api/v1/bi/dashboard/summary | apps/api/src/modules/bi/bi.controller.ts:24 | summary → getSummary | BiQueryDto | JWT | ADMIN, MANAGEMENT |
| EP-BI-02 | GET | /api/v1/bi/visits/by-polyclinic | apps/api/src/modules/bi/bi.controller.ts:30 | visitsByPolyclinic → getVisitsByPolyclinic | BiQueryDto | JWT | ADMIN, MANAGEMENT |
| EP-BI-03 | GET | /api/v1/bi/diagnoses/top | apps/api/src/modules/bi/bi.controller.ts:36 | topDiagnoses → getTopDiagnoses | BiQueryDto | JWT | ADMIN, MANAGEMENT |
| EP-BI-04 | GET | /api/v1/bi/revenue/breakdown | apps/api/src/modules/bi/bi.controller.ts:42 | revenue → getRevenueBreakdown | BiQueryDto | JWT | ADMIN, MANAGEMENT |
| EP-BI-04 | GET | /api/v1/bi/revenue | apps/api/src/modules/bi/bi.controller.ts:42 | revenue → getRevenueBreakdown | BiQueryDto | JWT | ADMIN, MANAGEMENT |
| EP-BI-05 | GET | /api/v1/bi/patients/analytics | apps/api/src/modules/bi/bi.controller.ts:48 | patientsAnalytics → getPatientAnalytics | BiQueryDto | JWT | ADMIN, MANAGEMENT |
| EP-BI-06 | GET | /api/v1/bi/performance | apps/api/src/modules/bi/bi.controller.ts:54 | performance → getPerformance | BiQueryDto | JWT | ADMIN, MANAGEMENT |
| EP-BI-07 | GET | /api/v1/bi/export/csv | apps/api/src/modules/bi/bi.controller.ts:60 | exportCsv → exportCsv | ExportBiQueryDto | JWT | ADMIN, MANAGEMENT |
| EP-BI-08 | POST | /api/v1/bi/refresh | apps/api/src/modules/bi/bi.controller.ts:67 | refresh → refresh | — | JWT | ADMIN, MANAGEMENT |
| EP-BIL-01 | GET | /api/v1/bil/invoices | apps/api/src/modules/bil/bil.controller.ts:28 | listInvoices → listInvoices | InvoiceQueryDto | JWT | ADMIN, CASHIER, MANAGEMENT |
| EP-BIL-02 | GET | /api/v1/bil/invoices/:id | apps/api/src/modules/bil/bil.controller.ts:34 | getInvoice → getInvoice | — | JWT | ADMIN, CASHIER, MANAGEMENT |
| EP-BIL-03 | POST | /api/v1/bil/invoices/generate | apps/api/src/modules/bil/bil.controller.ts:40 | generateInvoice → generateInvoice | GenerateInvoiceDto | JWT | ADMIN, CASHIER |
| EP-BIL-04 | POST | /api/v1/bil/invoices/:id/issue | apps/api/src/modules/bil/bil.controller.ts:51 | issueInvoice → issueInvoice | — | JWT | ADMIN, CASHIER |
| EP-BIL-05 | POST | /api/v1/bil/invoices/:id/payments | apps/api/src/modules/bil/bil.controller.ts:58 | recordPayment → recordPayment | CreatePaymentDto | JWT | ADMIN, CASHIER |
| EP-BIL-06 | POST | /api/v1/bil/invoices/:id/void | apps/api/src/modules/bil/bil.controller.ts:70 | voidInvoice → voidInvoice | VoidInvoiceDto | JWT | ADMIN, CASHIER |
| EP-BIL-07 | GET | /api/v1/bil/summary/daily | apps/api/src/modules/bil/bil.controller.ts:82 | dailySummary → dailySummary | — | JWT | ADMIN, CASHIER, MANAGEMENT |
| EP-CLN-01 | GET | /api/v1/cln/encounters | apps/api/src/modules/cln/cln.controller.ts:25 | listEncounters → listEncounters | — | JWT | ADMIN, DOCTOR, NURSE |
| EP-CLN-02 | GET | /api/v1/cln/encounters/by-registration/:registrationId | apps/api/src/modules/cln/cln.controller.ts:34 | getByRegistration → getByRegistrationId | — | JWT | ADMIN, DOCTOR, NURSE |
| EP-CLN-03 | GET | /api/v1/cln/patients/:patientId/history | apps/api/src/modules/cln/cln.controller.ts:40 | getPatientHistory → getPatientClinicalHistory | — | JWT | ADMIN, DOCTOR, NURSE |
| EP-CLN-04 | POST | /api/v1/cln/encounters | apps/api/src/modules/cln/cln.controller.ts:46 | upsertEncounter → upsertEncounter | UpsertEncounterDto | JWT | ADMIN, DOCTOR, NURSE |
| EP-CLN-05 | POST | /api/v1/cln/encounters/:id/sign | apps/api/src/modules/cln/cln.controller.ts:57 | signEncounter → signEncounter | — | JWT | DOCTOR |
| EP-CLN-06 | POST | /api/v1/cln/encounters/:id/addendums | apps/api/src/modules/cln/cln.controller.ts:68 | createAddendum → createAddendum | CreateAddendumDto | JWT | DOCTOR |
| EP-CORE-01 | GET | /api/v1/core/health | apps/api/src/modules/core/core.controller.ts:42 | health → getHealth | — | Publik | — |
| EP-CORE-02 | POST | /api/v1/core/auth/login | apps/api/src/modules/core/core.controller.ts:47 | login → login, end | LoginDto | Publik | — |
| EP-CORE-03 | POST | /api/v1/core/auth/refresh | apps/api/src/modules/core/core.controller.ts:71 | refresh → refresh | — | Cookie | — |
| EP-CORE-04 | POST | /api/v1/core/auth/logout | apps/api/src/modules/core/core.controller.ts:80 | logout → end | — | Cookie | — |
| EP-CORE-05 | GET | /api/v1/core/auth/me | apps/api/src/modules/core/core.controller.ts:88 | me → getCurrentUser | — | JWT | semua role |
| EP-CORE-06 | GET | /api/v1/core/units | apps/api/src/modules/core/core.controller.ts:97 | units → listClinicUnits | — | JWT | semua role |
| EP-CORE-07 | POST | /api/v1/core/units | apps/api/src/modules/core/core.controller.ts:103 | createUnit → createClinicUnit | CreateClinicUnitDto | JWT | ADMIN |
| EP-CORE-08 | GET | /api/v1/core/audit-logs | apps/api/src/modules/core/core.controller.ts:117 | auditLogs → listAuditLogs | — | JWT | ADMIN, MANAGEMENT |
| EP-INT-BPJS-01 | GET | /api/v1/int-bpjs/participants | apps/api/src/modules/int-bpjs/int-bpjs.controller.ts:34 | participants → lookupPesertaByKartu, lookupPesertaByNik | ParticipantLookupQueryDto | JWT | ADMIN, REGISTRATION |
| EP-INT-BPJS-02 | GET | /api/v1/int-bpjs/vclaim/peserta/nokartu | apps/api/src/modules/int-bpjs/int-bpjs.controller.ts:46 | pesertaByKartu → lookupPesertaByKartu | PesertaByKartuQueryDto | JWT | ADMIN, REGISTRATION |
| EP-INT-BPJS-03 | GET | /api/v1/int-bpjs/vclaim/peserta/nik | apps/api/src/modules/int-bpjs/int-bpjs.controller.ts:52 | pesertaByNik → lookupPesertaByNik | PesertaByNikQueryDto | JWT | ADMIN, REGISTRATION |
| EP-INT-BPJS-04 | GET | /api/v1/int-bpjs/referrals (belum terverifikasi) | apps/api/src/modules/int-bpjs/int-bpjs.controller.ts:58 | rujukan → lookupRujukan | RujukanQueryDto | JWT | ADMIN, REGISTRATION |
| EP-INT-BPJS-04 | GET | /api/v1/int-bpjs/vclaim/rujukan (belum terverifikasi) | apps/api/src/modules/int-bpjs/int-bpjs.controller.ts:58 | rujukan → lookupRujukan | RujukanQueryDto | JWT | ADMIN, REGISTRATION |
| EP-INT-BPJS-05 | GET | /api/v1/int-bpjs/vclaim/sep | apps/api/src/modules/int-bpjs/int-bpjs.controller.ts:65 | listSeps → listSeps | — | JWT | ADMIN, REGISTRATION |
| EP-INT-BPJS-06 | POST | /api/v1/int-bpjs/seps | apps/api/src/modules/int-bpjs/int-bpjs.controller.ts:71 | createSep → createSep | CreateSepDto | JWT | ADMIN, REGISTRATION |
| EP-INT-BPJS-06 | POST | /api/v1/int-bpjs/vclaim/sep | apps/api/src/modules/int-bpjs/int-bpjs.controller.ts:71 | createSep → createSep | CreateSepDto | JWT | ADMIN, REGISTRATION |
| EP-INT-BPJS-07 | DELETE | /api/v1/int-bpjs/seps/:sepId | apps/api/src/modules/int-bpjs/int-bpjs.controller.ts:78 | deleteSepBySpec → deleteSep | DeleteSepDto | JWT | ADMIN, REGISTRATION |
| EP-INT-BPJS-08 | DELETE | /api/v1/int-bpjs/vclaim/sep/:id | apps/api/src/modules/int-bpjs/int-bpjs.controller.ts:90 | deleteSep → deleteSep | DeleteSepDto | JWT | ADMIN, REGISTRATION |
| EP-INT-BPJS-09 | GET | /api/v1/int-bpjs/antrean/tasks | apps/api/src/modules/int-bpjs/int-bpjs.controller.ts:97 | listAntreanTasks → listAntreanTasks | — | JWT | ADMIN, REGISTRATION, DOCTOR, NURSE, PHARMACY |
| EP-INT-BPJS-10 | POST | /api/v1/int-bpjs/antrean/task | apps/api/src/modules/int-bpjs/int-bpjs.controller.ts:103 | updateAntreanTask → updateAntreanTask | UpdateAntreanTaskDto | JWT | ADMIN, REGISTRATION, DOCTOR, NURSE, PHARMACY |
| EP-INT-BPJS-11 | GET | /api/v1/int-bpjs/icare | apps/api/src/modules/int-bpjs/int-bpjs.controller.ts:110 | icare → validateIcare | IcareValidateDto | JWT | ADMIN, DOCTOR |
| EP-INT-BPJS-12 | POST | /api/v1/int-bpjs/icare/validate | apps/api/src/modules/int-bpjs/int-bpjs.controller.ts:117 | validateIcare → validateIcare | IcareValidateDto | JWT | ADMIN, DOCTOR |
| EP-INT-BPJS-13 | GET | /api/v1/int-bpjs/outbox | apps/api/src/modules/int-bpjs/int-bpjs.controller.ts:124 | listOutbox → listOutbox | — | JWT | ADMIN, REGISTRATION |
| EP-INT-BPJS-14 | POST | /api/v1/int-bpjs/outbox/:id/retry | apps/api/src/modules/int-bpjs/int-bpjs.controller.ts:130 | retryOutbox → retryOutbox | — | JWT | ADMIN |
| EP-INT-BPJS-15 | GET | /api/v1/int-bpjs/logs | apps/api/src/modules/int-bpjs/int-bpjs.controller.ts:137 | listLogs → listLogs | — | JWT | ADMIN |
| EP-INT-SS-01 | GET | /api/v1/int-ss/syncs | apps/api/src/modules/int-ss/int-ss.controller.ts:26 | listSyncs → listSyncs | — | JWT | ADMIN, MANAGEMENT, DOCTOR, PHARMACY |
| EP-INT-SS-02 | POST | /api/v1/int-ss/patient/resolve-ihs | apps/api/src/modules/int-ss/int-ss.controller.ts:32 | resolveIhs → resolveIhs | ResolveIhsDto | JWT | ADMIN, REGISTRATION, DOCTOR |
| EP-INT-SS-03 | POST | /api/v1/int-ss/patients/:patientId/sync | apps/api/src/modules/int-ss/int-ss.controller.ts:39 | syncPatient → syncPatient | — | JWT | ADMIN, REGISTRATION, DOCTOR |
| EP-INT-SS-04 | POST | /api/v1/int-ss/encounter/sync | apps/api/src/modules/int-ss/int-ss.controller.ts:50 | syncEncounter → syncEncounter | SyncEncounterDto | JWT | ADMIN, DOCTOR |
| EP-INT-SS-05 | POST | /api/v1/int-ss/encounters/:encounterId/enqueue | apps/api/src/modules/int-ss/int-ss.controller.ts:57 | enqueueEncounter → syncEncounter | — | JWT | ADMIN, DOCTOR |
| EP-INT-SS-06 | POST | /api/v1/int-ss/medication/sync | apps/api/src/modules/int-ss/int-ss.controller.ts:68 | syncMedication → syncMedication | SyncMedicationDto | JWT | ADMIN, DOCTOR, PHARMACY |
| EP-INT-SS-07 | GET | /api/v1/int-ss/mappings | apps/api/src/modules/int-ss/int-ss.controller.ts:75 | listMappings → listMappings | — | JWT | ADMIN, MANAGEMENT, DOCTOR |
| EP-INT-SS-08 | GET | /api/v1/int-ss/outbox | apps/api/src/modules/int-ss/int-ss.controller.ts:81 | listOutbox → listOutbox | — | JWT | ADMIN, MANAGEMENT |
| EP-INT-SS-09 | POST | /api/v1/int-ss/outbox/:id/retry | apps/api/src/modules/int-ss/int-ss.controller.ts:87 | retryOutbox → retryOutbox | — | JWT | ADMIN |
| EP-PAT-01 | POST | /api/v1/pat/patients | apps/api/src/modules/pat/pat.controller.ts:26 | create → createPatient | CreatePatientDto | JWT | ADMIN, REGISTRATION |
| EP-PAT-02 | GET | /api/v1/pat/patients | apps/api/src/modules/pat/pat.controller.ts:39 | search → searchPatients | — | JWT | ADMIN, REGISTRATION, DOCTOR, NURSE, PHARMACY, CASHIER |
| EP-PAT-03 | GET | /api/v1/pat/patients/:id | apps/api/src/modules/pat/pat.controller.ts:46 | detail → getPatientById | — | JWT | ADMIN, REGISTRATION, DOCTOR, NURSE, PHARMACY, CASHIER |
| EP-PAT-04 | PATCH | /api/v1/pat/patients/:id | apps/api/src/modules/pat/pat.controller.ts:53 | update → updatePatient | UpdatePatientDto | JWT | ADMIN, REGISTRATION |
| EP-PHA-01 | GET | /api/v1/pha/medicines | apps/api/src/modules/pha/pha.controller.ts:32 | listMedicines → listMedicines | — | JWT | ADMIN, DOCTOR, NURSE, PHARMACY, CASHIER |
| EP-PHA-01 | GET | /api/v1/pha/items | apps/api/src/modules/pha/pha.controller.ts:32 | listMedicines → listMedicines | — | JWT | ADMIN, DOCTOR, NURSE, PHARMACY, CASHIER |
| EP-PHA-02 | POST | /api/v1/pha/medicines | apps/api/src/modules/pha/pha.controller.ts:38 | createMedicine → createMedicine | CreateMedicineDto | JWT | ADMIN, PHARMACY |
| EP-PHA-02 | POST | /api/v1/pha/items | apps/api/src/modules/pha/pha.controller.ts:38 | createMedicine → createMedicine | CreateMedicineDto | JWT | ADMIN, PHARMACY |
| EP-PHA-03 | PATCH | /api/v1/pha/items/:id | apps/api/src/modules/pha/pha.controller.ts:45 | updateMedicine → updateMedicine | UpdateMedicineDto | JWT | ADMIN, PHARMACY |
| EP-PHA-04 | POST | /api/v1/pha/medicines/:id/receive-stock | apps/api/src/modules/pha/pha.controller.ts:57 | receiveStock → receiveStock | ReceiveStockDto | JWT | ADMIN, PHARMACY |
| EP-PHA-05 | POST | /api/v1/pha/batches/stock-in | apps/api/src/modules/pha/pha.controller.ts:69 | stockIn → receiveStock | StockInDto | JWT | ADMIN, PHARMACY |
| EP-PHA-06 | POST | /api/v1/pha/batches/adjust | apps/api/src/modules/pha/pha.controller.ts:77 | adjustStock → adjustStock | AdjustStockDto | JWT | ADMIN, PHARMACY |
| EP-PHA-07 | GET | /api/v1/pha/prescriptions | apps/api/src/modules/pha/pha.controller.ts:88 | listPrescriptions → listPrescriptions | — | JWT | ADMIN, DOCTOR, NURSE, PHARMACY, CASHIER |
| EP-PHA-08 | GET | /api/v1/pha/prescriptions/:id | apps/api/src/modules/pha/pha.controller.ts:94 | getPrescription → getPrescription | — | JWT | ADMIN, DOCTOR, NURSE, PHARMACY, CASHIER |
| EP-PHA-09 | POST | /api/v1/pha/prescriptions | apps/api/src/modules/pha/pha.controller.ts:100 | createPrescription → createPrescription | CreatePrescriptionDto | JWT | ADMIN, DOCTOR |
| EP-PHA-10 | POST | /api/v1/pha/prescriptions/:id/verify | apps/api/src/modules/pha/pha.controller.ts:107 | verifyPrescription → verifyPrescription | — | JWT | ADMIN, PHARMACY |
| EP-PHA-11 | POST | /api/v1/pha/prescriptions/:id/dispense | apps/api/src/modules/pha/pha.controller.ts:118 | dispensePrescription → dispensePrescription | — | JWT | ADMIN, PHARMACY |
| EP-PHA-12 | POST | /api/v1/pha/prescriptions/:id/cancel | apps/api/src/modules/pha/pha.controller.ts:129 | cancelPrescription → cancelPrescription | CancelPrescriptionDto | JWT | ADMIN, DOCTOR, PHARMACY |
| EP-PHA-13 | GET | /api/v1/pha/stock-movements | apps/api/src/modules/pha/pha.controller.ts:141 | listStockMovements → listStockMovements | — | JWT | ADMIN, DOCTOR, NURSE, PHARMACY, CASHIER |
| EP-REG-01 | POST | /api/v1/reg/appointments | apps/api/src/modules/reg/reg.controller.ts:28 | createAppointment → createAppointment | CreateAppointmentDto | JWT | ADMIN, REGISTRATION |
| EP-REG-02 | GET | /api/v1/reg/appointments | apps/api/src/modules/reg/reg.controller.ts:39 | listAppointments → listAppointments | — | JWT | ADMIN, REGISTRATION, DOCTOR, NURSE |
| EP-REG-03 | POST | /api/v1/reg/appointments/:id/check-in | apps/api/src/modules/reg/reg.controller.ts:48 | checkInAppointment → checkInAppointment | — | JWT | ADMIN, REGISTRATION |
| EP-REG-04 | POST | /api/v1/reg/registrations | apps/api/src/modules/reg/reg.controller.ts:59 | createRegistration → createRegistration | CreateRegistrationDto | JWT | ADMIN, REGISTRATION |
| EP-REG-05 | GET | /api/v1/reg/registrations | apps/api/src/modules/reg/reg.controller.ts:70 | listRegistrations → listRegistrations | — | JWT | ADMIN, REGISTRATION, DOCTOR, NURSE, PHARMACY, CASHIER |
| EP-REG-06 | PATCH | /api/v1/reg/registrations/:id/cancel | apps/api/src/modules/reg/reg.controller.ts:79 | cancelRegistration → cancelRegistration | CancelRegistrationDto | JWT | ADMIN, REGISTRATION |
| EP-REG-07 | GET | /api/v1/reg/queues | apps/api/src/modules/reg/reg.controller.ts:91 | listQueues → listQueues | — | JWT | ADMIN, REGISTRATION, DOCTOR, NURSE |
| EP-REG-08 | PATCH | /api/v1/reg/queues/:id/status | apps/api/src/modules/reg/reg.controller.ts:100 | updateQueueStatus → updateQueueStatus | UpdateQueueStatusDto | JWT | ADMIN, REGISTRATION, DOCTOR, NURSE |

## Verifikasi metadata NestJS · Phase 2B.0.6

Probe memuat 9 file controller dari baseline dengan TypeScript lokal (`experimentalDecorators`, `emitDecoratorMetadata`), lalu membaca `PATH_METADATA` dan `METHOD_METADATA` dari paket `@nestjs/common` pada class/prototype. Probe tidak membuat aplikasi atau listener, tidak menginstansiasi service dan tidak membuat koneksi database. Prefix `/api/v1` berasal dari `apps/api/src/configure-http.ts`. Hasil mengonfirmasi 78 handler dan 83 pasangan method/path pada metadata runtime; route HTTP end-to-end belum diuji.

| Kandidat | Hasil |
|---|---|
| GET /api/v1/int-bpjs/referrals | Terdaftar pada metadata handler rujukan di int-bpjs.controller.ts:58–61. |
| GET /api/v1/int-bpjs/vclaim/rujukan | Tidak ada pada metadata setelah aplikasi kedua dekorator. Terluar menimpa metadata yang ditulis oleh deklarasi di bawahnya. |
| POST /api/v1/int-bpjs/seps dan /api/v1/int-bpjs/vclaim/sep | Keduanya ada dalam array metadata handler createSep. |
| Pasangan alias BI dan PHA | Array path dipertahankan pada summary, revenue, listMedicines dan createMedicine. |

Catatan historis pada tabel di atas mempertahankan 84 kandidat yang dibaca dari 79 deklarasi. Gunakan hasil probe ini untuk denominator endpoint efektif.

### Registrasi HTTP pada adapter terisolasi

Probe kedua memakai NestJS `@nestjs/common` dan `@nestjs/core` 11.2.12, membuat module sementara dengan `IntBpjsController` asli dan objek mock kosong untuk IntBpjsService, PrismaService serta JwtService. Setelah `setGlobalPrefix('api/v1')` dan `app.init()`, pembacaan Express `router.stack` menghasilkan 16 registrasi method/path BPJS. `GET /api/v1/int-bpjs/referrals` ada; `GET /api/v1/int-bpjs/vclaim/rujukan` tidak ada. Kedua alias POST SEP ada. Probe exit 0, ditutup dengan `app.close()`, tanpa listener, request HTTP, handler domain, database atau jaringan eksternal. Bukti ini mengonfirmasi registrasi path, tidak menguji kontrol akses.
