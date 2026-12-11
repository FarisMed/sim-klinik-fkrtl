# WP09.8.1 — Service dataflow checkpoint
Partial static inspection; no runtime tests.
| Service method | Data access / transaction | Audit |
|---|---|---|
| Master.schema | static catalogs, roles, professions, unit types | none |
| Master.options | transaction reads units, users with selected fields, generic records | none |
| Master.list | transaction list/count CoreMasterRecord | none |
| Master.save | transaction create/update generic record; optimistic revision; reference checks | atomic |
| Master.publishSession | reads generic practice record, checks day/period, calls RegService.createClinicSession | delegated; unverified |
| Master.printProfile | reads active generic profile | none |
| Master.saveUnit | transaction reads unit, registration and appointment; creates/updates unit | atomic |
| Master.staff | selected staff fields | none |
| Master.staffProfile | transaction reads full staff row | atomic read event |
| Master.saveStaff | transaction updates linked CoreUser and staff profile | atomic |
| Master.saveAccount | bcrypt hash, transaction role upsert/account write/session deletion | atomic |
| Master.medicines | PhaMedicine search limit 100 | none |
| Audit.record | CoreAuditLog.create, accepts caller transaction | writer |
| UnitAccess.enforced | config OFF/ENFORCE, defaults OFF | none |
| UnitAccess.unitScope | active scoped roles REGISTRATION/DOCTOR/NURSE; assignment filters | none |
| UnitAccess.assertUnit | SQL shared lock on matching assignment | denial audit not shown |
| UnitAccess.grant | transaction user row lock, role/unit checks, duplicate lookup/create | atomic |
| UnitAccess.revoke | transaction user lock, revoke timestamp | atomic if changed |
Master helpers: plain, onlyKeys, string, oneOf, bool, calendarDate, revision, findCatalog, logo, unique, reference, details, writeAudit. UnitAccess.lockStaff locks user row; list reads assignments with unit projection.
Unknown: caller transactions, full DTO coverage, guard registration, all other service methods. No claim of complete dataflow closure.
