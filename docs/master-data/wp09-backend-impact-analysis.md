# WP09.8.1 — Impact analysis checkpoint
Status PARTIAL. Priorities are proposed technical classifications, not confirmed runtime defects.
| ID | Evidence | Priority | Next package |
|---|---|---|---|
| BE01 | Master.saveStaff accepts optional NIK, writes duplicate user fields | P0 | 8.2–3 |
| BE02 | Master.saveUnit lacks organization/location inputs | P0 | 8.4 |
| BE03 | Master.saveAccount single role; revokes sessions on selected changes | P0 | 8.5 |
| BE04 | UnitAccess defaults OFF, scoped to three roles; actual environment unknown | P0 | 8.5 |
| BE05 | Master.publishSession uses legacy JSON and RegService | P0 | 8.6 |
| BE06 | Generic service/payer catalog references | P0 | 8.7 |
| BE07 | Audit writer lacks explicit org/unit/session/correlation fields | P0 | 8.8 |
| BE08 | Existing API manually validates unknown bodies | P1 | 8.9 |
| BE09 | Unit deactivation checks active registrations/bookings; concurrency closure not verified | P0 | 8.10 |
| BE10 | Master.staffProfile returns full staff row to ADMIN-decorated endpoint; field minimization and guard enforcement need review | P0 | 8.2/8.9 |
## Completion gate
Obtain complete backend tree, pin source commit, enumerate every controller/service/DTO/query, inspect guard and transaction call sites, migration and seed inventory, and reconcile downstream rawat jalan flows. Extend all five documents with evidence. WP09.8.1 remains OPEN; WP09.8.2–10 not implemented. No schema/source changes, tests, migration, merge or deployment.