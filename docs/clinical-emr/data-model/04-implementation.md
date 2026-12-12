# EMR-02 — Active schema implementation checkpoint
2026-12-12 | Base c8723b059192472e2c4456999533499ba11e4c70 | implementation committed; runtime NOT applied or tested.

Owner requested implementation of the approved candidate data model. Active Prisma schema contains 115 models (87 prior + 28); physical target 116 base tables including migration bookkeeping. Existing seven tables receive 27 nullable scalar columns (obstetric assessment has **8**, not 7; previous summary total 26 was incorrect). New tables contain 463 columns including PK/audit fields. Original 16 migrations untouched. Combined transactional migration `20261212120000_emr_clinical_data` because cross-group FK dependencies exist; no seed/backfill or actual patient data.

## Changes
- Resolve duplicate Prisma relation field ClnProblem.diagnosisCode by naming relation diagnosisTerminology, preserving scalar diagnosisCode and physical diagnosis_code.
- 136 explicit FK constraints, 140 named indexes (including one SQL-only partial unique current dating), 15 CHECK constraints from candidate; scope/retention triggers added.
- Lock parent rows when validating scope; enforce patient/encounter, pregnancy/fetus, report/request, document/consent, birth/caregiver links. New record scope and creator immutable. Existing registration cannot change patient once encounter exists; coverage owner immutable; encounter registration and assigned pregnancy scope immutable. Existing signed encounter cannot be edited/deleted except existing status AMENDED and audit metadata update; existing signed clinical children protected; addendum append-only. Pharmacy dispensing not blocked. New clinical records cannot be deleted, final report/document and approved dating protected; consent revocation allowed. Child source document for birth must belong to child; maternal data through relationship. These are conservative design choices, not verified clinical workflows.
- No automatic inferred data or changes to service/DTO/UI. New models not exposed by existing endpoints.

## Static validation
115 models; zero duplicate field names; all 136 new named Prisma relation pairs appear twice; FK names match SQL. No Prisma CLI, PostgreSQL execution, build, integration or behavioral test performed from chat. Static checks do not establish syntax or correctness. Local application DB is inaccessible to assistant.

## Mandatory gate (disposable synthetic DB first)
1. Synchronize branch, verify pinned Prisma 5.22.0, `prisma validate`, `prisma generate`, API build. Fix errors before any migration.
2. Provision a separate empty PostgreSQL 16 database (e.g. sim_klinik_emr_validation) with a dedicated URL supplied as process env. Confirm target name before `prisma migrate deploy`; apply all 17 migrations in isolated DB. Never use production or real patient data.
3. Execute `verify-emr-catalog.sql` using psql on isolated DB; expect 28 tables, 136 FKs, 140 indexes, 15 CHECKs, 78 new triggers and zero invalid/unvalidated catalog objects. Run Prisma diff; inspect SQL-only objects separately.
4. Test same-patient positive and cross-patient negative cases, pregnancy/fetus/USG linkage, consent/birth relationship, current dating uniqueness, finalization/addendum, concurrent scope changes, retention and legacy integration. Check existing seed/test cleanup assumptions; new retention rules may require disposable DB reset rather than deleting signed records. No test results claimed.
5. Review legacy author IDs/signature coherence before adding legacy author FKs/status checks; intentionally not added here to avoid unsafe existing-row changes. New actor FKs only. Role/permission and full clinical status/terminology validation, cross-resource semantic consistency, clinical algorithms and storage remain open. Trigger locking and races require transaction tests; grants and direct DB bypass protection still require deployment design. No clinical release on this checkpoint.
6. Only after isolated tests and owner approval, backup synthetic baseline `sim_klinik_development`, confirm target, apply migration via migrate deploy and repeat catalog/diff. No merge/deploy to main, no production migration.

## Known limitations
The SQL guard set is a first implementation, not complete lifecycle enforcement: allergy review vs active allergy reconciliation, supersession branching/version policy, maternal link verification and consent authentication, data corrections, clinical status vocabularies, user role checks, grants/TRUNCATE protection and clinical algorithm validation require service/security implementation. No legacy signed records were modified. Existing CASCADE FKs unchanged; trigger protection limits final SOAP deletion but not every administrative operation. No runtime claim of 116 tables until observed.
