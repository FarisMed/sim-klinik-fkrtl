# WP09.8.1 — Legacy dependency matrix
Verified against master.service.ts and unit-access.service.ts; target mappings from WP09.3–4, not active cutover.
| Caller | Legacy dependency | Target / action |
|---|---|---|
| Master.saveStaff | profession/specialty strings, STR/SIP, BPJS/IHS fields; writes linked user identity | structured profession, doctor, license, typed mapping; reconcile before switch |
| Master.saveAccount/accountSelect/options | CoreUser.roleId, role.code, CoreRole upsert JSON permissions | relational roles/permissions; keep current authority until parity |
| Master.reference | doctor identified by user role DOCTOR | CoreDoctor and active practice authority |
| Master.saveUnit | unitType string, bpjsCode, locationIhsId, physicalLocation | organization/unit/location/mapping |
| Master.save/list/details | CoreMasterRecord catalog/details JSON | typed masters; retain unrelated catalogs |
| Master.publishSession | practice JSON doctorId actually user ID, day names, capacity | recurring schedule and actual session; preserve user actor |
| Master.printProfile | generic profile logo/address | organization profile after compatibility review |
| UnitAccess.unitScope/assertUnit/grant | single role, roleCode and legacy assignment | scoped relational authorization; no grant union |
| Master.medicines | PhaMedicine | retain catalog, reconcile external mappings and Fornas separately |
Other legacy readers/writers in PAT/REG/CLN/PHA/BIL/integration/reporting remain unverified. Do not delete fields or change authoritative writers on this evidence alone.
