# WP09.6 — Constraint and business rule specification
2026-12-11 | Target specification, not executable migration. Schema blob bbc118db9ea54ef21289428c7aedb994b1c38f73.
Enforcement: DB = CHECK/FK/UNIQUE/exclusion; TX = transactional domain service with locking or serializable retry; API = validated DTO. Existing data profiled before constraints. Date periods inclusive; timestamp periods [start,end); null end unbounded. Clinic timezone Asia/Jakarta unless organization setting differs.

| ID | Domain / invariant | Enforcement | Reject / acceptance |
|---|---|---|---|
| C01 | Employee NIK mandatory 16 ASCII digits, unique; patient NIK unique within normalized identity type, missing allowed with documented exception | DB+API | Duplicate or malformed rejected; same person may be staff and patient |
| C02 | Employee account link unique; external/system account not forced to staff; inactive staff cannot use employee account | DB+TX | No shared account or invented employee |
| C03 | Profession/specialty/doctor type compatible; position never grants access | TX | Mismatch rejected |
| C04 | License validUntil >= validFrom; lifetime implies null expiry; finite requires expiry; verified requires actor/time | DB+TX | Invalid date/verification rejected |
| C05 | Renewal same staff/type, no cycle; verified changes require re-verification | TX | Preserve prior license |
| C06 | Organization/unit/location/category/terminology hierarchy acyclic, same org where applicable | TX | Reject self/descendant parent; lock hierarchy mutations |
| C07 | Unit/location assignment periods valid; one primary location per unit at a time; no duplicate overlapping pair | DB exclusion+TX | Shared rooms allowed subject to capacity |
| C08 | Staff assignment periods valid; temporary/rotation end required; one primary unit at a time | DB exclusion+TX | Concurrent overlapping primary rejected |
| C09 | Doctor authority active, matching staff license and unit; effective period valid; JKN requires verified mapping | TX | No registration outside authority |
| C10 | Schedule day 1–7, start < end, same-day, effective range within authority | DB+TX | Overnight split; reject invalid day/time |
| C11 | No overlapping doctor schedule across units; assistant conflict and room capacity checked | TX | Serialize by doctor/staff/location; recurring effective ranges and weekday/time overlap |
| C12 | Quotas nonnegative; NULL unlimited, 0 none; JKN recurring nonnull; shared total enforced | DB+TX | Atomic booking capacity across channels; no oversell |
| C13 | Approved exception requires actor/time, type-specific fields; no ambiguous concurrent exceptions | DB+TX | Reject conflicting exceptions; preserve booked sessions |
| C14 | Session generation idempotent; actual doctor/unit/location match authority; no destructive rewrite after booking | TX+unique key after backfill | Concurrent generation yields one session |
| C15 | Service active and mapped to unit; actual clinical competence independently verified | TX | Reject unmapped service |
| C16 | Payer contract dates ordered; payment terms nonnegative; no guessed coverage | DB+TX | Reject invalid contract |
| C17 | Tariff approved/effective; amount nonnegative; component sum equals total; IDR baseline | DB+TX | Lock tariff during component edits/approval |
| C18 | No overlapping approved active tariff for identical org/service/payer/unit/doctor/class scope | DB exclusion+TX | Null-safe scope, concurrent approval conflict |
| C19 | Used tariff immutable; new version; no cycles; missing tariff blocks new billable finalization | TX | Historical invoice never repriced |
| C20 | Snapshot service, payer, tariff, quantity, price, component amounts, actual performers; separate patient/payer liability and claim | TX | No duplicate allocation; reversal auditable |
| C21 | External mapping connection/environment/system compatible; verified actor/time; valid dates; mapping-type-specific cardinality | DB+TX | No cross-environment reuse; unresolved mapping blocks relevant outbound call |
| C22 | Terminology code/version unique; parent same system/release; verified codes only for new selection | DB+TX | Preserve historical code/display |
| C23 | Outbox idempotency scoped to connection and operation; retries do not duplicate external mutation | DB+TX | Unknown outcome reconciled before retry |
| C24 | BPJS success only confirmed response; Fornas independently verified, not inferred from KFA | TX | No default success or automatic coverage |
| C25 | No hard delete of clinical/billing/SEP history; audit append-only; restrict delete paths | DB privilege/FK+TX | Cancellation/void/reversal/addendum |
| C26 | Role/override effective periods valid; scope binding and deny precedence | DB+TX | No privilege union across units |
| C27 | Location capacity positive; bed/chair capacity 1; coordinates valid | DB+TX | Occupancy derived from transactions |
| C28 | Credential reference only; allowlisted JSON config, HTTPS endpoint validation, secret redaction | API+TX | No plaintext secret or SSRF |
| C29 | Clinical ownership separate from editor; signed record locked; addendum preserves original | TX | Editing vital signs cannot transfer ownership |

## SQL design examples (review only)
Employee NIK: CHECK (nik ~ '^[0-9]{16}$') plus NOT NULL after backfill; CHECK alone permits NULL. Patient identity normalization precedes uniqueness enforcement.
Primary staff assignment: EXCLUDE USING gist (staff_profile_id WITH =, daterange(start_date,end_date,'[]') WITH &&) WHERE (is_active AND is_primary_unit). Requires btree_gist and reviewed date bounds.
Tariff scope: exclusion on organization_id, service_id, payer_id, COALESCE(unit_id,''), COALESCE(doctor_id,''), COALESCE(service_class_id,''), daterange(effective_from,effective_until,'[]') with overlap; use expression parentheses and forbid empty IDs. Predicate approved AND active. Verify exact SQL with PostgreSQL before applying.
Outbox: partial unique index on (connection_id,event_type,idempotency_key) where both connection_id and idempotency_key nonnull; new outbound rows require both after cutover. Define stable operation key before implementation.
Cross-table sums, hierarchy, legal authority and schedule overlaps cannot be enforced by ordinary row CHECK. Lock parent/aggregate and use consistent lock ordering, retry serialization failures. No network calls inside DB transaction; outbox committed with business event.

## Decisions still open
Exception quota override needs explicit tri-state (unchanged / unlimited / numeric), compound changes and precedence; proposed reject overlapping approved exceptions until model supports composition. Tariff priority follows WP07 proposed ordering pending final verification. Mapping cardinality depends on actual external contracts; do not impose universal externalCode uniqueness. Fornas eligibility needs verified policy and data source. Medical fee eligibility timing requires owner decision. No SQL or schema changes applied.
