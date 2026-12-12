# EMR-01 — Relational Integrity Matrix

Version 1.0 | 2026-12-12 | Audited commit: 181605e926a6a92d0ba3cc789d8ba1d409e5a3ae

Status: Baseline audit documentation; read-only evidence, no implementation changes.

## Verified physical relations
All 237 FKs validated; 0 invalid/not-ready indexes and 0 unvalidated constraints. Structural evidence only, no DML/orphan scans or behavioral testing.
| Parent | Child | Cardinality | Delete |
|---|---|---|---|
| pat_patients | reg_registrations | 1:N | RESTRICT |
| reg_registrations | cln_encounters | 1:0..1 (unique registration_id) | CASCADE |
| core_users | cln_encounters | 1:N optional practitioner | SET NULL |
| cln_encounters | cln_vital_signs | 1:N | CASCADE |
| cln_encounters | cln_diagnoses | 1:N | CASCADE |
| cln_encounters | cln_procedures | 1:N | CASCADE |
| cln_encounters | cln_obstetric_assessments | 1:0..1 (PK=FK) | CASCADE |
| cln_encounters | cln_addendums | 1:N | CASCADE |
| cln_encounters | pha_prescriptions | 1:N | CASCADE |
| pha_prescriptions | pha_prescription_items | 1:N | CASCADE |
| pha_medicines | pha_prescription_items | 1:N | RESTRICT |
| pat_patients | pat_patient_coverages | 1:N | RESTRICT |
| pat_patients | pat_patient_related_persons | 1:N via primary/optional related link | RESTRICT |

## Findings (stable IDs from initial GitHub audit)
| ID | Priority proposed | Evidence / disposition |
|---|---|---|
| R-01 | P0 | Cascade chain confirmed; no CLN noninternal trigger protecting final notes. Verify API delete paths, grants, retention and signed-note immutability; choose protection before implementation. Not proof of exploit. |
| R-02 | P0 for ANC feature | No pregnancy episode/fetus structure; cannot reliably group visits by pregnancy. Model in EMR-02. |
| R-03 | P1 | BB/TB exist; LK, method and derived interpretation missing. Extend shared measurement. |
| R-04 | P1 | signed_by, created_by, updated_by, recorded_by, addendum created_by lack user FK. Evaluate provenance and deactivation/history policy. |
| R-05 | P1 | 0 CLN CHECK constraints; DTO bounds are not DB checks. Review allowed status/signature coherence and clinically approved constraints. |
| R-06 | REUSE | Family FK, not-self CHECK, primary partial index, emergency phone rule; verification/access not guaranteed. |
| R-07 | P1 | Registration payer_type lacks explicit coverage FK; assess historical snapshot and SEP workflow. |

## SQL-specific catalog
11 CHECK: core_unit_assignments_valid_interval; pat_patient_coverages_valid_period; pat_patient_identities_nik_format; pat_patient_related_persons_emergency_phone, _nik_format, _not_self; pat_patients_citizenship_country, _deceased_status, _family_card_format, _mother_nik_format, _region_ancestors.
3 partial indexes: bil_invoices_active_registration_key (status <> VOID), pat_patient_coverages_one_active_default (is_active AND is_default), pat_patient_related_persons_one_active_primary (is_active AND is_primary).
6 noninternal triggers: fin_invoice_change, fin_invoice_line_change, fin_payment_insert, fin_stock_insert, pat_check_jkn_member_number, pat_check_payer_reclassification.
No CLN trigger in snapshot. plpgsql only; pg_trgm/btree_gist absent, no immediate install decision.

## Required verification
Test on isolated synthetic DB: orphan rejection, unique registration/assessment, cross-patient episode/linkage, final-note immutability, unauthorized delete, signed author persistence, concurrent draft/sign, addendum, prescription/billing regression. Do not impose physiological ranges without clinical approval. No tests executed in this documentation phase.
