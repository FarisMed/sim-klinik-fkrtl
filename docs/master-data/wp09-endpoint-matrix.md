# WP09.8.1 — Verified Master endpoint matrix
Source master/master.module.ts blob 2bb47df0a4583bc5d81ce621e27baf1825d746d0. Partial, not global route inventory. Paths relative to controller prefix /master; global prefix not verified.
Class decorator Roles ADMIN; print-profile has explicit alternate role decorator. Actual guard enforcement not verified.
| Method/path | Service | Input |
|---|---|---|
| GET schema | schema | none |
| GET options | options | none |
| GET staff | staff | none |
| GET staff/:id | staffProfile | UUID, actor/IP |
| GET medicines | medicines | q |
| GET print-profile | printProfile | none; ADMIN REGISTRATION DOCTOR NURSE PHARMACY CASHIER |
| GET catalogs/:catalog | list | catalog,q,page integer clamped 1–100000 |
| POST catalogs/:catalog | save | unknown body, actor/IP |
| PATCH catalogs/:catalog/:id | save | UUID, unknown body, actor/IP |
| POST practice/:id/sessions | publishSession | UUID, body, actor/IP |
| POST units | saveUnit | body, actor/IP |
| PATCH units/:id | saveUnit | UUID, body, actor/IP |
| POST staff | saveStaff | body, actor/IP |
| PATCH staff/:id | saveStaff | UUID, body, actor/IP |
| POST accounts | saveAccount | body, actor/IP |
| PATCH accounts/:id | saveAccount | UUID, body, actor/IP |
All GET handlers set no-store. Mutation bodies validated manually in service, not typed DTOs. UnitAccessService CreateUnitAssignmentDto validates UUIDs and ISO8601 timestamps with timezone; corresponding routes not inspected. Other module endpoints unknown.
