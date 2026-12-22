# EMR-05B completion and FarisMed Clinical Workspace Standard v1.0

Accepted on 22 December 2026 by the project owner, with minor visual observations. This checkpoint covers the integrated clinical workspace branch. It does not authorize a release.

## Clinical scope

An assigned obstetric doctor can link an encounter to a pregnancy, approve dating, record ANC and assess individual fetuses. The ultrasound editor supports singleton and multiple pregnancies, draft editing, finalization and reasoned corrections linked to the original report. SOAP retains its separate legacy fields and uses shared maternal observations. Prescription, billing and encounter signing remain separate workflows.

Specialty and unit access, patient and encounter scope, and stable fetal identifiers bound each write. Version checks reject stale updates. Persistent receipts protect idempotent replay. Clinical changes and audit records share a transaction. Final reports remain immutable. Corrections supersede the prior report and preserve its history. Unfinished ultrasound drafts block encounter signing.

## Accepted evidence

The owner supplied the following final results. The repository checkpoint reused them without repeating clinical writes.

| Gate | Result |
| --- | --- |
| DB-SYNC-01 | PASS, 20/20 migrations and zero schema drift |
| Database safety | PASS, 13/13 |
| Obstetric service | PASS, 18/18 |
| Focused Chromium | PASS, 14/14, including 390, 1024 and 1440 px |
| Optimistic concurrency and transactional rollback | Both passed |
| Integrated singleton and twin browser workflows | Both passed with audited correction, exit code 0 |
| Human visual review | Approved with minor notes |

No Prisma model or migration changes were required for this checkpoint. Persistent integrated UAT uses only synthetic fixtures in `sim_klinik_integrated_uat` at `127.0.0.1:55432`. Verify the target identity, marker, schema, migration checksums and synthetic flags before writes. Keep credentials outside the repository and keep pristine reset mode separate.

## FarisMed Clinical Workspace Standard v1.0

| Pattern | Reuse rule |
| --- | --- |
| Compact Clinical Shell | Keep the toolbar short and use one main scrolling surface. |
| Collapsible module navigation | Keep module switching reachable by keyboard and during scrolling. |
| Sticky Patient Banner | Keep identity, encounter context and allergy warnings visible. Expand secondary details on demand. |
| Specialty Dashboard | Show saved values, approved reference date and method separately from pending edits. |
| Sticky Clinical Navigation | Offset section controls by the banner height and keep focused fields visible. |
| Responsive Form Grid | Group related measurements, show units and adapt columns to available width. |
| Contextual Action Bar | Use section-specific handlers, explain disabled actions and keep finalization explicit. |
| Unsaved-state protection | Retain edits through navigation and access refresh within the same context. Isolate patients, encounters, reports and fetuses. |
| Longitudinal Clinical History | Summarize visits and reports with expandable detail and revision links. |
| Clinical safety indicators | Distinguish unknown allergies, verification, drafts, final reports, corrections and stale revisions. |

## Deferred observations

Follow up on legacy status localization, minor prescription styling differences, richer longitudinal history and sticky layout edge cases. An initial unauthenticated refresh can return HTTP 401. Investigate a refresh failure during an authenticated session separately.

Automated fetal weight calculation, percentile interpretation and live AI are outside this scope.
