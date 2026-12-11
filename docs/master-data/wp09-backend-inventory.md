# WP09.8.1 — Backend inventory checkpoint
Date: 2026-12-11. Status: PARTIAL / OPEN. This records existing inspection, not a complete repository inventory.
Branch: feature/sdm-master-karyawan. Schema baseline bbc118db9ea54ef21289428c7aedb994b1c38f73.
## Directly inspected files
| Path under apps/api/src/modules | Blob | Scope |
|---|---|---|
| master/master.module.ts | 2bb47df0a4583bc5d81ce621e27baf1825d746d0 | Controller and module |
| master/master.service.ts | aad44f4b4a5d80b0b60c4cc1ff04413a839f156f | Full service |
| core/audit.service.ts | f6cd29913bd4473d5b4036b72172e73fb857c108 | Audit writer |
| core/unit-access.service.ts | 8a6a56e2afef0b5529fb7164bbc4eed21a5b7c9b | Scope and grants |
Earlier inspection also covered app.module.ts, core/core.module.ts and core/core.service.ts; exact blobs not recorded in this checkpoint. master/master.controller.ts returned 404; controller is inline in master.module.ts.
MasterModule imports CoreModule and RegModule, provides MasterService. MasterService depends on PrismaService, AuditService and RegService.
## Coverage
CORE and MASTER partial; PAT, REG, CLN, PHA, BIL, BPJS, SATUSEHAT, reporting, shared guards, migration history and seed not fully inspected. No complete directory manifest. INV-01–15 remain open or partial. No runtime validation.
Related documents: wp09-endpoint-matrix.md, wp09-service-dataflow-matrix.md, wp09-legacy-dependency-matrix.md, wp09-backend-impact-analysis.md.
