# Architecture Decision Records (ADR) — SIM Klinik Utama FKRTL

| Attribute | Value |
|---|---|
| Document | docs/architecture-decisions.md |
| Version | 0.2 (Draft — revised after architecture review #1) |
| Date | 2026-11-30 |
| Status | **DRAFT — no decision in this file is approved** |
| Owner | Project owner (approval), ChatGPT (architecture/QA), Claude (technical review), Emergent (builder) |

> Every ADR below has status **Proposed** or **Open** until the project owner approves it explicitly (README §10 Project Governance).
> Status values: `Open` (no proposal yet) · `Proposed` (draft for review) · `Accepted` · `Rejected` · `Superseded`.

---

## ADR Index

| ID | Title | Status |
|---|---|---|
| ADR-001 | Primary database: PostgreSQL (with JSONB) | **Proposed** |
| ADR-002 | Application style: modular monolith | Proposed |
| ADR-003 | Data model aligned with HL7 FHIR R4 concepts | Proposed |
| ADR-004 | Sensitive identifiers: envelope encryption + keyed hash (blind index) | Proposed |
| ADR-005 | Append-only, hash-chained audit log | Proposed |
| ADR-006 | Ledger-based pharmacy stock and billing balances | Proposed |
| ADR-007 | Transactional outbox for all external integrations | Proposed |
| ADR-008 | Authentication: Emergent-managed auth + email 2FA, internal RBAC | Proposed |
| ADR-009 | Medical record number (No. RM) format | Open |
| ADR-010 | Production hosting location (data residency) | Open |
| ADR-011 | Documentation language | Open |

---

## ADR-001 — Primary database: PostgreSQL (with JSONB)

**Status:** Proposed (draft). **Not approved. No migration or implementation will be done until accepted.**

### Context

- The system is a clinical + financial + inventory system: strong relationships (patient → encounter → diagnosis/procedure/prescription → dispense → stock; encounter → invoice → payment → allocation; SEP → claim).
- Many flows require multi-row atomicity (dispense + stock movement; payment + allocation; patient merge).
- Reporting (management dashboard, BPJS/claims, pharmacy, finance) depends on joins and aggregates.
- Interoperability payloads (FHIR resources for SATUSEHAT, BPJS request/response bodies) are semi-structured JSON.
- The initial proposal (v0.1) suggested MongoDB because it is the database supported by the current Emergent preview environment. The review asked to evaluate PostgreSQL.

### Technical comparison

| Criterion | MongoDB | PostgreSQL (+ JSONB) | Better fit |
|---|---|---|---|
| **Referential integrity** | No foreign keys; must be enforced in application code and periodic reconciliation jobs | Native `FOREIGN KEY`, `CHECK`, `UNIQUE`, `EXCLUDE` constraints, deferrable constraints | **PostgreSQL** |
| **Transactions** | Multi-document ACID supported (replica set required); more overhead, 60 s default limit, retry logic required | Mature ACID, `SERIALIZABLE` isolation, row locks (`SELECT … FOR UPDATE`), savepoints | **PostgreSQL** |
| **Clinical data relationships** | Natural for nested documents (one FHIR resource ≈ one document); cross-entity queries need `$lookup` | Relational core for entities + JSONB for flexible clinical forms (e.g. specialty assessments) | **PostgreSQL** (hybrid) |
| **Billing** | Possible, but balances/allocations without FK and constraints are error-prone | `NUMERIC`/integer money, constraints (`amount > 0`), allocation tables with FK, exact aggregates | **PostgreSQL** |
| **Pharmacy inventory** | Ledger possible; concurrency on batch quantity needs careful atomic updates | Row-level locking on batch, `CHECK (qty_on_hand >= 0)`, ledger + balance in one transaction | **PostgreSQL** |
| **Audit** | Append-only collection possible; immutability enforced by DB user roles | Append-only table enforced by `REVOKE UPDATE/DELETE`, triggers, optional row-level security; easy partitioning by month | **PostgreSQL** (slightly) |
| **Reporting** | Aggregation pipeline; BI tools need connectors | Standard SQL, views/materialized views, window functions; every BI tool supports it | **PostgreSQL** |
| **Maintainability** | Flexible schema can drift without discipline; fewer Indonesian SIMRS engineers familiar with it | Explicit schema + versioned migrations (Alembic); widely known in Indonesian health IT | **PostgreSQL** |
| **Scalability** | Horizontal sharding built in | Vertical scaling + read replicas + partitioning; more than sufficient for a Klinik Utama (and future inpatient) | Both sufficient; MongoDB only stronger at a scale this project will not reach |
| **Flexible / interoperability payloads** | Native | JSONB with GIN indexes, JSON Schema validation in application | Both adequate |
| **Development compatibility with the current Emergent project** | **Native.** The Emergent preview and its managed deployment are built around MongoDB (`MONGO_URL`). | **Not available inside the Emergent preview.** The preview cannot run a PostgreSQL server; an **externally hosted** PostgreSQL would be required for development, testing and production. Compatibility of Emergent's managed deployment with an external PostgreSQL has **not been verified**. | **MongoDB** |

### Decision (proposed)

Adopt **PostgreSQL 16+** as the primary system of record:

- Relational tables for core entities (patient, identifiers, encounter, appointment, queue, diagnosis, procedure, medication, stock, invoice, payment, SEP, claim).
- **JSONB** only where structure legitimately varies: specialty assessment forms, FHIR payload snapshots, BPJS request/response bodies, configurable form definitions, audit `before/after` diffs.
- Versioned schema migrations (Alembic) committed to GitHub.
- Access via SQLAlchemy 2.x (async) through module repositories only.

### Consequences

Positive: strong integrity for clinical/financial/stock data; simpler reporting; closer to common SIMRS practice in Indonesia; easier external audit.

Negative / risks:

1. **Environment gap (highest risk).** Emergent's preview environment supports MongoDB only. Adopting PostgreSQL requires:
   - an external managed PostgreSQL instance (preferably in an Indonesian region) for development/testing with **dummy data only**;
   - confirmation of how the production deployment will run (Emergent managed deployment vs. self-hosted/cloud) — **to be verified before acceptance**;
   - connection credentials stored in the secret store, never in code.
2. Slightly more upfront work: schema migrations for every change.

### Alternatives considered

| Option | Summary | Why not (yet) chosen |
|---|---|---|
| A. MongoDB only (v0.1 proposal) | Native to Emergent; integrity enforced in app | Weaker integrity for billing/stock/claims; review rejected as default |
| B. **PostgreSQL + JSONB** | This proposal | Requires external hosting decision |
| C. PostgreSQL (system of record) + MongoDB (preview prototyping only) | Prototype UI on MongoDB, implement real persistence on PostgreSQL | Doubles persistence work; risk of prototype becoming production. Not recommended |

### Acceptance gate (what must be true before ADR-001 can be Accepted)

1. Project owner confirms where PostgreSQL will be hosted for dev/test and production (ADR-010).
2. Emergent build/deploy path with external PostgreSQL is confirmed feasible, or an alternative deployment path is approved.
3. Claude technical review of `docs/database-design.md` v0.2 completed.
4. Backup/restore approach for the chosen PostgreSQL hosting documented.

---

## ADR-002 — Modular monolith

**Status:** Proposed. One deployable backend, internally split into modules (CORE, PAT, SCH/REG, CLN, PHA, BIL, INT-BPJS, INT-SS, DSB). Modules own their tables (PostgreSQL schema per module, e.g. `patient.*`, `billing.*`), communicate through service interfaces and domain events, never by writing another module's tables. Can be split into services later.

## ADR-003 — FHIR-aligned data model

**Status:** Proposed. Core entities follow HL7 FHIR R4 concepts used by SATUSEHAT (Patient, Practitioner, PractitionerRole, Organization, Location, Schedule, Slot, Appointment, Encounter, Condition, Procedure, Observation, MedicationRequest, MedicationDispense, ChargeItem, Invoice, Coverage). The internal schema is relational; FHIR JSON is generated by a mapping layer, not stored as the primary record.

## ADR-004 — Sensitive identifiers: encryption + keyed hash

**Status:** Proposed.

- Values such as NIK, BPJS number, passport number, KIA number, phone numbers are stored as:
  - `value_ciphertext` — AES-256-GCM, envelope encryption (data key encrypted by a master key held in a KMS/secret store), with `key_version`;
  - `value_hmac` — **HMAC-SHA-256** over the normalized value using a separate secret "blind index" key (`hmac_key_version`), used for exact-match search and uniqueness;
  - `value_masked` — display form (e.g. `3201********0001`).
- Plain SHA-256 without a secret key is **not** allowed (NIK space is small and guessable).
- Keys are never stored in the database or in GitHub. Key rotation is supported via version columns and a re-encryption job.

## ADR-005 — Append-only audit log

**Status:** Proposed. Separate `audit` schema, insert-only for the application role (`UPDATE/DELETE` revoked), hash chain per partition, monthly partitions, medical-record access events recorded, reasons mandatory for sensitive actions. Details in `docs/architecture.md` §7.

## ADR-006 — Ledger-based stock and billing

**Status:** Proposed. Stock quantities are derived from an append-only `stock_movement` ledger with a maintained balance per batch/location updated in the same transaction. Billing balances are derived from invoice lines, payments, allocations, refunds and adjustments — never edited directly.

## ADR-007 — Transactional outbox for integrations

**Status:** Proposed. Any business transaction that must notify BPJS or SATUSEHAT writes an `integration.outbox` row in the same database transaction. A worker delivers with retries, idempotency keys and dead-letter handling. Synchronous calls are allowed only when the user needs the answer immediately (eligibility check, SEP creation, iCare).

## ADR-008 — Authentication & authorization

**Status:** Proposed. Emergent-managed authentication (email + password, optional Google) with email one-time-code 2FA; no public sign-up — staff accounts are invited/allow-listed by Super Admin. Authorization (roles, permissions, scopes, break-glass) is enforced by the backend against internal tables. Other methods (TOTP, SMS, institutional SSO) are not managed by Emergent and would need manual setup.

## ADR-009 — Medical record number format

**Status:** Open. Options: (a) 6-digit sequence `000001`; (b) 8-digit sequence; (c) year prefix `2026-000001`. Constraints regardless of choice: generated by a database sequence, unique, never reused, never derived from personal data.

## ADR-010 — Production hosting location

**Status:** Open. Health data is specific personal data under UU 27/2022. Recommendation: Indonesian data center / cloud region, confirmed with the clinic's legal/compliance. Directly affects ADR-001.

## ADR-011 — Documentation language

**Status:** Open. v0.1 drafts were written in Bahasa Indonesia; v0.2 is written in English to match README.md and the multi-AI review workflow. Owner to confirm the standard (English, Indonesian, or bilingual).
