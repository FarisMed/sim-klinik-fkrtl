# EMR-01 — Physical Schema Inventory

Version 1.0 | 2026-12-12 | Audited commit: 181605e926a6a92d0ba3cc789d8ba1d409e5a3ae

Status: Baseline audit documentation; read-only evidence, no implementation changes.

## Runtime evidence
Snapshot provided by owner: emr-runtime-audit.json, 2026-12-12 04:22:31.137 UTC (11:22 WIB), sim_klinik_development/public, PostgreSQL 16.16, read_only=on, baseline 181605e. GitHub static schema at same commit. No patient row contents inspected.

| Object | Count |
|---|---:|
| Base tables | 88 (87 application + _prisma_migrations) |
| Columns | 1322 |
| Foreign keys | 237 |
| PK / CHECK / UNIQUE constraints | 88 / 11 / 3 |
| Indexes | 407 (155 unique including PK-backed) |
| Noninternal triggers | 6 |
| Extensions | 1 (plpgsql 1.0) |
| Migrations | 16 |

Domain counts: CORE 49, REF 7, CLN 6, REG 6, PHA 5, PAT 4, BIL 3, BPJS 3, INT 3, FIN 1, Prisma 1.

## Clinical physical inventory (all columns)
| Model / table | Columns | Count |
|---|---|---:|
| ClnEncounter / cln_encounters | id, encounter_number, registration_id, practitioner_id, status, subjective, objective, assessment, plan, clinical_instruction, follow_up_plan, signed_at, signed_by, is_dummy, created_by, updated_by, created_at, updated_at | 18 |
| ClnVitalSign / cln_vital_signs | id, encounter_id, systolic_bp, diastolic_bp, heart_rate, respiratory, temperature_c, spo2, weight_kg, height_cm, pain_scale, notes, recorded_by, recorded_at | 14 |
| ClnObstetricAssessment / cln_obstetric_assessments | encounter_id, hpht, gravida, para, abortus, gestational_age_weeks, gestational_age_days, fundal_height_cm, fetal_heart_rate_bpm, ultrasound_findings | 10 |
| ClnDiagnosis / cln_diagnoses | id, encounter_id, icd10_code, icd10_name, diagnosis_type, clinical_note, created_at | 7 |
| ClnProcedure / cln_procedures | id, encounter_id, icd9cm_code, procedure_name, quantity, unit_price, clinical_note, created_at | 8 |
| ClnAddendum / cln_addendums | id, encounter_id, reason, addendum_note, created_by, created_at | 6 |

CLN total 63 columns, 7 FK, 14 indexes, 6 PK and no CHECK. Supporting physical tables confirmed: pat_patients, pat_patient_identities, pat_patient_coverages, pat_patient_related_persons, reg_registrations, pha_prescriptions, pha_prescription_items, pha_medicines, core_users, core_doctors, core_clinic_units, core_terminology_codes, core_medicine_external_mappings, int_ss_mappings, int_outbox_events, core_audit_logs, bpjs_sep_records. Full raw catalog remains with owner; do not commit raw dump or env. This is a summarized inventory, not an exhaustive data dictionary of 1322 columns.
