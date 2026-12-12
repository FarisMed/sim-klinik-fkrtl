# EMR-01 — UI-to-Database Matrix

Version 1.0 | 2026-12-12 | Audited commit: 181605e926a6a92d0ba3cc789d8ba1d409e5a3ae

Status: Baseline audit documentation; read-only evidence, no implementation changes.

## Classification
REUSE=existing structural source, not acceptance test; EXTEND=existing structure partial; NEW=candidate new capability, not mandatory new table; DERIVED=compute with valid source; DEFER=future. All named physical tables verified in snapshot.

| Requirement | Physical source / column | Join / cardinality | Decision |
|---|---|---|---|
| Patient identity | pat_patients.id,mrn,full_name,gender,birth_date | root | REUSE |
| NIK | pat_patient_identities.identity_type,identity_number | patient_id N:1 | REUSE; mask |
| IHS | pat_patients.ihs_patient_id | root unique | REUSE |
| Age | birth_date | encounter date | DERIVED |
| Photo | no dedicated column identified | patient | NEW optional |
| Blood group | blood_type,rhesus | patient | REUSE; verify source |
| Allergy | allergies_note | patient | EXTEND structured status/reaction |
| Coverage | pat_patient_coverages.payer_id,member_number,verification_status; reg_registrations.payer_type; bpjs_sep_records | patient/registration | EXTEND visit-specific historical attribution |
| Clinician/poli | reg_registrations.polyclinic_id,practitioner_id; cln_encounters.practitioner_id | user/unit FK | REUSE |
| Demography | pat_patients address/contact/reference fields | ref FK | REUSE |
| Family | pat_patient_related_persons patient_id,related_patient_id,relationship,guardian/emergency flags | two patient links | REUSE + verification extension |
| Consent | no dedicated structured source identified | patient/encounter | NEW candidate |
| Diagnosis history | cln_diagnoses.icd10_code,icd10_name,diagnosis_type | encounter_id N:1 | REUSE |
| Active problems | diagnosis history insufficient | patient longitudinal | NEW candidate |
| Prescription history | pha_prescriptions + pha_prescription_items + pha_medicines | encounter → Rx → item | REUSE |
| Active medication | historical prescriptions insufficient | patient longitudinal | NEW candidate |
| Timeline | reg_registrations.registration_date; cln_encounters.status | patient→registration→encounter | REUSE |
| SOAP | subjective,objective,assessment,plan,clinical_instruction,follow_up_plan | encounter | REUSE |
| TTV | cln_vital_signs systolic_bp,diastolic_bp,heart_rate,respiratory,temperature_c,spo2,weight_kg,height_cm,pain_scale,recorded_at,recorded_by | encounter N:1 | REUSE |
| Procedure | cln_procedures.icd9cm_code,procedure_name,quantity | encounter N:1 | REUSE |
| Signature/addendum | signed_at,signed_by,status; cln_addendums.reason,addendum_note,created_by,created_at | encounter N:1 | REUSE + provenance review |
| ANC | hpht,gravida,para,abortus,gestational_age_weeks/days,fundal_height_cm,fetal_heart_rate_bpm | encounter PK/FK | REUSE + EXTEND |
| Pregnancy episode/HPL | HPHT alone insufficient for verified dating/episode | patient/episode | NEW candidate |
| USG | ultrasound_findings text | encounter | EXTEND structured report/biometry |
| Pediatric growth | weight_kg,height_cm | patient via encounter | EXTEND head circumference, method, interpretation |
| Development/nutrition/immunization | no dedicated source identified | patient/encounter | NEW candidates |
| Birth history | no dedicated source identified; related_patient_id link | child patient; verified maternal provenance | NEW candidate |
| Lab/radiology | terminology catalog not clinical result store | encounter | NEW candidate |
| Resume | signed SOAP/diagnosis/procedure | encounter | DERIVED + document lifecycle gap |
| SKL/attachments | no dedicated source identified | patient/encounter | NEW candidate |
| KFA/LOINC/ICD mapping | core_terminology_codes, core_medicine_external_mappings; ICD fields | terminology | EXTEND verification of code coverage |
| SS sync | int_ss_mappings.sync_status,local_resource_id,satusehat_resource_id; int_outbox_events.status | resource mapping | REUSE; adapter behavior untested |
| Rawat inap/VK | care_type exists but no dedicated admission/CPPT model identified | future | DEFER |

Do not duplicate patient_id on each clinical child unless a demonstrated requirement warrants it; joins through registration preserve identity. Exact API field projections and field-level clinical requirements await EMR-02/implementation.
