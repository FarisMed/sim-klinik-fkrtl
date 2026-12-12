# EMR-01 — Data Access and API Matrix

Version 1.0 | 2026-12-12 | Audited commit: 181605e926a6a92d0ba3cc789d8ba1d409e5a3ae

Status: Baseline audit documentation; read-only evidence, no implementation changes.

## Verified static implementation
Source: apps/api/src/modules/cln/cln.controller.ts, cln.service.ts, dto/upsert-encounter.dto.ts; apps/web/src/components/clinical-emr-panel.tsx, obstetric-fields.tsx and cln-api.ts at baseline 181605e. Controller route fragments below (not assumed full URL prefix).
| Route / UI need | Evidence | Status |
|---|---|---|
| GET encounters | DOCTOR/NURSE | Existing |
| GET encounters/by-registration/:registrationId | DOCTOR/NURSE | Existing |
| GET patients/:patientId/history | DOCTOR | Existing longitudinal entry point; verify scope/projection |
| GET encounters/:id/pharmacy-tickets | DOCTOR | Existing |
| POST encounters | DOCTOR/NURSE, transactional upsert, expected version checks, practitioner checks | Existing; behavior untested |
| POST encounters/:id/sign | DOCTOR, transaction, owner/status/version checks | Existing |
| POST encounters/:id/addendums | DOCTOR, transaction, signed-state and owner checks | Existing |
| SOAP/triage UI | clinical-emr-panel, TTV and ObstetricFields, upsert/sign/addendum, prescription form | Existing; integrate not rewrite |
| Profile overview/banner | patient profile form exists; aggregate data contract not audited | PARTIAL |
| Family/documents/specialty summary | no verified complete contract | GAP/PENDING |

Service has diagnosis/procedure replacement via deleteMany/createMany within transaction; evaluate effect on provenance/versioning and downstream references. UI signs only when expected owner/status conditions satisfied and unsaved/pending prescription flags clear; server remains authority. Existing ownership and expected version checks are not proof of complete RBAC or concurrency correctness. MIDWIFE permission not established by examined route roles; review actual role assignment before enabling bidan workflows.

## Access requirements
Registration→patient scope, encounter→unit/practitioner scope, history read scope, authorized family target check, masked NIK/IHS reveal, signed read-only, addendum author, audit trail, data minimization. Do not use frontend registry as authorization. Test positive/negative roles and IDOR, stale responses, multi-encounter selection, version conflict, finalization transaction, cross-patient links, pharmacy/billing handoff. Existing backend/API review is preliminary, not full endpoint/service audit. No functional tests performed.
