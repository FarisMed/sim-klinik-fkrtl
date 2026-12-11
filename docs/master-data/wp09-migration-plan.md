# WP09.5 — PostgreSQL migration plan
2026-12-11 | Design checkpoint; not executed. Baseline schema blob bbc118db9ea54ef21289428c7aedb994b1c38f73; WP09.1–4 commit 004e4c6179ddd8a9a0e4d634ff086822cfd7b126.
Prisma 5.x and NestJS confirmed in apps/api/package.json. Exact installed version, migration directory and live database not verified.

## Gates and order
| Gate | Work | Exit evidence |
|---|---|---|
| M0 | Freeze source SHA; inventory migrations, lockfile, PostgreSQL version/extensions, backend readers/writers; compare migration history and schema | No unexplained drift; approved baseline |
| M1 | Backup and restore rehearsal in isolated synthetic database; record counts and checksums | Restore proven, no real patient data in non-prod |
| M2 | Expand only: create new tables, nullable links and indexes; bootstrap auditable migration actor and organization | Reviewed SQL, no drops or destructive defaults |
| M3 | Backfill identity, profession, position, doctor, licenses; then organization/unit/location and assignments | Deterministic crosswalk, unresolved rows quarantined |
| M4 | Backfill roles/permissions and scope in shadow mode; then schedules/sessions | No grant expansion; no inferred schedule or license validity |
| M5 | Catalog, payer, tariff and historical snapshot reconciliation | Historical invoice totals unchanged; missing prices quarantined |
| M6 | External connection/mapping backfill; preserve unknown environment as unresolved | No guessed external IDs, no outbound traffic |
| M7 | Validate constraints and reconcile counts, FK, duplicate, temporal and financial checks | Zero unresolved blockers for enabled workflows |
| M8 | Atomic domain cutover with maintenance window or controlled write freeze | Single authoritative writer per domain; parity evidence |
| M9 | Contract legacy columns in separate approved release | No remaining consumers, retention and rollback review |

## Commands for approved local/CI environment only
From apps/api with locked dependencies and isolated DATABASE_URL: npx prisma validate; npx prisma migrate status; npx prisma migrate dev --create-only --name sdm_expand (disposable development DB only). Review generated SQL and drift; never accept reset prompt on existing data. Use prisma migrate deploy only on approved isolated target after review. Never use db push or migrate reset on operational DB. Do not run these commands in this checkpoint. Verify PostgreSQL extension btree_gist availability and privilege before exclusion constraints; use reviewed SQL migrations for unsupported Prisma constraints.

## Backfill contract
Record run ID, source model/key, target key, rule version, status, reason and counts in protected migration ledger (design, not yet schema). Use unique source key, transactional batches and idempotent upsert only for deterministic matches; rerun must not duplicate or overwrite verified edits. Preserve UUIDs of existing transactions. No fuzzy name matching, fabricated NIK, expiry, actor, external code or payer. Keep legacy fields readable; conflicts stop affected domain cutover. Report aggregate counts only outside protected environment.
Reconcile source count = mapped + explicitly excluded + unresolved; record one-to-many expansions separately. Compare invoice totals, payments, outstanding balances, clinical record counts, SEP/task counts and permission tuples before/after. Missing historical price remains unknown, never retroactively reprice.
Bootstrap actor is a dedicated noninteractive migration identity with no login privilege; resolve mandatory createdBy references before inserts. Historical unknown actor remains unknown.

## Rollback
Before cutover: stop backfill, retain legacy authority, restore isolated backup or forward-fix additive migration. After cutover: freeze writes, reconcile new transactions and reverse projection before switching authority; never simply restore an old backup over newer clinical records. If reverse projection cannot preserve data, forward-fix with downtime and owner approval. Preserve outbox state; no automatic replay of external mutations. No destructive down migration. Record recovery point/time objectives with owner before production.
## Acceptance
M0–M9 evidence required; actual migration, validation, backup and restore not performed. WP09.6 constraints and WP09.7 authorization are dependencies. Production activation, merge and deployment require separate approval. API contract verification deferred until secure settings are available.
