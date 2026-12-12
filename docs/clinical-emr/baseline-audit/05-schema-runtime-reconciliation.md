# EMR-01 — Schema Runtime Reconciliation

Version 1.0 | 2026-12-12 | Audited commit: 181605e926a6a92d0ba3cc789d8ba1d409e5a3ae

Status: Baseline audit documentation; read-only evidence, no implementation changes.

## Evidence and status
Owner approved candidate sim_klinik_development; local branch reported clean and synchronized at 181605e. Runtime snapshot 2026-12-12 04:22:31.137 UTC, public, PostgreSQL 16.16, read_only=on. Prisma 5.22.0 validate passed and migrate status reported 16/16 up to date; owner reported exit code 0 after diff (command output not independently captured). Earlier sim_klinik_outpatient had two pending migrations; not baseline, not changed by audit.
Health: 0 unvalidated constraints, 0 invalid indexes, 0 not-ready indexes, 0 unfinished migrations; 16 finished, no rollback in report.

## Migration checksum reconciliation
Fetched all 16 migration.sql files from immutable GitHub commit 181605e926a6a92d0ba3cc789d8ba1d409e5a3ae; UTF-8 byte lengths matched Git tree sizes. Computed SHA-256 of returned content and CRLF-normalized variant; compared with owner snapshot checksum. SHA-256 implementation checked against known abc vector. Result: 2 exact + 14 CRLF-equivalent, 0 unmatched. CRLF equivalence is consistent with Windows checkout; no claim raw Git bytes identical to runtime checksum for those 14. No migration edits needed.

| Migration | Match |
|---|---|
| 20261203000000_initial_schema | CRLF |
| 20261204000000_integration_outbox_and_ss_mappings | CRLF |
| 20261204073000_core_login_throttle | CRLF |
| 20261205000000_remove_unverified_registration_sep | CRLF |
| 20261205001000_payment_idempotency | CRLF |
| 20261205002000_core_auth_sessions | CRLF |
| 20261205003000_obstetric_assessment | CRLF |
| 20261205004000_allow_void_invoice_replacement | CRLF |
| 20261208000000_core_session_legacy_revocation | CRLF |
| 20261209000000_outpatient_queues | CRLF |
| 20261209010000_bpjs_booking_task_key | CRLF |
| 20261209020000_finance_csv_events | CRLF |
| 20261209030000_core_unit_assignments | CRLF |
| 20261209040000_admin_master_settings | CRLF |
| 20261211110000_sdm_master_data | Exact |
| 20261211120000_patient_master_data | Exact |

## Reconciliation conclusion
PASS for target, migration history/content equivalence, catalog health, and core EMR relational existence. Prisma drift PASS per owner report, limited to Prisma-supported objects. Key PAT partial indexes and trigger names and finance triggers corroborate SQL/catalog presence; exhaustive SQL semantic equivalence (including function bodies, trigger behavior, grants, enum values and all columns/index definitions) not proven by snapshot or diff. No direct connection from assistant to local PostgreSQL. Full custom-object equivalence and synthetic transaction tests remain open; do not mark production readiness. Runtime baseline recommended accepted for EMR-02 design only.
