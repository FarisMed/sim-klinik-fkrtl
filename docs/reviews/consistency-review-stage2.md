# Documentation Consistency Review — Stage 2

| Attribute | Value |
|---|---|
| Document | docs/reviews/consistency-review-stage2.md |
| Date | 2026-11-30 |
| Scope | database-design.md v0.3, integration-specification.md v0.3, technology-stack.md v0.2 reviewed against architecture.md v0.3 (working draft), architecture-decisions.md v0.2.1, blueprint.md, README.md |
| Status | Review report — no ADR status changed; no implementation |

Severity: **P0** must fix before Phase 0/1 specs · **P1** fix before the affected module is specified · **P2** fix before go-live or later phase.

---

## 1. Repository State

| Finding | Severity |
|---|---|
| GitHub `main` contains only `README.md`, `docs/blueprint.md` and `docs/architecture.md` **v0.1 (Indonesian)**. Approval cards for v0.2/v0.3 documents were not approved, so architecture v0.3, database-design v0.3, integration-specification v0.3, architecture-decisions v0.2.1 and technology-stack v0.2 are **not yet in the repository**. | **P0** |

---

## 2. Discrepancies Between Documents

| ID | Documents | Discrepancy | Correction | Severity | Status |
|---|---|---|---|---|---|
| D-01 | ADR-002 vs architecture §2 | Module codes differ: ADR lists `SCH/REG`, `DSB`; architecture uses `SCH`, `RPT` | Use architecture v0.3 codes (`SCH`, `RPT`); update ADR-002 text | P1 | Fixed in ADR v0.2.2 |
| D-02 | architecture §2 vs database §6 | `PrescriptionIssued` published by CLN, but `medication_request` is owned by PHA (`pharmacy` schema) | PHA owns prescriptions; CLN UI calls `PHA.prescription.create()`; PHA publishes `PrescriptionIssued` | P0 | Recorded; fix in architecture v0.3.1 at next revision |
| D-03 | architecture §6 vs database §1 | Extensions: architecture lists `pg_trgm`, `pgcrypto`; database lists `pg_trgm`, `btree_gist` | Canonical list: `pg_trgm`, `btree_gist` (field encryption is done in the application, so `pgcrypto` isn't needed) | P2 | Recorded for architecture v0.3.1 |
| D-04 | database §5.2 | `encounter.registration_id` unique conflicts with sub-encounters (`part_of_encounter_id`) that share one registration | Partial unique index: unique only where `part_of_encounter_id IS NULL` | P1 | Fixed in database v0.3.1 |
| D-05 | architecture §5 | Says all lifecycles are in database §5; pharmacy/billing/claim lifecycles are in database §6.3, §7.3 and integration §6 | Reference all sections | P2 | Recorded for architecture v0.3.1 |
| D-06 | architecture v0.2 (patient banner "allergies flag") vs database | No allergy entity exists | Add `clinical.allergy_intolerance` | P0 | Fixed in database v0.3.1 |
| D-07 | database §7 | `payment_allocation` allows `payment_id` **or** `deposit_id` without a constraint | `CHECK (num_nonnulls(payment_id, deposit_id) = 1)`; same rule for `refund` | P1 | Fixed in database v0.3.1 |
| D-08 | database §7 vs §8 | BPJS share is a "receivable linked to the claim", but no receivable entity exists; BIL consumes `ClaimPaid` with nothing to settle | Add `billing.payer_receivable` (encounter/claim → expected, received, written-off) | P1 | Fixed in database v0.3.1 |
| D-09 | database §4.3 | `KIA` treated as a separate identifier namespace. **[ASSUMPTION to verify]** The Kartu Identitas Anak carries the child's NIK, so it may not be a distinct number. "KIA" also commonly means *Kesehatan Ibu dan Anak* (maternal and child health) | Treat KIA as a document type that references NIK unless the MR unit confirms otherwise; avoid the abbreviation "KIA" for maternal-child-health entities | P1 | Fixed in database v0.3.1 |
| D-10 | technology-stack v0.2 vs architecture §7, §12 | Tech stack doesn't reflect the auth adapter / OIDC fallback, worker process, S3 abstraction, containers, or the Emergent dependency register | Add a technology classification section | P1 | Fixed in technology-stack v0.3 |
| D-11 | integration §7.2 vs new clinical entities | No FHIR mapping for allergy, immunization, pregnancy/ANC, growth, diagnostic results | Add mapping rows, marked as unverified | P1 | Fixed in integration v0.3.1 |
| D-12 | blueprint (8 specs per module) vs all docs | No module specification packs exist yet (`docs/modules/`) | Create PAT and CORE spec packs in the next phase | P0 (process) | Open |

---

## 3. Gap Analysis by Focus Area

| Area | Assessment | Gaps | Priority |
|---|---|---|---|
| Patient identity | Strong: identifiers, HMAC, newborn, unidentified, merge/unmerge | KIA semantics (D-09); deceased handling workflow; patient photo (optional) | P1 |
| Appointment, registration, queue | Consistent across documents | Queue display/announcement device integration not covered; registration fee charge timing not defined | P2 |
| Encounter lifecycle | Consistent | Sub-encounter uniqueness (D-04); reopen time limit value **[OPEN]** | P1 |
| **OBGYN** | **Missing**: only `episode_of_care(ANC)` and generic forms | Pregnancy record (gravida/para/abortus, LMP/HPHT, EDD/HPL, risk factors), ANC visit data, obstetric ultrasound findings, family planning (KB) services, pregnancy outcome | **P0** (blueprint scope) |
| **Pediatrics** | **Missing** | Growth measurements (weight, length/height, head circumference) with growth-standard z-scores, immunization records, developmental screening, newborn birth data | **P0** (blueprint scope) |
| Clinical documentation | Signed-note immutability well defined | Legal status of electronic signature (TTE/certified e-signature vs. internal signing) under Permenkes 24/2022 **[OPEN – legal]**; results reporting (`diagnostic_report`) missing | P1 |
| Prescription & inventory | Detailed | Ownership (D-02); allergy check before prescribing (D-06); drug-interaction checks out of scope **[OPEN]**; purchase orders/suppliers only partial | P0 / P2 |
| Billing & payments | Detailed | Deposit/payment exclusivity (D-07); payer receivable (D-08); tax/stamp duty on receipts **[OPEN]** | P1 |
| BPJS (VClaim, Antrean, iCare, SEP, claims) | Conceptual, clearly marked unverified | Verification register empty; static IP/callback depends on deployment option; claim ↔ receivable link (D-08) | P1 |
| SATUSEHAT | Mapping, validation, outbox defined | Mapping for new clinical entities (D-11); profiles not obtained | P1 |
| RBAC & MR access | Matrix + break-glass + access log | Matrix rows needed for OBGYN/pediatric data and diagnostic results; clinic validation **[OPEN]** | P1 |
| Audit | Strong | **Technical risk:** an inline hash chain serializes all audit inserts (lock contention). Recommendation: insert rows without a chain, and let a "sealing" job compute the hash chain per partition every few minutes | P1 |
| Inpatient expansion | Adequately prepared | Admission as a separate entity (vs. JSONB) to decide at that phase | P2 |
| Reporting & BI | Views only | No KPI catalogue (definitions, sources, owners); no BI tool decision; regulatory/BPJS report list not identified **[OPEN]**; no data-retention rule for exports | P2 (P1 for KPI catalogue before dashboards) |

---

## 4. Technology Classification (summary)

| Category | Items |
|---|---|
| **Confirmed (in use now)** | GitHub repository `muhikhsan1072-glitch/sim-klinik-fkrtl` (branch `main`); Emergent preview environment (React + FastAPI + MongoDB template) as the build environment |
| **Proposed (not approved)** | PostgreSQL 16+ + JSONB, SQLAlchemy/Alembic, React/TanStack/shadcn, FastAPI worker, S3-compatible storage, KMS, Emergent-managed auth behind an adapter, Docker containers, Option B hosting |
| **Emergent-specific dependencies** | Preview environment; managed MongoDB/Atlas; Emergent-managed auth; Emergent object storage; platform scheduled tasks; platform env injection; Emergent deployment |
| **Unverified compatibility** | External PostgreSQL from preview and from Emergent deployment; Emergent auth outside Emergent; scheduled tasks outside Emergent; deployment region/data residency; static egress IP; BPJS callback hosting on Emergent |
| **Portability risks** | Auth lock-in (mitigated by adapter); storage quota/no-deletion of platform storage; no full DB export from platform; no official self-hosting guide; secrets not exported with code |

Details: `docs/technology-stack.md` v0.3 §5.

---

## 5. Prioritized Gap List

| Rank | Gap | Priority | Action |
|---|---|---|---|
| 1 | Revised documents not in GitHub | P0 | Commit all revised docs |
| 2 | OBGYN and pediatric data model missing | P0 | Entities added (database v0.3.1); clinical content to validate with specialists |
| 3 | Allergy entity missing (prescribing safety) | P0 | Added |
| 4 | Prescription ownership (D-02) | P0 | Fix in architecture v0.3.1 |
| 5 | Module specification packs (blueprint) | P0 | Next phase |
| 6 | Sub-encounter uniqueness, allocation exclusivity, payer receivable | P1 | Fixed in database v0.3.1 |
| 7 | KIA semantics | P1 | Verify with MR unit |
| 8 | Audit hash-chain contention | P1 | Sealing-job design (database v0.3.1 note) |
| 9 | FHIR mapping for new entities | P1 | Added (unverified) |
| 10 | Electronic signature legal status | P1 | Legal review |
| 11 | KPI catalogue / BI decision | P2 | Before dashboard phase |
| 12 | Provider verification register (V-01…V-08) | P1 | Before INT-BPJS / INT-SS phases |

---

## 6. Changes Made in This Review

| Document | New version | Changes |
|---|---|---|
| docs/database-design.md | 0.3.1 | D-04, D-06, D-07, D-08, D-09; OBGYN/pediatric/diagnostic entities (§5.4); audit sealing note |
| docs/integration-specification.md | 0.3.1 | D-11 mapping rows |
| docs/architecture-decisions.md | 0.2.2 | D-01 module codes (no status changed) |
| docs/technology-stack.md | 0.3 | D-10 classification section |
| docs/architecture.md | 0.3 (unchanged) | D-02, D-03, D-05 recorded for v0.3.1 to avoid rewriting the working draft |

---

## 7. Proposed Next Phase (requires owner approval)

**Phase 0-S — Specification phase (documents only, no application code):**

1. Module spec pack **CORE** (auth adapter, RBAC, audit, crypto, master data) and **PAT** (patient identity), each with the eight blueprint specifications in `docs/modules/CORE/` and `docs/modules/PAT/`.
2. Decision workshop: ADR-001 (with a PostgreSQL connectivity test using dummy data only, run after approval), ADR-009 MRN format, ADR-010 hosting, ADR-011 language, role matrix validation.
3. Clinical content validation for OBGYN and pediatric data sets with the clinic's specialists.
4. Start the administrative process for BPJS and SATUSEHAT sandbox credentials (prerequisites P-01…P-06).

Building starts only after the owner approves the spec packs and ADR-001.
