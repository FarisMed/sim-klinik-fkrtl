# rbac-current-state-audit.md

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

Baseline HEAD dan remote FarisMed cocok, divergence 0/0, worktree bersih saat mulai. Semua bukti di sini statis. JWT memeriksa sesi dan role saat request. RolesGuard memakai metadata controller/handler. Global pipe memasang whitelist, forbidNonWhitelisted dan transform; primitive @Param/@Query perlu validator eksplisit.

| Komponen | Call family | Catatan akses |
|---|---|---|
| / dan /dashboard | EP-CORE-02 sampai 06 | Pemulihan cookie, token memori dan fallback login. |
| Dashboard overview | EP-PHA-01/07, EP-BIL-01, EP-INT-BPJS-05/09/15, EP-INT-SS-01, EP-BI-01/02/03/04 | Fetch otomatis dan manual tanpa filter role. Hasil sukses disimpan, beberapa hasil lama dipertahankan saat gagal. |
| PatientPanel | EP-PAT-01–04 | Role guard UI parsial, data demografis dan identitas sesuai API. |
| RegistrationQueuePanel, appointment-reminders | EP-REG-01–08, EP-PAT-02 | Jadwal, check-in, registrasi dan antrean berbagi konteks token. |
| ClinicalEmrPanel, obstetric-fields | EP-CLN-01–06, EP-REG-05, EP-PHA-01/09 | Data SOAP dan riwayat sensitif; reviewer perlu verifikasi aksi per izin dan tiap mode form. |
| PharmacyPanel | EP-PHA-01–13 | Akses aplikasi dapat memanggil kemampuannya; server menguasai penolakan. |
| BillingPanel | EP-BIL-01–07 | Invoice dan payment; granular action policy belum terpusat. |
| BpjsPanel | EP-INT-BPJS family | Data status dan logs; mapping persis per tombol masih perlu rekonsiliasi. |
| SatuSehatPanel | EP-INT-SS family | Status sync, resolve, enqueue; receipt perlu proyeksi eksplisit. |
| BiPanel | EP-BI family | Tabel agregat dan unduhan terpisah secara aksi. |
| /prototype, administrasi dan Copilot | Prototype fixture, EP-CORE-07/08 server, Copilot placeholder | Prototype perlu review terpisah atas isolasi fixture. Copilot dashboard hanya dialog lokal. |

Izin endpoint kanonik dirujuk lewat [matrix](rbac-endpoint-permission-matrix.md). Perilaku logout, refresh dan respons lama ada di [sesi](rbac-session-security.md).

## Panggilan client yang dideklarasikan

| Client | Handler terpetakan |
|---|---|
| core-api.ts:56–137 | Login, refresh, logout, me, units, audit logs (EP-CORE-02–06, EP-CORE-08). |
| pat-api.ts:47–75 | Search dan create (EP-PAT-02, EP-PAT-01). |
| reg-api.ts:69–164 | Create registration, queue list/status, appointment list/create (EP-REG-04, 07, 08, 02, 01). |
| cln-api.ts:136–201 | Encounter by-registration, upsert, sign, addendum (EP-CLN-02, 04, 05, 06). |
| pha-api.ts:62–114 | Medicines, prescriptions list/create, dispensing (EP-PHA-01, 07, 09, 11). |
| bil-api.ts:53–105 | Invoice list/generate dan payment (EP-BIL-01, 03, 05). |
| bpjs-api.ts:47–137 | Kartu, SEP list/create, antrean list/update, iCare validate, logs (EP-INT-BPJS-02, 05, 06, 09, 10, 12, 15). |
| ss-api.ts:35–92 | Sync list, IHS, encounter dan medication sync (EP-INT-SS-01, 02, 04, 06). |
| bi-api.ts:59–145 | GET summary, dimensi BI dan CSV (EP-BI-01–07; lihat route alias di inventaris). |

Client domain mengirim Bearer dan memproses respons secara lokal. Pembantu error beberapa client meneruskan message dari respons. Tidak ada penanganan 401/403, retry dan pembatalan yang terpusat pada client domain. Uji request yang tertunda lintas perubahan sesi dan tinjau fetch langsung dari komponen sebelum menutup G06/G07.

## Pemetaan deklarasi input

Ekstraksi berikut mencatat deklarasi properti dari sumber. Decorator bukan bukti bahwa field akhirnya dipakai atau dibatasi oleh Prisma. Inheritance, validator multi-line, primitive query dan trace field-per-write perlu penelaahan manual.

| DTO | Properti | Tipe | Dekorator | Bukti |
|---|---|---|---|---|
| BiQueryDto | fromDate | string | @IsOptional() @IsDateString() | apps/api/src/modules/bi/dto/bi-query.dto.ts:7 |
| BiQueryDto | toDate | string | @IsOptional() @IsDateString() | apps/api/src/modules/bi/dto/bi-query.dto.ts:11 |
| BiQueryDto | startDate | string | @IsOptional() @IsDateString() | apps/api/src/modules/bi/dto/bi-query.dto.ts:15 |
| BiQueryDto | endDate | string | @IsOptional() @IsDateString() | apps/api/src/modules/bi/dto/bi-query.dto.ts:19 |
| BiQueryDto | polyclinicId | string | @IsOptional() @IsUUID() | apps/api/src/modules/bi/dto/bi-query.dto.ts:23 |
| BiQueryDto | payerType | string | @IsOptional() @IsIn(['SELF_PAY', 'BPJS', 'INSURANCE']) | apps/api/src/modules/bi/dto/bi-query.dto.ts:27 |
| BiQueryDto | limit | number | @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) | apps/api/src/modules/bi/dto/bi-query.dto.ts:34 |
| ExportBiQueryDto | dataset | 'summary' &#124; 'polyclinic' &#124; 'top-diagnoses' &#124; 'revenue' | @IsIn(['summary', 'polyclinic', 'top-diagnoses', 'revenue']) | apps/api/src/modules/bi/dto/bi-query.dto.ts:39 |
| CreatePaymentDto | idempotencyKey | string | @IsUUID('4') | apps/api/src/modules/bil/dto/create-payment.dto.ts:16 |
| CreatePaymentDto | paymentMethod | (typeof PAYMENT_METHODS)[number] | @IsIn(PAYMENT_METHODS) | apps/api/src/modules/bil/dto/create-payment.dto.ts:19 |
| CreatePaymentDto | amount | number | @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0.01) | apps/api/src/modules/bil/dto/create-payment.dto.ts:24 |
| CreatePaymentDto | referenceNumber | string | @IsOptional() @IsString() @MaxLength(80) | apps/api/src/modules/bil/dto/create-payment.dto.ts:29 |
| CreatePaymentDto | notes | string | @IsOptional() @IsString() @MaxLength(500) | apps/api/src/modules/bil/dto/create-payment.dto.ts:34 |
| GenerateInvoiceDto | registrationId | string | @IsUUID() | apps/api/src/modules/bil/dto/generate-invoice.dto.ts:6 |
| GenerateInvoiceDto | registrationFee | number | @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) | apps/api/src/modules/bil/dto/generate-invoice.dto.ts:12 |
| GenerateInvoiceDto | discountAmount | number | @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) | apps/api/src/modules/bil/dto/generate-invoice.dto.ts:18 |
| GenerateInvoiceDto | notes | string | @IsOptional() @IsString() @MaxLength(1000) | apps/api/src/modules/bil/dto/generate-invoice.dto.ts:23 |
| InvoiceQueryDto | status | string | @IsOptional() @IsIn(['DRAFT', 'ISSUED', 'PARTIAL', 'PARTIALLY_PAID', 'PAID', 'VOID']) | apps/api/src/modules/bil/dto/invoice-query.dto.ts:6 |
| InvoiceQueryDto | payerType | string | @IsOptional() @IsIn(['SELF_PAY', 'BPJS', 'INSURANCE']) | apps/api/src/modules/bil/dto/invoice-query.dto.ts:10 |
| InvoiceQueryDto | date | string | @IsOptional() @IsDateString() | apps/api/src/modules/bil/dto/invoice-query.dto.ts:14 |
| InvoiceQueryDto | q | string | @IsOptional() @IsString() @MaxLength(100) | apps/api/src/modules/bil/dto/invoice-query.dto.ts:19 |
| VoidInvoiceDto | reason | string | @IsString() @MinLength(3) @MaxLength(300) | apps/api/src/modules/bil/dto/void-invoice.dto.ts:7 |
| CreateAddendumDto | reason | string | @IsString() @MinLength(3, { message: 'Alasan addendum minimal 3 karakter' }) @MaxLength(300) | apps/api/src/modules/cln/dto/create-addendum.dto.ts:7 |
| CreateAddendumDto | addendumNote | string | @IsString() @MinLength(3, { message: 'Catatan tambahan klinis minimal 3 karakter' }) @MaxLength(4000) | apps/api/src/modules/cln/dto/create-addendum.dto.ts:12 |
| VitalSignInputDto | systolicBp | number | @IsOptional() @IsInt() @Min(40) @Max(300) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:25 |
| VitalSignInputDto | diastolicBp | number | @IsOptional() @IsInt() @Min(20) @Max(200) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:31 |
| VitalSignInputDto | heartRate | number | @IsOptional() @IsInt() @Min(20) @Max(250) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:37 |
| VitalSignInputDto | respiratory | number | @IsOptional() @IsInt() @Min(5) @Max(80) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:43 |
| VitalSignInputDto | temperatureC | number | @IsOptional() @IsNumber() @Min(30) @Max(45) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:49 |
| VitalSignInputDto | spo2 | number | @IsOptional() @IsInt() @Min(40) @Max(100) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:55 |
| VitalSignInputDto | weightKg | number | @IsOptional() @IsNumber() @Min(0.5) @Max(400) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:61 |
| VitalSignInputDto | heightCm | number | @IsOptional() @IsNumber() @Min(20) @Max(260) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:67 |
| VitalSignInputDto | painScale | number | @IsOptional() @IsInt() @Min(0) @Max(10) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:73 |
| VitalSignInputDto | notes | string | @IsOptional() @IsString() @MaxLength(300) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:78 |
| DiagnosisInputDto | icd10Code | string | @IsString() @MinLength(2) @MaxLength(16) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:85 |
| DiagnosisInputDto | icd10Name | string | @IsString() @MinLength(2) @MaxLength(250) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:90 |
| DiagnosisInputDto | diagnosisType | 'PRIMARY' &#124; 'SECONDARY' &#124; 'COMPLICATION' | @IsOptional() @IsIn(['PRIMARY', 'SECONDARY', 'COMPLICATION']) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:94 |
| DiagnosisInputDto | clinicalNote | string | @IsOptional() @IsString() @MaxLength(300) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:99 |
| ProcedureInputDto | icd9cmCode | string | @IsOptional() @IsString() @MaxLength(16) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:106 |
| ProcedureInputDto | procedureName | string | @IsString() @MinLength(2) @MaxLength(250) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:111 |
| ProcedureInputDto | quantity | number | @IsOptional() @IsInt() @Min(1) @Max(100) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:117 |
| ProcedureInputDto | unitPrice | number | @IsOptional() @IsNumber() @Min(0) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:122 |
| ProcedureInputDto | clinicalNote | string | @IsOptional() @IsString() @MaxLength(300) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:127 |
| ObstetricAssessmentDto | hpht | string &#124; null | @IsOptional() @Matches(/^\d{4}-\d{2}-\d{2}$/) @IsDateString({ strict: true }) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:134 |
| ObstetricAssessmentDto | gravida | number &#124; null | @IsOptional() @IsInt() @Min(0) @Max(999) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:140 |
| ObstetricAssessmentDto | para | number &#124; null | @IsOptional() @IsInt() @Min(0) @Max(999) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:146 |
| ObstetricAssessmentDto | abortus | number &#124; null | @IsOptional() @IsInt() @Min(0) @Max(999) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:152 |
| ObstetricAssessmentDto | gestationalAgeWeeks | number &#124; null | @IsOptional() @IsInt() @Min(0) @Max(999) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:158 |
| ObstetricAssessmentDto | gestationalAgeDays | number &#124; null | @IsOptional() @IsInt() @Min(0) @Max(6) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:164 |
| ObstetricAssessmentDto | fetalHeartRateBpm | number &#124; null | @IsOptional() @IsInt() @Min(0) @Max(999) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:170 |
| ObstetricAssessmentDto | fundalHeightCm | number &#124; null | @IsOptional() @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) @Max(9999.99) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:176 |
| ObstetricAssessmentDto | ultrasoundFindings | string &#124; null | @IsOptional() @IsString() @MaxLength(4000) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:181 |
| UpsertEncounterDto | registrationId | string | @IsUUID() | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:186 |
| UpsertEncounterDto | subjective | string | @IsOptional() @IsString() @MaxLength(4000) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:191 |
| UpsertEncounterDto | objective | string | @IsOptional() @IsString() @MaxLength(4000) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:196 |
| UpsertEncounterDto | assessment | string | @IsOptional() @IsString() @MaxLength(4000) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:201 |
| UpsertEncounterDto | plan | string | @IsOptional() @IsString() @MaxLength(4000) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:206 |
| UpsertEncounterDto | clinicalInstruction | string | @IsOptional() @IsString() @MaxLength(2000) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:211 |
| UpsertEncounterDto | followUpPlan | string | @IsOptional() @IsString() @MaxLength(500) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:216 |
| UpsertEncounterDto | vitalSign | VitalSignInputDto | @IsOptional() @ValidateNested() @Type(() => VitalSignInputDto) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:221 |
| UpsertEncounterDto | obstetricAssessment | ObstetricAssessmentDto | @IsOptional() @IsObject() @ValidateNested() @Type(() => ObstetricAssessmentDto) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:227 |
| UpsertEncounterDto | diagnoses | DiagnosisInputDto[] | @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => DiagnosisInputDto) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:233 |
| UpsertEncounterDto | procedures | ProcedureInputDto[] | @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => ProcedureInputDto) | apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:239 |
| CreateClinicUnitDto | code | string | @IsString() @MinLength(2) @MaxLength(32) | apps/api/src/modules/core/dto/create-clinic-unit.dto.ts:7 |
| CreateClinicUnitDto | name | string | @IsString() @MinLength(2) @MaxLength(120) | apps/api/src/modules/core/dto/create-clinic-unit.dto.ts:12 |
| CreateClinicUnitDto | unitType | 'POLYCLINIC' &#124; 'SUPPORT' &#124; 'ADMIN' | @IsIn(['POLYCLINIC', 'SUPPORT', 'ADMIN']) | apps/api/src/modules/core/dto/create-clinic-unit.dto.ts:15 |
| CreateClinicUnitDto | bpjsCode | string &#124; null | @IsOptional() @IsString() @MaxLength(32) | apps/api/src/modules/core/dto/create-clinic-unit.dto.ts:20 |
| CreateClinicUnitDto | isActive | boolean | @IsOptional() @IsBoolean() | apps/api/src/modules/core/dto/create-clinic-unit.dto.ts:24 |
| LoginDto | username | string | @IsString() @MinLength(1) | apps/api/src/modules/core/dto/login.dto.ts:6 |
| LoginDto | password | string | @IsString() @MinLength(1) | apps/api/src/modules/core/dto/login.dto.ts:10 |
| UpdateAntreanTaskDto | registrationId | string | @IsUUID() | apps/api/src/modules/int-bpjs/dto/antrean-icare.dto.ts:6 |
| UpdateAntreanTaskDto | kodeBooking | string | @IsOptional() @IsString() @MaxLength(40) | apps/api/src/modules/int-bpjs/dto/antrean-icare.dto.ts:11 |
| UpdateAntreanTaskDto | taskId | number | @Type(() => Number) @IsInt() @Min(1) @Max(7) | apps/api/src/modules/int-bpjs/dto/antrean-icare.dto.ts:17 |
| UpdateAntreanTaskDto | timestampMs | number | @IsOptional() @Type(() => Number) @IsInt() | apps/api/src/modules/int-bpjs/dto/antrean-icare.dto.ts:22 |
| IcareValidateDto | noKartu | string | @IsString() @Matches(/^[0-9]{13}$/, { message: 'Nomor kartu BPJS harus 13 digit angka' }) | apps/api/src/modules/int-bpjs/dto/antrean-icare.dto.ts:28 |
| IcareValidateDto | kodeDokterBpjs | string | @IsOptional() @IsString() @MaxLength(32) | apps/api/src/modules/int-bpjs/dto/antrean-icare.dto.ts:33 |
| CreateSepDto | registrationId | string | @IsUUID() | apps/api/src/modules/int-bpjs/dto/create-sep.dto.ts:5 |
| CreateSepDto | noKartu | string | @IsString() @Matches(/^[0-9]{13}$/, { message: 'Nomor kartu BPJS harus terdiri dari 13 digit angka' }) | apps/api/src/modules/int-bpjs/dto/create-sep.dto.ts:9 |
| CreateSepDto | nik | string | @IsOptional() @IsString() @Matches(/^[0-9]{16}$/, { message: 'NIK harus 16 digit angka' }) | apps/api/src/modules/int-bpjs/dto/create-sep.dto.ts:14 |
| CreateSepDto | pesertaNama | string | @IsOptional() @IsString() @MaxLength(150) | apps/api/src/modules/int-bpjs/dto/create-sep.dto.ts:19 |
| CreateSepDto | hakKelas | 'KELAS_1' &#124; 'KELAS_2' &#124; 'KELAS_3' | @IsOptional() @IsIn(['KELAS_1', 'KELAS_2', 'KELAS_3']) | apps/api/src/modules/int-bpjs/dto/create-sep.dto.ts:23 |
| CreateSepDto | jenisPelayanan | 'RJTL' &#124; 'RITL' | @IsOptional() @IsIn(['RJTL', 'RITL']) | apps/api/src/modules/int-bpjs/dto/create-sep.dto.ts:27 |
| CreateSepDto | poliTujuan | string | @IsString() @MaxLength(20) | apps/api/src/modules/int-bpjs/dto/create-sep.dto.ts:31 |
| CreateSepDto | ppkRujukan | string | @IsOptional() @IsString() @MaxLength(32) | apps/api/src/modules/int-bpjs/dto/create-sep.dto.ts:36 |
| CreateSepDto | noRujukan | string | @IsOptional() @IsString() @MaxLength(64) | apps/api/src/modules/int-bpjs/dto/create-sep.dto.ts:41 |
| CreateSepDto | tglRujukan | string | @IsOptional() @IsDateString() | apps/api/src/modules/int-bpjs/dto/create-sep.dto.ts:45 |
| CreateSepDto | diagAwal | string | @IsOptional() @IsString() @MaxLength(20) | apps/api/src/modules/int-bpjs/dto/create-sep.dto.ts:50 |
| CreateSepDto | catatan | string | @IsOptional() @IsString() @MaxLength(500) | apps/api/src/modules/int-bpjs/dto/create-sep.dto.ts:55 |
| DeleteSepDto | deleteReason | string | @IsString() @MaxLength(300) | apps/api/src/modules/int-bpjs/dto/create-sep.dto.ts:61 |
| PesertaByKartuQueryDto | noKartu | string | @IsString() @Matches(/^[0-9]{13}$/, { message: 'Nomor kartu BPJS harus terdiri dari 13 digit angka' }) | apps/api/src/modules/int-bpjs/dto/peserta-query.dto.ts:6 |
| PesertaByKartuQueryDto | tglPelayanan | string | @IsOptional() @IsDateString() | apps/api/src/modules/int-bpjs/dto/peserta-query.dto.ts:10 |
| PesertaByNikQueryDto | nik | string | @IsString() @Matches(/^[0-9]{16}$/, { message: 'NIK harus terdiri dari 16 digit angka' }) | apps/api/src/modules/int-bpjs/dto/peserta-query.dto.ts:16 |
| PesertaByNikQueryDto | tglPelayanan | string | @IsOptional() @IsDateString() | apps/api/src/modules/int-bpjs/dto/peserta-query.dto.ts:20 |
| RujukanQueryDto | noRujukan | string | @IsString() @MaxLength(64) | apps/api/src/modules/int-bpjs/dto/peserta-query.dto.ts:26 |
| ParticipantLookupQueryDto | noKartu | string | @IsOptional() @IsString() @Matches(/^[0-9]{13}$/, { message: 'Nomor kartu BPJS harus terdiri dari 13 digit angka' }) | apps/api/src/modules/int-bpjs/dto/peserta-query.dto.ts:33 |
| ParticipantLookupQueryDto | nik | string | @IsOptional() @IsString() @Matches(/^[0-9]{16}$/, { message: 'NIK harus terdiri dari 16 digit angka' }) | apps/api/src/modules/int-bpjs/dto/peserta-query.dto.ts:38 |
| ParticipantLookupQueryDto | tglPelayanan | string | @IsOptional() @IsDateString() | apps/api/src/modules/int-bpjs/dto/peserta-query.dto.ts:42 |
| ResolveIhsDto | nik | string | @IsString() @Matches(/^\d{16}$/, { message: 'NIK harus terdiri dari 16 digit angka' }) | apps/api/src/modules/int-ss/dto/resolve-ihs.dto.ts:6 |
| ResolveIhsDto | patientId | string | @IsOptional() @IsUUID() | apps/api/src/modules/int-ss/dto/resolve-ihs.dto.ts:10 |
| SyncEncounterDto | encounterId | string | @IsUUID() | apps/api/src/modules/int-ss/dto/sync-resource.dto.ts:5 |
| SyncEncounterDto | ihsPatientId | string | @IsOptional() @IsString() @MaxLength(64) | apps/api/src/modules/int-ss/dto/sync-resource.dto.ts:10 |
| SyncMedicationDto | prescriptionId | string | @IsUUID() | apps/api/src/modules/int-ss/dto/sync-resource.dto.ts:15 |
| PatientIdentityInputDto | identityType | 'NIK' &#124; 'BPJS_CARD' &#124; 'SATUSEHAT_IHS' &#124; 'PASSPORT' &#124; 'INSURANCE' | @IsIn(['NIK', 'BPJS_CARD', 'SATUSEHAT_IHS', 'PASSPORT', 'INSURANCE']) | apps/api/src/modules/pat/dto/create-patient.dto.ts:17 |
| PatientIdentityInputDto | identityNumber | string | @IsString() @MinLength(3) @MaxLength(64) | apps/api/src/modules/pat/dto/create-patient.dto.ts:22 |
| PatientIdentityInputDto | isPrimary | boolean | @IsOptional() @IsBoolean() | apps/api/src/modules/pat/dto/create-patient.dto.ts:26 |
| PatientIdentityInputDto | notes | string | @IsOptional() @IsString() @MaxLength(200) | apps/api/src/modules/pat/dto/create-patient.dto.ts:31 |
| CreatePatientDto | fullName | string | @IsString() @MinLength(2) @MaxLength(160) | apps/api/src/modules/pat/dto/create-patient.dto.ts:38 |
| CreatePatientDto | gender | 'MALE' &#124; 'FEMALE' &#124; 'UNKNOWN' | @IsIn(['MALE', 'FEMALE', 'UNKNOWN']) | apps/api/src/modules/pat/dto/create-patient.dto.ts:41 |
| CreatePatientDto | birthDate | string | @IsDateString() | apps/api/src/modules/pat/dto/create-patient.dto.ts:44 |
| CreatePatientDto | phone | string | @IsOptional() @IsString() @MaxLength(32) | apps/api/src/modules/pat/dto/create-patient.dto.ts:49 |
| CreatePatientDto | email | string | @IsOptional() @IsEmail() | apps/api/src/modules/pat/dto/create-patient.dto.ts:53 |
| CreatePatientDto | addressLine | string | @IsOptional() @IsString() @MaxLength(300) | apps/api/src/modules/pat/dto/create-patient.dto.ts:58 |
| CreatePatientDto | city | string | @IsOptional() @IsString() @MaxLength(100) | apps/api/src/modules/pat/dto/create-patient.dto.ts:63 |
| CreatePatientDto | bloodType | 'A' &#124; 'B' &#124; 'AB' &#124; 'O' &#124; 'UNKNOWN' | @IsOptional() @IsIn(['A', 'B', 'AB', 'O', 'UNKNOWN']) | apps/api/src/modules/pat/dto/create-patient.dto.ts:67 |
| CreatePatientDto | rhesus | 'POSITIVE' &#124; 'NEGATIVE' &#124; 'UNKNOWN' | @IsOptional() @IsIn(['POSITIVE', 'NEGATIVE', 'UNKNOWN']) | apps/api/src/modules/pat/dto/create-patient.dto.ts:71 |
| CreatePatientDto | allergiesNote | string | @IsOptional() @IsString() @MaxLength(1000) | apps/api/src/modules/pat/dto/create-patient.dto.ts:76 |
| CreatePatientDto | isDummy | boolean | @IsOptional() @IsBoolean() | apps/api/src/modules/pat/dto/create-patient.dto.ts:80 |
| CreatePatientDto | identities | PatientIdentityInputDto[] | @IsOptional() @IsArray() @ValidateNested({ each: true }) @Type(() => PatientIdentityInputDto) | apps/api/src/modules/pat/dto/create-patient.dto.ts:86 |
| UpdatePatientDto | fullName | string | @IsOptional() @IsString() @MinLength(2) @MaxLength(160) | apps/api/src/modules/pat/dto/update-patient.dto.ts:8 |
| UpdatePatientDto | gender | 'MALE' &#124; 'FEMALE' &#124; 'UNKNOWN' | @IsOptional() @IsIn(['MALE', 'FEMALE', 'UNKNOWN']) | apps/api/src/modules/pat/dto/update-patient.dto.ts:12 |
| UpdatePatientDto | phone | string &#124; null | @IsOptional() @IsString() @MaxLength(32) | apps/api/src/modules/pat/dto/update-patient.dto.ts:17 |
| UpdatePatientDto | email | string &#124; null | @IsOptional() @IsEmail() | apps/api/src/modules/pat/dto/update-patient.dto.ts:21 |
| UpdatePatientDto | addressLine | string &#124; null | @IsOptional() @IsString() @MaxLength(300) | apps/api/src/modules/pat/dto/update-patient.dto.ts:26 |
| UpdatePatientDto | city | string &#124; null | @IsOptional() @IsString() @MaxLength(100) | apps/api/src/modules/pat/dto/update-patient.dto.ts:31 |
| UpdatePatientDto | bloodType | 'A' &#124; 'B' &#124; 'AB' &#124; 'O' &#124; 'UNKNOWN' &#124; null | @IsOptional() @IsIn(['A', 'B', 'AB', 'O', 'UNKNOWN']) | apps/api/src/modules/pat/dto/update-patient.dto.ts:35 |
| UpdatePatientDto | rhesus | 'POSITIVE' &#124; 'NEGATIVE' &#124; 'UNKNOWN' &#124; null | @IsOptional() @IsIn(['POSITIVE', 'NEGATIVE', 'UNKNOWN']) | apps/api/src/modules/pat/dto/update-patient.dto.ts:39 |
| UpdatePatientDto | allergiesNote | string &#124; null | @IsOptional() @IsString() @MaxLength(1000) | apps/api/src/modules/pat/dto/update-patient.dto.ts:44 |
| UpdatePatientDto | isActive | boolean | @IsOptional() @IsBoolean() | apps/api/src/modules/pat/dto/update-patient.dto.ts:48 |
| UpdatePatientDto | deactivatedReason | string | @IsOptional() @IsString() @MaxLength(300) | apps/api/src/modules/pat/dto/update-patient.dto.ts:53 |
| AdjustStockDto | medicineId | string | @IsUUID() | apps/api/src/modules/pha/dto/adjust-stock.dto.ts:6 |
| AdjustStockDto | batchId | string | @IsUUID() | apps/api/src/modules/pha/dto/adjust-stock.dto.ts:9 |
| AdjustStockDto | movementType | 'ADJUSTMENT' &#124; 'EXPIRED_WRITE_OFF' | @IsIn(['ADJUSTMENT', 'EXPIRED_WRITE_OFF']) | apps/api/src/modules/pha/dto/adjust-stock.dto.ts:12 |
| AdjustStockDto | quantityChange | number | @Type(() => Number) @IsInt() @Min(-1000000) @Max(1000000) @NotEquals(0) | apps/api/src/modules/pha/dto/adjust-stock.dto.ts:19 |
| AdjustStockDto | reason | string | @IsString() @MinLength(3) @MaxLength(300) | apps/api/src/modules/pha/dto/adjust-stock.dto.ts:24 |
| CancelPrescriptionDto | reason | string | @IsString() @MinLength(3) @MaxLength(300) | apps/api/src/modules/pha/dto/cancel-prescription.dto.ts:7 |
| CreateMedicineDto | code | string | @IsString() @MinLength(2) @MaxLength(32) | apps/api/src/modules/pha/dto/create-medicine.dto.ts:19 |
| CreateMedicineDto | kfaCode | string | @IsOptional() @IsString() @MaxLength(32) | apps/api/src/modules/pha/dto/create-medicine.dto.ts:24 |
| CreateMedicineDto | name | string | @IsString() @MinLength(2) @MaxLength(200) | apps/api/src/modules/pha/dto/create-medicine.dto.ts:29 |
| CreateMedicineDto | genericName | string | @IsOptional() @IsString() @MaxLength(200) | apps/api/src/modules/pha/dto/create-medicine.dto.ts:34 |
| CreateMedicineDto | dosageForm | 'TABLET' &#124; 'CAPSULE' &#124; 'SYRUP' &#124; 'INJECTION' &#124; 'OINTMENT' &#124; 'DROPS' | @IsOptional() @IsIn(['TABLET', 'CAPSULE', 'SYRUP', 'INJECTION', 'OINTMENT', 'DROPS']) | apps/api/src/modules/pha/dto/create-medicine.dto.ts:38 |
| CreateMedicineDto | strength | string | @IsOptional() @IsString() @MaxLength(64) | apps/api/src/modules/pha/dto/create-medicine.dto.ts:43 |
| CreateMedicineDto | unit | string | @IsOptional() @IsString() @MaxLength(32) | apps/api/src/modules/pha/dto/create-medicine.dto.ts:48 |
| CreateMedicineDto | unitPrice | number | @Type(() => Number) @IsNumber() @Min(0) | apps/api/src/modules/pha/dto/create-medicine.dto.ts:53 |
| CreateMedicineDto | minStock | number | @IsOptional() @Type(() => Number) @IsInt() @Min(0) | apps/api/src/modules/pha/dto/create-medicine.dto.ts:59 |
| CreateMedicineDto | isFornas | boolean | @IsOptional() @IsBoolean() | apps/api/src/modules/pha/dto/create-medicine.dto.ts:63 |
| CreateMedicineDto | initialBatchNumber | string | @IsOptional() @IsString() @MaxLength(64) | apps/api/src/modules/pha/dto/create-medicine.dto.ts:68 |
| CreateMedicineDto | initialExpiredDate | string | @IsOptional() @IsDateString() | apps/api/src/modules/pha/dto/create-medicine.dto.ts:72 |
| CreateMedicineDto | initialQty | number | @IsOptional() @Type(() => Number) @IsInt() @Min(1) | apps/api/src/modules/pha/dto/create-medicine.dto.ts:78 |
| CreateMedicineDto | purchasePrice | number | @IsOptional() @Type(() => Number) @IsNumber() @Min(0) | apps/api/src/modules/pha/dto/create-medicine.dto.ts:84 |
| PrescriptionItemInputDto | medicineId | string | @IsUUID() | apps/api/src/modules/pha/dto/create-prescription.dto.ts:19 |
| PrescriptionItemInputDto | quantity | number | @Type(() => Number) @IsInt() @Min(1) @Max(1000) | apps/api/src/modules/pha/dto/create-prescription.dto.ts:25 |
| PrescriptionItemInputDto | dosageSigna | string | @IsString() @MinLength(2) @MaxLength(200) | apps/api/src/modules/pha/dto/create-prescription.dto.ts:30 |
| PrescriptionItemInputDto | route | 'ORAL' &#124; 'TOPICAL' &#124; 'INJECTION' &#124; 'INHALATION' | @IsOptional() @IsIn(['ORAL', 'TOPICAL', 'INJECTION', 'INHALATION']) | apps/api/src/modules/pha/dto/create-prescription.dto.ts:34 |
| PrescriptionItemInputDto | notes | string | @IsOptional() @IsString() @MaxLength(300) | apps/api/src/modules/pha/dto/create-prescription.dto.ts:39 |
| CreatePrescriptionDto | encounterId | string | @IsUUID() | apps/api/src/modules/pha/dto/create-prescription.dto.ts:44 |
| CreatePrescriptionDto | notes | string | @IsOptional() @IsString() @MaxLength(1000) | apps/api/src/modules/pha/dto/create-prescription.dto.ts:49 |
| CreatePrescriptionDto | items | PrescriptionItemInputDto[] | @IsArray() @ArrayMinSize(1, { message: 'Resep minimal berisi 1 item obat' }) @ValidateNested({ each: true }) @Type(() => PrescriptionItemInputDto) | apps/api/src/modules/pha/dto/create-prescription.dto.ts:55 |
| ReceiveStockDto | batchNumber | string | @IsString() @MinLength(2) @MaxLength(64) | apps/api/src/modules/pha/dto/receive-stock.dto.ts:8 |
| ReceiveStockDto | expiredDate | string | @IsDateString() | apps/api/src/modules/pha/dto/receive-stock.dto.ts:11 |
| ReceiveStockDto | quantity | number | @Type(() => Number) @IsInt() @Min(1) | apps/api/src/modules/pha/dto/receive-stock.dto.ts:16 |
| ReceiveStockDto | purchasePrice | number | @IsOptional() @Type(() => Number) @IsNumber() @Min(0) | apps/api/src/modules/pha/dto/receive-stock.dto.ts:22 |
| ReceiveStockDto | notes | string | @IsOptional() @IsString() @MaxLength(300) | apps/api/src/modules/pha/dto/receive-stock.dto.ts:27 |
| StockInDto | medicineId | string | @IsUUID() | apps/api/src/modules/pha/dto/stock-in.dto.ts:6 |
| StockInDto | batchNumber | string | @IsString() @MinLength(2) @MaxLength(64) | apps/api/src/modules/pha/dto/stock-in.dto.ts:11 |
| StockInDto | expiredDate | string | @IsDateString() | apps/api/src/modules/pha/dto/stock-in.dto.ts:14 |
| StockInDto | quantity | number | @Type(() => Number) @IsInt() @Min(1) | apps/api/src/modules/pha/dto/stock-in.dto.ts:19 |
| StockInDto | purchasePrice | number | @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) | apps/api/src/modules/pha/dto/stock-in.dto.ts:25 |
| StockInDto | notes | string | @IsOptional() @IsString() @MaxLength(300) | apps/api/src/modules/pha/dto/stock-in.dto.ts:30 |
| UpdateMedicineDto | code | string | @IsOptional() @IsString() @MinLength(2) @MaxLength(32) | apps/api/src/modules/pha/dto/update-medicine.dto.ts:19 |
| UpdateMedicineDto | kfaCode | string &#124; null | @IsOptional() @IsString() @MaxLength(32) | apps/api/src/modules/pha/dto/update-medicine.dto.ts:24 |
| UpdateMedicineDto | name | string | @IsOptional() @IsString() @MinLength(2) @MaxLength(200) | apps/api/src/modules/pha/dto/update-medicine.dto.ts:30 |
| UpdateMedicineDto | genericName | string &#124; null | @IsOptional() @IsString() @MaxLength(200) | apps/api/src/modules/pha/dto/update-medicine.dto.ts:35 |
| UpdateMedicineDto | dosageForm | 'TABLET' &#124; 'CAPSULE' &#124; 'SYRUP' &#124; 'INJECTION' &#124; 'OINTMENT' &#124; 'DROPS' | @IsOptional() @IsIn(['TABLET', 'CAPSULE', 'SYRUP', 'INJECTION', 'OINTMENT', 'DROPS']) | apps/api/src/modules/pha/dto/update-medicine.dto.ts:39 |
| UpdateMedicineDto | strength | string &#124; null | @IsOptional() @IsString() @MaxLength(64) | apps/api/src/modules/pha/dto/update-medicine.dto.ts:44 |
| UpdateMedicineDto | unit | string | @IsOptional() @IsString() @MaxLength(32) | apps/api/src/modules/pha/dto/update-medicine.dto.ts:49 |
| UpdateMedicineDto | unitPrice | number | @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) | apps/api/src/modules/pha/dto/update-medicine.dto.ts:55 |
| UpdateMedicineDto | minStock | number | @IsOptional() @Type(() => Number) @IsInt() @Min(0) | apps/api/src/modules/pha/dto/update-medicine.dto.ts:61 |
| UpdateMedicineDto | isFornas | boolean | @IsOptional() @IsBoolean() | apps/api/src/modules/pha/dto/update-medicine.dto.ts:65 |
| UpdateMedicineDto | isActive | boolean | @IsOptional() @IsBoolean() | apps/api/src/modules/pha/dto/update-medicine.dto.ts:69 |
| CancelRegistrationDto | cancelReason | string | @IsString() @MinLength(3, { message: 'Alasan pembatalan wajib diisi minimal 3 karakter' }) @MaxLength(300) | apps/api/src/modules/reg/dto/cancel-registration.dto.ts:7 |
| CreateAppointmentDto | patientId | string | @IsUUID() | apps/api/src/modules/reg/dto/create-appointment.dto.ts:5 |
| CreateAppointmentDto | polyclinicId | string | @IsUUID() | apps/api/src/modules/reg/dto/create-appointment.dto.ts:8 |
| CreateAppointmentDto | practitionerId | string | @IsOptional() @IsUUID() | apps/api/src/modules/reg/dto/create-appointment.dto.ts:12 |
| CreateAppointmentDto | scheduledDate | string | @IsDateString() | apps/api/src/modules/reg/dto/create-appointment.dto.ts:15 |
| CreateAppointmentDto | scheduledTime | string | @IsOptional() @Matches(/^([01]\d&#124;2[0-3]):([0-5]\d)$/, { message: 'Format waktu harus HH:mm' }) | apps/api/src/modules/reg/dto/create-appointment.dto.ts:19 |
| CreateAppointmentDto | payerType | 'SELF_PAY' &#124; 'BPJS' &#124; 'INSURANCE' | @IsOptional() @IsIn(['SELF_PAY', 'BPJS', 'INSURANCE']) | apps/api/src/modules/reg/dto/create-appointment.dto.ts:23 |
| CreateAppointmentDto | bookingSource | 'WALK_IN' &#124; 'PHONE' &#124; 'ONLINE' &#124; 'MOBILE_JKN' | @IsOptional() @IsIn(['WALK_IN', 'PHONE', 'ONLINE', 'MOBILE_JKN']) | apps/api/src/modules/reg/dto/create-appointment.dto.ts:27 |
| CreateAppointmentDto | notes | string | @IsOptional() @IsString() @MaxLength(500) | apps/api/src/modules/reg/dto/create-appointment.dto.ts:32 |
| CreateRegistrationDto | patientId | string | @IsUUID() | apps/api/src/modules/reg/dto/create-registration.dto.ts:5 |
| CreateRegistrationDto | polyclinicId | string | @IsUUID() | apps/api/src/modules/reg/dto/create-registration.dto.ts:8 |
| CreateRegistrationDto | practitionerId | string | @IsOptional() @IsUUID() | apps/api/src/modules/reg/dto/create-registration.dto.ts:12 |
| CreateRegistrationDto | appointmentId | string | @IsOptional() @IsUUID() | apps/api/src/modules/reg/dto/create-registration.dto.ts:16 |
| CreateRegistrationDto | registrationDate | string | @IsOptional() @IsDateString() | apps/api/src/modules/reg/dto/create-registration.dto.ts:20 |
| CreateRegistrationDto | visitType | 'NEW_VISIT' &#124; 'FOLLOW_UP' &#124; 'REFERRAL' | @IsOptional() @IsIn(['NEW_VISIT', 'FOLLOW_UP', 'REFERRAL']) | apps/api/src/modules/reg/dto/create-registration.dto.ts:24 |
| CreateRegistrationDto | payerType | 'SELF_PAY' &#124; 'BPJS' &#124; 'INSURANCE' | @IsOptional() @IsIn(['SELF_PAY', 'BPJS', 'INSURANCE']) | apps/api/src/modules/reg/dto/create-registration.dto.ts:28 |
| CreateRegistrationDto | chiefComplaint | string | @IsOptional() @IsString() @MaxLength(500) | apps/api/src/modules/reg/dto/create-registration.dto.ts:33 |
| CreateRegistrationDto | forceDuplicateSameDay | boolean | @IsOptional() @IsBoolean() | apps/api/src/modules/reg/dto/create-registration.dto.ts:37 |
| UpdateQueueStatusDto | status | 'WAITING' &#124; 'CALLED' &#124; 'IN_SERVICE' &#124; 'DONE' &#124; 'SKIPPED' | @IsIn(['WAITING', 'CALLED', 'IN_SERVICE', 'DONE', 'SKIPPED']) | apps/api/src/modules/reg/dto/update-queue-status.dto.ts:5 |

## Indeks assertion yang ditemukan

Indeks ini mencakup assertion yang cocok secara tekstual. Baris multi-line, helper dan skrip shell perlu dibaca bersama file asli. Suite authorization yang mengharapkan dashboard mengirim request dan mendapat 403 harus berubah menjadi ekspektasi request tidak terkirim. Pertahankan kontrol guard langsung, body 403 teredaksi, revokasi dan throttle. Suite state saat ini bersifat characterization jika perilakunya bertentangan dengan kebijakan TO-BE.

| Bukti | Konteks test | Assertion | Keluarga |
|---|---|---|---|
| apps/api/test/browser/safety.test.mjs:18 | alur/fixture | ]) test(&#96;DB-SAFE-${id} rejects an unexpected URL&#96;, () => assert.throws(() => requireUatDatabase({ UAT_DATABASE_URL: value }))); | Lihat kontrak file |
| apps/api/test/browser/safety.test.mjs:22 | test('DB-SAFE-05/06 rejects invalid server identity', () => { | assert.throws(() => verifyIdentity({ ...identity, ...override })); | Lihat kontrak file |
| apps/api/test/browser/safety.test.mjs:29 | test('DB-SAFE-05/06 rejects invalid server identity', () => { | $executeRaw: async ([sql]) => assert.match(sql, /^SET (TRANSACTION READ ONLY&#124;LOCAL search_path = pg_catalog)$/), | Lihat kontrak file |
| apps/api/test/browser/safety.test.mjs:31 | test('DB-SAFE-05/06 rejects invalid server identity', () => { | assert.match(sql.trim(), /^SELECT /); | Lihat kontrak file |
| apps/api/test/browser/safety.test.mjs:32 | test('DB-SAFE-05/06 rejects invalid server identity', () => { | assert.ok(queries.length); | Lihat kontrak file |
| apps/api/test/browser/safety.test.mjs:36 | test('DB-SAFE-05/06 rejects invalid server identity', () => { | assert.match(sql, /^SELECT EXISTS \(SELECT 1 FROM public\."core_auth_sessions"/); | Lihat kontrak file |
| apps/api/test/browser/safety.test.mjs:44 | test('DB-SAFE-07 rejects data in a non-fixture table with read-only operations' | await assert.rejects(verifyFixtures(database([]), null, directory), /could not be verified/); | Lihat kontrak file |
| apps/api/test/browser/safety.test.mjs:48 | test('DB-SAFE-08 recognizes a fresh marked database' | assert.equal(await verifyDatabase(database([[identity], [{ found: false }], []]), directory), true); | Lihat kontrak file |
| apps/api/test/browser/safety.test.mjs:52 | test('DB-SAFE-10 rejects an unknown table or executable object with read-only operations' | await assert.rejects(verifyDatabase(database([[identity], [{ found: false }], [ | Lihat kontrak file |
| apps/api/test/browser/safety.test.mjs:55 | test('DB-SAFE-10 rejects an unknown table or executable object with read-only operations' | await assert.rejects(verifyDatabase(database([[identity], [{ found: true }]]), directory), /could not be verified/); | Lihat kontrak file |
| apps/api/test/browser/safety.test.mjs:65 | test('ENV-01 through ENV-05 isolate synthetic sentinel values', () => { | assert.throws(() => requireUatDatabase({ UAT_DATABASE_URL: url, ...sentinels })); | Lihat kontrak file |
| apps/api/test/browser/safety.test.mjs:66 | test('ENV-01 through ENV-05 isolate synthetic sentinel values', () => { | assert.deepEqual(runtimeEnvironment({ Path: 'synthetic-path', TEMP: 'synthetic-temp', ...sentinels }), | Lihat kontrak file |
| apps/api/test/browser/safety.test.mjs:75 | test('ENV-06 rejects local files without loading their contents', () => { | assert.throws(() => assertNoEnvFiles(temporary), /refuses environment file/); | Lihat kontrak file |
| apps/api/test/browser/safety.test.mjs:91 | test('NET-03 through NET-06 reject HTTP and fetch to synthetic destinations', () => { | assert.throws(() => http.get(url), { code: 'UAT_EGRESS_BLOCKED' }); | Lihat kontrak file |
| apps/api/test/browser/safety.test.mjs:92 | test('NET-03 through NET-06 reject HTTP and fetch to synthetic destinations', () => { | await assert.rejects(fetch(url), (error) => error.cause?.code === 'UAT_EGRESS_BLOCKED'); | Lihat kontrak file |
| apps/api/test/browser/safety.test.mjs:95 | test('NET-03 through NET-06 reject HTTP and fetch to synthetic destinations', () => { | assert.equal(result.status, 0, result.stderr); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:80 | alur/fixture | assert.equal(result.status, status, &#96;${label}; response=${JSON.stringify(result.body)}&#96;); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:100 | alur/fixture | assert.ok(roleId, &#96;Role test ${roleCode} harus tersedia&#96;); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:186 | alur/fixture | assert.equal(preflight.headers.get('access-control-allow-origin'), allowedOrigin); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:187 | alur/fixture | assert.equal(preflight.headers.get('access-control-allow-credentials'), 'true'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:192 | alur/fixture | assert.equal(rejectedOrigin.headers.get('access-control-allow-origin'), null); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:193 | alur/fixture | assert.equal(rejectedOrigin.headers.get('x-content-type-options'), 'nosniff'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:194 | alur/fixture | assert.equal(rejectedOrigin.headers.get('x-frame-options'), 'SAMEORIGIN'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:218 | alur/fixture | assert.ok(Number(lockout.headers.get('retry-after')) > 0, '429 harus menyertakan Retry-After'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:234 | alur/fixture | assert.equal(expiredLockout.count, 1, 'lockout harus tersimpan persisten untuk diuji masa berlakunya'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:260 | alur/fixture | assert.equal(browserSession.expiresIn, 900); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:261 | alur/fixture | assert.equal(browserSession.refreshToken, undefined); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:262 | alur/fixture | assert.equal(browserResponse.headers.get('cache-control'), 'no-store'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:264 | alur/fixture | assert.equal(issuedJwt.exp - issuedJwt.iat, 900); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:266 | alur/fixture | assert.match(initialCookie, /; HttpOnly/i); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:267 | alur/fixture | assert.match(initialCookie, /; Secure/i); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:268 | alur/fixture | assert.match(initialCookie, /; SameSite=Strict/i); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:269 | alur/fixture | assert.match(initialCookie, /Path=\/api\/v1\/core\/auth/i); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:278 | alur/fixture | assert.deepEqual(rotations.map((response) => response.status).sort(), [200, 401]); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:281 | alur/fixture | assert.notEqual(refreshedCookie, refreshOptions.headers.Cookie); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:289 | alur/fixture | assert.match(loggedOut.headers.get('set-cookie')!, /sim_klinik_refresh=;/i); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:360 | alur/fixture | assert.ok( | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:395 | alur/fixture | assert.equal(Number(item.unitPrice), 100); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:396 | alur/fixture | assert.equal(item.totalStock, 3); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:397 | alur/fixture | assert.equal('purchasePrice' in item.batches[0], canSeePurchasePrice); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:398 | alur/fixture | if (canSeePurchasePrice) assert.equal(Number(item.batches[0].purchasePrice), 25); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:407 | alur/fixture | assert.equal(currentUser.role.code, 'REGISTRATION'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:420 | alur/fixture | assert.equal(clinic.code, unitCode); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:449 | alur/fixture | assert.match(patient.mrn, /^RM-\d{6}$/); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:450 | alur/fixture | assert.equal(patient.isDummy, true); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:451 | alur/fixture | assert.equal(patient.identities[0].identityNumber, dummyIdentity); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:458 | alur/fixture | assert.ok(identitySearch.some((item: any) => item.id === patient.id)); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:465 | alur/fixture | assert.notEqual(doctorPatient.identities[0].identityNumber, dummyIdentity, 'identitas pasien harus termasking bagi dokter'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:471 | alur/fixture | assert.ok(!doctorIdentitySearch.some((item: any) => item.id === patient.id)); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:486 | alur/fixture | assert.equal(new Set([patient.mrn, firstAdditional.mrn, secondAdditional.mrn]).size, 3); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:502 | alur/fixture | assert.deepEqual(competingVisits.map(({ status }) => status).sort(), [201, 409]); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:504 | alur/fixture | assert.match(visit.registrationNumber, /^REG-\d{8}-\d{4}$/); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:505 | alur/fixture | assert.equal(visit.status, 'REGISTERED'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:506 | alur/fixture | assert.equal(visit.patient.id, patient.id); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:507 | alur/fixture | assert.equal(visit.patient.allergiesNote, patient.allergiesNote); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:508 | alur/fixture | assert.equal(visit.queue.status, 'WAITING'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:509 | alur/fixture | assert.match(visit.queue.displayNumber, /^[A-Z0-9]+-\d{3}$/); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:510 | alur/fixture | assert.equal(await prisma.regRegistration.count({ | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:520 | alur/fixture | assert.equal(new Set([visit, ...additionalVisits].map((item) => item.registrationNumber)).size, 3); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:521 | alur/fixture | assert.deepEqual(additionalVisits.map((item) => item.queue.queueNumber).sort((a, b) => a - b), [ | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:529 | alur/fixture | assert.equal(additionalVisit.queue.queueNumber, visit.queue.queueNumber + 3); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:545 | alur/fixture | assert.notEqual(firstAppointment.appointmentCode, secondAppointment.appointmentCode); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:552 | alur/fixture | assert.deepEqual(checkIns.map(({ status }) => status).sort(), [201, 409]); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:553 | alur/fixture | assert.equal(await prisma.regRegistration.count({ where: { appointmentId: firstAppointment.id } }), 1); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:569 | alur/fixture | assert.ok((manualSep.message as string[]).some((message) => message.includes('bpjsSepNumber'))); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:576 | alur/fixture | assert.equal(bpjsVisit.payerType, 'BPJS'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:577 | alur/fixture | assert.equal(bpjsVisit.bpjsSepNumber, null); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:588 | alur/fixture | assert.equal(mockSep.bridgeMode, 'SANDBOX_MOCK'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:589 | alur/fixture | assert.match(mockSep.sepNumber, /^MOCK-SEP-/); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:598 | alur/fixture | assert.equal(invoice.payerType, payerType); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:599 | alur/fixture | assert.equal(invoice.registration.bpjsSepNumber, null); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:608 | alur/fixture | assert.equal(cancelled.status, 'DELETED'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:610 | alur/fixture | assert.equal(persisted.payerType, payerType); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:611 | alur/fixture | assert.equal(persisted.bpjsSepNumber, null); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:612 | alur/fixture | assert.equal(persisted.updatedAt.toISOString(), registration.updatedAt); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:638 | alur/fixture | assert.equal(nurseEncounter.status, 'IN_PROGRESS'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:639 | alur/fixture | assert.equal(nurseEncounter.registration.status, 'IN_PROGRESS'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:640 | alur/fixture | assert.equal(nurseEncounter.registration.queue.status, 'IN_SERVICE'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:641 | alur/fixture | assert.equal(nurseEncounter.vitalSigns.length, 1); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:642 | alur/fixture | assert.equal(nurseEncounter.vitalSigns[0].systolicBp, 116); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:662 | alur/fixture | assert.equal(unassignedEncounter.practitioner, null, 'pencatatan TTV saja tidak menetapkan dokter penanggung jawab'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:697 | alur/fixture | assert.equal(doctorDraft.practitioner.id, doctor.id); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:699 | alur/fixture | assert.deepEqual({ | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:749 | alur/fixture | assert.equal(doctorEncounter.id, encounterId); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:750 | alur/fixture | assert.equal(doctorEncounter.practitioner.id, doctor.id); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:751 | alur/fixture | assert.equal(doctorEncounter.diagnoses[0].diagnosisType, 'PRIMARY'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:752 | alur/fixture | assert.equal(doctorEncounter.procedures.length, 1); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:764 | alur/fixture | assert.equal(encounterAfterRejectedEdit.practitionerId, doctor.id, 'dokter pemilik tidak boleh berubah setelah penolakan'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:765 | alur/fixture | assert.equal(encounterAfterRejectedEdit.subjective, 'Keluhan sintetis yang dinilai dokter', 'SOAP tidak boleh berubah setelah penolakan'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:780 | alur/fixture | assert.equal(updatedEncounter.practitioner.id, doctor.id, 'penanggung jawab tetap tercatat setelah pembaruan TTV'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:781 | alur/fixture | assert.equal(updatedEncounter.updatedBy, actorId); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:782 | alur/fixture | assert.ok(updatedEncounter.vitalSigns.some((vital: any) => | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:785 | alur/fixture | assert.equal(updatedEncounter.subjective, doctorEncounter.subjective); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:797 | alur/fixture | assert.equal( | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:808 | alur/fixture | assert.equal(prescription.prescriberId, doctor.id, 'resep pemilik harus mencatat dokter yang benar sebagai prescriber'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:809 | alur/fixture | assert.equal(await prisma.phaPrescription.count({ where: { encounterId } }), 1); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:816 | alur/fixture | assert.equal(reread.registration.patient.id, patient.id); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:817 | alur/fixture | assert.equal(reread.registration.patient.allergiesNote, patient.allergiesNote); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:818 | alur/fixture | assert.equal(reread.vitalSigns.length, 4); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:819 | alur/fixture | assert.equal(reread.subjective, 'Keluhan sintetis yang dinilai dokter'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:820 | alur/fixture | assert.equal(reread.diagnoses[0].icd10Code, 'J06.9'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:821 | alur/fixture | assert.deepEqual(reread.obstetricAssessment, { ...savedAssessment, fetalHeartRateBpm: 146 }); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:864 | alur/fixture | assert.equal(encounterAfterRejectedSign.status, 'IN_PROGRESS', 'encounter tetap aktif setelah percobaan sign ditolak'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:865 | alur/fixture | assert.equal(encounterAfterRejectedSign.signedBy, null, 'signedBy tidak boleh terisi setelah percobaan sign ditolak'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:866 | alur/fixture | assert.equal(encounterAfterRejectedSign.registration.status, 'IN_PROGRESS', 'registrasi tetap berjalan setelah percobaan sign ditolak'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:867 | alur/fixture | assert.equal(encounterAfterRejectedSign.registration.queue?.status, 'IN_SERVICE', 'antrean tidak boleh selesai setelah percobaan sign ditolak'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:874 | alur/fixture | assert.equal(signed.status, 'SIGNED'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:875 | alur/fixture | assert.equal(signed.signedBy, doctor.id); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:876 | alur/fixture | assert.equal(signed.registration.status, 'COMPLETED'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:877 | alur/fixture | assert.equal(signed.registration.queue.status, 'DONE'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:899 | alur/fixture | assert.equal(await prisma.clnAddendum.count({ where: { encounterId } }), 0); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:913 | alur/fixture | assert.equal(amended.status, 'AMENDED'); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:914 | alur/fixture | assert.equal(amended.addendums.length, 1); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:915 | alur/fixture | assert.deepEqual(amended.obstetricAssessment, reread.obstetricAssessment); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:944 | alur/fixture | assert.equal(assignedEncounter.practitioner.id, doctor.id); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:945 | alur/fixture | assert.equal(assignedEncounter.createdBy, admin.id); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:946 | alur/fixture | assert.equal(assignedEncounter.updatedBy, admin.id); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:953 | alur/fixture | assert.ok(history.some((item: any) => item.id === encounterId)); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:970 | alur/fixture | assert.equal(await prisma.bilPayment.count({ where: { invoiceId: invoice.id } }), 0); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:982 | alur/fixture | assert.ok(auditedModules.has(moduleCode), &#96;audit ${moduleCode} harus mencatat tindakan uji yang relevan&#96;); | Lihat kontrak file |
| apps/api/test/integration-core-pat-reg-cln.ts:984 | alur/fixture | assert.ok( | Lihat kontrak file |
| apps/api/test/integration-modules.ts:113 | alur/fixture | assert.equal(Number(earlyInvoice.totalAmount), 100); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:114 | alur/fixture | assert.equal(earlyInvoice.items.some((item) => item.itemCategory === 'PHA_MEDICATION'), false); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:116 | alur/fixture | assert.equal(initiallyPaid.status, 'PAID'); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:119 | alur/fixture | assert.equal(dispensed.status, 'DISPENSED', 'resep harus berubah menjadi DISPENSED'); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:122 | alur/fixture | assert.equal(batches.length, 2, 'harus ada dua batch uji'); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:123 | alur/fixture | assert.equal(batches[0].remainingQty, 1, 'FEFO harus memakai batch yang kedaluwarsa paling awal'); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:124 | alur/fixture | assert.equal(batches[1].remainingQty, 2, 'batch dengan kedaluwarsa lebih lama tidak boleh dipakai sebelum batch awal habis'); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:126 | alur/fixture | assert.equal(dispenseMovements.reduce((sum, movement) => sum + Math.abs(movement.quantity), 0), 4, 'mutasi stok harus mencatat jumlah yang diserahkan'); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:129 | alur/fixture | assert.equal(Number(invoice.totalAmount), 120, 'obat yang diserahkan langsung masuk invoice'); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:130 | alur/fixture | assert.equal(invoice.status, 'PARTIAL'); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:131 | alur/fixture | assert.equal(Number(invoice.paidAmount), 100); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:132 | alur/fixture | assert.equal(Number(invoice.remainingAmount), 20); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:133 | alur/fixture | assert.equal(invoice.payments[0].id, initiallyPaid.payments[0].id); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:135 | alur/fixture | assert.equal(medicationRows.length, 1); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:136 | alur/fixture | assert.equal(medicationRows[0].referenceId, dispensed.items[0].id); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:137 | alur/fixture | assert.equal(medicationRows[0].quantity, 4); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:139 | alur/fixture | assert.equal(duplicateInvoice.id, invoice.id, 'pembuatan invoice berulang harus idempotent per registrasi'); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:140 | alur/fixture | assert.equal(duplicateInvoice.items.length, invoice.items.length); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:155 | alur/fixture | assert.equal(result.items.filter((item) => item.itemCategory === 'PHA_MEDICATION').length, 1); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:156 | alur/fixture | assert.equal(Number(result.remainingAmount), 20); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:159 | alur/fixture | assert.equal(partial.status, 'PARTIAL'); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:160 | alur/fixture | assert.equal(Number(partial.remainingAmount), 15); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:162 | alur/fixture | assert.equal(paid.status, 'PAID'); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:163 | alur/fixture | assert.equal(Number(paid.remainingAmount), 0); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:169 | alur/fixture | assert.equal(zeroInvoice.status, 'PAID'); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:170 | alur/fixture | assert.equal(zeroInvoice.payments.length, 0); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:173 | alur/fixture | assert.equal(zeroSettled.status, 'PAID'); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:174 | alur/fixture | assert.equal(zeroSettled.payments.length, 0); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:177 | alur/fixture | await assert.rejects( | Lihat kontrak file |
| apps/api/test/integration-modules.ts:183 | alur/fixture | assert.equal(voided.status, 'VOID', 'invoice tanpa pembayaran harus dapat di-void'); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:198 | alur/fixture | assert.notEqual(replacement.id, voided.id); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:199 | alur/fixture | assert.deepEqual(replacement.items.map(({ itemCategory, referenceId }) => [itemCategory, referenceId]), [ | Lihat kontrak file |
| apps/api/test/integration-modules.ts:202 | alur/fixture | assert.equal(Number(replacement.remainingAmount), 5); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:203 | alur/fixture | assert.equal((await bil.getInvoice(voided.id)).status, 'VOID'); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:204 | alur/fixture | assert.equal((await bil.generateInvoice({ registrationId: voidRegistration.id }, actor.id)).id, replacement.id); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:211 | alur/fixture | assert.equal(regenerated[0].id, regenerated[1].id); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:212 | alur/fixture | assert.notEqual(regenerated[0].id, replacement.id); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:213 | alur/fixture | assert.equal(regenerated[0].items.length, 1); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:214 | alur/fixture | assert.equal(Number(regenerated[0].totalAmount), 5); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:223 | alur/fixture | assert.ok(Number(concurrentlyPaid.paidAmount) <= Number(concurrentlyPaid.totalAmount), 'pembayaran bersamaan tidak boleh melampaui total invoice'); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:224 | alur/fixture | assert.equal(concurrentPayments.filter((result) => result.status === 'fulfilled').length, 1, 'hanya satu pembayaran 60 dari dua permintaan bersamaan yang boleh diterima'); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:240 | alur/fixture | assert.equal(finalInvoice.items.length, 1); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:241 | alur/fixture | assert.equal(Number(finalInvoice.remainingAmount), 5); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:242 | alur/fixture | assert.equal(finalInvoice.status, 'ISSUED'); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:252 | alur/fixture | assert.equal(result.payments.length, 1); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:253 | alur/fixture | assert.equal(result.payments[0].receiptNumber, repeated[0].payments[0].receiptNumber); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:254 | alur/fixture | assert.equal(Number(result.paidAmount), 25); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:255 | alur/fixture | assert.equal(Number(result.remainingAmount), 75); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:258 | alur/fixture | assert.equal(await prisma.coreAuditLog.count({ | Lihat kontrak file |
| apps/api/test/integration-modules.ts:262 | alur/fixture | await assert.rejects( | Lihat kontrak file |
| apps/api/test/integration-modules.ts:269 | alur/fixture | assert.equal(secondInstallment.payments.length, 2, 'cicilan baru dengan nominal sama tetap sah'); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:270 | alur/fixture | assert.equal(Number(secondInstallment.paidAmount), 50); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:275 | alur/fixture | assert.equal(retriedSettlement.status, 'PAID'); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:276 | alur/fixture | assert.deepEqual(retriedSettlement.payments, settled.payments); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:277 | alur/fixture | assert.equal(retriedSettlement.payments.length, 3); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:283 | alur/fixture | assert.equal(clinicDate(beforeMidnightWib).toISOString().slice(0, 10), '2026-06-01'); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:284 | alur/fixture | assert.equal(clinicDate(midnightWib).toISOString().slice(0, 10), reportDate); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:285 | alur/fixture | assert.equal(clinicDayStart(clinicDate(midnightWib)).toISOString(), midnightWib.toISOString()); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:286 | alur/fixture | assert.ok(invoice.invoiceNumber.startsWith(&#96;INV-${clinicDate(invoice.createdAt).toISOString().slice(0, 10).replace(/-/g, '')}-&#96;)); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:288 | alur/fixture | assert.ok(payment.receiptNumber.startsWith(&#96;RCP-${clinicDate(payment.paidAt).toISOString().slice(0, 10).replace(/-/g, '')}-&#96;)); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:296 | alur/fixture | assert.equal(result.date, reportDate); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:297 | alur/fixture | assert.equal(result.totalBilled, 120); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:298 | alur/fixture | assert.equal(result.totalCollected, 5); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:299 | alur/fixture | assert.deepEqual((await bil.listInvoices({ date: reportDate })).map((item) => item.id), [invoice.id]); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:309 | alur/fixture | assert.deepEqual(breakdown.byPaymentMethod, [{ paymentMethod: 'CASH', amount: result.totalCollected }]); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:310 | alur/fixture | assert.equal(biSummary.kpis.collectedRevenue, result.totalCollected); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:312 | alur/fixture | assert.deepEqual(otherPayer.byPaymentMethod, []); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:315 | alur/fixture | assert.ok((await pha.listPrescriptions({ date: reportDate })).some((item) => item.id === prescription.id)); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:316 | alur/fixture | assert.ok(!(await pha.listPrescriptions({ date: '2026-06-01' })).some((item) => item.id === prescription.id)); | Lihat kontrak file |
| apps/api/test/integration-modules.ts:319 | alur/fixture | assert.ok(auditCount >= 8, 'aksi farmasi dan billing harus tercatat pada audit log'); | Lihat kontrak file |
| apps/web/test/browser/auth.spec.mjs:17 | test(&#96;${id} denies invalid browser credentials&#96; | expect((await response).status()).toBe(401); | Lihat kontrak file |
| apps/web/test/browser/auth.spec.mjs:18 | test(&#96;${id} denies invalid browser credentials&#96; | await expect(page.getByRole('alert')).toBeVisible(); | Lihat kontrak file |
| apps/web/test/browser/auth.spec.mjs:19 | test(&#96;${id} denies invalid browser credentials&#96; | await expect(page.getByRole('link', { name: 'Buka Dashboard' })).toHaveCount(0); | Lihat kontrak file |
| apps/web/test/browser/auth.spec.mjs:27 | test('AUTH-N03/N07 dashboard requires login after failed session restoration' | expect((await refresh).status()).toBe(401); | Lihat kontrak file |
| apps/web/test/browser/auth.spec.mjs:28 | test('AUTH-N03/N07 dashboard requires login after failed session restoration' | await expect(page.getByRole('link', { name: 'Masuk untuk membuka dashboard' })).toBeVisible(); | Lihat kontrak file |
| apps/web/test/browser/auth.spec.mjs:29 | test('AUTH-N03/N07 dashboard requires login after failed session restoration' | await expect(page.getByRole('navigation', { name: 'Navigasi Modul Dashboard' })).toHaveCount(0); | Lihat kontrak file |
| apps/web/test/browser/auth.spec.mjs:34 | test('AUTH-N04/N05 protected API denies missing and invalid access tokens' | expect((await request.get(&#96;${apiBase}/pat/patients&#96;, { headers })).status()).toBe(401); | Lihat kontrak file |
| apps/web/test/browser/auth.spec.mjs:45 | test('AUTH-N06/N08 rotated and logged-out credentials are rejected' | expect(Boolean(original)).toBe(true); | Lihat kontrak file |
| apps/web/test/browser/auth.spec.mjs:47 | test('AUTH-N06/N08 rotated and logged-out credentials are rejected' | expect(refreshed.status()).toBe(200); | Lihat kontrak file |
| apps/web/test/browser/auth.spec.mjs:49 | test('AUTH-N06/N08 rotated and logged-out credentials are rejected' | expect((await request.post(&#96;${auth}/refresh&#96;, { headers: { Cookie: original } })).status()).toBe(401); | Lihat kontrak file |
| apps/web/test/browser/auth.spec.mjs:53 | test('AUTH-N06/N08 rotated and logged-out credentials are rejected' | expect((await logout).status()).toBe(204); | Lihat kontrak file |
| apps/web/test/browser/auth.spec.mjs:54 | test('AUTH-N06/N08 rotated and logged-out credentials are rejected' | expect((await request.post(&#96;${auth}/refresh&#96;, { headers: { Cookie: current } })).status()).toBe(401); | Lihat kontrak file |
| apps/web/test/browser/auth.spec.mjs:55 | test('AUTH-N06/N08 rotated and logged-out credentials are rejected' | expect((await request.get(&#96;${auth}/me&#96;, { headers: { Authorization: &#96;Bearer ${token}&#96; } })).status()).toBe(401); | Lihat kontrak file |
| apps/web/test/browser/auth.spec.mjs:62 | test('AUTH-N10 isolated synthetic account is throttled with Retry-After' | expect(response.status()).toBe(attempt < 15 ? 401 : 429); | Lihat kontrak file |
| apps/web/test/browser/auth.spec.mjs:63 | test('AUTH-N10 isolated synthetic account is throttled with Retry-After' | if (attempt === 15) expect(Number(response.headers()['retry-after'])).toBeGreaterThan(0); | Lihat kontrak file |
| apps/web/test/browser/auth.spec.mjs:72 | test('AUTH-N09 session expiration rejects an otherwise unexpired access token and refresh' | expect(response.status()).toBe(201); | Lihat kontrak file |
| apps/web/test/browser/auth.spec.mjs:74 | test('AUTH-N09 session expiration rejects an otherwise unexpired access token and refresh' | expect(expiresIn).toBe(900); | Lihat kontrak file |
| apps/web/test/browser/auth.spec.mjs:79 | test('AUTH-N09 session expiration rejects an otherwise unexpired access token and refresh' | expect((await request.get(&#96;${auth}/me&#96;, { headers })).status()).toBe(200); | Lihat kontrak file |
| apps/web/test/browser/auth.spec.mjs:84 | test('AUTH-N09 session expiration rejects an otherwise unexpired access token and refresh' | expect(expired.count).toBe(1); | Lihat kontrak file |
| apps/web/test/browser/auth.spec.mjs:85 | test('AUTH-N09 session expiration rejects an otherwise unexpired access token and refresh' | expect((await request.get(&#96;${auth}/me&#96;, { headers })).status()).toBe(401); | Lihat kontrak file |
| apps/web/test/browser/auth.spec.mjs:86 | test('AUTH-N09 session expiration rejects an otherwise unexpired access token and refresh' | expect((await request.post(&#96;${auth}/refresh&#96;, { headers: { Cookie: cookie } })).status()).toBe(401); | Lihat kontrak file |
| apps/web/test/browser/authorization.spec.mjs:31 | test(&#96;SEC-UI-01/02 ${role} navigation and baseline dashboard reads match the guard contract&#96; | await expect.poll(() => observed.size).toBe(Object.keys(dashboardReads).length); | PERM/UI |
| apps/web/test/browser/authorization.spec.mjs:35 | test(&#96;SEC-UI-01/02 ${role} navigation and baseline dashboard reads match the guard contract&#96; | expect(response.status(), endpoint).toBe(authorized ? 200 : 403); | PERM/UI |
| apps/web/test/browser/authorization.spec.mjs:38 | test(&#96;SEC-UI-01/02 ${role} navigation and baseline dashboard reads match the guard contract&#96; | expect(Object.keys(body).sort(), endpoint).toEqual(['error', 'message', 'statusCode']); | PERM/UI |
| apps/web/test/browser/authorization.spec.mjs:39 | test(&#96;SEC-UI-01/02 ${role} navigation and baseline dashboard reads match the guard contract&#96; | expect(body.statusCode, endpoint).toBe(403); | PERM/UI |
| apps/web/test/browser/authorization.spec.mjs:40 | test(&#96;SEC-UI-01/02 ${role} navigation and baseline dashboard reads match the guard contract&#96; | expect(JSON.stringify(body).includes(patientName), endpoint).toBe(false); | PERM/UI |
| apps/web/test/browser/authorization.spec.mjs:49 | test(&#96;SEC-UI-01/02 ${role} navigation and baseline dashboard reads match the guard contract&#96; | await expect(nav.getByRole('button', { name })).toHaveCount(Number(allowed.includes(role))); | PERM/UI |
| apps/web/test/browser/authorization.spec.mjs:50 | test(&#96;SEC-UI-01/02 ${role} navigation and baseline dashboard reads match the guard contract&#96; | await expect(page.getByRole('button', { name: new RegExp(&#96;^Buka ${name.source}&#96;) })) | PERM/UI |
| apps/web/test/browser/authorization.spec.mjs:60 | test(&#96;SEC-UI-03 overview clears its API summary on injected ${failure}&#96; | await expect(summary).toHaveText('Ringkasan dari API klinik'); | PERM/UI |
| apps/web/test/browser/authorization.spec.mjs:65 | test(&#96;SEC-UI-03 overview clears its API summary on injected ${failure}&#96; | await expect(summary).toHaveText('Ringkasan tidak tersedia atau akses dibatasi.'); | PERM/UI |
| apps/web/test/browser/authorization.spec.mjs:72 | test('SEC-UI-03 patient screen is removed across a logout and role change' | await expect(page.getByRole('cell', { name: patientName, exact: true })).toBeVisible(); | PERM/UI |
| apps/web/test/browser/authorization.spec.mjs:74 | test('SEC-UI-03 patient screen is removed across a logout and role change' | await expect(page.getByRole('link', { name: 'Masuk untuk membuka dashboard' })).toBeVisible(); | PERM/UI |
| apps/web/test/browser/authorization.spec.mjs:76 | test('SEC-UI-03 patient screen is removed across a logout and role change' | await expect(page.getByRole('navigation').getByRole('button', { name: /02-PAT/ })).toHaveCount(0); | PERM/UI |
| apps/web/test/browser/authorization.spec.mjs:77 | test('SEC-UI-03 patient screen is removed across a logout and role change' | await expect(page.getByText(patientName, { exact: true })).toHaveCount(0); | PERM/UI |
| apps/web/test/browser/fixtures.mjs:19 | alur/fixture | expect(unexpected, 'The workspace should use only the local test services').toEqual([]); | Lihat kontrak file |
| apps/web/test/browser/fixtures.mjs:28 | alur/fixture | await expect(page).toHaveURL(/\/dashboard$/); | Lihat kontrak file |
| apps/web/test/browser/fixtures.mjs:29 | alur/fixture | await expect(page.getByText(&#96;Sesi tervalidasi: ${role}&#96;, { exact: true })).toBeVisible(); | Lihat kontrak file |
| apps/web/test/browser/queue.spec.mjs:19 | test('QUEUE-01 through QUEUE-07 queue stabilizes and refreshes on demand' | expect((await initial).status()).toBe(200); | Lihat kontrak file |
| apps/web/test/browser/queue.spec.mjs:20 | test('QUEUE-01 through QUEUE-07 queue stabilizes and refreshes on demand' | await expect(row).toBeVisible(); | Lihat kontrak file |
| apps/web/test/browser/queue.spec.mjs:21 | test('QUEUE-01 through QUEUE-07 queue stabilizes and refreshes on demand' | await expect(loading).toBeHidden(); | Lihat kontrak file |
| apps/web/test/browser/queue.spec.mjs:22 | test('QUEUE-01 through QUEUE-07 queue stabilizes and refreshes on demand' | await expect.poll(() => requests).toBeGreaterThan(0); | Lihat kontrak file |
| apps/web/test/browser/queue.spec.mjs:29 | test('QUEUE-01 through QUEUE-07 queue stabilizes and refreshes on demand' | expect((await filtered).status()).toBe(200); | Lihat kontrak file |
| apps/web/test/browser/queue.spec.mjs:30 | test('QUEUE-01 through QUEUE-07 queue stabilizes and refreshes on demand' | await expect(loading).toBeHidden(); | Lihat kontrak file |
| apps/web/test/browser/queue.spec.mjs:31 | test('QUEUE-01 through QUEUE-07 queue stabilizes and refreshes on demand' | await expect(row).toBeVisible(); | Lihat kontrak file |
| apps/web/test/browser/queue.spec.mjs:36 | test('QUEUE-01 through QUEUE-07 queue stabilizes and refreshes on demand' | expect((await manual).status()).toBe(200); | Lihat kontrak file |
| apps/web/test/browser/queue.spec.mjs:37 | test('QUEUE-01 through QUEUE-07 queue stabilizes and refreshes on demand' | await expect(loading).toBeHidden(); | Lihat kontrak file |
| apps/web/test/browser/queue.spec.mjs:38 | test('QUEUE-01 through QUEUE-07 queue stabilizes and refreshes on demand' | await expect(row).toBeVisible(); | Lihat kontrak file |
| apps/web/test/browser/queue.spec.mjs:43 | test('QUEUE-01 through QUEUE-07 queue stabilizes and refreshes on demand' | await expect(page.getByRole('dialog', { name: 'AI Copilot' })).toBeVisible(); | Lihat kontrak file |
| apps/web/test/browser/queue.spec.mjs:45 | test('QUEUE-01 through QUEUE-07 queue stabilizes and refreshes on demand' | await expect(trigger).toBeFocused(); | Lihat kontrak file |
| apps/web/test/browser/queue.spec.mjs:46 | test('QUEUE-01 through QUEUE-07 queue stabilizes and refreshes on demand' | await expect(loading).toBeHidden(); | Lihat kontrak file |
| apps/web/test/browser/queue.spec.mjs:51 | test('QUEUE-01 through QUEUE-07 queue stabilizes and refreshes on demand' | await expect.poll(() => { | Lihat kontrak file |
| apps/web/test/browser/queue.spec.mjs:58 | test('QUEUE-01 through QUEUE-07 queue stabilizes and refreshes on demand' | expect(requests).toBeLessThanOrEqual(6); | Lihat kontrak file |
| apps/web/test/browser/queue.spec.mjs:66 | test('QUEUE delayed response does not overwrite the latest filter' | await expect(row).toBeVisible(); | Lihat kontrak file |
| apps/web/test/browser/queue.spec.mjs:87 | test('QUEUE delayed response does not overwrite the latest filter' | await expect(page.getByRole('heading', { name: &#96;${filterLabel} (0)&#96; })).toBeVisible(); | Lihat kontrak file |
| apps/web/test/browser/queue.spec.mjs:91 | test('QUEUE delayed response does not overwrite the latest filter' | expect(await (await earlier).finished()).toBeNull(); | Lihat kontrak file |
| apps/web/test/browser/queue.spec.mjs:93 | test('QUEUE delayed response does not overwrite the latest filter' | await expect(row).toHaveCount(0); | Lihat kontrak file |
| apps/web/test/browser/queue.spec.mjs:94 | test('QUEUE delayed response does not overwrite the latest filter' | await expect(page.getByRole('heading', { name: &#96;${filterLabel} (0)&#96; })).toBeVisible(); | Lihat kontrak file |
| apps/web/test/browser/responsive.spec.mjs:30 | test(&#96;QA-02 ${role} core controls fit at ${width}px&#96; | await expect(option).toBeAttached(); | Lihat kontrak file |
| apps/web/test/browser/responsive.spec.mjs:34 | test(&#96;QA-02 ${role} core controls fit at ${width}px&#96; | await expect(subjective).toHaveValue('Catatan responsif sintetis'); | Lihat kontrak file |
| apps/web/test/browser/responsive.spec.mjs:37 | test(&#96;QA-02 ${role} core controls fit at ${width}px&#96; | await expect(control).toBeVisible(); | Lihat kontrak file |
| apps/web/test/browser/responsive.spec.mjs:39 | test(&#96;QA-02 ${role} core controls fit at ${width}px&#96; | expect(await control.evaluate((node) => { | Lihat kontrak file |
| apps/web/test/browser/responsive.spec.mjs:44 | test(&#96;QA-02 ${role} core controls fit at ${width}px&#96; | expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) | Lihat kontrak file |
| apps/web/test/browser/responsive.spec.mjs:49 | test(&#96;QA-02 ${role} core controls fit at ${width}px&#96; | await expect(filter).toBeFocused(); | Lihat kontrak file |
| apps/web/test/browser/responsive.spec.mjs:51 | test(&#96;QA-02 ${role} core controls fit at ${width}px&#96; | expect(scan.violations.map(({ id }) => id)).toEqual([]); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:27 | alur/fixture | expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)) | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:37 | test(&#96;${role} can open its workspace module&#96; | await expect(control).toHaveAttribute('aria-current', 'page'); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:38 | test(&#96;${role} can open its workspace module&#96; | await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible(); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:40 | test(&#96;${role} can open its workspace module&#96; | await expect(page.getByRole('cell', { name: queueNumber, exact: true })).toBeVisible(); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:43 | test(&#96;${role} can open its workspace module&#96; | await expect(page.getByRole('combobox', { name: /Pilih Kunjungan/ }) | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:51 | test('browser restores the session and logout revokes it' | await expect(page.getByRole('link', { name: 'Masuk untuk membuka dashboard' })).toBeVisible(); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:54 | test('browser restores the session and logout revokes it' | await expect(page.getByText('Sesi tervalidasi: ADMIN')).toBeVisible(); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:56 | test('browser restores the session and logout revokes it' | await expect(page.getByRole('link', { name: 'Masuk untuk membuka dashboard' })).toBeVisible(); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:58 | test('browser restores the session and logout revokes it' | await expect(page.getByRole('link', { name: 'Masuk untuk membuka dashboard' })).toBeVisible(); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:70 | test(&#96;workspace and Copilot fit a ${width}px viewport&#96; | await expect(drawer).toBeVisible(); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:72 | test(&#96;workspace and Copilot fit a ${width}px viewport&#96; | expect(box.x + box.width).toBeCloseTo(width, 0); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:74 | test(&#96;workspace and Copilot fit a ${width}px viewport&#96; | expect(box.x).toBe(0); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:75 | test(&#96;workspace and Copilot fit a ${width}px viewport&#96; | expect(box.y + box.height).toBeCloseTo(900, 0); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:77 | test(&#96;workspace and Copilot fit a ${width}px viewport&#96; | expect(box.y).toBe(0); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:78 | test(&#96;workspace and Copilot fit a ${width}px viewport&#96; | expect(box.height).toBe(900); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:79 | test(&#96;workspace and Copilot fit a ${width}px viewport&#96; | expect(box.width).toBeLessThan(width); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:82 | test(&#96;workspace and Copilot fit a ${width}px viewport&#96; | expect(after.width).toBe(before.width); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:83 | test(&#96;workspace and Copilot fit a ${width}px viewport&#96; | expect(after.x).toBe(before.x); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:89 | test(&#96;workspace and Copilot fit a ${width}px viewport&#96; | await expect(trigger).toBeFocused(); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:100 | test('patient search, table and form stay usable at 320px' | await expect(table.getByRole('cell', { name: patientName })).toBeVisible(); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:103 | test('patient search, table and form stay usable at 320px' | await expect(form).toBeVisible(); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:105 | test('patient search, table and form stay usable at 320px' | await expect(form).toHaveValue('MALE'); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:114 | test('Copilot supports keyboard entry, focus containment and Escape' | await expect(clinical).toHaveAttribute('aria-current', 'page'); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:119 | test('Copilot supports keyboard entry, focus containment and Escape' | await expect(trigger).toBeFocused(); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:120 | test('Copilot supports keyboard entry, focus containment and Escape' | expect(await trigger.evaluate((node) => getComputedStyle(node).outlineStyle)).toBe('solid'); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:122 | test('Copilot supports keyboard entry, focus containment and Escape' | await expect(drawer.getByText('Model AI belum aktif.')).toBeVisible(); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:123 | test('Copilot supports keyboard entry, focus containment and Escape' | await expect(drawer.getByText(/untuk modul Rekam Medis/)).toBeVisible(); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:124 | test('Copilot supports keyboard entry, focus containment and Escape' | await expect(drawer.getByRole('textbox')).toHaveCount(0); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:126 | test('Copilot supports keyboard entry, focus containment and Escape' | await expect(close).toBeFocused(); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:130 | test('Copilot supports keyboard entry, focus containment and Escape' | expect(await drawer.evaluate((node) => node.contains(document.activeElement) &#124;&#124; | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:134 | test('Copilot supports keyboard entry, focus containment and Escape' | await expect(drawer).toBeHidden(); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:135 | test('Copilot supports keyboard entry, focus containment and Escape' | await expect(trigger).toHaveAttribute('aria-expanded', 'false'); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:136 | test('Copilot supports keyboard entry, focus containment and Escape' | await expect(trigger).toBeFocused(); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:138 | test('Copilot supports keyboard entry, focus containment and Escape' | await expect(drawer).toBeVisible(); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:140 | test('Copilot supports keyboard entry, focus containment and Escape' | await expect(clinical).not.toBeFocused(); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:142 | test('Copilot supports keyboard entry, focus containment and Escape' | await expect(trigger).toBeFocused(); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:149 | test(&#96;workspace and open Copilot pass Axe at ${width}px&#96; | await expect(page.getByRole('status')).toHaveText('Ringkasan dari API klinik'); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:153 | test(&#96;workspace and open Copilot pass Axe at ${width}px&#96; | expect((await scan()).violations).toEqual([]); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:156 | test(&#96;workspace and open Copilot pass Axe at ${width}px&#96; | await expect(drawer).toBeVisible(); | Lihat kontrak file |
| apps/web/test/browser/workspace.spec.mjs:157 | test(&#96;workspace and open Copilot pass Axe at ${width}px&#96; | expect((await scan()).violations).toEqual([]); | Lihat kontrak file |
| apps/web/test/workspace-hardening.test.mjs:8 | test('Copilot uses native modal and restores trigger focus on close', () => { | assert.match(page, /dialog\.showModal\(\)/); | Lihat kontrak file |
| apps/web/test/workspace-hardening.test.mjs:9 | test('Copilot uses native modal and restores trigger focus on close', () => { | assert.match(page, /<dialog[^>]*onClose=\{restoreCopilotFocus\}/); | Lihat kontrak file |
| apps/web/test/workspace-hardening.test.mjs:10 | test('Copilot uses native modal and restores trigger focus on close', () => { | assert.match(page, /copilotTrigger\.current\?\.focus\(\)/); | Lihat kontrak file |
| apps/web/test/workspace-hardening.test.mjs:11 | test('Copilot uses native modal and restores trigger focus on close', () => { | assert.match(page, /aria-haspopup="dialog" aria-expanded=\{copilotOpen\} aria-controls="workspace-copilot"/); | Lihat kontrak file |
| apps/web/test/workspace-hardening.test.mjs:12 | test('Copilot uses native modal and restores trigger focus on close', () => { | assert.match(page, /copilotDialog\.current\?\.close\(\)/); | Lihat kontrak file |
| apps/web/test/workspace-hardening.test.mjs:15 | test('Copilot does not resize workspace and has mobile bottom drawer', () => { | assert.match(page, /className="workspace-layout"/); | Lihat kontrak file |
| apps/web/test/workspace-hardening.test.mjs:16 | test('Copilot does not resize workspace and has mobile bottom drawer', () => { | assert.doesNotMatch(page + css, /workspace-layout--copilot/); | Lihat kontrak file |
| apps/web/test/workspace-hardening.test.mjs:17 | test('Copilot does not resize workspace and has mobile bottom drawer', () => { | assert.match(css, /\.workspace-copilot \{ position:fixed/); | Lihat kontrak file |
| apps/web/test/workspace-hardening.test.mjs:18 | test('Copilot does not resize workspace and has mobile bottom drawer', () => { | assert.match(css, /@media\(max-width:760px\) \{\s*\.workspace-copilot \{ inset:auto 0 0/); | Lihat kontrak file |
| apps/web/test/workspace-hardening.test.mjs:19 | test('Copilot does not resize workspace and has mobile bottom drawer', () => { | assert.match(css, /overflow-x:auto/); | Lihat kontrak file |
| apps/web/test/workspace-hardening.test.mjs:22 | test('Copilot remains inactive and displays readable module labels', () => { | assert.match(page, /Model AI belum aktif/); | Lihat kontrak file |
| apps/web/test/workspace-hardening.test.mjs:23 | test('Copilot remains inactive and displays readable module labels', () => { | assert.match(page, /moduleLabels\[activeTab\]/); | Lihat kontrak file |
| apps/web/test/workspace-hardening.test.mjs:24 | test('Copilot remains inactive and displays readable module labels', () => { | assert.match(page, /clinical: 'Rekam Medis'/); | Lihat kontrak file |
| apps/web/test/workspace-hardening.test.mjs:26 | test('Copilot remains inactive and displays readable module labels', () => { | assert.doesNotMatch(panel, /<input&#124;<textarea&#124;fetch\(&#124;accessToken&#124;userId/); | Lihat kontrak file |

## Trace AST input ke titik keputusan dan storage · Phase 2B.0.6

Probe TypeScript membaca setiap blob Git dari inventaris diperluas, mengambil deklarasi property DTO, method parameter bertipe DTO, referensi properti langsung pada receiver parameter dan panggilan storage di body. Nomor line menunjuk deklarasi dan referensi, bukan bukti otomatis bahwa field disimpan. Tanda — berarti tidak ada penggunaan langsung oleh parameter bertipe DTO yang terdeteksi. Field dapat diwariskan, diteruskan utuh ke service, diambil dari nested object, atau disalin ke DTO lain.

| Deklarasi | Field | Konsumen langsung |
|---|---|---|
| apps/api/src/modules/bi/dto/bi-query.dto.ts:7 (BiQueryDto) | fromDate | apps/api/src/modules/bi/bi.service.ts:26 (period) |
| apps/api/src/modules/bi/dto/bi-query.dto.ts:11 (BiQueryDto) | toDate | apps/api/src/modules/bi/bi.service.ts:27 (period) |
| apps/api/src/modules/bi/dto/bi-query.dto.ts:15 (BiQueryDto) | startDate | apps/api/src/modules/bi/bi.service.ts:26 (period) |
| apps/api/src/modules/bi/dto/bi-query.dto.ts:19 (BiQueryDto) | endDate | apps/api/src/modules/bi/bi.service.ts:27 (period) |
| apps/api/src/modules/bi/dto/bi-query.dto.ts:23 (BiQueryDto) | polyclinicId | apps/api/src/modules/bi/bi.service.ts:39 (registrationWhere), apps/api/src/modules/bi/bi.service.ts:39 (registrationWhere), apps/api/src/modules/bi/bi.service.ts:50 (paymentWhere), apps/api/src/modules/bi/bi.service.ts:50 (paymentWhere) |
| apps/api/src/modules/bi/dto/bi-query.dto.ts:27 (BiQueryDto) | payerType | apps/api/src/modules/bi/bi.service.ts:40 (registrationWhere), apps/api/src/modules/bi/bi.service.ts:40 (registrationWhere), apps/api/src/modules/bi/bi.service.ts:49 (paymentWhere), apps/api/src/modules/bi/bi.service.ts:49 (paymentWhere) |
| apps/api/src/modules/bi/dto/bi-query.dto.ts:34 (BiQueryDto) | limit | apps/api/src/modules/bi/bi.service.ts:118 (getTopDiagnoses) |
| apps/api/src/modules/bi/dto/bi-query.dto.ts:39 (ExportBiQueryDto) | dataset | apps/api/src/modules/bi/bi.service.ts:249 (exportCsv) |
| apps/api/src/modules/bil/dto/create-payment.dto.ts:16 (CreatePaymentDto) | idempotencyKey | apps/api/src/modules/bil/bil.service.ts:334 (recordPayment), apps/api/src/modules/bil/bil.service.ts:365 (recordPayment) |
| apps/api/src/modules/bil/dto/create-payment.dto.ts:19 (CreatePaymentDto) | paymentMethod | apps/api/src/modules/bil/bil.service.ts:326 (recordPayment), apps/api/src/modules/bil/bil.service.ts:339 (recordPayment), apps/api/src/modules/bil/bil.service.ts:366 (recordPayment), apps/api/src/modules/bil/bil.service.ts:380 (recordPayment) |
| apps/api/src/modules/bil/dto/create-payment.dto.ts:24 (CreatePaymentDto) | amount | apps/api/src/modules/bil/bil.service.ts:323 (recordPayment) |
| apps/api/src/modules/bil/dto/create-payment.dto.ts:29 (CreatePaymentDto) | referenceNumber | apps/api/src/modules/bil/bil.service.ts:325 (recordPayment) |
| apps/api/src/modules/bil/dto/create-payment.dto.ts:34 (CreatePaymentDto) | notes | apps/api/src/modules/bil/bil.service.ts:324 (recordPayment) |
| apps/api/src/modules/bil/dto/generate-invoice.dto.ts:6 (GenerateInvoiceDto) | registrationId | apps/api/src/modules/bil/bil.service.ts:223 (generateInvoice), apps/api/src/modules/bil/bil.service.ts:224 (generateInvoice), apps/api/src/modules/bil/bil.service.ts:228 (generateInvoice) |
| apps/api/src/modules/bil/dto/generate-invoice.dto.ts:12 (GenerateInvoiceDto) | registrationFee | apps/api/src/modules/bil/bil.service.ts:236 (generateInvoice), apps/api/src/modules/bil/bil.service.ts:237 (generateInvoice) |
| apps/api/src/modules/bil/dto/generate-invoice.dto.ts:18 (GenerateInvoiceDto) | discountAmount | apps/api/src/modules/bil/bil.service.ts:251 (generateInvoice) |
| apps/api/src/modules/bil/dto/generate-invoice.dto.ts:23 (GenerateInvoiceDto) | notes | apps/api/src/modules/bil/bil.service.ts:251 (generateInvoice) |
| apps/api/src/modules/bil/dto/invoice-query.dto.ts:6 (InvoiceQueryDto) | status | apps/api/src/modules/bil/bil.service.ts:101 (listInvoices), apps/api/src/modules/bil/bil.service.ts:101 (listInvoices), apps/api/src/modules/bil/bil.service.ts:101 (listInvoices) |
| apps/api/src/modules/bil/dto/invoice-query.dto.ts:10 (InvoiceQueryDto) | payerType | apps/api/src/modules/bil/bil.service.ts:102 (listInvoices), apps/api/src/modules/bil/bil.service.ts:102 (listInvoices) |
| apps/api/src/modules/bil/dto/invoice-query.dto.ts:14 (InvoiceQueryDto) | date | apps/api/src/modules/bil/bil.service.ts:103 (listInvoices), apps/api/src/modules/bil/bil.service.ts:104 (listInvoices) |
| apps/api/src/modules/bil/dto/invoice-query.dto.ts:19 (InvoiceQueryDto) | q | apps/api/src/modules/bil/bil.service.ts:107 (listInvoices) |
| apps/api/src/modules/bil/dto/void-invoice.dto.ts:7 (VoidInvoiceDto) | reason | apps/api/src/modules/bil/bil.controller.ts:79 (voidInvoice) |
| apps/api/src/modules/cln/dto/create-addendum.dto.ts:7 (CreateAddendumDto) | reason | apps/api/src/modules/cln/cln.service.ts:415 (createAddendum), apps/api/src/modules/cln/cln.service.ts:439 (createAddendum) |
| apps/api/src/modules/cln/dto/create-addendum.dto.ts:12 (CreateAddendumDto) | addendumNote | apps/api/src/modules/cln/cln.service.ts:416 (createAddendum) |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:25 (VitalSignInputDto) | systolicBp | — |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:31 (VitalSignInputDto) | diastolicBp | — |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:37 (VitalSignInputDto) | heartRate | — |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:43 (VitalSignInputDto) | respiratory | — |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:49 (VitalSignInputDto) | temperatureC | — |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:55 (VitalSignInputDto) | spo2 | — |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:61 (VitalSignInputDto) | weightKg | — |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:67 (VitalSignInputDto) | heightCm | — |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:73 (VitalSignInputDto) | painScale | — |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:78 (VitalSignInputDto) | notes | — |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:85 (DiagnosisInputDto) | icd10Code | — |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:90 (DiagnosisInputDto) | icd10Name | — |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:94 (DiagnosisInputDto) | diagnosisType | — |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:99 (DiagnosisInputDto) | clinicalNote | — |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:106 (ProcedureInputDto) | icd9cmCode | — |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:111 (ProcedureInputDto) | procedureName | — |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:117 (ProcedureInputDto) | quantity | — |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:122 (ProcedureInputDto) | unitPrice | — |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:127 (ProcedureInputDto) | clinicalNote | — |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:134 (ObstetricAssessmentDto) | hpht | — |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:140 (ObstetricAssessmentDto) | gravida | — |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:146 (ObstetricAssessmentDto) | para | — |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:152 (ObstetricAssessmentDto) | abortus | — |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:158 (ObstetricAssessmentDto) | gestationalAgeWeeks | — |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:164 (ObstetricAssessmentDto) | gestationalAgeDays | — |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:170 (ObstetricAssessmentDto) | fetalHeartRateBpm | — |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:176 (ObstetricAssessmentDto) | fundalHeightCm | — |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:181 (ObstetricAssessmentDto) | ultrasoundFindings | — |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:186 (UpsertEncounterDto) | registrationId | apps/api/src/modules/cln/cln.service.ts:135 (upsertEncounter) |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:191 (UpsertEncounterDto) | subjective | apps/api/src/modules/cln/cln.service.ts:121 (upsertEncounter), apps/api/src/modules/cln/cln.service.ts:162 (upsertEncounter) |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:196 (UpsertEncounterDto) | objective | apps/api/src/modules/cln/cln.service.ts:122 (upsertEncounter), apps/api/src/modules/cln/cln.service.ts:163 (upsertEncounter) |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:201 (UpsertEncounterDto) | assessment | apps/api/src/modules/cln/cln.service.ts:123 (upsertEncounter), apps/api/src/modules/cln/cln.service.ts:164 (upsertEncounter) |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:206 (UpsertEncounterDto) | plan | apps/api/src/modules/cln/cln.service.ts:124 (upsertEncounter), apps/api/src/modules/cln/cln.service.ts:165 (upsertEncounter) |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:211 (UpsertEncounterDto) | clinicalInstruction | apps/api/src/modules/cln/cln.service.ts:125 (upsertEncounter), apps/api/src/modules/cln/cln.service.ts:166 (upsertEncounter) |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:216 (UpsertEncounterDto) | followUpPlan | apps/api/src/modules/cln/cln.service.ts:126 (upsertEncounter), apps/api/src/modules/cln/cln.service.ts:167 (upsertEncounter) |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:221 (UpsertEncounterDto) | vitalSign | apps/api/src/modules/cln/cln.service.ts:218 (upsertEncounter), apps/api/src/modules/cln/cln.service.ts:219 (upsertEncounter) |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:227 (UpsertEncounterDto) | obstetricAssessment | apps/api/src/modules/cln/cln.service.ts:129 (upsertEncounter), apps/api/src/modules/cln/cln.service.ts:202 (upsertEncounter), apps/api/src/modules/cln/cln.service.ts:203 (upsertEncounter) |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:233 (UpsertEncounterDto) | diagnoses | apps/api/src/modules/cln/cln.service.ts:127 (upsertEncounter), apps/api/src/modules/cln/cln.service.ts:252 (upsertEncounter), apps/api/src/modules/cln/cln.service.ts:254 (upsertEncounter), apps/api/src/modules/cln/cln.service.ts:256 (upsertEncounter) |
| apps/api/src/modules/cln/dto/upsert-encounter.dto.ts:239 (UpsertEncounterDto) | procedures | apps/api/src/modules/cln/cln.service.ts:128 (upsertEncounter), apps/api/src/modules/cln/cln.service.ts:267 (upsertEncounter), apps/api/src/modules/cln/cln.service.ts:269 (upsertEncounter), apps/api/src/modules/cln/cln.service.ts:271 (upsertEncounter) |
| apps/api/src/modules/core/dto/create-clinic-unit.dto.ts:7 (CreateClinicUnitDto) | code | apps/api/src/modules/core/core.service.ts:236 (createClinicUnit) |
| apps/api/src/modules/core/dto/create-clinic-unit.dto.ts:12 (CreateClinicUnitDto) | name | apps/api/src/modules/core/core.service.ts:248 (createClinicUnit) |
| apps/api/src/modules/core/dto/create-clinic-unit.dto.ts:15 (CreateClinicUnitDto) | unitType | apps/api/src/modules/core/core.service.ts:249 (createClinicUnit) |
| apps/api/src/modules/core/dto/create-clinic-unit.dto.ts:20 (CreateClinicUnitDto) | bpjsCode | apps/api/src/modules/core/core.service.ts:250 (createClinicUnit) |
| apps/api/src/modules/core/dto/create-clinic-unit.dto.ts:24 (CreateClinicUnitDto) | isActive | apps/api/src/modules/core/core.service.ts:251 (createClinicUnit) |
| apps/api/src/modules/core/dto/login.dto.ts:6 (LoginDto) | username | apps/api/src/modules/core/core.controller.ts:57 (login) |
| apps/api/src/modules/core/dto/login.dto.ts:10 (LoginDto) | password | apps/api/src/modules/core/core.controller.ts:57 (login) |
| apps/api/src/modules/int-bpjs/dto/antrean-icare.dto.ts:6 (UpdateAntreanTaskDto) | registrationId | apps/api/src/modules/int-bpjs/int-bpjs.service.ts:306 (updateAntreanTask) |
| apps/api/src/modules/int-bpjs/dto/antrean-icare.dto.ts:11 (UpdateAntreanTaskDto) | kodeBooking | apps/api/src/modules/int-bpjs/int-bpjs.service.ts:313 (updateAntreanTask) |
| apps/api/src/modules/int-bpjs/dto/antrean-icare.dto.ts:17 (UpdateAntreanTaskDto) | taskId | apps/api/src/modules/int-bpjs/int-bpjs.service.ts:315 (updateAntreanTask), apps/api/src/modules/int-bpjs/int-bpjs.service.ts:315 (updateAntreanTask), apps/api/src/modules/int-bpjs/int-bpjs.service.ts:324 (updateAntreanTask), apps/api/src/modules/int-bpjs/int-bpjs.service.ts:332 (updateAntreanTask), apps/api/src/modules/int-bpjs/int-bpjs.service.ts:342 (updateAntreanTask), apps/api/src/modules/int-bpjs/int-bpjs.service.ts:347 (updateAntreanTask), apps/api/src/modules/int-bpjs/int-bpjs.service.ts:366 (updateAntreanTask), apps/api/src/modules/int-bpjs/int-bpjs.service.ts:377 (updateAntreanTask) |
| apps/api/src/modules/int-bpjs/dto/antrean-icare.dto.ts:22 (UpdateAntreanTaskDto) | timestampMs | apps/api/src/modules/int-bpjs/int-bpjs.service.ts:314 (updateAntreanTask) |
| apps/api/src/modules/int-bpjs/dto/antrean-icare.dto.ts:28 (IcareValidateDto) | noKartu | apps/api/src/modules/int-bpjs/int-bpjs.service.ts:409 (validateIcare) |
| apps/api/src/modules/int-bpjs/dto/antrean-icare.dto.ts:33 (IcareValidateDto) | kodeDokterBpjs | — |
| apps/api/src/modules/int-bpjs/dto/create-sep.dto.ts:5 (CreateSepDto) | registrationId | apps/api/src/modules/int-bpjs/int-bpjs.service.ts:168 (createSep) |
| apps/api/src/modules/int-bpjs/dto/create-sep.dto.ts:9 (CreateSepDto) | noKartu | apps/api/src/modules/int-bpjs/int-bpjs.service.ts:189 (createSep) |
| apps/api/src/modules/int-bpjs/dto/create-sep.dto.ts:14 (CreateSepDto) | nik | apps/api/src/modules/int-bpjs/int-bpjs.service.ts:190 (createSep) |
| apps/api/src/modules/int-bpjs/dto/create-sep.dto.ts:19 (CreateSepDto) | pesertaNama | apps/api/src/modules/int-bpjs/int-bpjs.service.ts:191 (createSep) |
| apps/api/src/modules/int-bpjs/dto/create-sep.dto.ts:23 (CreateSepDto) | hakKelas | apps/api/src/modules/int-bpjs/int-bpjs.service.ts:192 (createSep) |
| apps/api/src/modules/int-bpjs/dto/create-sep.dto.ts:27 (CreateSepDto) | jenisPelayanan | apps/api/src/modules/int-bpjs/int-bpjs.service.ts:193 (createSep) |
| apps/api/src/modules/int-bpjs/dto/create-sep.dto.ts:31 (CreateSepDto) | poliTujuan | apps/api/src/modules/int-bpjs/int-bpjs.service.ts:194 (createSep) |
| apps/api/src/modules/int-bpjs/dto/create-sep.dto.ts:36 (CreateSepDto) | ppkRujukan | apps/api/src/modules/int-bpjs/int-bpjs.service.ts:195 (createSep) |
| apps/api/src/modules/int-bpjs/dto/create-sep.dto.ts:41 (CreateSepDto) | noRujukan | apps/api/src/modules/int-bpjs/int-bpjs.service.ts:196 (createSep) |
| apps/api/src/modules/int-bpjs/dto/create-sep.dto.ts:45 (CreateSepDto) | tglRujukan | apps/api/src/modules/int-bpjs/int-bpjs.service.ts:197 (createSep), apps/api/src/modules/int-bpjs/int-bpjs.service.ts:197 (createSep) |
| apps/api/src/modules/int-bpjs/dto/create-sep.dto.ts:50 (CreateSepDto) | diagAwal | apps/api/src/modules/int-bpjs/int-bpjs.service.ts:198 (createSep) |
| apps/api/src/modules/int-bpjs/dto/create-sep.dto.ts:55 (CreateSepDto) | catatan | apps/api/src/modules/int-bpjs/int-bpjs.service.ts:199 (createSep) |
| apps/api/src/modules/int-bpjs/dto/create-sep.dto.ts:61 (DeleteSepDto) | deleteReason | apps/api/src/modules/int-bpjs/int-bpjs.service.ts:271 (deleteSep), apps/api/src/modules/int-bpjs/int-bpjs.service.ts:284 (deleteSep), apps/api/src/modules/int-bpjs/int-bpjs.service.ts:295 (deleteSep) |
| apps/api/src/modules/int-bpjs/dto/peserta-query.dto.ts:6 (PesertaByKartuQueryDto) | noKartu | apps/api/src/modules/int-bpjs/int-bpjs.controller.ts:49 (pesertaByKartu) |
| apps/api/src/modules/int-bpjs/dto/peserta-query.dto.ts:10 (PesertaByKartuQueryDto) | tglPelayanan | apps/api/src/modules/int-bpjs/int-bpjs.controller.ts:49 (pesertaByKartu) |
| apps/api/src/modules/int-bpjs/dto/peserta-query.dto.ts:16 (PesertaByNikQueryDto) | nik | apps/api/src/modules/int-bpjs/int-bpjs.controller.ts:55 (pesertaByNik) |
| apps/api/src/modules/int-bpjs/dto/peserta-query.dto.ts:20 (PesertaByNikQueryDto) | tglPelayanan | apps/api/src/modules/int-bpjs/int-bpjs.controller.ts:55 (pesertaByNik) |
| apps/api/src/modules/int-bpjs/dto/peserta-query.dto.ts:26 (RujukanQueryDto) | noRujukan | apps/api/src/modules/int-bpjs/int-bpjs.controller.ts:62 (rujukan) |
| apps/api/src/modules/int-bpjs/dto/peserta-query.dto.ts:33 (ParticipantLookupQueryDto) | noKartu | apps/api/src/modules/int-bpjs/int-bpjs.controller.ts:37 (participants), apps/api/src/modules/int-bpjs/int-bpjs.controller.ts:40 (participants), apps/api/src/modules/int-bpjs/int-bpjs.controller.ts:41 (participants) |
| apps/api/src/modules/int-bpjs/dto/peserta-query.dto.ts:38 (ParticipantLookupQueryDto) | nik | apps/api/src/modules/int-bpjs/int-bpjs.controller.ts:37 (participants), apps/api/src/modules/int-bpjs/int-bpjs.controller.ts:42 (participants) |
| apps/api/src/modules/int-bpjs/dto/peserta-query.dto.ts:42 (ParticipantLookupQueryDto) | tglPelayanan | apps/api/src/modules/int-bpjs/int-bpjs.controller.ts:41 (participants), apps/api/src/modules/int-bpjs/int-bpjs.controller.ts:42 (participants) |
| apps/api/src/modules/int-ss/dto/resolve-ihs.dto.ts:6 (ResolveIhsDto) | nik | apps/api/src/modules/int-ss/int-ss.service.ts:82 (resolveIhs), apps/api/src/modules/int-ss/int-ss.service.ts:86 (resolveIhs), apps/api/src/modules/int-ss/int-ss.service.ts:115 (resolveIhs) |
| apps/api/src/modules/int-ss/dto/resolve-ihs.dto.ts:10 (ResolveIhsDto) | patientId | apps/api/src/modules/int-ss/int-ss.service.ts:79 (resolveIhs), apps/api/src/modules/int-ss/int-ss.service.ts:80 (resolveIhs) |
| apps/api/src/modules/int-ss/dto/sync-resource.dto.ts:5 (SyncEncounterDto) | encounterId | apps/api/src/modules/int-ss/int-ss.service.ts:158 (syncEncounter) |
| apps/api/src/modules/int-ss/dto/sync-resource.dto.ts:10 (SyncEncounterDto) | ihsPatientId | apps/api/src/modules/int-ss/int-ss.service.ts:169 (syncEncounter) |
| apps/api/src/modules/int-ss/dto/sync-resource.dto.ts:15 (SyncMedicationDto) | prescriptionId | apps/api/src/modules/int-ss/int-ss.controller.ts:72 (syncMedication) |
| apps/api/src/modules/pat/dto/create-patient.dto.ts:17 (PatientIdentityInputDto) | identityType | — |
| apps/api/src/modules/pat/dto/create-patient.dto.ts:22 (PatientIdentityInputDto) | identityNumber | — |
| apps/api/src/modules/pat/dto/create-patient.dto.ts:26 (PatientIdentityInputDto) | isPrimary | — |
| apps/api/src/modules/pat/dto/create-patient.dto.ts:31 (PatientIdentityInputDto) | notes | — |
| apps/api/src/modules/pat/dto/create-patient.dto.ts:38 (CreatePatientDto) | fullName | apps/api/src/modules/pat/pat.service.ts:122 (createPatient) |
| apps/api/src/modules/pat/dto/create-patient.dto.ts:41 (CreatePatientDto) | gender | apps/api/src/modules/pat/pat.service.ts:123 (createPatient) |
| apps/api/src/modules/pat/dto/create-patient.dto.ts:44 (CreatePatientDto) | birthDate | apps/api/src/modules/pat/pat.service.ts:110 (createPatient) |
| apps/api/src/modules/pat/dto/create-patient.dto.ts:49 (CreatePatientDto) | phone | apps/api/src/modules/pat/pat.service.ts:125 (createPatient) |
| apps/api/src/modules/pat/dto/create-patient.dto.ts:53 (CreatePatientDto) | email | apps/api/src/modules/pat/pat.service.ts:126 (createPatient) |
| apps/api/src/modules/pat/dto/create-patient.dto.ts:58 (CreatePatientDto) | addressLine | apps/api/src/modules/pat/pat.service.ts:127 (createPatient) |
| apps/api/src/modules/pat/dto/create-patient.dto.ts:63 (CreatePatientDto) | city | apps/api/src/modules/pat/pat.service.ts:128 (createPatient) |
| apps/api/src/modules/pat/dto/create-patient.dto.ts:67 (CreatePatientDto) | bloodType | apps/api/src/modules/pat/pat.service.ts:129 (createPatient) |
| apps/api/src/modules/pat/dto/create-patient.dto.ts:71 (CreatePatientDto) | rhesus | apps/api/src/modules/pat/pat.service.ts:130 (createPatient) |
| apps/api/src/modules/pat/dto/create-patient.dto.ts:76 (CreatePatientDto) | allergiesNote | apps/api/src/modules/pat/pat.service.ts:131 (createPatient) |
| apps/api/src/modules/pat/dto/create-patient.dto.ts:80 (CreatePatientDto) | isDummy | apps/api/src/modules/pat/pat.service.ts:133 (createPatient) |
| apps/api/src/modules/pat/dto/create-patient.dto.ts:86 (CreatePatientDto) | identities | apps/api/src/modules/pat/pat.service.ts:103 (createPatient) |
| apps/api/src/modules/pat/dto/update-patient.dto.ts:8 (UpdatePatientDto) | fullName | apps/api/src/modules/pat/pat.service.ts:238 (updatePatient), apps/api/src/modules/pat/pat.service.ts:238 (updatePatient) |
| apps/api/src/modules/pat/dto/update-patient.dto.ts:12 (UpdatePatientDto) | gender | apps/api/src/modules/pat/pat.service.ts:239 (updatePatient) |
| apps/api/src/modules/pat/dto/update-patient.dto.ts:17 (UpdatePatientDto) | phone | apps/api/src/modules/pat/pat.service.ts:240 (updatePatient), apps/api/src/modules/pat/pat.service.ts:240 (updatePatient), apps/api/src/modules/pat/pat.service.ts:240 (updatePatient) |
| apps/api/src/modules/pat/dto/update-patient.dto.ts:21 (UpdatePatientDto) | email | apps/api/src/modules/pat/pat.service.ts:241 (updatePatient), apps/api/src/modules/pat/pat.service.ts:241 (updatePatient), apps/api/src/modules/pat/pat.service.ts:241 (updatePatient) |
| apps/api/src/modules/pat/dto/update-patient.dto.ts:26 (UpdatePatientDto) | addressLine | apps/api/src/modules/pat/pat.service.ts:243 (updatePatient), apps/api/src/modules/pat/pat.service.ts:244 (updatePatient), apps/api/src/modules/pat/pat.service.ts:245 (updatePatient) |
| apps/api/src/modules/pat/dto/update-patient.dto.ts:31 (UpdatePatientDto) | city | apps/api/src/modules/pat/pat.service.ts:248 (updatePatient), apps/api/src/modules/pat/pat.service.ts:248 (updatePatient), apps/api/src/modules/pat/pat.service.ts:248 (updatePatient) |
| apps/api/src/modules/pat/dto/update-patient.dto.ts:35 (UpdatePatientDto) | bloodType | apps/api/src/modules/pat/pat.service.ts:249 (updatePatient), apps/api/src/modules/pat/pat.service.ts:249 (updatePatient) |
| apps/api/src/modules/pat/dto/update-patient.dto.ts:39 (UpdatePatientDto) | rhesus | apps/api/src/modules/pat/pat.service.ts:250 (updatePatient), apps/api/src/modules/pat/pat.service.ts:250 (updatePatient) |
| apps/api/src/modules/pat/dto/update-patient.dto.ts:44 (UpdatePatientDto) | allergiesNote | apps/api/src/modules/pat/pat.service.ts:252 (updatePatient), apps/api/src/modules/pat/pat.service.ts:253 (updatePatient), apps/api/src/modules/pat/pat.service.ts:254 (updatePatient), apps/api/src/modules/pat/pat.service.ts:276 (updatePatient) |
| apps/api/src/modules/pat/dto/update-patient.dto.ts:48 (UpdatePatientDto) | isActive | apps/api/src/modules/pat/pat.service.ts:231 (updatePatient), apps/api/src/modules/pat/pat.service.ts:257 (updatePatient), apps/api/src/modules/pat/pat.service.ts:257 (updatePatient), apps/api/src/modules/pat/pat.service.ts:259 (updatePatient), apps/api/src/modules/pat/pat.service.ts:270 (updatePatient) |
| apps/api/src/modules/pat/dto/update-patient.dto.ts:53 (UpdatePatientDto) | deactivatedReason | apps/api/src/modules/pat/pat.service.ts:231 (updatePatient), apps/api/src/modules/pat/pat.service.ts:260 (updatePatient) |
| apps/api/src/modules/pha/dto/adjust-stock.dto.ts:6 (AdjustStockDto) | medicineId | apps/api/src/modules/pha/pha.controller.ts:85 (adjustStock) |
| apps/api/src/modules/pha/dto/adjust-stock.dto.ts:9 (AdjustStockDto) | batchId | apps/api/src/modules/pha/pha.service.ts:336 (adjustStock) |
| apps/api/src/modules/pha/dto/adjust-stock.dto.ts:12 (AdjustStockDto) | movementType | apps/api/src/modules/pha/pha.service.ts:331 (adjustStock), apps/api/src/modules/pha/pha.service.ts:338 (adjustStock), apps/api/src/modules/pha/pha.service.ts:354 (adjustStock), apps/api/src/modules/pha/pha.service.ts:360 (adjustStock), apps/api/src/modules/pha/pha.service.ts:364 (adjustStock) |
| apps/api/src/modules/pha/dto/adjust-stock.dto.ts:19 (AdjustStockDto) | quantityChange | apps/api/src/modules/pha/pha.service.ts:331 (adjustStock), apps/api/src/modules/pha/pha.service.ts:347 (adjustStock), apps/api/src/modules/pha/pha.service.ts:354 (adjustStock), apps/api/src/modules/pha/pha.service.ts:362 (adjustStock), apps/api/src/modules/pha/pha.service.ts:364 (adjustStock) |
| apps/api/src/modules/pha/dto/adjust-stock.dto.ts:24 (AdjustStockDto) | reason | apps/api/src/modules/pha/pha.service.ts:356 (adjustStock), apps/api/src/modules/pha/pha.service.ts:362 (adjustStock) |
| apps/api/src/modules/pha/dto/cancel-prescription.dto.ts:7 (CancelPrescriptionDto) | reason | apps/api/src/modules/pha/pha.controller.ts:138 (cancelPrescription) |
| apps/api/src/modules/pha/dto/create-medicine.dto.ts:19 (CreateMedicineDto) | code | apps/api/src/modules/pha/pha.service.ts:166 (createMedicine) |
| apps/api/src/modules/pha/dto/create-medicine.dto.ts:24 (CreateMedicineDto) | kfaCode | apps/api/src/modules/pha/pha.service.ts:183 (createMedicine) |
| apps/api/src/modules/pha/dto/create-medicine.dto.ts:29 (CreateMedicineDto) | name | apps/api/src/modules/pha/pha.service.ts:184 (createMedicine) |
| apps/api/src/modules/pha/dto/create-medicine.dto.ts:34 (CreateMedicineDto) | genericName | apps/api/src/modules/pha/pha.service.ts:185 (createMedicine) |
| apps/api/src/modules/pha/dto/create-medicine.dto.ts:38 (CreateMedicineDto) | dosageForm | apps/api/src/modules/pha/pha.service.ts:186 (createMedicine) |
| apps/api/src/modules/pha/dto/create-medicine.dto.ts:43 (CreateMedicineDto) | strength | apps/api/src/modules/pha/pha.service.ts:187 (createMedicine) |
| apps/api/src/modules/pha/dto/create-medicine.dto.ts:48 (CreateMedicineDto) | unit | apps/api/src/modules/pha/pha.service.ts:188 (createMedicine) |
| apps/api/src/modules/pha/dto/create-medicine.dto.ts:53 (CreateMedicineDto) | unitPrice | apps/api/src/modules/pha/pha.service.ts:189 (createMedicine) |
| apps/api/src/modules/pha/dto/create-medicine.dto.ts:59 (CreateMedicineDto) | minStock | apps/api/src/modules/pha/pha.service.ts:190 (createMedicine) |
| apps/api/src/modules/pha/dto/create-medicine.dto.ts:63 (CreateMedicineDto) | isFornas | apps/api/src/modules/pha/pha.service.ts:191 (createMedicine) |
| apps/api/src/modules/pha/dto/create-medicine.dto.ts:68 (CreateMedicineDto) | initialBatchNumber | apps/api/src/modules/pha/pha.service.ts:168 (createMedicine), apps/api/src/modules/pha/pha.service.ts:169 (createMedicine), apps/api/src/modules/pha/pha.service.ts:172 (createMedicine), apps/api/src/modules/pha/pha.service.ts:197 (createMedicine), apps/api/src/modules/pha/pha.service.ts:201 (createMedicine) |
| apps/api/src/modules/pha/dto/create-medicine.dto.ts:72 (CreateMedicineDto) | initialExpiredDate | apps/api/src/modules/pha/pha.service.ts:168 (createMedicine), apps/api/src/modules/pha/pha.service.ts:169 (createMedicine), apps/api/src/modules/pha/pha.service.ts:172 (createMedicine), apps/api/src/modules/pha/pha.service.ts:175 (createMedicine), apps/api/src/modules/pha/pha.service.ts:175 (createMedicine) |
| apps/api/src/modules/pha/dto/create-medicine.dto.ts:78 (CreateMedicineDto) | initialQty | apps/api/src/modules/pha/pha.service.ts:168 (createMedicine), apps/api/src/modules/pha/pha.service.ts:169 (createMedicine), apps/api/src/modules/pha/pha.service.ts:169 (createMedicine), apps/api/src/modules/pha/pha.service.ts:197 (createMedicine), apps/api/src/modules/pha/pha.service.ts:203 (createMedicine), apps/api/src/modules/pha/pha.service.ts:204 (createMedicine), apps/api/src/modules/pha/pha.service.ts:213 (createMedicine), apps/api/src/modules/pha/pha.service.ts:214 (createMedicine), apps/api/src/modules/pha/pha.service.ts:226 (createMedicine), apps/api/src/modules/pha/pha.service.ts:226 (createMedicine) |
| apps/api/src/modules/pha/dto/create-medicine.dto.ts:84 (CreateMedicineDto) | purchasePrice | apps/api/src/modules/pha/pha.service.ts:168 (createMedicine), apps/api/src/modules/pha/pha.service.ts:205 (createMedicine) |
| apps/api/src/modules/pha/dto/create-prescription.dto.ts:19 (PrescriptionItemInputDto) | medicineId | — |
| apps/api/src/modules/pha/dto/create-prescription.dto.ts:25 (PrescriptionItemInputDto) | quantity | — |
| apps/api/src/modules/pha/dto/create-prescription.dto.ts:30 (PrescriptionItemInputDto) | dosageSigna | — |
| apps/api/src/modules/pha/dto/create-prescription.dto.ts:34 (PrescriptionItemInputDto) | route | — |
| apps/api/src/modules/pha/dto/create-prescription.dto.ts:39 (PrescriptionItemInputDto) | notes | — |
| apps/api/src/modules/pha/dto/create-prescription.dto.ts:44 (CreatePrescriptionDto) | encounterId | apps/api/src/modules/pha/pha.service.ts:370 (createPrescription) |
| apps/api/src/modules/pha/dto/create-prescription.dto.ts:49 (CreatePrescriptionDto) | notes | apps/api/src/modules/pha/pha.service.ts:393 (createPrescription) |
| apps/api/src/modules/pha/dto/create-prescription.dto.ts:55 (CreatePrescriptionDto) | items | apps/api/src/modules/pha/pha.service.ts:380 (createPrescription), apps/api/src/modules/pha/pha.service.ts:396 (createPrescription) |
| apps/api/src/modules/pha/dto/receive-stock.dto.ts:8 (ReceiveStockDto) | batchNumber | apps/api/src/modules/pha/pha.service.ts:285 (receiveStock) |
| apps/api/src/modules/pha/dto/receive-stock.dto.ts:11 (ReceiveStockDto) | expiredDate | apps/api/src/modules/pha/pha.service.ts:283 (receiveStock) |
| apps/api/src/modules/pha/dto/receive-stock.dto.ts:16 (ReceiveStockDto) | quantity | apps/api/src/modules/pha/pha.service.ts:298 (receiveStock), apps/api/src/modules/pha/pha.service.ts:298 (receiveStock), apps/api/src/modules/pha/pha.service.ts:306 (receiveStock), apps/api/src/modules/pha/pha.service.ts:307 (receiveStock), apps/api/src/modules/pha/pha.service.ts:316 (receiveStock), apps/api/src/modules/pha/pha.service.ts:323 (receiveStock) |
| apps/api/src/modules/pha/dto/receive-stock.dto.ts:22 (ReceiveStockDto) | purchasePrice | apps/api/src/modules/pha/pha.service.ts:308 (receiveStock) |
| apps/api/src/modules/pha/dto/receive-stock.dto.ts:27 (ReceiveStockDto) | notes | apps/api/src/modules/pha/pha.service.ts:318 (receiveStock) |
| apps/api/src/modules/pha/dto/stock-in.dto.ts:6 (StockInDto) | medicineId | — |
| apps/api/src/modules/pha/dto/stock-in.dto.ts:11 (StockInDto) | batchNumber | — |
| apps/api/src/modules/pha/dto/stock-in.dto.ts:14 (StockInDto) | expiredDate | — |
| apps/api/src/modules/pha/dto/stock-in.dto.ts:19 (StockInDto) | quantity | — |
| apps/api/src/modules/pha/dto/stock-in.dto.ts:25 (StockInDto) | purchasePrice | — |
| apps/api/src/modules/pha/dto/stock-in.dto.ts:30 (StockInDto) | notes | — |
| apps/api/src/modules/pha/dto/update-medicine.dto.ts:19 (UpdateMedicineDto) | code | apps/api/src/modules/pha/pha.service.ts:250 (updateMedicine), apps/api/src/modules/pha/pha.service.ts:250 (updateMedicine) |
| apps/api/src/modules/pha/dto/update-medicine.dto.ts:24 (UpdateMedicineDto) | kfaCode | apps/api/src/modules/pha/pha.service.ts:251 (updateMedicine), apps/api/src/modules/pha/pha.service.ts:251 (updateMedicine) |
| apps/api/src/modules/pha/dto/update-medicine.dto.ts:30 (UpdateMedicineDto) | name | apps/api/src/modules/pha/pha.service.ts:252 (updateMedicine), apps/api/src/modules/pha/pha.service.ts:252 (updateMedicine) |
| apps/api/src/modules/pha/dto/update-medicine.dto.ts:35 (UpdateMedicineDto) | genericName | apps/api/src/modules/pha/pha.service.ts:253 (updateMedicine), apps/api/src/modules/pha/pha.service.ts:253 (updateMedicine) |
| apps/api/src/modules/pha/dto/update-medicine.dto.ts:39 (UpdateMedicineDto) | dosageForm | apps/api/src/modules/pha/pha.service.ts:254 (updateMedicine), apps/api/src/modules/pha/pha.service.ts:254 (updateMedicine) |
| apps/api/src/modules/pha/dto/update-medicine.dto.ts:44 (UpdateMedicineDto) | strength | apps/api/src/modules/pha/pha.service.ts:255 (updateMedicine), apps/api/src/modules/pha/pha.service.ts:255 (updateMedicine) |
| apps/api/src/modules/pha/dto/update-medicine.dto.ts:49 (UpdateMedicineDto) | unit | apps/api/src/modules/pha/pha.service.ts:256 (updateMedicine), apps/api/src/modules/pha/pha.service.ts:256 (updateMedicine) |
| apps/api/src/modules/pha/dto/update-medicine.dto.ts:55 (UpdateMedicineDto) | unitPrice | apps/api/src/modules/pha/pha.service.ts:257 (updateMedicine), apps/api/src/modules/pha/pha.service.ts:257 (updateMedicine) |
| apps/api/src/modules/pha/dto/update-medicine.dto.ts:61 (UpdateMedicineDto) | minStock | apps/api/src/modules/pha/pha.service.ts:258 (updateMedicine), apps/api/src/modules/pha/pha.service.ts:258 (updateMedicine) |
| apps/api/src/modules/pha/dto/update-medicine.dto.ts:65 (UpdateMedicineDto) | isFornas | apps/api/src/modules/pha/pha.service.ts:259 (updateMedicine), apps/api/src/modules/pha/pha.service.ts:259 (updateMedicine) |
| apps/api/src/modules/pha/dto/update-medicine.dto.ts:69 (UpdateMedicineDto) | isActive | apps/api/src/modules/pha/pha.service.ts:260 (updateMedicine), apps/api/src/modules/pha/pha.service.ts:260 (updateMedicine) |
| apps/api/src/modules/reg/dto/cancel-registration.dto.ts:7 (CancelRegistrationDto) | cancelReason | apps/api/src/modules/reg/reg.service.ts:337 (cancelRegistration) |
| apps/api/src/modules/reg/dto/create-appointment.dto.ts:5 (CreateAppointmentDto) | patientId | apps/api/src/modules/reg/reg.service.ts:72 (createAppointment), apps/api/src/modules/reg/reg.service.ts:90 (createAppointment) |
| apps/api/src/modules/reg/dto/create-appointment.dto.ts:8 (CreateAppointmentDto) | polyclinicId | apps/api/src/modules/reg/reg.service.ts:77 (createAppointment), apps/api/src/modules/reg/reg.service.ts:91 (createAppointment) |
| apps/api/src/modules/reg/dto/create-appointment.dto.ts:12 (CreateAppointmentDto) | practitionerId | apps/api/src/modules/reg/reg.service.ts:92 (createAppointment) |
| apps/api/src/modules/reg/dto/create-appointment.dto.ts:15 (CreateAppointmentDto) | scheduledDate | apps/api/src/modules/reg/reg.service.ts:82 (createAppointment) |
| apps/api/src/modules/reg/dto/create-appointment.dto.ts:19 (CreateAppointmentDto) | scheduledTime | apps/api/src/modules/reg/reg.service.ts:94 (createAppointment) |
| apps/api/src/modules/reg/dto/create-appointment.dto.ts:23 (CreateAppointmentDto) | payerType | apps/api/src/modules/reg/reg.service.ts:95 (createAppointment) |
| apps/api/src/modules/reg/dto/create-appointment.dto.ts:27 (CreateAppointmentDto) | bookingSource | apps/api/src/modules/reg/reg.service.ts:96 (createAppointment) |
| apps/api/src/modules/reg/dto/create-appointment.dto.ts:32 (CreateAppointmentDto) | notes | apps/api/src/modules/reg/reg.service.ts:98 (createAppointment) |
| apps/api/src/modules/reg/dto/create-registration.dto.ts:5 (CreateRegistrationDto) | patientId | apps/api/src/modules/reg/reg.service.ts:177 (createRegistration), apps/api/src/modules/reg/reg.service.ts:198 (createRegistration), apps/api/src/modules/reg/reg.service.ts:229 (createRegistration), apps/api/src/modules/reg/reg.service.ts:242 (createRegistration) |
| apps/api/src/modules/reg/dto/create-registration.dto.ts:8 (CreateRegistrationDto) | polyclinicId | apps/api/src/modules/reg/reg.service.ts:182 (createRegistration), apps/api/src/modules/reg/reg.service.ts:199 (createRegistration), apps/api/src/modules/reg/reg.service.ts:215 (createRegistration), apps/api/src/modules/reg/reg.service.ts:230 (createRegistration), apps/api/src/modules/reg/reg.service.ts:243 (createRegistration), apps/api/src/modules/reg/reg.service.ts:256 (createRegistration) |
| apps/api/src/modules/reg/dto/create-registration.dto.ts:12 (CreateRegistrationDto) | practitionerId | apps/api/src/modules/reg/reg.service.ts:244 (createRegistration) |
| apps/api/src/modules/reg/dto/create-registration.dto.ts:16 (CreateRegistrationDto) | appointmentId | apps/api/src/modules/reg/reg.service.ts:224 (createRegistration), apps/api/src/modules/reg/reg.service.ts:227 (createRegistration), apps/api/src/modules/reg/reg.service.ts:241 (createRegistration) |
| apps/api/src/modules/reg/dto/create-registration.dto.ts:20 (CreateRegistrationDto) | registrationDate | apps/api/src/modules/reg/reg.service.ts:187 (createRegistration) |
| apps/api/src/modules/reg/dto/create-registration.dto.ts:24 (CreateRegistrationDto) | visitType | apps/api/src/modules/reg/reg.service.ts:246 (createRegistration) |
| apps/api/src/modules/reg/dto/create-registration.dto.ts:28 (CreateRegistrationDto) | payerType | apps/api/src/modules/reg/reg.service.ts:248 (createRegistration) |
| apps/api/src/modules/reg/dto/create-registration.dto.ts:33 (CreateRegistrationDto) | chiefComplaint | apps/api/src/modules/reg/reg.service.ts:249 (createRegistration) |
| apps/api/src/modules/reg/dto/create-registration.dto.ts:37 (CreateRegistrationDto) | forceDuplicateSameDay | apps/api/src/modules/reg/reg.service.ts:195 (createRegistration) |
| apps/api/src/modules/reg/dto/update-queue-status.dto.ts:5 (UpdateQueueStatusDto) | status | apps/api/src/modules/reg/reg.service.ts:407 (updateQueueStatus), apps/api/src/modules/reg/reg.service.ts:411 (updateQueueStatus), apps/api/src/modules/reg/reg.service.ts:413 (updateQueueStatus), apps/api/src/modules/reg/reg.service.ts:416 (updateQueueStatus) |

| Parameter DTO | Method | Operasi storage dalam body yang sama |
|---|---|---|
| BiQueryDto | apps/api/src/modules/bi/bi.service.ts:59 (getSummary) | this.prisma.regRegistration.findMany:65, this.prisma.bilInvoice.aggregate:71, this.prisma.bilPayment.aggregate:72 |
| BiQueryDto | apps/api/src/modules/bi/bi.service.ts:94 (getVisitsByPolyclinic) | this.prisma.regRegistration.findMany:96 |
| BiQueryDto | apps/api/src/modules/bi/bi.service.ts:116 (getTopDiagnoses) | this.prisma.clnDiagnosis.groupBy:123, this.prisma.clnDiagnosis.groupBy:127 |
| BiQueryDto | apps/api/src/modules/bi/bi.service.ts:141 (getRevenueBreakdown) | this.prisma.bilInvoiceItem.groupBy:145, this.prisma.bilPayment.groupBy:150 |
| BiQueryDto | apps/api/src/modules/bi/bi.service.ts:163 (getPatientAnalytics) | this.prisma.patPatient.findMany:165 |
| BiQueryDto | apps/api/src/modules/bi/bi.service.ts:191 (getPerformance) | this.prisma.phaMedicine.findMany:197, this.prisma.intOutboxEvent.groupBy:202, this.prisma.bpjsBridgeLog.groupBy:203 |
| InvoiceQueryDto | apps/api/src/modules/bil/bil.service.ts:99 (listInvoices) | this.prisma.bilInvoice.findMany:117 |
| GenerateInvoiceDto | apps/api/src/modules/bil/bil.service.ts:221 (generateInvoice) | tx.regRegistration.findUnique:227 |
| CreatePaymentDto | apps/api/src/modules/bil/bil.service.ts:322 (recordPayment) | tx.bilInvoice.findUnique:331, tx.bilPayment.findUnique:333, tx.bilPayment.create:360, tx.bilInvoice.update:373 |
| UpsertEncounterDto | apps/api/src/modules/cln/cln.service.ts:119 (upsertEncounter) | this.prisma.regRegistration.findUnique:134, tx.clnEncounter.create:175, tx.clnEncounter.updateMany:189, tx.clnObstetricAssessment.upsert:210, tx.clnVitalSign.create:233, tx.clnDiagnosis.deleteMany:253, tx.clnDiagnosis.createMany:255, tx.clnProcedure.deleteMany:268, tx.clnProcedure.createMany:270, tx.regRegistration.update:284, tx.regQueue.update:290 |
| CreateAddendumDto | apps/api/src/modules/cln/cln.service.ts:396 (createAddendum) | this.prisma.clnEncounter.findUnique:397, tx.clnAddendum.create:412, tx.clnEncounter.update:421 |
| CreateClinicUnitDto | apps/api/src/modules/core/core.service.ts:235 (createClinicUnit) | this.prisma.coreClinicUnit.findUnique:237, this.prisma.coreClinicUnit.create:245 |
| CreateSepDto | apps/api/src/modules/int-bpjs/int-bpjs.service.ts:164 (createSep) | this.prisma.regRegistration.findUnique:167, this.prisma.bpjsSepRecord.create:185 |
| DeleteSepDto | apps/api/src/modules/int-bpjs/int-bpjs.service.ts:258 (deleteSep) | this.prisma.bpjsSepRecord.findUnique:261, this.prisma.bpjsSepRecord.update:267 |
| UpdateAntreanTaskDto | apps/api/src/modules/int-bpjs/int-bpjs.service.ts:302 (updateAntreanTask) | this.prisma.regRegistration.findUnique:305, tx.bpjsQueueTask.create:320, tx.intOutboxEvent.create:339 |
| ResolveIhsDto | apps/api/src/modules/int-ss/int-ss.service.ts:78 (resolveIhs) | this.prisma.patPatient.findUnique:80, this.prisma.patPatient.findFirst:81, this.prisma.intSsMapping.findUnique:90 |
| SyncEncounterDto | apps/api/src/modules/int-ss/int-ss.service.ts:156 (syncEncounter) | this.prisma.clnEncounter.findUnique:157 |
| CreatePatientDto | apps/api/src/modules/pat/pat.service.ts:102 (createPatient) | tx.patPatient.create:119 |
| UpdatePatientDto | apps/api/src/modules/pat/pat.service.ts:228 (updatePatient) | this.prisma.patPatient.update:235 |
| CreateMedicineDto | apps/api/src/modules/pha/pha.service.ts:165 (createMedicine) | tx.phaMedicine.create:180, tx.phaStockBatch.create:198, tx.phaStockMovement.create:208 |
| UpdateMedicineDto | apps/api/src/modules/pha/pha.service.ts:248 (updateMedicine) | tx.phaMedicine.update:264 |
| ReceiveStockDto | apps/api/src/modules/pha/pha.service.ts:282 (receiveStock) | tx.phaStockBatch.findUnique:288, tx.phaStockBatch.update:296, tx.phaStockBatch.create:301, tx.phaStockBatch.aggregate:312, tx.phaStockMovement.create:314 |
| AdjustStockDto | apps/api/src/modules/pha/pha.service.ts:330 (adjustStock) | tx.phaStockBatch.findFirst:336, tx.phaStockBatch.findUnique:345, tx.phaStockBatch.update:349, tx.phaStockBatch.aggregate:350, tx.phaStockMovement.create:352 |
| CreatePrescriptionDto | apps/api/src/modules/pha/pha.service.ts:368 (createPrescription) | this.prisma.clnEncounter.findUnique:369, this.prisma.phaMedicine.findMany:381, tx.phaPrescription.create:389 |
| CreateAppointmentDto | apps/api/src/modules/reg/reg.service.ts:71 (createAppointment) | this.prisma.patPatient.findUnique:72, this.prisma.coreClinicUnit.findUnique:77, tx.regAppointment.create:87 |
| CreateRegistrationDto | apps/api/src/modules/reg/reg.service.ts:176 (createRegistration) | this.prisma.patPatient.findUnique:177, this.prisma.coreClinicUnit.findUnique:182, tx.regRegistration.findFirst:196, tx.regQueue.aggregate:213, tx.regAppointment.updateMany:225, tx.regRegistration.create:238 |
| CancelRegistrationDto | apps/api/src/modules/reg/reg.service.ts:312 (cancelRegistration) | this.prisma.regRegistration.findUnique:313, tx.regQueue.update:327, tx.regRegistration.update:333 |
| UpdateQueueStatusDto | apps/api/src/modules/reg/reg.service.ts:392 (updateQueueStatus) | this.prisma.regQueue.findUnique:393, tx.regRegistration.update:423, tx.regQueue.update:429 |

### Interpretasi jalur berisiko tinggi

- REG memakai `patientId` dan `polyclinicId` untuk lookup, kemudian menyimpan `practitionerId` dari input, dan melewati cek duplikasi ketika `forceDuplicateSameDay` diterima. Appointment check-in membatasi status dan kecocokan pasien/poli. Bukti `reg.service.ts:176–250`.
- CLN memakai registrationId untuk menentukan pasien dan encounter. Guard service menolak bidang yang dimiliki dokter pada request NURSE; author berasal dari sesi. Write draft menggunakan predicate state dan practitioner sebelum menyimpan notes dan child records. Bukti `cln.service.ts:119–194` dan storage dalam tabel.
- PHA memakai encounterId untuk menentukan prescriber scope, memuat obat, dan membuat item resep. Update medicine merakit patch field eksplisit. Mutasi stok memvalidasi medicine/batch dan quantity dalam transaksi. Bukti `pha.service.ts:248–267,330–416`.
- BIL memakai amount/method/key dari DTO, mengunci invoice, memeriksa idempotency dan sisa tagihan sebelum mencatat pembayaran. Invoice generate menetapkan total dari nilai layanan/obat server. Bukti `bil.service.ts:221–305,322–382`.
- BPJS dan SS mengikat identifier dari DTO/param ke lookup dan payload lokal; validasi kelas tidak membuktikan relasi antar ID. BPJS menggunakan data registrasi dan pasien untuk SEP dan SS membangun payload berdasarkan encounter/prescription. Bukti `int-bpjs.service.ts:164–229` dan `int-ss.service.ts:156–302`.

Trace dataflow transitif untuk DTO turunan, aliases, nested array, nilai primitive controller, dan jalur error belum lengkap. Cakupan 198 deklarasi pada tabel tidak sama dengan 198 keputusan field terverifikasi.

## Call site frontend terhadap client API · Phase 2B.0.6

Pencocokan nama fungsi exported dengan call site JSX/TSX, ditautkan ke deklarasi. Gunakan tabel API client sebelumnya untuk langkah akhir ke handler. Pemanggilan di bawah mencakup action manual dan fetch terjadwal; call yang dilalui wrapper/hook dicatat terpisah pada audit sesi. Scan direct `fetch(` di TSX runtime tidak menemukan pemanggilan. Prototype fixture, dynamic browser APIs, callback async dan race rendering perlu dibuktikan di tingkat perilaku.

| Call site | Fungsi | Deklarasi client |
|---|---|---|
| apps/web/src/app/dashboard/page.tsx:101 | fetchClinicUnits | apps/web/src/lib/core-api.ts:116 |
| apps/web/src/app/dashboard/page.tsx:150 | fetchMedicines | apps/web/src/lib/pha-api.ts:62 |
| apps/web/src/app/dashboard/page.tsx:151 | fetchPrescriptions | apps/web/src/lib/pha-api.ts:70 |
| apps/web/src/app/dashboard/page.tsx:152 | fetchInvoices | apps/web/src/lib/bil-api.ts:53 |
| apps/web/src/app/dashboard/page.tsx:153 | fetchBpjsSeps | apps/web/src/lib/bpjs-api.ts:56 |
| apps/web/src/app/dashboard/page.tsx:154 | fetchBpjsTasks | apps/web/src/lib/bpjs-api.ts:90 |
| apps/web/src/app/dashboard/page.tsx:155 | fetchBpjsLogs | apps/web/src/lib/bpjs-api.ts:130 |
| apps/web/src/app/dashboard/page.tsx:156 | fetchSatuSehatSyncs | apps/web/src/lib/ss-api.ts:35 |
| apps/web/src/app/dashboard/page.tsx:157 | fetchExecutiveSummary | apps/web/src/lib/bi-api.ts:70 |
| apps/web/src/app/dashboard/page.tsx:158 | fetchPolyclinicVisits | apps/web/src/lib/bi-api.ts:81 |
| apps/web/src/app/dashboard/page.tsx:159 | fetchTopDiagnoses | apps/web/src/lib/bi-api.ts:92 |
| apps/web/src/app/dashboard/page.tsx:160 | fetchRevenueBreakdown | apps/web/src/lib/bi-api.ts:106 |
| apps/web/src/app/page.tsx:45 | fetchClinicUnits | apps/web/src/lib/core-api.ts:116 |
| apps/web/src/app/page.tsx:49 | fetchAuditLogs | apps/web/src/lib/core-api.ts:128 |
| apps/web/src/components/appointment-reminders.tsx:27 | fetchAppointments | apps/web/src/lib/reg-api.ts:137 |
| apps/web/src/components/appointment-reminders.tsx:50 | createAppointment | apps/web/src/lib/reg-api.ts:146 |
| apps/web/src/components/bi-panel.tsx:44 | downloadBiCsv | apps/web/src/lib/bi-api.ts:117 |
| apps/web/src/components/billing-panel.tsx:49 | generateInvoice | apps/web/src/lib/bil-api.ts:61 |
| apps/web/src/components/billing-panel.tsx:88 | recordInvoicePayment | apps/web/src/lib/bil-api.ts:77 |
| apps/web/src/components/bpjs-panel.tsx:46 | lookupBpjsByKartu | apps/web/src/lib/bpjs-api.ts:47 |
| apps/web/src/components/bpjs-panel.tsx:60 | createBpjsSep | apps/web/src/lib/bpjs-api.ts:64 |
| apps/web/src/components/bpjs-panel.tsx:83 | syncBpjsAntreanTask | apps/web/src/lib/bpjs-api.ts:98 |
| apps/web/src/components/bpjs-panel.tsx:102 | validateBpjsIcare | apps/web/src/lib/bpjs-api.ts:117 |
| apps/web/src/components/clinical-emr-panel.tsx:67 | fetchQueues | apps/web/src/lib/reg-api.ts:88 |
| apps/web/src/components/clinical-emr-panel.tsx:98 | fetchEncounterByRegistration | apps/web/src/lib/cln-api.ts:136 |
| apps/web/src/components/clinical-emr-panel.tsx:168 | upsertEncounter | apps/web/src/lib/cln-api.ts:152 |
| apps/web/src/components/clinical-emr-panel.tsx:186 | signEncounter | apps/web/src/lib/cln-api.ts:171 |
| apps/web/src/components/clinical-emr-panel.tsx:204 | createEncounterAddendum | apps/web/src/lib/cln-api.ts:183 |
| apps/web/src/components/patient-panel.tsx:34 | searchPatients | apps/web/src/lib/pat-api.ts:47 |
| apps/web/src/components/patient-panel.tsx:78 | createPatient | apps/web/src/lib/pat-api.ts:62 |
| apps/web/src/components/pharmacy-panel.tsx:55 | dispensePrescription | apps/web/src/lib/pha-api.ts:101 |
| apps/web/src/components/registration-queue-panel.tsx:50 | searchPatients | apps/web/src/lib/pat-api.ts:47 |
| apps/web/src/components/registration-queue-panel.tsx:51 | fetchQueues | apps/web/src/lib/reg-api.ts:88 |
| apps/web/src/components/registration-queue-panel.tsx:87 | createRegistration | apps/web/src/lib/reg-api.ts:69 |
| apps/web/src/components/registration-queue-panel.tsx:110 | updateQueueStatus | apps/web/src/lib/reg-api.ts:107 |
| apps/web/src/components/satusehat-panel.tsx:33 | resolveSatuSehatIhs | apps/web/src/lib/ss-api.ts:43 |
| apps/web/src/components/satusehat-panel.tsx:55 | syncSatuSehatEncounter | apps/web/src/lib/ss-api.ts:60 |
| apps/web/src/components/satusehat-panel.tsx:75 | syncSatuSehatMedication | apps/web/src/lib/ss-api.ts:76 |

## WS-01 · Trace nested dan inherited

| Input | Validator / struktur | Transformasi efektif dan write |
|---|---|---|
| UpsertEncounterDto.vitalSign | cln/dto/upsert-encounter.dto.ts:218–221, nested VitalSignInputDto | cln.service.ts:218–248: cek ada nilai, decimal untuk temperatur/berat/tinggi, notes di-trim, recordedBy dari aktor server. |
| UpsertEncounterDto.obstetricAssessment | cln/dto/upsert-encounter.dto.ts:224–227, nested ObstetricAssessmentDto | cln.service.ts:202–214: destructure hpht/ultrasound, sisa measurements disebar dari DTO, upsert berdasarkan encounterId; NURSE dibatasi sebelum lookup. |
| UpsertEncounterDto.diagnoses/procedures | cln/dto/upsert-encounter.dto.ts:230–240, nested per item | cln.service.ts:252–279: replace child rows di transaksi. Kode/nama/notes dinormalisasi; prioritas diagnosis default tergantung posisi. Quantity dan unitPrice tindakan berasal dari DTO dengan default dan unitPrice menjadi Decimal. |
| CreatePatientDto.identities | pat/dto/create-patient.dto.ts:83–86, nested per item | pat.service.ts:102–144: normalisasi identityNumber/notes, default primary, uniqueness check dan nested create dengan FK pasien server. isDummy juga dapat dipasok client pada create; actor dan MRN berasal dari server. |
| CreatePrescriptionDto.items | pha/dto/create-prescription.dto.ts:51–55, nested per item | pha.service.ts:368–416: lookup encounter dan medicine, buat parent plus items dalam transaksi; prescriber check bersyarat role, nilai harga berasal dari katalog yang dipakai layanan. |
| ExportBiQueryDto | bi/dto/bi-query.dto.ts:37 mewarisi BiQueryDto | bi.service.ts:247–266 memilih dataset lalu meneruskan filter periode, unit dan limit sesuai query dataset. Tidak ada Prisma write pada export. |

Tabel ini menambah mekanisme nested dan inheritance yang sebelumnya hilang dari indeks referensi langsung. Trace penuh belum mencakup perilaku validator pada semua nilai kosong/null, seluruh query/param primitive yang masuk Prisma, dan projection error per aturan.

## WS-02 · Entry point aksi dashboard

Daftar berikut mengikat action server ke locator client dan EP kanonik. Role historis berasal dari client bila ada, sementara penolakan backend mengikuti inventaris. Aksi edit lokal bukan grant server. Pada semua aksi, TO-BE menghapus dataset saat versi konteks berubah dan membuang hasil lama sebelum render.

| Panel | Trigger dan visibilitas AS-IS | Client dan EP | Data / kondisi |
|---|---|---|---|
| Login dan dashboard | Submit kredensial, restore otomatis, logout dan Muat Data. Dashboard butuh sesi; refresh memakai token dan fan-out tanpa filter izin. | loginCore, refreshCore, logoutCore (EP-CORE-02/03/04), fetchClinicUnits EP-CORE-06, refreshAll dashboard:136–181 | Sesi, unit, summary, billing dan integrasi. loading/failure beragam; key user id tidak mempertimbangkan role. |
| PatientPanel | Search dan create. Role membatasi beberapa aksi dan tab. | searchPatients EP-PAT-02, createPatient EP-PAT-01 | Nama, MRN, identitas. Role UI bukan filter objek. |
| RegistrationQueuePanel dan reminders | Appointment, registration, queue load dan transition. | fetchAppointments/createAppointment EP-REG-02/01, createRegistration EP-REG-04, fetchQueues/updateQueueStatus EP-REG-07/08, searchPatients EP-PAT-02 | Unit, pasien, penugasan dan state. Jangan derive eligibility hanya dari tombol. |
| ClinicalEmrPanel | Fetch by-registration, upsert, sign, addendum, create prescription. | fetchEncounterByRegistration, upsertEncounter, signEncounter, createEncounterAddendum EP-CLN-02/04/05/06; createPrescription EP-PHA-09 | Catatan klinis, vital, obstetri, diagnosis, tindakan. Tampilan state signed serta role belum membuktikan cakupan care. |
| PharmacyPanel | Dispense dan refresh. | dispensePrescription EP-PHA-11, refreshAll untuk EP-PHA-01/07 | Catalog, resep, state dispensing. Backend wajib memeriksa lokasi dan status. |
| BillingPanel | Generate invoice, record payment dan refresh. | generateInvoice EP-BIL-03, recordInvoicePayment EP-BIL-05, fetchInvoices EP-BIL-01 | Nilai invoice/pembayaran dan idempotency; kasir hanya melihat field minimum. |
| BpjsPanel | Lookup, terbitkan SEP, task dan iCare. | lookupBpjsByKartu, createBpjsSep, syncBpjsAntreanTask, validateBpjsIcare → EP-INT-BPJS-02/06/10/12 | Identitas kartu dan registrasi, status SEP/task, log. Minimisasi response harus di backend. |
| SatuSehatPanel | Resolve IHS, encounter sync, medication sync. | resolveSatuSehatIhs, syncSatuSehatEncounter, syncSatuSehatMedication → EP-INT-SS-02/04/06 | Identifier dan status integrasi. Jangan render atau simpan FHIR raw. |
| BiPanel | Filter dan export. | getJson / downloadBiCsv, EP-BI family | Agregat dan CSV. Grant export dan suppression independen. |
| Copilot / prototype | Dialog keyboard dan navigasi fixture. | NOT APPLICABLE untuk API Copilot di baseline | Copilot lokal dan inactive. Fixture route harus tetap terisolasi dari dataset klinis. |

### Locator aksi JSX

Pemetaan statis ini mencatat callback dan effect yang ditemukan. Ini membantu membedakan action lokal, auto-fetch dan submit. Matriks belum menandai setiap cabang role/loading/error per locator atau membuktikan runtime stale response/direct navigation.

| Komponen | Locator event/effect |
|---|---|
| apps/web/src/app/dashboard/page.tsx | 99 useEffect(() => {<br>109 useEffect(() => {<br>181 useEffect(() => {<br>214 <button ref={copilotTrigger} type="button" aria-haspopup="dialog" aria-expanded={copilotOpen} aria-controls="workspace-copilot" onClick={openCopilot}><br>220 onClick={handleLogout}<br>228 onClick={() => refreshAll()}<br>282 onClick={() => setActiveTab('patients')}<br>291 onClick={() => setActiveTab('registration')}<br>300 onClick={() => setActiveTab('clinical')}<br>308 onClick={() => setActiveTab('pharmacy')}<br>315 onClick={() => setActiveTab('billing')}<br>322 onClick={() => setActiveTab('bpjs')}<br>329 onClick={() => setActiveTab('satusehat')}<br>336 onClick={() => setActiveTab('bi')}<br>399 <dialog ref={copilotDialog} id="workspace-copilot" className="workspace-copilot" aria-labelledby="workspace-copilot-title" onClose={restoreCopilotFocus}><br>405 <button type="button" autoFocus onClick={() => copilotDialog.current?.close()}>Tutup panel</button> |
| apps/web/src/app/page.tsx | 42 useEffect(() => {<br>90 <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}><br>98 onChange={(e) => setUsername(e.target.value)}<br>109 onChange={(e) => setPassword(e.target.value)}<br>151 onClick={handleLogout} |
| apps/web/src/components/appointment-reminders.tsx | 25 useEffect(() => {<br>79 <form onSubmit={saveAppointment} className="flex flex-wrap items-end gap-3"><br>82 <input type="date" required min={today} value={date} disabled={saving} onChange={(event) => {<br>92 <input type="time" value={time} disabled={saving} onChange={(event) => setTime(event.target.value)} className="rounded border p-2" /><br>101 <select value={selectedId} onChange={(event) => {<br>118 <input type="checkbox" checked={permission} onChange={(event) => setPermission(event.target.checked)} /><br>122 <button type="button" disabled={!permission} onClick={copyReminder} className="rounded border px-3 py-2 disabled:opacity-50"> |
| apps/web/src/components/bi-panel.tsx | 70 onChange={(e) =><br>83 onClick={handleExport} |
| apps/web/src/components/billing-panel.tsx | 146 <form onSubmit={handleGenerate} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"><br>159 onChange={(e) => setRegistrationId(e.target.value)}<br>172 onChange={(e) => setRegistrationFee(e.target.value)}<br>186 <form onSubmit={handlePay} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"><br>195 onChange={(e) => {<br>219 onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}<br>236 onChange={(e) => setPayAmount(e.target.value)}<br>248 onChange={(e) => setReferenceNumber(e.target.value)} |
| apps/web/src/components/bpjs-panel.tsx | 125 <form onSubmit={handleLookup} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"><br>133 onChange={(e) => setNoKartuLookup(e.target.value)}<br>152 <form onSubmit={handleIcare} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"><br>160 onChange={(e) => setIcareKartu(e.target.value)}<br>179 <form onSubmit={handleCreateSep} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"><br>185 onChange={(e) => setRegIdSep(e.target.value)}<br>195 onChange={(e) => setNoKartuSep(e.target.value)}<br>203 onChange={(e) => setPoliTujuan(e.target.value)}<br>210 onChange={(e) => setDiagAwal(e.target.value)}<br>225 <form onSubmit={handleSyncTask} className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3"><br>231 onChange={(e) => setRegIdTask(e.target.value)}<br>238 onChange={(e) => setTaskId(Number(e.target.value))} |
| apps/web/src/components/clinical-emr-panel.tsx | 79 useEffect(() => {<br>83 useEffect(() => {<br>224 onClick={() => void loadQueues()}<br>242 onChange={(e) => setSelectedRegId(e.target.value)}<br>288 onSubmit={handleSaveEncounter}<br>315 onChange={(e) => setSystolicBp(e.target.value)}<br>325 onChange={(e) => setDiastolicBp(e.target.value)}<br>335 onChange={(e) => setHeartRate(e.target.value)}<br>345 onChange={(e) => setRespiratory(e.target.value)}<br>356 onChange={(e) => setTemperatureC(e.target.value)}<br>366 onChange={(e) => setSpo2(e.target.value)}<br>377 onChange={(e) => setWeightKg(e.target.value)}<br>388 onChange={(e) => setHeightCm(e.target.value)}<br>421 onChange={(e) => setSubjective(e.target.value)}<br>432 onChange={(e) => setObjective(e.target.value)}<br>443 onChange={(e) => setAssessment(e.target.value)}<br>454 onChange={(e) => setPlan(e.target.value)}<br>478 onChange={(e) => setIcd10Code(e.target.value)}<br>489 onChange={(e) => setIcd10Name(e.target.value)}<br>500 onChange={(e) => setProcedureName(e.target.value)}<br>510 onChange={(e) => setProcedurePrice(e.target.value)}<br>544 onClick={() => void handleFinalSign()}<br>564 onSubmit={handleAddendum}<br>582 onChange={(e) => setAddendumReason(e.target.value)}<br>590 onChange={(e) => setAddendumNote(e.target.value)} |
| apps/web/src/components/dashboard-sidebar.tsx | 73 onClick={() => onSelectTab(item.id)} |
| apps/web/src/components/patient-panel.tsx | 45 useEffect(() => {<br>105 <form onSubmit={handleSearch} style={{ display: 'flex', gap: 8, marginBottom: 16 }}><br>114 onChange={(e) => setSearchQuery(e.target.value)}<br>134 onSubmit={handleCreate}<br>151 onChange={(e) => setFullName(e.target.value)}<br>162 onChange={(e) => setGender(e.target.value as 'MALE' &#124; 'FEMALE' &#124; 'UNKNOWN')}<br>176 onChange={(e) => setBirthDate(e.target.value)}<br>187 onChange={(e) => setNik(e.target.value)}<br>198 onChange={(e) => setBpjsCard(e.target.value)}<br>209 onChange={(e) => setPhone(e.target.value)}<br>220 onChange={(e) => setAllergiesNote(e.target.value)} |
| apps/web/src/components/pharmacy-panel.tsx | 104 onClick={() => onRefresh()}<br>180 onClick={() => handleDispense(rx.id)}<br>207 onChange={(e) => setSearch(e.target.value)} |
| apps/web/src/components/registration-queue-panel.tsx | 66 useEffect(() => {<br>70 useEffect(() => {<br>123 onSubmit={handleRegister}<br>139 onChange={(e) => setSelectedPatientId(e.target.value)}<br>156 onChange={(e) => setSelectedPoliId(e.target.value)}<br>173 onChange={(e) => setVisitType(e.target.value as VisitType)}<br>186 onChange={(e) => setPayerType(e.target.value as PayerType)}<br>200 onChange={(e) => setChiefComplaint(e.target.value)}<br>223 onClick={() => setReloadVersion((version) => version + 1)}<br>249 onChange={(e) => setFilterPoliId(e.target.value)}<br>302 <button type="button" onClick={() => void handleStatusChange(q.id, 'CALLED')}><br>307 <button type="button" onClick={() => void handleStatusChange(q.id, 'IN_SERVICE')}><br>312 <button type="button" onClick={() => void handleStatusChange(q.id, 'DONE')}><br>317 <button type="button" onClick={() => void handleStatusChange(q.id, 'SKIPPED')}> |
| apps/web/src/components/satusehat-panel.tsx | 100 <form onSubmit={handleResolveIhs} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5"><br>107 onChange={(e) => setNik(e.target.value)}<br>114 onChange={(e) => setPatientId(e.target.value)}<br>127 <form onSubmit={handleSyncEncounter} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5"><br>133 onChange={(e) => setEncounterId(e.target.value)}<br>140 onChange={(e) => setIhsPatientId(e.target.value)}<br>153 <form onSubmit={handleSyncMedication} className="bg-white rounded-2xl border border-slate-200 p-4 space-y-2.5"><br>159 onChange={(e) => setPrescriptionId(e.target.value)} |

## Review tertarget G04 · Phase 2B.0

[Matriks dataflow DTO](rbac-dto-dataflow-matrix.md) mengaitkan 198 deklarasi, kontrak validator, 7 field warisan BI, 6 class nested, dan 52 pemakaian primitive eksplisit, termasuk tiga pembacaan cookie. Catat pemisahan antara optional pada tipe, IsOptional di runtime, dan perilaku patch. Sebagai contoh, `UpdatePatientDto.fullName` mengizinkan null lewat validator lalu `updatePatient` memanggil trim, sedangkan `phone: null` mengosongkan kolom. Pada encounter `diagnoses: null` mencapai akses length dan gagal dalam transaksi, sementara `diagnoses: []` menghapus daftar. Kesamaan tampilan input yang absennya berbeda harus dibuktikan melalui kontrak tes.

G04 **PARTIAL**. Tabel mengisi jalur utama per deklarasi. Pemetaan field per route dengan hasil spesifik saat field diabaikan, ditolak atau diubah menurut cabang konsumsi, termasuk efek coercion dan batas DB untuk tiap nilai finansial/klinis, masih memerlukan penutupan.
