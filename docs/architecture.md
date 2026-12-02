# System Architecture — SIM Klinik Utama FKRTL

| Attribute | Value |
|---|---|
| Document | docs/architecture.md |
| Version | 0.3 (Draft — Architecture Review Stage 2) |
| Date | 2026-11-30 |
| Status | **PROPOSED — not approved for implementation** |
| Related | docs/architecture-decisions.md (ADRs, all Proposed/Open), docs/database-design.md, docs/integration-specification.md, docs/technology-stack.md, README.md, docs/blueprint.md |

**Labels used in this document**

| Label | Meaning |
|---|---|
| **[DECISION-PROPOSED]** | Proposed decision, linked to an ADR; not accepted |
| **[ASSUMPTION]** | Working assumption that must be validated |
| **[UNVERIFIED]** | Fact not yet confirmed (platform capability, external API behaviour) |
| **[OPEN]** | Unresolved question requiring an owner decision |
| **[RISK]** | Identified risk (see §14) |

> No real patient data in any non-production environment or AI tool (README §8). No deployment without explicit human approval (README §4).

### Revision history

| Version | Changes |
|---|---|
| 0.1 | Initial proposal (Indonesian), MongoDB suggested |
| 0.2 | PostgreSQL + JSONB proposed (ADR-001), audit/integration extended |
| 0.3 | Full module boundaries and communication, reporting, lifecycles reference, role-permission matrix, emergency access procedure, portability & Emergent dependency analysis, alternative deployment architecture, Mermaid diagrams |

---

## 1. Architecture Overview

**[DECISION-PROPOSED] ADR-002:** modular monolith — a single deployable backend application (plus one background worker process using the same codebase), internally divided into modules with strict boundaries. No microservices.

Rationale: small team, module-by-module delivery, strong transactional needs across clinical → pharmacy → billing, simpler operations and security review. Boundaries are designed so a module could later be extracted if a real need appears.

```mermaid
flowchart TB
    subgraph Clients["Clinic workstations (browser)"]
        UI["React SPA<br/>Registration · Clinical · Pharmacy · Cashier · Claims · Admin · Dashboard"]
    end

    subgraph App["Application (one codebase)"]
        API["API process (FastAPI)<br/>/api/v1"]
        WRK["Worker process<br/>outbox delivery · scheduled jobs"]
        subgraph Modules["Modules"]
            CORE["CORE<br/>identity · RBAC · audit · crypto · master data · sequences"]
            PAT["PAT<br/>patient identity"]
            SCH["SCH<br/>schedule · slot · appointment · registration · queue"]
            CLN["CLN<br/>encounter · clinical documentation · orders"]
            PHA["PHA<br/>prescription · dispensing · inventory"]
            BIL["BIL<br/>tariffs · invoices · payments"]
            BPJS["INT-BPJS<br/>VClaim · Antrean · iCare · SEP · claims"]
            SS["INT-SS<br/>SATUSEHAT FHIR"]
            RPT["RPT<br/>reporting & dashboards (read-only)"]
        end
        INT["Integration framework<br/>outbox · adapters · message log"]
    end

    subgraph Data["Data layer"]
        PG[("PostgreSQL 16+<br/>schema per module")]
        OBJ[("S3-compatible<br/>object storage")]
        KMS["Secret store / KMS"]
    end

    subgraph Ext["External systems"]
        BPJSX["BPJS Kesehatan web services"]
        SSX["SATUSEHAT Platform (FHIR R4)"]
        EK["E-Klaim INA-CBG"]
        IDP["Identity provider (staff login)"]
    end

    UI -->|HTTPS JSON| API
    UI -->|login| IDP
    API --> Modules
    WRK --> INT
    Modules --> INT
    Modules --> PG
    INT --> PG
    Modules --> OBJ
    CORE --> KMS
    INT -->|HTTPS| BPJSX
    INT -->|HTTPS| SSX
    INT -->|HTTPS / local| EK
    BPJSX -->|Antrean callbacks| API
```

---

## 2. Module Boundaries and Responsibilities

Each module **owns** its PostgreSQL schema (tables listed in `docs/database-design.md`). No module reads or writes another module's tables directly.

| Module | Responsibility | Owns schema | Public service interface (examples) | Publishes events | Consumes events |
|---|---|---|---|---|---|
| **CORE** | Users, roles, permissions, scopes, break-glass grants; organization, location, practitioner master; terminology/reference codes; sequences; settings; encryption & HMAC services; audit writer | `core`, `audit` | `authorize()`, `audit.record()`, `crypto.encrypt/hmac()`, `sequence.next()`, `practitioner.get()` | `UserDeactivated`, `RoleChanged` | — |
| **PAT** | Patient identity: demographics, identifiers, contacts, coverage, consent, duplicate detection, merge/unmerge | `patient` | `patient.get()`, `patient.find_by_identifier()`, `patient.resolve_survivor()`, `coverage.get_active()` | `PatientCreated`, `PatientUpdated`, `PatientMerged`, `PatientUnmerged`, `IdentifierVerified` | `ExternalPatientIdResolved` (from INT-SS) |
| **SCH** | Schedules, slots, appointments, registrations (walk-in and scheduled), queue tickets | `scheduling` | `appointment.book/cancel()`, `registration.open()`, `queue.issue/call()` | `AppointmentBooked/Cancelled/NoShow`, `RegistrationOpened/Cancelled`, `QueueTicketCalled/Served` | `SepCreated` (INT-BPJS), `EncounterFinished` |
| **CLN** | Encounter lifecycle, triage, observations, clinical notes (sign/addendum), diagnoses, procedures, service requests, referrals, documents | `clinical` | `encounter.open/transition()`, `condition.record()`, `procedure.record()`, `note.sign()` | `EncounterArrived/InProgress/Finished/Cancelled`, `ConditionRecorded`, `ProcedurePerformed`, `NoteSigned`, `PrescriptionIssued` | `RegistrationOpened` |
| **PHA** | Item master, units/conversions, stock locations, batches, balances, ledger, receipts, transfers, stock counts, prescriptions (medication requests), compounding, dispensing | `pharmacy` | `prescription.review()`, `dispense.execute()`, `stock.available()` | `MedicationDispensed`, `StockAdjusted`, `BatchNearExpiry` | `PrescriptionIssued` |
| **BIL** | Services catalog, effective-dated tariffs, charge items, invoices, discounts, payments, allocations, deposits, refunds, adjustments, cash sessions | `billing` | `charge.create()`, `invoice.issue()`, `payment.post/void()`, `balance.get()` | `InvoiceIssued`, `PaymentPosted/Voided`, `RefundIssued` | `ProcedurePerformed`, `MedicationDispensed`, `EncounterFinished`, `ClaimPaid` |
| **INT-BPJS** | Eligibility, referrals, SEP, control plans, Antrean sync and callback endpoints, iCare launch, claim worklist & E-Klaim, BPJS mappings | `bpjs` | `eligibility.check()`, `sep.create/update/delete()`, `icare.launch_url()`, `claim.prepare()` | `SepCreated/Updated/Deleted`, `ClaimSubmitted`, `ClaimPaid` | `RegistrationOpened`, `QueueTicketCalled`, `EncounterFinished`, `MedicationDispensed` |
| **INT-SS** | FHIR mapping, validation, SATUSEHAT IDs, delivery monitoring | `satusehat` | `satusehat.lookup_patient()`, `satusehat.lookup_practitioner()` | `ExternalPatientIdResolved` | `Encounter*`, `ConditionRecorded`, `ProcedurePerformed`, `ObservationRecorded`, `PrescriptionIssued`, `MedicationDispensed`, `PatientMerged` |
| **Integration framework** (shared technical component, part of CORE) | Outbox, delivery attempts, message log, external resource references, credential references, retry/circuit breaker | `integration` | `outbox.enqueue()`, `external_ref.get/put()` | — | — |
| **RPT** | Management dashboards and operational reports from read-only views | `reporting` (views/materialized views only) | `report.run()` | — | — |

### 2.1 Module dependency rules

```mermaid
flowchart LR
    CORE --> PAT
    CORE --> SCH
    CORE --> CLN
    CORE --> PHA
    CORE --> BIL
    PAT --> SCH
    SCH --> CLN
    CLN --> PHA
    CLN --> BIL
    PHA --> BIL
    SCH -.events.-> BPJS[INT-BPJS]
    CLN -.events.-> BPJS
    BIL -.events.-> BPJS
    PAT -.events.-> SS[INT-SS]
    CLN -.events.-> SS
    PHA -.events.-> SS
    RPT[(RPT read-only views)] -.reads.- PAT & SCH & CLN & PHA & BIL & BPJS
```

- Solid arrow = allowed synchronous service call direction (lower layer never calls a higher one).
- Dotted arrow = event-driven (publisher does not know the consumer).
- Integration modules never call business modules' repositories; they call public services or react to events.
- **[ASSUMPTION]** Dependency rules will be enforced by an automated import-linter test in CI.

---

## 3. Module Communication

| Mechanism | When used | Guarantees |
|---|---|---|
| **In-process service call** | Caller needs an immediate answer in the same request (e.g. SCH asks PAT for a patient; PHA asks BIL to create a charge inside the dispense transaction) | Same DB transaction possible; typed interfaces |
| **Domain event (in-process, after commit)** | Reactions that are not required for the user's request to succeed (e.g. update dashboard counters) | At-most-once; must be idempotent |
| **Transactional outbox** | Anything that must happen reliably even if the process crashes: all external integrations, and cross-module reactions that must not be lost (e.g. `EncounterFinished` → BIL draft invoice) | Row written in the same transaction as the business change; worker delivers at-least-once; consumers idempotent (ADR-007) |
| **Reporting views** | Dashboards and reports | Read-only; never used for writes |

```mermaid
sequenceDiagram
    autonumber
    participant UI as Pharmacist UI
    participant PHA as PHA service
    participant BIL as BIL service
    participant DB as PostgreSQL
    participant W as Worker
    participant SS as INT-SS adapter

    UI->>PHA: POST /api/v1/dispenses (Idempotency-Key)
    PHA->>DB: BEGIN
    PHA->>DB: lock stock_balance rows (FOR UPDATE)
    PHA->>DB: insert dispense + lines + stock_movements, update balances
    PHA->>BIL: charge.create(dispense lines)
    BIL->>DB: insert charge_items
    PHA->>DB: insert audit.event + outbox(MedicationDispensed)
    PHA->>DB: COMMIT
    PHA-->>UI: 201 Created
    W->>DB: poll outbox (pending)
    W->>SS: map + validate + send MedicationDispense
    SS-->>W: external id / error
    W->>DB: store external_resource_ref, attempt, status
```

---

## 4. Frontend Architecture

- React SPA; React Router; TanStack Query (server state); React Hook Form + Zod (forms); Tailwind + shadcn/ui.
- Folder structure: `src/app` (routes, layout, providers) · `src/core` (API client, auth adapter, permission helpers, i18n, formatters) · `src/components/ui` · `src/components/shared` (PatientBanner, PatientSearch, MaskedIdentifier, StatusBadge, AuditInfo) · `src/modules/<module>/` (pages, components, hooks, api).
- **Auth adapter** in `src/core/auth` isolates the identity provider SDK (portability, §12).
- Rules: modules don't import each other's internals; permission-aware rendering (backend still enforces); **patient banner** on all clinical screens; masked identifiers with audited reveal; no patient data in browser storage; idle lock on shared workstations; server-side print templates; Bahasa Indonesia UI by default (i18n-ready); desktop-first.

## 5. Backend Architecture

- FastAPI (Python 3.11+), Pydantic v2; **[DECISION-PROPOSED]** SQLAlchemy 2.x async + Alembic (if ADR-001 accepted).
- Layout: `backend/app/core/` (config, db, auth adapter, rbac, audit, crypto, sequences, events, errors) · `backend/app/modules/<module>/` (`router.py`, `service.py`, `repository.py`, `models.py`, `schemas.py`, `events.py`, `permissions.py`, `state_machines.py`) · `backend/app/integration/` (framework + adapters) · `backend/worker.py`.
- Layers: router (HTTP, validation, permission dependency) → service (rules, state machine, transaction, audit, outbox) → repository (only DB access for the module's schema).
- API standards: `/api/v1`; plural kebab-case; pagination (max 100); error format `{error:{code,message,details}}`; `Idempotency-Key` on create/financial endpoints; optimistic locking via `row_version` (`If-Match`); UTC ISO 8601; OpenAPI.
- **State machines**: each lifecycle entity (appointment, registration, queue ticket, encounter, note, prescription, dispense, invoice, payment, claim) has an explicit transition table in code; invalid transitions are rejected and every transition is audited. Lifecycles are documented in `docs/database-design.md` §5.

## 6. Database Architecture

Summary — details in `docs/database-design.md`.

- **[DECISION-PROPOSED] ADR-001:** PostgreSQL 16+ with JSONB (still under evaluation; acceptance gate in ADR-001).
- Schema per module; UUID primary keys (no personal identifiers as keys); FK/CHECK/partial-unique constraints; sequences for business numbers; no hard deletes on protected tables.
- **Portable by design:** standard PostgreSQL only (extensions limited to `pg_trgm`, `pgcrypto` optional — both available on all major managed PostgreSQL services **[ASSUMPTION]**); no dependency on Emergent-managed database infrastructure.
- DB roles: `app_rw` (no DELETE on protected tables; INSERT-only on `audit`), `app_report` (read-only on `reporting` views with masked identifiers), `app_migrate` (DDL; CI only).

## 7. Authentication

- **[DECISION-PROPOSED] ADR-008:** Emergent-managed authentication (email + password, optional Google) with email one-time-code 2FA; no public sign-up; staff are invited/allow-listed.
- **[UNVERIFIED]** Emergent support could not confirm that Emergent-managed auth works for a deployment **outside** Emergent. Therefore:
  - **[DECISION-PROPOSED]** Authentication is accessed only through an **auth adapter** (backend: token verification interface; frontend: login adapter). The internal `core.user` table (status, roles, scopes) is the source of truth for authorization.
  - Replacement candidates if needed: self-hosted Keycloak (OIDC) or another OIDC provider. Other methods (TOTP, SMS, institutional SSO) are not managed by Emergent and require manual setup.
- Sessions: short-lived tokens; idle timeout 15–30 min; offboarding by deactivating `core.user` (immediate effect).

## 8. Authorization (RBAC)

- Model: `user ↔ role` (many-to-many, optional scope: organization / location / polyclinic) `↔ permission`.
- Permission format `<module>.<resource>.<action>`; default deny; each endpoint declares its permission (CI test).
- **Relationship-based check for clinical data:** doctors/nurses/midwives can read the clinical record of a patient when they have an active or recent encounter relationship (configurable window, e.g. encounters they participated in, or patients registered to their polyclinic today). Outside that → break-glass (§9.3).

### 8.1 Role–permission matrix (draft)

Legend: **F** full · **C** create · **R** read · **U** update · **A** approve · **S** sign · **M** masked read only · **—** none · **BG** break-glass only.

| Capability | Super Admin | Registration | Medical Records (PMIK) | Doctor | Nurse | Midwife | Pharmacist | Pharmacy Tech | Cashier | Finance Supervisor | Claims/Casemix | Management | Auditor |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Users, roles, settings | F | — | — | — | — | — | — | — | — | — | — | — | R |
| Master data (locations, practitioners, services) | F | R | R | R | R | R | R | R | R | R | R | R | R |
| Patient search & demographics | M | C R U | C R U | R | R | R | R | R | M | M | R | — | — |
| Reveal NIK/BPJS/passport | — | R (audited) | R (audited) | R (audited) | — | — | — | — | — | — | R (audited) | — | — |
| Identity correction | — | — | U + reason | — | — | — | — | — | — | — | — | — | — |
| Duplicate review / merge | — | — | C (merge) | — | — | — | — | — | — | — | — | — | — |
| Unmerge | — | — | C (requester) | — | — | — | — | — | — | — | — | — | — |
| Unmerge approval (second person) | — | — | A (different user) | — | — | — | — | — | — | — | — | — | — |
| Schedules & slots | F | R | R | R (own) | R | R | — | — | — | — | — | R | — |
| Appointment / registration / queue | — | C R U | C R U | R | R U (call) | R U (call) | R (pharmacy queue) | R U (pharmacy queue) | R | — | R | — | — |
| BPJS eligibility / SEP create | — | C R | C R | R | — | — | — | — | — | — | R | — | — |
| SEP update / delete | — | — | U + reason | — | — | — | — | — | — | — | U + reason | — | — |
| Triage & vital signs | — | — | R | R | C R U | C R U | — | — | — | — | — | — | — |
| Clinical notes | BG | — | R | C R U S | C R U S (nursing) | C R U S (midwifery/ANC) | R (relevant) | — | — | — | R (claims) | — | — |
| Addendum to signed note | — | — | — | C (own/encounter) | C (own) | C (own) | — | — | — | — | — | — | — |
| Diagnoses / procedures | — | — | R | C R U | R | R | R | — | — | — | R | — | — |
| Prescriptions | — | — | R | C R U | R | C R (as permitted) | R U (review) | R | — | — | R | — | — |
| iCare history | — | — | — | R (active encounter) | — | — | — | — | — | — | — | — | — |
| Dispensing | — | — | — | — | — | — | C R | C R (supervised) | — | — | — | — | — |
| Stock receipt / transfer | — | — | — | — | — | — | C R | C R | — | — | — | R | — |
| Stock count & adjustment | — | — | — | — | — | — | C | C | — | — | — | — | — |
| Stock adjustment approval | — | — | — | — | — | — | A (different user) | — | — | — | — | — | — |
| Tariffs | — | — | — | — | — | — | — | — | R | C R U | R | R | R |
| Invoices & payments | — | — | — | — | — | — | — | — | C R | R | R | — | — |
| Discount ≤ threshold | — | — | — | — | — | — | — | — | C | C | — | — | — |
| Discount > threshold / void / refund | — | — | — | — | — | — | — | — | C (request) | A | — | — | — |
| Cash session close / verify | — | — | — | — | — | — | — | — | C (close) | A (verify) | — | — | — |
| Claims worklist, coding, submission | — | — | R | — | — | — | — | — | — | R | F | R | — |
| Integration monitor & work queues | R | R (registration items) | R | — | — | — | R (pharmacy items) | — | — | — | R | — | — |
| Dashboards (aggregated) | — | — | R | R (own) | — | — | R (pharmacy) | — | — | R (finance) | R (claims) | R | — |
| Audit reports | — | — | R (patient-scoped) | — | — | — | — | — | — | — | — | — | R |

**[OPEN]** The clinic must validate this matrix (e.g. whether midwives may prescribe within their competence, which tech-level staff may dispense, discount thresholds).

Rules: segregation of duties (requester ≠ approver: void, refund, discount above threshold, stock adjustment, unmerge); Super Admin has **no** default access to clinical content; all role changes audited.

---

## 9. Audit, Access Logging, Encryption and Emergency Access

### 9.1 Audit logging (ADR-005, Proposed)

| Requirement | Design |
|---|---|
| User attribution | `actor_user_id`, role at the time, `on_behalf_of`, session id, IP, user agent, `request_id` |
| Resource tracking | `resource_type`, `resource_id`, `patient_id` (for patient-centric reports) |
| Before/after | JSONB diffs for updates and status transitions; sensitive fields masked/HMAC only |
| Reason | Mandatory for identity correction, merge/unmerge, SEP update/delete, void, refund, discount above threshold, stock adjustment, note addendum, break-glass, full-record print/export |
| Immutability | `audit` schema insert-only for `app_rw`; UPDATE/DELETE revoked; trigger blocks modification; per-partition hash chain; daily verification job; periodic export of chain-head hashes to write-once storage |
| Atomicity | Audit insert in the same DB transaction as the business change |
| Access to audit | Auditor and Medical Records (patient-scoped) only; reading audit is itself audited |
| Retention | Monthly partitions; retention aligned with medical-record retention policy **[OPEN]** |

### 9.2 Medical record access logging

Every read of clinical data, identifier reveal, print, export and iCare launch inserts an `audit.access_event` with: user, role, patient, section (e.g. notes, diagnoses, prescriptions), encounter context (or break-glass flag), timestamp, IP/workstation. Medical Records can produce "who accessed this patient" reports; patients' access-log requests (UU 27/2022 data-subject rights **[ASSUMPTION]** to be confirmed by legal) can be answered from this table.

### 9.3 Emergency access (break-glass) procedure

```mermaid
flowchart LR
    A[Clinician lacks normal access] --> B[Click 'Emergency access']
    B --> C[Select reason category + free-text justification]
    C --> D[Re-authenticate / 2FA]
    D --> E[Time-limited grant e.g. 60 min, scoped to one patient]
    E --> F[All reads/writes flagged break_glass=true]
    F --> G[Immediate notification to Medical Records lead]
    G --> H[Next-business-day review: justified / not justified]
    H --> I[Unjustified → escalation per clinic policy]
```

- Grants stored in `core.break_glass_grant` (user, patient, reason, start, expiry, reviewer, outcome).
- Not available to Super Admin, Cashier, Management roles **[OPEN]** (clinic policy).

### 9.4 Encryption

| Data | Protection |
|---|---|
| In transit | TLS 1.2+ everywhere (browser, DB connections, BPJS, SATUSEHAT) |
| At rest (storage) | Encrypted disks/volumes and backups (provider feature) |
| Sensitive identifiers & phone numbers | AES-256-GCM envelope encryption + HMAC-SHA-256 blind index (ADR-004) |
| Object storage | Server-side encryption; access via short-lived signed URLs from backend |
| Keys | KMS/secret store; separate encryption and HMAC keys; version columns; rotation job; dual-control key backup |

---

## 10. Integration Layer

Summary — details in `docs/integration-specification.md`.

- Shared integration framework: outbox, worker, adapters per external API, request/response mappers (versioned), credential references, message log, external resource references, retry with backoff, circuit breaker, idempotency keys, work queues for permanent errors.
- Synchronous calls only where the user must wait (BPJS eligibility, SEP, iCare launch). Everything else via outbox.
- All provider behaviour described is **[UNVERIFIED]** until checked against official documentation and sandbox tests.

## 11. Reporting

| Layer | Design |
|---|---|
| Operational lists | Served by owning module APIs (e.g. today's queue, pharmacy worklist) |
| Reporting schema | `reporting.*` read-only views and materialized views built from module tables; identifiers masked; refreshed on schedule |
| Dashboards | Patient volume, visits by polyclinic/specialty/payer, waiting times (from status history/queue events), revenue, outstanding balances, claim status, pharmacy (stock value, near-expiry, fast movers) |
| Access | `app_report` DB role; RPT module enforces RBAC; aggregated by default, drill-down to patient level only with permission |
| Scale path | Read replica for reporting when load requires **[ASSUMPTION]** not needed initially |
| Exports | CSV/XLSX exports audited |

---

## 12. Portability and Emergent Dependencies

### 12.1 Platform facts (from Emergent support, 2026-11-30)

| Topic | Status |
|---|---|
| Built-in database | Preview: local MongoDB; production: MongoDB Atlas (managed by Emergent) |
| External PostgreSQL | Emergent documentation states PostgreSQL requires **your own cloud-hosted database** with credentials in env vars; deployments with an external database via `DATABASE_URL` are mentioned. **[UNVERIFIED]**: reaching a private/IP-allow-listed or Indonesian-region PostgreSQL from Emergent deployment; outbound IPs; latency; SLA |
| Preview → external PostgreSQL | **[UNVERIFIED]** whether the preview environment can connect to an external development PostgreSQL (expected to require outbound network access and allow-listing) — must be tested with dummy data |
| Code export | Save to GitHub available (paid plan). No zip download. Env vars/secrets and database data are **not** exported |
| Self-hosting | Possible by exporting to GitHub; **no official Dockerfile/VPS guide** — self-hosting is our responsibility |
| Hosting region / Indonesian data residency | **[UNVERIFIED]** no documented region or residency option |

### 12.2 Dependency register

| Dependency | Used for | Works outside Emergent? | Mitigation |
|---|---|---|---|
| Emergent preview environment | Development & demos | n/a | Code in GitHub is the source of truth |
| Platform env injection (`MONGO_URL`, `REACT_APP_BACKEND_URL`, CORS) | Configuration | Yes, if set manually | 12-factor config; documented `.env.example` (no secrets) |
| MongoDB (Emergent-managed) | Not used if ADR-001 accepted | n/a | — |
| Emergent-managed auth | Staff login (ADR-008 Proposed) | **[UNVERIFIED]** | Auth adapter; OIDC replacement option (Keycloak) |
| Emergent object storage | Files | Platform-configured; 5 GB/org quota reported | Use S3-compatible storage interface; own bucket in production |
| Platform-managed scheduled tasks | Jobs (no-show, expiry, reconciliation) | **[UNVERIFIED]** | Jobs exposed as secured internal commands/endpoints; run by worker scheduler, Kubernetes CronJob or systemd timer elsewhere |
| `emergentintegrations` library / Emergent LLM key | Not required by this system | — | **Not used** — no AI features in scope |
| Emergent deployment | Optional hosting | — | Alternative deployment §13 |

### 12.3 Portability principles

1. Standard open-source stack only (React, FastAPI, PostgreSQL, S3-compatible storage, OIDC-compatible auth).
2. 12-factor configuration; no hard-coded URLs/credentials; `.env.example` committed without secrets.
3. Container-ready: `Dockerfile` for frontend (static build served by Nginx) and backend/worker; `docker-compose.yml` for local/staging **[ASSUMPTION]** to be added in Phase 0, not now.
4. Alembic migrations and seed scripts (dummy data only) in GitHub.
5. Provider adapters (auth, storage, scheduler, integrations) behind interfaces.
6. Operational runbooks (backup/restore, key rotation, release) in `docs/operations/` (future).

---

## 13. Deployment Architecture

### 13.1 Environments

| Environment | Purpose | Data | Status |
|---|---|---|---|
| Development (Emergent preview) | Build & demo | Dummy only | Active |
| Staging / UAT | Clinic acceptance; BPJS/SATUSEHAT sandbox | Dummy/anonymized | Planned |
| Production | Operations | Real patient data | **Not started** — requires written approval, security review, ADR-001 and ADR-010 |

### 13.2 Option A — Emergent managed deployment + external PostgreSQL **[UNVERIFIED]**

```mermaid
flowchart LR
    U[Clinic browsers] --> E[Emergent-hosted app<br/>frontend + backend]
    E -->|DATABASE_URL, TLS| P[(Managed PostgreSQL<br/>own cloud account)]
    E --> S[(Object storage)]
    E --> X[BPJS / SATUSEHAT]
```

Open points: data residency of the Emergent-hosted app tier; outbound IPs for DB allow-list and BPJS; whether a separate worker process and BPJS callback endpoints are supported; scheduler; auth. **Not recommended for production health data until all points are verified.**

### 13.3 Option B — Self-hosted in an Indonesian cloud region (recommended alternative)

```mermaid
flowchart TB
    U[Clinic workstations] -->|HTTPS TLS 1.2+| WAF[Load balancer / WAF]
    WAF --> FE[Frontend container<br/>Nginx static]
    WAF --> BE[Backend API containers]
    BE --> PG[(Managed PostgreSQL 16<br/>primary + standby, PITR)]
    WK[Worker container<br/>outbox + scheduler] --> PG
    BE --> OBJ[(S3-compatible storage<br/>versioning, SSE)]
    BE --> KMS[KMS / secret manager]
    WK --> KMS
    WK -->|static egress IP| BPJS[BPJS web services]
    WK --> SS[SATUSEHAT]
    BPJS -->|Antrean callbacks| WAF
    BE --> IDP[OIDC provider<br/>Emergent auth if supported, else Keycloak]
    PG --> BK[(Encrypted off-site backups)]
    MON[Monitoring / logs<br/>no PHI] --- BE & WK & PG
```

- Runs on any provider with an Indonesian region and managed PostgreSQL **[ASSUMPTION]** (provider to be chosen — ADR-010 Open).
- Container orchestration: Docker Compose on VMs (simplest) or managed Kubernetes (if the clinic's IT has capacity).
- Emergent remains the **development/build environment**; code flows via GitHub; deployment pipeline (e.g. GitHub Actions) owned by the project.
- Development database: a separate external dev PostgreSQL with dummy data (connectivity from preview **[UNVERIFIED]**), or local PostgreSQL in developer/CI environments.

### 13.4 Release flow

Feature branch → pull request → Claude review → automated tests → owner approval → merge `main` → staging → UAT → owner approval → production. No production deployment without explicit human approval.

### 13.5 Backup and recovery

RPO ≤ 15 min (WAL/PITR) · RTO ≤ 4 h · daily full backups (30 days), monthly (≥ 12 months), long-term per medical-record retention **[OPEN]** · AES-256 encrypted, keys separate · 3-2-1 copies · quarterly restore tests · object storage versioning · paper downtime forms and back-entry procedure.

---

## 14. Risks

### 14.1 Architecture & deployment risks

| ID | Risk | Impact | Mitigation |
|---|---|---|---|
| AR-01 | PostgreSQL unavailable in Emergent preview; external connectivity unverified | High | Test connectivity with dummy dev DB before ADR-001 acceptance; fallback: local PostgreSQL in CI + Option B |
| AR-02 | Emergent deployment region/residency unknown | High | Treat Option B as production baseline until verified |
| AR-03 | Emergent-managed auth portability unverified | Medium | Auth adapter; OIDC fallback |
| AR-04 | Module boundary erosion | High | Schema ownership, import-linter, review |
| AR-05 | Incomplete module specifications | High | Blueprint 8-spec gate |
| AR-06 | Merge/unmerge errors | Medium | Non-destructive merge, two-person unmerge, tests |
| AR-07 | Reporting load on primary DB | Medium | Materialized views, replica later |

### 14.2 Security & regulatory risks

| ID | Risk | Mitigation |
|---|---|---|
| SR-01 | Breach of patient data (external/insider) | Encryption, RBAC + relationship checks, access logging, masking |
| SR-02 | Shared workstation accounts | One account per person, idle lock, 2FA |
| SR-03 | Credential leakage (DB, BPJS, SATUSEHAT) | Secret store, GitHub secret scanning, rotation |
| SR-04 | Key loss/leak | KMS, versioning, dual control |
| SR-05 | Real data in dev/AI tools | Policy, dummy generator, review |
| SR-06 | Hosting outside permitted jurisdiction | ADR-010 before production |
| SR-07 | Break-glass abuse | Time-limited, notified, reviewed |
| RG-01 | UU 27/2022 obligations (lawful basis, data-subject rights, breach notification) not operationalized | Legal review; DPO designation **[OPEN]** |
| RG-02 | Permenkes 24/2022 (electronic medical records, retention, SATUSEHAT connection) | Retention policy, SATUSEHAT roadmap, MR unit sign-off |
| RG-03 | BPJS bridging requirements and approval lead time | Start administrative process early |

---

## 15. Unresolved Decisions

| ID | Question | Linked |
|---|---|---|
| Q-01 | Accept PostgreSQL as primary DB? (after connectivity test) | ADR-001 |
| Q-02 | Production hosting option (A vs. B) and provider/region | ADR-010 |
| Q-03 | Staff authentication provider long-term (Emergent-managed vs. OIDC/Keycloak) | ADR-008 |
| Q-04 | No. RM format | ADR-009 |
| Q-05 | Documentation language | ADR-011 |
| Q-06 | Role-permission matrix validation; break-glass eligible roles; discount thresholds | §8, §9.3 |
| Q-07 | Medical-record and audit retention periods | §9.1, §13.5 |
| Q-08 | Clinical-data access window for relationship-based checks | §8 |
| Q-09 | Initial super admin email(s) | ADR-008 |
