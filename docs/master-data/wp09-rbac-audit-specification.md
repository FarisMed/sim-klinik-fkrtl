# WP09.7 — RBAC and audit trail specification
2026-12-11 | Target design; not runtime implementation. Source schema blob bbc118db9ea54ef21289428c7aedb994b1c38f73.
Existing CoreUser.roleId, CoreRole.permissions JSON, CoreUnitAssignment.roleCode coexist with CoreUserRole, CoreRolePermission, CorePermission and CoreUserPermission. CoreAuditLog has actorId/moduleCode/action/entityType/entityId/metadata/IP/userAgent/createdAt. CoreAuthSession and CoreLoginThrottle exist. Backend policy behavior not verified.

## Authorization contract
Permission format module.resource.action; exact match, no implicit wildcard. Authenticate active user/session; resolve resource organization/unit from database, not request assertion; evaluate active role, permission and assignment at current instant; for scoped access require matching role AND matching unit grant for same user and role; never combine role from unit A with grant from unit B. Global permission only for explicitly designated non-unit operation; no null-scope wildcard by accident. Applicable explicit DENY wins; ALLOW override disabled until approved and tested. Deny by default. Check ownership, clinical competence, legal authority, encounter status and workflow independently. Admin role does not bypass clinical restrictions. Apply in service as well as controller; filter list/search/export queries before returning data. Audit access denial and sensitive reads.
Legacy engine remains authoritative until parity verified; shadow evaluation never grants access. Compare tuples user/role/permission/org/unit/time/resource state, including negative cases. Atomic cutover; revoke or refresh stale sessions on grant changes. Never union grants. CoreUnitAssignment.roleCode must resolve to exact role code; unknown code fails closed. Proposed future roleId FK only after reconciliation.

## Proposed minimum role matrix (not seeded; reconcile approved permission matrix)
| Role | Allowed within authorized scope | Explicit boundary |
|---|---|---|
| Registrasi | patient search/create, registration, queue, SEP workflow | No clinical sign or payment reversal |
| PMIK | record completeness, coding, authorized record review | No clinical authorship substitution |
| Dokter | assigned encounter, diagnosis, procedure, prescription, sign/addendum | No other doctor's ownership transfer; no tariff approval |
| Perawat/Bidan | assigned care, vitals, nursing/midwifery documentation | No physician sign or unauthorized prescription |
| Farmasi | prescription review, dispense, stock | No edit signed prescription or payment |
| Kasir | invoice issue, payment receipt, authorized print | No clinical edit; reversal separate permission |
| Finance | reconciliation, tariff preparation, fee review | No unilateral tariff approval or clinical edit |
| Claims/Casemix | claim preparation, coding review, authorized SEP reconciliation | No clinical signature impersonation |
| Management | aggregate reporting, designated approval | No unrestricted patient chart access by default |
| Auditor | read-only authorized audit evidence | No mutation, no unrestricted secret/payload access |
| Admin | account/master configuration, scoped grants | No clinical sign, self-escalation or secret readback |
| Integration worker | designated connection/outbox operation | Noninteractive; no general chart browsing |

Examples: reg.registration.create; cln.encounter.read; cln.encounter.sign; cln.vital-sign.create; pha.prescription.dispense; bil.payment.create; bil.payment.reverse; core.tariff.approve; core.role.assign; int.connection.configure; int.connection.activate; int.outbox.retry; audit.event.read. Exact naming and route matrix reconciled in WP09.8; no invented current endpoint coverage.

## Separation of duties
Grant administrator cannot self-escalate or grant permissions beyond delegated authority; tariff preparer cannot approve own tariff; payment reversal requires separately authorized actor and reason; production integration activation requires owner approval. Emergency access not implemented; no bypass via admin or overrides. Small-clinic staffing exceptions require explicit owner decision, audit and compensating review.
Clinical actor identity derives from authenticated account and linked staff; assigned doctor and actual signer recorded separately. Preserve signed RME; addendum with author/time/reason. No change of encounter ownership on routine save.

## Audit target
Extend existing CoreAuditLog rather than duplicate: actorId, actorType, moduleCode, action, entityType, entityId, organization/unit context, before/after or changed-field metadata, reason, IP/userAgent, session reference, correlationId, createdAt. Historical actor unknown stays null with provenance; new system actor explicitly identified. No password, token, secret, raw authorization header or unnecessary clinical payload. Sensitive read events log reference/purpose, not full chart. Record create/update/deactivate, grants/revokes, login/logout/failure, chart read/export/print, sign/addendum, prescription/dispense, invoice/payment/reversal, tariff approval, credential/config change, external sync outcome. Audit business mutation atomically with transaction; security denials recorded separately so rollback does not erase evidence. Restrict UPDATE/DELETE on audit table to no ordinary application role; protected retention/backup policy to be approved. No claim of legal compliance without review.

## Acceptance scenarios (planned WP11)
A01 unauthenticated/inactive/revoked session denied; A02 role in unit A cannot act in B; A03 cross-role scope composition denied; A04 explicit deny wins; A05 expired/revoked grant denied; A06 staff assignment alone grants nothing; A07 admin cannot sign clinical record; A08 second doctor/vital edit cannot transfer ownership; A09 signed record immutable except addendum; A10 cashier cannot reverse without permission; A11 tariff self-approval denied; A12 list/export filters scope; A13 secret never returned/logged; A14 mutation and audit atomic; A15 denied attempt survives rollback; A16 audit update/delete denied; A17 shadow parity no extra grants; A18 concurrent grant revocation invalidates stale authorization; A19 worker isolated by connection; A20 clinical/financial history cannot hard-delete.
## Open gates
Need actual endpoint/service inventory, approved granular permission matrix reconciliation, session revocation strategy, audit retention policy, staffing exception policy and secure credential implementation. No permission seeds, guards, schema modifications, tests or deployment performed.
