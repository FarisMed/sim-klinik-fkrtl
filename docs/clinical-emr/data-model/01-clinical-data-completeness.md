# EMR-02 — Clinical Data Completeness & Relational Enhancement

Version 0.1 | 2026-12-12 | DESIGN CANDIDATE — pending detailed approval and validation

Baseline: 6fc9df51907d896a225891827753e6847c43177d; PostgreSQL sim_klinik_development/public 16.16, 88 tables, 1322 columns; evidence EMR-01 and runtime snapshot 181605e. Reopened Prisma schema (blob c1b3c6aa1b38652f8d57dabe7979414d963f6eb7) and gap/UI docs. No tables below exist as dedicated tables in the supplied runtime inventory or current schema. Existing master patient, registration, SOAP, TTV, diagnosis, procedure, prescription, addendum and integration remain canonical. No separate EMR per specialty.

## Deliverables
- [Data dictionary](02-field-dictionary.md): exact proposed model/table, attribute, type, nullability, FK.
- [Prisma candidate](schema.candidate.prisma): full baseline schema with proposed additions; NOT active schema.
- [SQL candidate](migration.candidate.sql): additive DDL including indexes/FKs and selected checks; NOT under prisma/migrations, NOT applied.
- [Integrity gates and rollout](03-integrity-and-rollout.md).

## New models (28)
| Group | Prisma model | PostgreSQL table | Purpose |
|---|---|---|---|
| A | ClnAllergyReview | cln_allergy_reviews | Status alergi pada saat review; tidak ada record bukan berarti tidak alergi. |
| A | ClnAllergy | cln_allergies | Daftar alergi longitudinal; legacy allergies_note tidak dihapus. |
| A | ClnAllergyReaction | cln_allergy_reactions | Reaksi per alergi; mendukung banyak manifestasi. |
| A | ClnProblem | cln_problems | Clinical Problem List; bukan salinan otomatis seluruh diagnosis kunjungan. |
| A | ClnMedicationStatement | cln_medication_statements | Obat aktif termasuk obat dari luar klinik; tidak menggantikan resep/dispensing. |
| A | ClnConsent | cln_consents | Persetujuan versi tertentu; bukan bukti autentikasi elektronik otomatis. |
| A | ClnHistoryItem | cln_history_items | Riwayat keluarga, sosial, bedah, penyakit lampau; masalah aktif di ClnProblem. |
| B | ClnPhysicalExam | cln_physical_exams | Pemeriksaan fisik terstruktur opsional per sistem; SOAP objective tetap narasi. |
| A | ClnServiceRequest | cln_service_requests | Order penunjang; billing/claim tidak otomatis berubah. |
| A | ClnDiagnosticReport | cln_diagnostic_reports | Laporan lab, USG/radiologi; versi koreksi melalui supersedes. |
| A | ClnDiagnosticResult | cln_diagnostic_results | Hasil komponen; LOINC jika tervalidasi, UCUM jika relevan. |
| A | ClnClinicalDocument | cln_clinical_documents | Metadata resume, consent, SKL, lampiran; storage private, tidak menyimpan URL publik. |
| A | ClnImmunization | cln_immunizations | Imunisasi shared domain; riwayat eksternal dengan sumber. |
| C | ClnPregnancyEpisode | cln_pregnancy_episodes | Episode longitudinal termasuk riwayat kehamilan; satu pasien dapat banyak episode. |
| C | ClnPregnancyDating | cln_pregnancy_datings | Dating berversi; satu dating approved/current per episode. |
| C | ClnPregnancyRisk | cln_pregnancy_risks | Faktor risiko terstruktur; klasifikasi disetujui klinisi. |
| C | ClnFetus | cln_fetuses | Identitas janin stabil per episode; bukan pasien neonatus. |
| C | ClnFetalAssessment | cln_fetal_assessments | Temuan per janin; DJJ legacy tidak menjadi sumber kedua. |
| C | ClnUltrasoundReport | cln_ultrasound_reports | Ekstensi 1:1 laporan USG; kesan umum di diagnostic report. |
| C | ClnFetalBiometry | cln_fetal_biometries | Biometri per janin per laporan; nilai dan metode berprovenance. |
| C | ClnGynecologyAssessment | cln_gynecology_assessments | Ginekologi/KB/fertilitas; tidak wajib ada kehamilan. |
| C | ClnPostnatalAssessment | cln_postnatal_assessments | PNC rawat jalan; tidak mengimplementasikan persalinan/rawat inap. |
| D | ClnBirthHistory | cln_birth_histories | Riwayat lahir per anak; provenance minimal, bukan salinan SOAP ibu. |
| D | ClnPediatricAssessment | cln_pediatric_assessments | Asesmen Anak/neonatal; status rawat inap di luar fase ini. |
| D | ClnGrowthAssessment | cln_growth_assessments | Interpretasi atas pengukuran sumber; tidak mengulang BB/TB/LK. |
| D | ClnGrowthIndicator | cln_growth_indicators | BB/U, PB/TB/U, BB/PB atau BB/TB, IMT/U, LK/U bila sesuai standar. |
| D | ClnDevelopmentScreening | cln_development_screenings | Respons instrumen fleksibel JSONB, schema berversi; bukan diagnosis otomatis. |
| D | ClnNutritionAssessment | cln_nutrition_assessments | Nutrisi/feeding klinis; tidak menyalin hasil kurva pertumbuhan. |

## Extensions (7 existing models, 27 nullable scalar fields)
| Prisma | Physical table | New attributes |
|---|---|---|
| ClnEncounter | cln_encounters | clinicalVisitType, pregnancyEpisodeId |
| ClnVitalSign | cln_vital_signs | headCircumferenceCm, midUpperArmCircumferenceCm, heightMeasurementMethod, weightMeasurementMethod, measuredAt |
| ClnObstetricAssessment | cln_obstetric_assessments | pregnancyDatingId, fetalMovement, maternalSymptoms, leopoldFindings, edema, obstetricExam, dangerSigns, counseling |
| RegRegistration | reg_registrations | patientCoverageId, payerSnapshot, payerSnapshotAt |
| PatPatientRelatedPerson | pat_patient_related_persons | linkVerificationStatus, linkVerifiedAt, linkVerifiedById, linkSourceDocumentId |
| ClnDiagnosis | cln_diagnoses | terminologyCodeId, recordedById |
| ClnProcedure | cln_procedures | terminologyCodeId, performedAt, performedById |

## Scope and business decisions
A shared clinical longitudinal and supporting data; B general structured exam and provenance; C Obgyn; D Anak. New fields optional where not universally applicable; NOT NULL indicates required only when that specific record is created. Shared structured lab/imaging/report and document avoid separate duplicate USG base report. Pregnancy history modeled as historical episodes, not a duplicate obstetric history table. G/P/A and gestational age in existing assessment are visit snapshots, not automatically derived from incomplete historical records. Fetal assessment and biometry per fetus; birth history child separate. General consent evidence needs signing/identity policy. No new SOAP model, no duplicate patient_id in encounter-only children, no new master medicine/terminology. Photo optional via initials now; no storage until approved. Inpatient/CPPT, delivery workflow and AI are deferred. No automatic import of legacy free text into verified data. SQL check ranges only basic structural/semantic invariants, clinical thresholds and terminology status vocabularies pending physician approval.

Projected physical count if approved unchanged: 116 base tables including _prisma_migrations, not runtime result. Draft generation verified names and base references structurally only; Prisma CLI and SQL execution not performed. Full cross-patient and signed-record protections remain blocking gates. Do not use candidate as executable production migration before those are completed.
