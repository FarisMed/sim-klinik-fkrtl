# WP09.1–WP09.4 — Schema reconciliation checkpoint
Date: 2026-12-11
Source: apps/api/prisma/schema.prisma, blob bbc118db9ea54ef21289428c7aedb994b1c38f73, commit c81d312c9dda76452a2ea18ff55e64c5e3c8de7a.
Status: static schema review completed; runtime and database reconciliation OPEN. No migration, tests, API calls, merge or deployment.

## WP09.1–2: structural inventory
Static text inspection: 78 models, 37 enums, 428 relation fields, 214 owning FK declarations. No missing inverse, mismatched FK scalar type/nullability, duplicate field or physical column detected by the limited checks. Self relations checked excluding the originating field. ClinicUnitType is unused. This is not Prisma compiler validation or database introspection.

## WP09.3–4: authority and legacy matrix
During transition retain existing operational readers/writers; verify actual call sites in WP09.8/11. Never union old and new grants or silently overwrite conflicts. Target authority below is conditional on verified backfill and atomic cutover.

| Domain | Legacy | Target authority | Required reconciliation |
|---|---|---|---|
| Staff identity | CoreUser.fullName/email, CoreStaffProfile | CoreStaffProfile identity; CoreUser login email separate | Match by existing userId, never fuzzy name; normalize NIK, quarantine missing/conflicting identities; preserve display name |
| Staff profession | CoreStaffProfile.profession/specialty | CoreProfession, CorePosition, CoreDoctor.specialtyId | Explicit lookup; no inferred qualification |
| Licenses | CoreStaffProfile.strNumber/sipNumber, CoreUser.sipNumber | CoreProfessionalLicense | Import unverified; do not fabricate validity dates or activate practice |
| Account link | CoreStaffProfile.userId | Existing unique link until FK direction decision and migration | Preserve user IDs and historical actor references |
| Authorization | CoreUser.roleId, CoreRole.permissions, CoreUnitAssignment.roleCode | CoreUserRole, CoreRolePermission, CorePermission; scoped authorization | One policy engine; explicit deny; staff assignment never grants access |
| Unit/location | CoreClinicUnit.unitType, physicalLocation, locationIhsId | CoreClinicUnit, CoreLocation, CoreUnitLocation | Map explicit unit types; backfill organization; no assumed location |
| Practice | RegClinicSession.practitionerId, startsAt, endsAt, capacity | CoreDoctorUnit, CoreDoctorSchedule, exceptions, RegClinicSession actual | Preserve user actor IDs; doctor ID separate; do not infer recurring schedules from visits |
| Patient identity | PatPatientIdentity | Same | Normalize identityType/NIK; allow documented missing NIK; no cross-group uniqueness |
| Catalog | CoreMasterRecord JSON | CoreService/category/unit, CoreTerminologyCode where appropriate | Inventory catalog types; preserve unrelated records; explicit mapping |
| Payer | RegAppointment/RegRegistration/BilInvoice.payerType | CorePayer plus transaction snapshot | Add nullable FK later; resolve specific payer; no guessed insurer |
| Pricing | ClnProcedure.unitPrice, BilInvoiceItem.unitPrice/subtotal | CoreServiceTariff for new transactions; immutable transaction snapshots for history | Never reprice old invoices; separate claim, patient liability and fee |
| Clinical performer | ClnEncounter.practitionerId (user) | Preserve clinical responsibility; add actual staff/doctor references where needed | Do not transfer ownership on edit; validate actual performers |
| Diagnosis | ClnDiagnosis.icd10Code/name | CoreTerminologyCode for selection, historical snapshot retained | Verified version import |
| External master IDs | Organization, Staff, User, Doctor, Specialty, Unit, Location, Schedule, PhaMedicine.kfaCode | Connection-scoped typed external mappings | Backfill only known environment; conflict quarantine; no invented codes |
| FHIR transactions | IntSsMapping | IntSsMapping scoped by connection/resource type | Keep legacy unique key until callers migrated |
| BPJS transactions | BpjsSepRecord, BpjsQueueTask | Same, scoped connection | Preserve SEP/task history; reconcile environment |
| Outbox/log | IntOutboxEvent, BpjsBridgeLog | Same; IntMasterSyncLog for master sync only | Enforce idempotency, sanitize logs, preserve history |
| Audit | CoreAuditLog, scalar createdBy/updatedBy | CoreAuditLog plus explicit actor refs as appropriate | No fabricated historical actor; append-only policy |

## Findings and next gates
| ID | Priority | Evidence / gap | Action |
|---|---|---|---|
| R01 | P0 | CoreStaffProfile.nik nullable; no 16-digit check | Profile data then enforce employee requirement; patient exceptions remain |
| R02 | P0 | Duplicate identity/credential mapping fields across user/staff/doctor | Conflict report, authoritative cutover |
| R03 | P0 | Legacy and relational RBAC coexist | Permission parity and scoped negative tests before cutover |
| R04 | P0 | CoreClinicUnit.organizationId nullable; cross-org relations not enforced by simple FKs | Backfill and validate org consistency |
| R05 | P0 | Schedule/session quota, period, overlap and license checks not enforced | Transactional rules and SQL constraints |
| R06 | P0 | ClnProcedure.unitPrice default 0; no tariff snapshot FK/component snapshot | Block missing tariff on new billable services after cutover |
| R07 | P0 | Payer strings without payer FK | Explicit payer mapping; retain historical snapshots |
| R08 | P0 | Tariff approval, nonnegative sums and overlap not enforced | Transactional approval and exclusion constraints with null-safe scope |
| R09 | P0 | IntSsMapping unique localResourceType/localResourceId only | Connection-scoped uniqueness after backfill and caller migration |
| R10 | P0 | BpjsQueueTask.syncStatus default SYNCED; BpjsBridgeLog.isSuccess default true | Inspect writers; require confirmed response before success |
| R11 | P0 | PhaMedicine.isFornas default true | Verify formulary independently of KFA; inspect existing data and writers |
| R12 | P0 | Outbox idempotencyKey nullable and not unique | Define scoped deduplication and retry safety |
| R13 | P0 | JSON payload/configuration may contain sensitive data | Secret storage, allowlisted configuration, redaction, SSRF prevention |
| R14 | P0 | Cascading deletion on clinical/billing/SEP relationships | Review delete endpoints and retention; restrict destructive paths before production |
| R15 | P1 | ClinicUnitType enum unused | Reconcile existing string values before conversion |
| R16 | P0 | Audit actor fields in legacy transactions often scalar nullable | Preserve historical provenance; enforce new writes and append-only audit |
| R17 | P0 | External mapping periods and verification metadata lack enforcement | Define mapping-type cardinality, connection/system compatibility, verified actor/time |
| R18 | P1 | Terminology version exists on both system and code | Define release semantics; prevent inconsistent versions |
| R19 | P0 | No DB constraint for same staff/type license renewal, hierarchy cycles or cross-unit doctor/location consistency | Validate in service and migration constraints where feasible |
| R20 | P0 | Legacy defaults and existing data not inspected in runtime | Obtain synthetic/local DB profile, migration inventory, backend call-site matrix |

## Cutover sequence (proposal for WP09.5 onward)
1. Inventory migration history and backend reads/writes; run Prisma validation in approved local/CI environment.
2. Additive migration only; bootstrap organization and auditable migration actor; no production patient data in non-prod.
3. Deterministic backfill with dry-run counts, conflict quarantine, idempotent rerun and rollback plan.
4. Validate FK, periods, scope, price snapshots and permission parity; switch one domain at a time atomically; retain legacy read compatibility without independent writes.
5. Retire legacy columns only after reconciliation and explicit approval. Never delete historical clinical/billing records.
6. API contract verification deferred until secure VClaim, Antrol, Aplicares, referral and SATUSEHAT settings are available; no real credentials in GitHub.

## Completion boundaries
WP09.1–2 static audit complete, compiler/runtime validation pending. WP09.3–4 target authority and legacy matrix drafted; actual backfill/cutover not performed. WP09.5–13 remain open. No schema mutation in this checkpoint.
