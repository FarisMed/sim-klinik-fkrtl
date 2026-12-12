-- EMR-02 additive clinical data and relational integrity.
-- Apply only after validation on isolated synthetic PostgreSQL 16.
BEGIN;

CREATE TABLE "cln_allergy_reviews" (
  "id" TEXT NOT NULL,
  "patient_id" TEXT NOT NULL,
  "encounter_id" TEXT,
  "status" TEXT NOT NULL,
  "reviewed_at" TIMESTAMP(3) NOT NULL,
  "source" TEXT,
  "notes" TEXT,
  "created_by_id" TEXT NOT NULL,
  "updated_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cln_allergy_reviews_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cln_allergies" (
  "id" TEXT NOT NULL,
  "patient_id" TEXT NOT NULL,
  "source_encounter_id" TEXT,
  "substance_code_id" TEXT,
  "substance_name" TEXT NOT NULL,
  "category" TEXT,
  "allergy_type" TEXT,
  "clinical_status" TEXT NOT NULL,
  "verification_status" TEXT NOT NULL,
  "criticality" TEXT,
  "onset_date" DATE,
  "last_occurrence_at" TIMESTAMP(3),
  "notes" TEXT,
  "created_by_id" TEXT NOT NULL,
  "updated_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cln_allergies_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cln_allergy_reactions" (
  "id" TEXT NOT NULL,
  "allergy_id" TEXT NOT NULL,
  "manifestation_code_id" TEXT,
  "manifestation" TEXT NOT NULL,
  "severity" TEXT,
  "occurred_at" TIMESTAMP(3),
  "exposure_route" TEXT,
  "notes" TEXT,
  "created_by_id" TEXT NOT NULL,
  "updated_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cln_allergy_reactions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cln_problems" (
  "id" TEXT NOT NULL,
  "patient_id" TEXT NOT NULL,
  "source_encounter_id" TEXT,
  "diagnosis_code_id" TEXT,
  "diagnosis_code" TEXT,
  "description" TEXT NOT NULL,
  "clinical_status" TEXT NOT NULL,
  "verification_status" TEXT NOT NULL,
  "onset_date" DATE,
  "resolved_date" DATE,
  "severity" TEXT,
  "notes" TEXT,
  "created_by_id" TEXT NOT NULL,
  "updated_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cln_problems_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cln_medication_statements" (
  "id" TEXT NOT NULL,
  "patient_id" TEXT NOT NULL,
  "source_encounter_id" TEXT,
  "medicine_id" TEXT,
  "medication_name" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "dose_text" TEXT,
  "route" TEXT,
  "frequency" TEXT,
  "started_on" DATE,
  "ended_on" DATE,
  "source" TEXT,
  "reconciled_at" TIMESTAMP(3),
  "notes" TEXT,
  "created_by_id" TEXT NOT NULL,
  "updated_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cln_medication_statements_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cln_consents" (
  "id" TEXT NOT NULL,
  "patient_id" TEXT NOT NULL,
  "encounter_id" TEXT,
  "document_id" TEXT,
  "related_person_id" UUID,
  "consent_type" TEXT NOT NULL,
  "template_version" TEXT NOT NULL,
  "decision" TEXT NOT NULL,
  "signer_name" TEXT,
  "signer_capacity" TEXT NOT NULL,
  "decided_at" TIMESTAMP(3) NOT NULL,
  "valid_until" TIMESTAMP(3),
  "revoked_at" TIMESTAMP(3),
  "supersedes_id" TEXT,
  "notes" TEXT,
  "created_by_id" TEXT NOT NULL,
  "updated_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cln_consents_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cln_history_items" (
  "id" TEXT NOT NULL,
  "patient_id" TEXT NOT NULL,
  "source_encounter_id" TEXT,
  "category" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "code_id" TEXT,
  "relative_relationship" TEXT,
  "onset_date" DATE,
  "ended_on" DATE,
  "verification_status" TEXT NOT NULL,
  "source" TEXT,
  "notes" TEXT,
  "created_by_id" TEXT NOT NULL,
  "updated_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cln_history_items_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cln_physical_exams" (
  "id" TEXT NOT NULL,
  "encounter_id" TEXT NOT NULL,
  "system_code_id" TEXT,
  "system_name" TEXT NOT NULL,
  "finding_status" TEXT NOT NULL,
  "findings" TEXT,
  "examined_at" TIMESTAMP(3) NOT NULL,
  "created_by_id" TEXT NOT NULL,
  "updated_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cln_physical_exams_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cln_service_requests" (
  "id" TEXT NOT NULL,
  "encounter_id" TEXT NOT NULL,
  "service_id" TEXT,
  "code_id" TEXT,
  "service_name" TEXT NOT NULL,
  "request_type" TEXT NOT NULL,
  "priority" TEXT,
  "status" TEXT NOT NULL,
  "requested_at" TIMESTAMP(3) NOT NULL,
  "clinical_indication" TEXT,
  "specimen" TEXT,
  "notes" TEXT,
  "created_by_id" TEXT NOT NULL,
  "updated_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cln_service_requests_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cln_diagnostic_reports" (
  "id" TEXT NOT NULL,
  "encounter_id" TEXT NOT NULL,
  "request_id" TEXT,
  "code_id" TEXT,
  "report_type" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "effective_at" TIMESTAMP(3),
  "issued_at" TIMESTAMP(3),
  "conclusion" TEXT,
  "verified_by_id" TEXT,
  "verified_at" TIMESTAMP(3),
  "supersedes_id" TEXT,
  "source" TEXT,
  "created_by_id" TEXT NOT NULL,
  "updated_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cln_diagnostic_reports_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cln_diagnostic_results" (
  "id" TEXT NOT NULL,
  "report_id" TEXT NOT NULL,
  "code_id" TEXT,
  "result_name" TEXT NOT NULL,
  "value_numeric" DECIMAL(12,4),
  "value_text" TEXT,
  "value_code_id" TEXT,
  "value_boolean" BOOLEAN,
  "unit_code" TEXT,
  "reference_low" DECIMAL(12,4),
  "reference_high" DECIMAL(12,4),
  "reference_text" TEXT,
  "interpretation" TEXT,
  "absent_reason" TEXT,
  "observed_at" TIMESTAMP(3),
  "specimen" TEXT,
  "method" TEXT,
  "created_by_id" TEXT NOT NULL,
  "updated_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cln_diagnostic_results_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cln_clinical_documents" (
  "id" TEXT NOT NULL,
  "patient_id" TEXT NOT NULL,
  "encounter_id" TEXT,
  "report_id" TEXT,
  "document_type" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "document_version" INTEGER NOT NULL,
  "object_key" TEXT,
  "mime_type" TEXT,
  "size_bytes" BIGINT,
  "content_sha256" TEXT,
  "issued_at" TIMESTAMP(3),
  "signed_by_id" TEXT,
  "signed_at" TIMESTAMP(3),
  "supersedes_id" TEXT,
  "created_by_id" TEXT NOT NULL,
  "updated_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cln_clinical_documents_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cln_immunizations" (
  "id" TEXT NOT NULL,
  "patient_id" TEXT NOT NULL,
  "encounter_id" TEXT,
  "vaccine_code_id" TEXT,
  "medicine_id" TEXT,
  "vaccine_name" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "occurrence_date" DATE,
  "dose_number" INTEGER,
  "series_name" TEXT,
  "lot_number" TEXT,
  "expiry_date" DATE,
  "dose_amount" DECIMAL(12,4),
  "dose_unit" TEXT,
  "route" TEXT,
  "site" TEXT,
  "performer_id" TEXT,
  "source" TEXT,
  "reason_not_done" TEXT,
  "notes" TEXT,
  "created_by_id" TEXT NOT NULL,
  "updated_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cln_immunizations_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cln_pregnancy_episodes" (
  "id" TEXT NOT NULL,
  "patient_id" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "estimated_start_date" DATE,
  "end_date" DATE,
  "outcome" TEXT,
  "source" TEXT,
  "verification_status" TEXT NOT NULL,
  "notes" TEXT,
  "created_by_id" TEXT NOT NULL,
  "updated_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cln_pregnancy_episodes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cln_pregnancy_datings" (
  "id" TEXT NOT NULL,
  "pregnancy_episode_id" TEXT NOT NULL,
  "source_encounter_id" TEXT,
  "method" TEXT NOT NULL,
  "reference_date" DATE NOT NULL,
  "gestational_age_days" INTEGER,
  "hpht" DATE,
  "estimated_due_date" DATE NOT NULL,
  "status" TEXT NOT NULL,
  "is_current" BOOLEAN NOT NULL,
  "verified_by_id" TEXT,
  "verified_at" TIMESTAMP(3),
  "supersedes_id" TEXT,
  "notes" TEXT,
  "created_by_id" TEXT NOT NULL,
  "updated_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cln_pregnancy_datings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cln_pregnancy_risks" (
  "id" TEXT NOT NULL,
  "pregnancy_episode_id" TEXT NOT NULL,
  "source_encounter_id" TEXT,
  "risk_code_id" TEXT,
  "risk_name" TEXT NOT NULL,
  "status" TEXT NOT NULL,
  "identified_at" TIMESTAMP(3) NOT NULL,
  "resolved_at" TIMESTAMP(3),
  "severity" TEXT,
  "notes" TEXT,
  "created_by_id" TEXT NOT NULL,
  "updated_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cln_pregnancy_risks_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cln_fetuses" (
  "id" TEXT NOT NULL,
  "pregnancy_episode_id" TEXT NOT NULL,
  "fetus_number" INTEGER NOT NULL,
  "label" TEXT,
  "sex" TEXT,
  "status" TEXT NOT NULL,
  "notes" TEXT,
  "created_by_id" TEXT NOT NULL,
  "updated_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cln_fetuses_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cln_fetal_assessments" (
  "id" TEXT NOT NULL,
  "encounter_id" TEXT NOT NULL,
  "fetus_id" TEXT NOT NULL,
  "assessed_at" TIMESTAMP(3) NOT NULL,
  "heart_rate_bpm" INTEGER,
  "presentation" TEXT,
  "lie" TEXT,
  "movement" TEXT,
  "notes" TEXT,
  "created_by_id" TEXT NOT NULL,
  "updated_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cln_fetal_assessments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cln_ultrasound_reports" (
  "id" TEXT NOT NULL,
  "diagnostic_report_id" TEXT NOT NULL,
  "exam_type" TEXT NOT NULL,
  "exam_at" TIMESTAMP(3),
  "indication" TEXT,
  "approach" TEXT,
  "uterus_findings" TEXT,
  "adnexa_findings" TEXT,
  "cervix_length_mm" DECIMAL(12,4),
  "fetal_count" INTEGER,
  "chorionicity" TEXT,
  "amnionicity" TEXT,
  "notes" TEXT,
  "created_by_id" TEXT NOT NULL,
  "updated_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cln_ultrasound_reports_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cln_fetal_biometries" (
  "id" TEXT NOT NULL,
  "ultrasound_report_id" TEXT NOT NULL,
  "fetus_id" TEXT NOT NULL,
  "measured_at" TIMESTAMP(3) NOT NULL,
  "bpd_mm" DECIMAL(12,4),
  "hc_mm" DECIMAL(12,4),
  "ac_mm" DECIMAL(12,4),
  "fl_mm" DECIMAL(12,4),
  "crl_mm" DECIMAL(12,4),
  "efw_grams" DECIMAL(12,4),
  "efw_formula" TEXT,
  "efw_formula_version" TEXT,
  "gestational_age_days" INTEGER,
  "presentation" TEXT,
  "placenta_location" TEXT,
  "amniotic_fluid_method" TEXT,
  "amniotic_fluid_cm" DECIMAL(12,4),
  "heart_rate_bpm" INTEGER,
  "notes" TEXT,
  "created_by_id" TEXT NOT NULL,
  "updated_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cln_fetal_biometries_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cln_gynecology_assessments" (
  "id" TEXT NOT NULL,
  "encounter_id" TEXT NOT NULL,
  "assessment_type" TEXT NOT NULL,
  "lmp" DATE,
  "cycle_history" TEXT,
  "bleeding_history" TEXT,
  "obstetric_history_note" TEXT,
  "pelvic_exam" TEXT,
  "contraception_method" TEXT,
  "fertility_history" TEXT,
  "screening_history" TEXT,
  "symptoms" TEXT,
  "notes" TEXT,
  "created_by_id" TEXT NOT NULL,
  "updated_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cln_gynecology_assessments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cln_postnatal_assessments" (
  "id" TEXT NOT NULL,
  "encounter_id" TEXT NOT NULL,
  "postpartum_day" INTEGER,
  "delivery_date" DATE,
  "uterine_findings" TEXT,
  "lochia" TEXT,
  "wound_findings" TEXT,
  "lactation" TEXT,
  "mental_health_screening" TEXT,
  "danger_signs" TEXT,
  "counseling" TEXT,
  "notes" TEXT,
  "created_by_id" TEXT NOT NULL,
  "updated_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cln_postnatal_assessments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cln_birth_histories" (
  "id" TEXT NOT NULL,
  "patient_id" TEXT NOT NULL,
  "maternal_related_person_id" UUID,
  "fetus_id" TEXT,
  "source_document_id" TEXT,
  "birth_date" DATE,
  "gestational_age_days" INTEGER,
  "birth_weight_grams" INTEGER,
  "birth_length_cm" DECIMAL(12,4),
  "birth_head_circumference_cm" DECIMAL(12,4),
  "delivery_method" TEXT,
  "apgar1" INTEGER,
  "apgar5" INTEGER,
  "apgar10" INTEGER,
  "resuscitation" TEXT,
  "complications" TEXT,
  "relevant_maternal_history" TEXT,
  "source" TEXT NOT NULL,
  "verification_status" TEXT NOT NULL,
  "verified_by_id" TEXT,
  "verified_at" TIMESTAMP(3),
  "notes" TEXT,
  "created_by_id" TEXT NOT NULL,
  "updated_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cln_birth_histories_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cln_pediatric_assessments" (
  "id" TEXT NOT NULL,
  "encounter_id" TEXT NOT NULL,
  "assessment_type" TEXT NOT NULL,
  "caregiver_related_person_id" UUID,
  "history_source" TEXT,
  "neonatal_feeding" TEXT,
  "neonatal_jaundice" TEXT,
  "elimination" TEXT,
  "sleep_history" TEXT,
  "activity" TEXT,
  "school_history" TEXT,
  "neonatal_screening" TEXT,
  "notes" TEXT,
  "created_by_id" TEXT NOT NULL,
  "updated_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cln_pediatric_assessments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cln_growth_assessments" (
  "id" TEXT NOT NULL,
  "vital_sign_id" TEXT NOT NULL,
  "reference_name" TEXT NOT NULL,
  "reference_version" TEXT NOT NULL,
  "algorithm_version" TEXT NOT NULL,
  "sex_for_reference" TEXT NOT NULL,
  "age_days" INTEGER NOT NULL,
  "corrected_age_days" INTEGER,
  "calculated_at" TIMESTAMP(3) NOT NULL,
  "notes" TEXT,
  "created_by_id" TEXT NOT NULL,
  "updated_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cln_growth_assessments_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cln_growth_indicators" (
  "id" TEXT NOT NULL,
  "growth_assessment_id" TEXT NOT NULL,
  "indicator" TEXT NOT NULL,
  "z_score" DECIMAL(12,4),
  "percentile" DECIMAL(12,4),
  "interpretation" TEXT,
  "absent_reason" TEXT,
  "created_by_id" TEXT NOT NULL,
  "updated_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cln_growth_indicators_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cln_development_screenings" (
  "id" TEXT NOT NULL,
  "encounter_id" TEXT NOT NULL,
  "tool_name" TEXT NOT NULL,
  "tool_version" TEXT NOT NULL,
  "age_days" INTEGER NOT NULL,
  "corrected_age_days" INTEGER,
  "performed_at" TIMESTAMP(3) NOT NULL,
  "total_score" DECIMAL(12,4),
  "outcome" TEXT,
  "responses" JSONB,
  "recommendation" TEXT,
  "notes" TEXT,
  "created_by_id" TEXT NOT NULL,
  "updated_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cln_development_screenings_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "cln_nutrition_assessments" (
  "id" TEXT NOT NULL,
  "encounter_id" TEXT NOT NULL,
  "assessed_at" TIMESTAMP(3) NOT NULL,
  "feeding_mode" TEXT,
  "breastfeeding_status" TEXT,
  "complementary_feeding" TEXT,
  "feeding_frequency" TEXT,
  "intake_history" TEXT,
  "dietary_restrictions" TEXT,
  "nutrition_risk" TEXT,
  "clinical_assessment" TEXT,
  "counseling" TEXT,
  "follow_up" TEXT,
  "notes" TEXT,
  "created_by_id" TEXT NOT NULL,
  "updated_by_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updated_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cln_nutrition_assessments_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "cln_encounters"
  ADD COLUMN "clinical_visit_type" TEXT,
  ADD COLUMN "pregnancy_episode_id" TEXT;

ALTER TABLE "cln_vital_signs"
  ADD COLUMN "head_circumference_cm" DECIMAL(12,4),
  ADD COLUMN "mid_upper_arm_circumference_cm" DECIMAL(12,4),
  ADD COLUMN "height_measurement_method" TEXT,
  ADD COLUMN "weight_measurement_method" TEXT,
  ADD COLUMN "measured_at" TIMESTAMP(3);

ALTER TABLE "cln_obstetric_assessments"
  ADD COLUMN "pregnancy_dating_id" TEXT,
  ADD COLUMN "fetal_movement" TEXT,
  ADD COLUMN "maternal_symptoms" TEXT,
  ADD COLUMN "leopold_findings" TEXT,
  ADD COLUMN "edema" TEXT,
  ADD COLUMN "obstetric_exam" TEXT,
  ADD COLUMN "danger_signs" TEXT,
  ADD COLUMN "counseling" TEXT;

ALTER TABLE "reg_registrations"
  ADD COLUMN "patient_coverage_id" UUID,
  ADD COLUMN "payer_snapshot" JSONB,
  ADD COLUMN "payer_snapshot_at" TIMESTAMP(3);

ALTER TABLE "pat_patient_related_persons"
  ADD COLUMN "link_verification_status" TEXT,
  ADD COLUMN "link_verified_at" TIMESTAMP(3),
  ADD COLUMN "link_verified_by_id" TEXT,
  ADD COLUMN "link_source_document_id" TEXT;

ALTER TABLE "cln_diagnoses"
  ADD COLUMN "terminology_code_id" TEXT,
  ADD COLUMN "recorded_by_id" TEXT;

ALTER TABLE "cln_procedures"
  ADD COLUMN "terminology_code_id" TEXT,
  ADD COLUMN "performed_at" TIMESTAMP(3),
  ADD COLUMN "performed_by_id" TEXT;

ALTER TABLE "cln_allergy_reviews" ADD CONSTRAINT "e02_cln_allergy_reviews_patient_id_fk" FOREIGN KEY ("patient_id") REFERENCES "pat_patients" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_allergy_reviews_patient_id_ix" ON "cln_allergy_reviews" ("patient_id");
ALTER TABLE "cln_allergy_reviews" ADD CONSTRAINT "e02_cln_allergy_reviews_encounter_id_fk" FOREIGN KEY ("encounter_id") REFERENCES "cln_encounters" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_allergy_reviews_encounter_id_ix" ON "cln_allergy_reviews" ("encounter_id");
ALTER TABLE "cln_allergy_reviews" ADD CONSTRAINT "e02_cln_allergy_reviews_created_by_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_allergy_reviews_created_by_id_ix" ON "cln_allergy_reviews" ("created_by_id");
ALTER TABLE "cln_allergy_reviews" ADD CONSTRAINT "e02_cln_allergy_reviews_updated_by_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_allergy_reviews_updated_by_id_ix" ON "cln_allergy_reviews" ("updated_by_id");
ALTER TABLE "cln_allergies" ADD CONSTRAINT "e02_cln_allergies_patient_id_fk" FOREIGN KEY ("patient_id") REFERENCES "pat_patients" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_allergies_patient_id_ix" ON "cln_allergies" ("patient_id");
ALTER TABLE "cln_allergies" ADD CONSTRAINT "e02_cln_allergies_source_encounter_id_fk" FOREIGN KEY ("source_encounter_id") REFERENCES "cln_encounters" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_allergies_source_encounter_id_ix" ON "cln_allergies" ("source_encounter_id");
ALTER TABLE "cln_allergies" ADD CONSTRAINT "e02_cln_allergies_substance_code_id_fk" FOREIGN KEY ("substance_code_id") REFERENCES "core_terminology_codes" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_allergies_substance_code_id_ix" ON "cln_allergies" ("substance_code_id");
ALTER TABLE "cln_allergies" ADD CONSTRAINT "e02_cln_allergies_created_by_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_allergies_created_by_id_ix" ON "cln_allergies" ("created_by_id");
ALTER TABLE "cln_allergies" ADD CONSTRAINT "e02_cln_allergies_updated_by_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_allergies_updated_by_id_ix" ON "cln_allergies" ("updated_by_id");
ALTER TABLE "cln_allergy_reactions" ADD CONSTRAINT "e02_cln_allergy_reactions_allergy_id_fk" FOREIGN KEY ("allergy_id") REFERENCES "cln_allergies" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_allergy_reactions_allergy_id_ix" ON "cln_allergy_reactions" ("allergy_id");
ALTER TABLE "cln_allergy_reactions" ADD CONSTRAINT "e02_cln_allergy_reactions_manifestation_code_id_fk" FOREIGN KEY ("manifestation_code_id") REFERENCES "core_terminology_codes" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_allergy_reactions_manifestation_code_id_ix" ON "cln_allergy_reactions" ("manifestation_code_id");
ALTER TABLE "cln_allergy_reactions" ADD CONSTRAINT "e02_cln_allergy_reactions_created_by_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_allergy_reactions_created_by_id_ix" ON "cln_allergy_reactions" ("created_by_id");
ALTER TABLE "cln_allergy_reactions" ADD CONSTRAINT "e02_cln_allergy_reactions_updated_by_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_allergy_reactions_updated_by_id_ix" ON "cln_allergy_reactions" ("updated_by_id");
ALTER TABLE "cln_problems" ADD CONSTRAINT "e02_cln_problems_patient_id_fk" FOREIGN KEY ("patient_id") REFERENCES "pat_patients" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_problems_patient_id_ix" ON "cln_problems" ("patient_id");
ALTER TABLE "cln_problems" ADD CONSTRAINT "e02_cln_problems_source_encounter_id_fk" FOREIGN KEY ("source_encounter_id") REFERENCES "cln_encounters" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_problems_source_encounter_id_ix" ON "cln_problems" ("source_encounter_id");
ALTER TABLE "cln_problems" ADD CONSTRAINT "e02_cln_problems_diagnosis_code_id_fk" FOREIGN KEY ("diagnosis_code_id") REFERENCES "core_terminology_codes" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_problems_diagnosis_code_id_ix" ON "cln_problems" ("diagnosis_code_id");
ALTER TABLE "cln_problems" ADD CONSTRAINT "e02_cln_problems_created_by_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_problems_created_by_id_ix" ON "cln_problems" ("created_by_id");
ALTER TABLE "cln_problems" ADD CONSTRAINT "e02_cln_problems_updated_by_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_problems_updated_by_id_ix" ON "cln_problems" ("updated_by_id");
ALTER TABLE "cln_medication_statements" ADD CONSTRAINT "e02_cln_medication_statements_patient_id_fk" FOREIGN KEY ("patient_id") REFERENCES "pat_patients" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_medication_statements_patient_id_ix" ON "cln_medication_statements" ("patient_id");
ALTER TABLE "cln_medication_statements" ADD CONSTRAINT "e02_cln_medication_statements_source_encounter_id_fk" FOREIGN KEY ("source_encounter_id") REFERENCES "cln_encounters" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_medication_statements_source_encounter_id_ix" ON "cln_medication_statements" ("source_encounter_id");
ALTER TABLE "cln_medication_statements" ADD CONSTRAINT "e02_cln_medication_statements_medicine_id_fk" FOREIGN KEY ("medicine_id") REFERENCES "pha_medicines" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_medication_statements_medicine_id_ix" ON "cln_medication_statements" ("medicine_id");
ALTER TABLE "cln_medication_statements" ADD CONSTRAINT "e02_cln_medication_statements_created_by_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_medication_statements_created_by_id_ix" ON "cln_medication_statements" ("created_by_id");
ALTER TABLE "cln_medication_statements" ADD CONSTRAINT "e02_cln_medication_statements_updated_by_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_medication_statements_updated_by_id_ix" ON "cln_medication_statements" ("updated_by_id");
ALTER TABLE "cln_consents" ADD CONSTRAINT "e02_cln_consents_patient_id_fk" FOREIGN KEY ("patient_id") REFERENCES "pat_patients" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_consents_patient_id_ix" ON "cln_consents" ("patient_id");
ALTER TABLE "cln_consents" ADD CONSTRAINT "e02_cln_consents_encounter_id_fk" FOREIGN KEY ("encounter_id") REFERENCES "cln_encounters" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_consents_encounter_id_ix" ON "cln_consents" ("encounter_id");
ALTER TABLE "cln_consents" ADD CONSTRAINT "e02_cln_consents_document_id_fk" FOREIGN KEY ("document_id") REFERENCES "cln_clinical_documents" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_consents_document_id_ix" ON "cln_consents" ("document_id");
ALTER TABLE "cln_consents" ADD CONSTRAINT "e02_cln_consents_related_person_id_fk" FOREIGN KEY ("related_person_id") REFERENCES "pat_patient_related_persons" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_consents_related_person_id_ix" ON "cln_consents" ("related_person_id");
ALTER TABLE "cln_consents" ADD CONSTRAINT "e02_cln_consents_supersedes_id_fk" FOREIGN KEY ("supersedes_id") REFERENCES "cln_consents" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_consents_supersedes_id_ix" ON "cln_consents" ("supersedes_id");
ALTER TABLE "cln_consents" ADD CONSTRAINT "e02_cln_consents_created_by_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_consents_created_by_id_ix" ON "cln_consents" ("created_by_id");
ALTER TABLE "cln_consents" ADD CONSTRAINT "e02_cln_consents_updated_by_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_consents_updated_by_id_ix" ON "cln_consents" ("updated_by_id");
ALTER TABLE "cln_history_items" ADD CONSTRAINT "e02_cln_history_items_patient_id_fk" FOREIGN KEY ("patient_id") REFERENCES "pat_patients" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_history_items_patient_id_ix" ON "cln_history_items" ("patient_id");
ALTER TABLE "cln_history_items" ADD CONSTRAINT "e02_cln_history_items_source_encounter_id_fk" FOREIGN KEY ("source_encounter_id") REFERENCES "cln_encounters" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_history_items_source_encounter_id_ix" ON "cln_history_items" ("source_encounter_id");
ALTER TABLE "cln_history_items" ADD CONSTRAINT "e02_cln_history_items_code_id_fk" FOREIGN KEY ("code_id") REFERENCES "core_terminology_codes" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_history_items_code_id_ix" ON "cln_history_items" ("code_id");
ALTER TABLE "cln_history_items" ADD CONSTRAINT "e02_cln_history_items_created_by_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_history_items_created_by_id_ix" ON "cln_history_items" ("created_by_id");
ALTER TABLE "cln_history_items" ADD CONSTRAINT "e02_cln_history_items_updated_by_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_history_items_updated_by_id_ix" ON "cln_history_items" ("updated_by_id");
ALTER TABLE "cln_physical_exams" ADD CONSTRAINT "e02_cln_physical_exams_encounter_id_fk" FOREIGN KEY ("encounter_id") REFERENCES "cln_encounters" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_physical_exams_encounter_id_ix" ON "cln_physical_exams" ("encounter_id");
ALTER TABLE "cln_physical_exams" ADD CONSTRAINT "e02_cln_physical_exams_system_code_id_fk" FOREIGN KEY ("system_code_id") REFERENCES "core_terminology_codes" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_physical_exams_system_code_id_ix" ON "cln_physical_exams" ("system_code_id");
ALTER TABLE "cln_physical_exams" ADD CONSTRAINT "e02_cln_physical_exams_created_by_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_physical_exams_created_by_id_ix" ON "cln_physical_exams" ("created_by_id");
ALTER TABLE "cln_physical_exams" ADD CONSTRAINT "e02_cln_physical_exams_updated_by_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_physical_exams_updated_by_id_ix" ON "cln_physical_exams" ("updated_by_id");
ALTER TABLE "cln_service_requests" ADD CONSTRAINT "e02_cln_service_requests_encounter_id_fk" FOREIGN KEY ("encounter_id") REFERENCES "cln_encounters" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_service_requests_encounter_id_ix" ON "cln_service_requests" ("encounter_id");
ALTER TABLE "cln_service_requests" ADD CONSTRAINT "e02_cln_service_requests_service_id_fk" FOREIGN KEY ("service_id") REFERENCES "core_services" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_service_requests_service_id_ix" ON "cln_service_requests" ("service_id");
ALTER TABLE "cln_service_requests" ADD CONSTRAINT "e02_cln_service_requests_code_id_fk" FOREIGN KEY ("code_id") REFERENCES "core_terminology_codes" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_service_requests_code_id_ix" ON "cln_service_requests" ("code_id");
ALTER TABLE "cln_service_requests" ADD CONSTRAINT "e02_cln_service_requests_created_by_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_service_requests_created_by_id_ix" ON "cln_service_requests" ("created_by_id");
ALTER TABLE "cln_service_requests" ADD CONSTRAINT "e02_cln_service_requests_updated_by_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_service_requests_updated_by_id_ix" ON "cln_service_requests" ("updated_by_id");
ALTER TABLE "cln_diagnostic_reports" ADD CONSTRAINT "e02_cln_diagnostic_reports_encounter_id_fk" FOREIGN KEY ("encounter_id") REFERENCES "cln_encounters" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_diagnostic_reports_encounter_id_ix" ON "cln_diagnostic_reports" ("encounter_id");
ALTER TABLE "cln_diagnostic_reports" ADD CONSTRAINT "e02_cln_diagnostic_reports_request_id_fk" FOREIGN KEY ("request_id") REFERENCES "cln_service_requests" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_diagnostic_reports_request_id_ix" ON "cln_diagnostic_reports" ("request_id");
ALTER TABLE "cln_diagnostic_reports" ADD CONSTRAINT "e02_cln_diagnostic_reports_code_id_fk" FOREIGN KEY ("code_id") REFERENCES "core_terminology_codes" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_diagnostic_reports_code_id_ix" ON "cln_diagnostic_reports" ("code_id");
ALTER TABLE "cln_diagnostic_reports" ADD CONSTRAINT "e02_cln_diagnostic_reports_verified_by_id_fk" FOREIGN KEY ("verified_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_diagnostic_reports_verified_by_id_ix" ON "cln_diagnostic_reports" ("verified_by_id");
ALTER TABLE "cln_diagnostic_reports" ADD CONSTRAINT "e02_cln_diagnostic_reports_supersedes_id_fk" FOREIGN KEY ("supersedes_id") REFERENCES "cln_diagnostic_reports" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_diagnostic_reports_supersedes_id_ix" ON "cln_diagnostic_reports" ("supersedes_id");
ALTER TABLE "cln_diagnostic_reports" ADD CONSTRAINT "e02_cln_diagnostic_reports_created_by_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_diagnostic_reports_created_by_id_ix" ON "cln_diagnostic_reports" ("created_by_id");
ALTER TABLE "cln_diagnostic_reports" ADD CONSTRAINT "e02_cln_diagnostic_reports_updated_by_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_diagnostic_reports_updated_by_id_ix" ON "cln_diagnostic_reports" ("updated_by_id");
ALTER TABLE "cln_diagnostic_results" ADD CONSTRAINT "e02_cln_diagnostic_results_report_id_fk" FOREIGN KEY ("report_id") REFERENCES "cln_diagnostic_reports" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_diagnostic_results_report_id_ix" ON "cln_diagnostic_results" ("report_id");
ALTER TABLE "cln_diagnostic_results" ADD CONSTRAINT "e02_cln_diagnostic_results_code_id_fk" FOREIGN KEY ("code_id") REFERENCES "core_terminology_codes" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_diagnostic_results_code_id_ix" ON "cln_diagnostic_results" ("code_id");
ALTER TABLE "cln_diagnostic_results" ADD CONSTRAINT "e02_cln_diagnostic_results_value_code_id_fk" FOREIGN KEY ("value_code_id") REFERENCES "core_terminology_codes" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_diagnostic_results_value_code_id_ix" ON "cln_diagnostic_results" ("value_code_id");
ALTER TABLE "cln_diagnostic_results" ADD CONSTRAINT "e02_cln_diagnostic_results_created_by_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_diagnostic_results_created_by_id_ix" ON "cln_diagnostic_results" ("created_by_id");
ALTER TABLE "cln_diagnostic_results" ADD CONSTRAINT "e02_cln_diagnostic_results_updated_by_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_diagnostic_results_updated_by_id_ix" ON "cln_diagnostic_results" ("updated_by_id");
ALTER TABLE "cln_clinical_documents" ADD CONSTRAINT "e02_cln_clinical_documents_patient_id_fk" FOREIGN KEY ("patient_id") REFERENCES "pat_patients" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_clinical_documents_patient_id_ix" ON "cln_clinical_documents" ("patient_id");
ALTER TABLE "cln_clinical_documents" ADD CONSTRAINT "e02_cln_clinical_documents_encounter_id_fk" FOREIGN KEY ("encounter_id") REFERENCES "cln_encounters" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_clinical_documents_encounter_id_ix" ON "cln_clinical_documents" ("encounter_id");
ALTER TABLE "cln_clinical_documents" ADD CONSTRAINT "e02_cln_clinical_documents_report_id_fk" FOREIGN KEY ("report_id") REFERENCES "cln_diagnostic_reports" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_clinical_documents_report_id_ix" ON "cln_clinical_documents" ("report_id");
ALTER TABLE "cln_clinical_documents" ADD CONSTRAINT "e02_cln_clinical_documents_signed_by_id_fk" FOREIGN KEY ("signed_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_clinical_documents_signed_by_id_ix" ON "cln_clinical_documents" ("signed_by_id");
ALTER TABLE "cln_clinical_documents" ADD CONSTRAINT "e02_cln_clinical_documents_supersedes_id_fk" FOREIGN KEY ("supersedes_id") REFERENCES "cln_clinical_documents" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_clinical_documents_supersedes_id_ix" ON "cln_clinical_documents" ("supersedes_id");
ALTER TABLE "cln_clinical_documents" ADD CONSTRAINT "e02_cln_clinical_documents_created_by_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_clinical_documents_created_by_id_ix" ON "cln_clinical_documents" ("created_by_id");
ALTER TABLE "cln_clinical_documents" ADD CONSTRAINT "e02_cln_clinical_documents_updated_by_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_clinical_documents_updated_by_id_ix" ON "cln_clinical_documents" ("updated_by_id");
ALTER TABLE "cln_immunizations" ADD CONSTRAINT "e02_cln_immunizations_patient_id_fk" FOREIGN KEY ("patient_id") REFERENCES "pat_patients" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_immunizations_patient_id_ix" ON "cln_immunizations" ("patient_id");
ALTER TABLE "cln_immunizations" ADD CONSTRAINT "e02_cln_immunizations_encounter_id_fk" FOREIGN KEY ("encounter_id") REFERENCES "cln_encounters" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_immunizations_encounter_id_ix" ON "cln_immunizations" ("encounter_id");
ALTER TABLE "cln_immunizations" ADD CONSTRAINT "e02_cln_immunizations_vaccine_code_id_fk" FOREIGN KEY ("vaccine_code_id") REFERENCES "core_terminology_codes" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_immunizations_vaccine_code_id_ix" ON "cln_immunizations" ("vaccine_code_id");
ALTER TABLE "cln_immunizations" ADD CONSTRAINT "e02_cln_immunizations_medicine_id_fk" FOREIGN KEY ("medicine_id") REFERENCES "pha_medicines" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_immunizations_medicine_id_ix" ON "cln_immunizations" ("medicine_id");
ALTER TABLE "cln_immunizations" ADD CONSTRAINT "e02_cln_immunizations_performer_id_fk" FOREIGN KEY ("performer_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_immunizations_performer_id_ix" ON "cln_immunizations" ("performer_id");
ALTER TABLE "cln_immunizations" ADD CONSTRAINT "e02_cln_immunizations_created_by_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_immunizations_created_by_id_ix" ON "cln_immunizations" ("created_by_id");
ALTER TABLE "cln_immunizations" ADD CONSTRAINT "e02_cln_immunizations_updated_by_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_immunizations_updated_by_id_ix" ON "cln_immunizations" ("updated_by_id");
ALTER TABLE "cln_pregnancy_episodes" ADD CONSTRAINT "e02_cln_pregnancy_episodes_patient_id_fk" FOREIGN KEY ("patient_id") REFERENCES "pat_patients" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_pregnancy_episodes_patient_id_ix" ON "cln_pregnancy_episodes" ("patient_id");
ALTER TABLE "cln_pregnancy_episodes" ADD CONSTRAINT "e02_cln_pregnancy_episodes_created_by_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_pregnancy_episodes_created_by_id_ix" ON "cln_pregnancy_episodes" ("created_by_id");
ALTER TABLE "cln_pregnancy_episodes" ADD CONSTRAINT "e02_cln_pregnancy_episodes_updated_by_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_pregnancy_episodes_updated_by_id_ix" ON "cln_pregnancy_episodes" ("updated_by_id");
ALTER TABLE "cln_pregnancy_datings" ADD CONSTRAINT "e02_cln_pregnancy_datings_pregnancy_episode_id_fk" FOREIGN KEY ("pregnancy_episode_id") REFERENCES "cln_pregnancy_episodes" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_pregnancy_datings_pregnancy_episode_id_ix" ON "cln_pregnancy_datings" ("pregnancy_episode_id");
ALTER TABLE "cln_pregnancy_datings" ADD CONSTRAINT "e02_cln_pregnancy_datings_source_encounter_id_fk" FOREIGN KEY ("source_encounter_id") REFERENCES "cln_encounters" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_pregnancy_datings_source_encounter_id_ix" ON "cln_pregnancy_datings" ("source_encounter_id");
ALTER TABLE "cln_pregnancy_datings" ADD CONSTRAINT "e02_cln_pregnancy_datings_verified_by_id_fk" FOREIGN KEY ("verified_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_pregnancy_datings_verified_by_id_ix" ON "cln_pregnancy_datings" ("verified_by_id");
ALTER TABLE "cln_pregnancy_datings" ADD CONSTRAINT "e02_cln_pregnancy_datings_supersedes_id_fk" FOREIGN KEY ("supersedes_id") REFERENCES "cln_pregnancy_datings" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_pregnancy_datings_supersedes_id_ix" ON "cln_pregnancy_datings" ("supersedes_id");
ALTER TABLE "cln_pregnancy_datings" ADD CONSTRAINT "e02_cln_pregnancy_datings_created_by_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_pregnancy_datings_created_by_id_ix" ON "cln_pregnancy_datings" ("created_by_id");
ALTER TABLE "cln_pregnancy_datings" ADD CONSTRAINT "e02_cln_pregnancy_datings_updated_by_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_pregnancy_datings_updated_by_id_ix" ON "cln_pregnancy_datings" ("updated_by_id");
ALTER TABLE "cln_pregnancy_risks" ADD CONSTRAINT "e02_cln_pregnancy_risks_pregnancy_episode_id_fk" FOREIGN KEY ("pregnancy_episode_id") REFERENCES "cln_pregnancy_episodes" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_pregnancy_risks_pregnancy_episode_id_ix" ON "cln_pregnancy_risks" ("pregnancy_episode_id");
ALTER TABLE "cln_pregnancy_risks" ADD CONSTRAINT "e02_cln_pregnancy_risks_source_encounter_id_fk" FOREIGN KEY ("source_encounter_id") REFERENCES "cln_encounters" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_pregnancy_risks_source_encounter_id_ix" ON "cln_pregnancy_risks" ("source_encounter_id");
ALTER TABLE "cln_pregnancy_risks" ADD CONSTRAINT "e02_cln_pregnancy_risks_risk_code_id_fk" FOREIGN KEY ("risk_code_id") REFERENCES "core_terminology_codes" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_pregnancy_risks_risk_code_id_ix" ON "cln_pregnancy_risks" ("risk_code_id");
ALTER TABLE "cln_pregnancy_risks" ADD CONSTRAINT "e02_cln_pregnancy_risks_created_by_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_pregnancy_risks_created_by_id_ix" ON "cln_pregnancy_risks" ("created_by_id");
ALTER TABLE "cln_pregnancy_risks" ADD CONSTRAINT "e02_cln_pregnancy_risks_updated_by_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_pregnancy_risks_updated_by_id_ix" ON "cln_pregnancy_risks" ("updated_by_id");
ALTER TABLE "cln_fetuses" ADD CONSTRAINT "e02_cln_fetuses_pregnancy_episode_id_fk" FOREIGN KEY ("pregnancy_episode_id") REFERENCES "cln_pregnancy_episodes" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_fetuses_pregnancy_episode_id_ix" ON "cln_fetuses" ("pregnancy_episode_id");
ALTER TABLE "cln_fetuses" ADD CONSTRAINT "e02_cln_fetuses_created_by_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_fetuses_created_by_id_ix" ON "cln_fetuses" ("created_by_id");
ALTER TABLE "cln_fetuses" ADD CONSTRAINT "e02_cln_fetuses_updated_by_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_fetuses_updated_by_id_ix" ON "cln_fetuses" ("updated_by_id");
CREATE UNIQUE INDEX "e02_cln_fetuses_pregnancy_episode_id_fetus_number_uq" ON "cln_fetuses" ("pregnancy_episode_id", "fetus_number");
ALTER TABLE "cln_fetal_assessments" ADD CONSTRAINT "e02_cln_fetal_assessments_encounter_id_fk" FOREIGN KEY ("encounter_id") REFERENCES "cln_encounters" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_fetal_assessments_encounter_id_ix" ON "cln_fetal_assessments" ("encounter_id");
ALTER TABLE "cln_fetal_assessments" ADD CONSTRAINT "e02_cln_fetal_assessments_fetus_id_fk" FOREIGN KEY ("fetus_id") REFERENCES "cln_fetuses" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_fetal_assessments_fetus_id_ix" ON "cln_fetal_assessments" ("fetus_id");
ALTER TABLE "cln_fetal_assessments" ADD CONSTRAINT "e02_cln_fetal_assessments_created_by_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_fetal_assessments_created_by_id_ix" ON "cln_fetal_assessments" ("created_by_id");
ALTER TABLE "cln_fetal_assessments" ADD CONSTRAINT "e02_cln_fetal_assessments_updated_by_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_fetal_assessments_updated_by_id_ix" ON "cln_fetal_assessments" ("updated_by_id");
ALTER TABLE "cln_ultrasound_reports" ADD CONSTRAINT "e02_cln_ultrasound_reports_diagnostic_report_id_fk" FOREIGN KEY ("diagnostic_report_id") REFERENCES "cln_diagnostic_reports" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE UNIQUE INDEX "e02_cln_ultrasound_reports_diagnostic_report_id_uq" ON "cln_ultrasound_reports" ("diagnostic_report_id");
ALTER TABLE "cln_ultrasound_reports" ADD CONSTRAINT "e02_cln_ultrasound_reports_created_by_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_ultrasound_reports_created_by_id_ix" ON "cln_ultrasound_reports" ("created_by_id");
ALTER TABLE "cln_ultrasound_reports" ADD CONSTRAINT "e02_cln_ultrasound_reports_updated_by_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_ultrasound_reports_updated_by_id_ix" ON "cln_ultrasound_reports" ("updated_by_id");
ALTER TABLE "cln_fetal_biometries" ADD CONSTRAINT "e02_cln_fetal_biometries_ultrasound_report_id_fk" FOREIGN KEY ("ultrasound_report_id") REFERENCES "cln_ultrasound_reports" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_fetal_biometries_ultrasound_report_id_ix" ON "cln_fetal_biometries" ("ultrasound_report_id");
ALTER TABLE "cln_fetal_biometries" ADD CONSTRAINT "e02_cln_fetal_biometries_fetus_id_fk" FOREIGN KEY ("fetus_id") REFERENCES "cln_fetuses" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_fetal_biometries_fetus_id_ix" ON "cln_fetal_biometries" ("fetus_id");
ALTER TABLE "cln_fetal_biometries" ADD CONSTRAINT "e02_cln_fetal_biometries_created_by_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_fetal_biometries_created_by_id_ix" ON "cln_fetal_biometries" ("created_by_id");
ALTER TABLE "cln_fetal_biometries" ADD CONSTRAINT "e02_cln_fetal_biometries_updated_by_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_fetal_biometries_updated_by_id_ix" ON "cln_fetal_biometries" ("updated_by_id");
ALTER TABLE "cln_gynecology_assessments" ADD CONSTRAINT "e02_cln_gynecology_assessments_encounter_id_fk" FOREIGN KEY ("encounter_id") REFERENCES "cln_encounters" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE UNIQUE INDEX "e02_cln_gynecology_assessments_encounter_id_uq" ON "cln_gynecology_assessments" ("encounter_id");
ALTER TABLE "cln_gynecology_assessments" ADD CONSTRAINT "e02_cln_gynecology_assessments_created_by_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_gynecology_assessments_created_by_id_ix" ON "cln_gynecology_assessments" ("created_by_id");
ALTER TABLE "cln_gynecology_assessments" ADD CONSTRAINT "e02_cln_gynecology_assessments_updated_by_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_gynecology_assessments_updated_by_id_ix" ON "cln_gynecology_assessments" ("updated_by_id");
ALTER TABLE "cln_postnatal_assessments" ADD CONSTRAINT "e02_cln_postnatal_assessments_encounter_id_fk" FOREIGN KEY ("encounter_id") REFERENCES "cln_encounters" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE UNIQUE INDEX "e02_cln_postnatal_assessments_encounter_id_uq" ON "cln_postnatal_assessments" ("encounter_id");
ALTER TABLE "cln_postnatal_assessments" ADD CONSTRAINT "e02_cln_postnatal_assessments_created_by_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_postnatal_assessments_created_by_id_ix" ON "cln_postnatal_assessments" ("created_by_id");
ALTER TABLE "cln_postnatal_assessments" ADD CONSTRAINT "e02_cln_postnatal_assessments_updated_by_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_postnatal_assessments_updated_by_id_ix" ON "cln_postnatal_assessments" ("updated_by_id");
ALTER TABLE "cln_birth_histories" ADD CONSTRAINT "e02_cln_birth_histories_patient_id_fk" FOREIGN KEY ("patient_id") REFERENCES "pat_patients" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE UNIQUE INDEX "e02_cln_birth_histories_patient_id_uq" ON "cln_birth_histories" ("patient_id");
ALTER TABLE "cln_birth_histories" ADD CONSTRAINT "e02_cln_birth_histories_maternal_related_person_id_fk" FOREIGN KEY ("maternal_related_person_id") REFERENCES "pat_patient_related_persons" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_birth_histories_maternal_related_person_id_ix" ON "cln_birth_histories" ("maternal_related_person_id");
ALTER TABLE "cln_birth_histories" ADD CONSTRAINT "e02_cln_birth_histories_fetus_id_fk" FOREIGN KEY ("fetus_id") REFERENCES "cln_fetuses" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE UNIQUE INDEX "e02_cln_birth_histories_fetus_id_uq" ON "cln_birth_histories" ("fetus_id");
ALTER TABLE "cln_birth_histories" ADD CONSTRAINT "e02_cln_birth_histories_source_document_id_fk" FOREIGN KEY ("source_document_id") REFERENCES "cln_clinical_documents" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_birth_histories_source_document_id_ix" ON "cln_birth_histories" ("source_document_id");
ALTER TABLE "cln_birth_histories" ADD CONSTRAINT "e02_cln_birth_histories_verified_by_id_fk" FOREIGN KEY ("verified_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_birth_histories_verified_by_id_ix" ON "cln_birth_histories" ("verified_by_id");
ALTER TABLE "cln_birth_histories" ADD CONSTRAINT "e02_cln_birth_histories_created_by_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_birth_histories_created_by_id_ix" ON "cln_birth_histories" ("created_by_id");
ALTER TABLE "cln_birth_histories" ADD CONSTRAINT "e02_cln_birth_histories_updated_by_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_birth_histories_updated_by_id_ix" ON "cln_birth_histories" ("updated_by_id");
ALTER TABLE "cln_pediatric_assessments" ADD CONSTRAINT "e02_cln_pediatric_assessments_encounter_id_fk" FOREIGN KEY ("encounter_id") REFERENCES "cln_encounters" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE UNIQUE INDEX "e02_cln_pediatric_assessments_encounter_id_uq" ON "cln_pediatric_assessments" ("encounter_id");
ALTER TABLE "cln_pediatric_assessments" ADD CONSTRAINT "e02_cln_pediatric_assessments_caregiver_related_person_id_fk" FOREIGN KEY ("caregiver_related_person_id") REFERENCES "pat_patient_related_persons" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_pediatric_assessments_caregiver_related_person_id_ix" ON "cln_pediatric_assessments" ("caregiver_related_person_id");
ALTER TABLE "cln_pediatric_assessments" ADD CONSTRAINT "e02_cln_pediatric_assessments_created_by_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_pediatric_assessments_created_by_id_ix" ON "cln_pediatric_assessments" ("created_by_id");
ALTER TABLE "cln_pediatric_assessments" ADD CONSTRAINT "e02_cln_pediatric_assessments_updated_by_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_pediatric_assessments_updated_by_id_ix" ON "cln_pediatric_assessments" ("updated_by_id");
ALTER TABLE "cln_growth_assessments" ADD CONSTRAINT "e02_cln_growth_assessments_vital_sign_id_fk" FOREIGN KEY ("vital_sign_id") REFERENCES "cln_vital_signs" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_growth_assessments_vital_sign_id_ix" ON "cln_growth_assessments" ("vital_sign_id");
ALTER TABLE "cln_growth_assessments" ADD CONSTRAINT "e02_cln_growth_assessments_created_by_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_growth_assessments_created_by_id_ix" ON "cln_growth_assessments" ("created_by_id");
ALTER TABLE "cln_growth_assessments" ADD CONSTRAINT "e02_cln_growth_assessments_updated_by_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_growth_assessments_updated_by_id_ix" ON "cln_growth_assessments" ("updated_by_id");
CREATE UNIQUE INDEX "e02_cln_growth_assessments_key_uq" ON "cln_growth_assessments" ("vital_sign_id", "reference_name", "reference_version", "algorithm_version");
ALTER TABLE "cln_growth_indicators" ADD CONSTRAINT "e02_cln_growth_indicators_growth_assessment_id_fk" FOREIGN KEY ("growth_assessment_id") REFERENCES "cln_growth_assessments" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_growth_indicators_growth_assessment_id_ix" ON "cln_growth_indicators" ("growth_assessment_id");
ALTER TABLE "cln_growth_indicators" ADD CONSTRAINT "e02_cln_growth_indicators_created_by_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_growth_indicators_created_by_id_ix" ON "cln_growth_indicators" ("created_by_id");
ALTER TABLE "cln_growth_indicators" ADD CONSTRAINT "e02_cln_growth_indicators_updated_by_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_growth_indicators_updated_by_id_ix" ON "cln_growth_indicators" ("updated_by_id");
CREATE UNIQUE INDEX "e02_cln_growth_indicators_growth_assessment_id_indicator_uq" ON "cln_growth_indicators" ("growth_assessment_id", "indicator");
ALTER TABLE "cln_development_screenings" ADD CONSTRAINT "e02_cln_development_screenings_encounter_id_fk" FOREIGN KEY ("encounter_id") REFERENCES "cln_encounters" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_development_screenings_encounter_id_ix" ON "cln_development_screenings" ("encounter_id");
ALTER TABLE "cln_development_screenings" ADD CONSTRAINT "e02_cln_development_screenings_created_by_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_development_screenings_created_by_id_ix" ON "cln_development_screenings" ("created_by_id");
ALTER TABLE "cln_development_screenings" ADD CONSTRAINT "e02_cln_development_screenings_updated_by_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_development_screenings_updated_by_id_ix" ON "cln_development_screenings" ("updated_by_id");
ALTER TABLE "cln_nutrition_assessments" ADD CONSTRAINT "e02_cln_nutrition_assessments_encounter_id_fk" FOREIGN KEY ("encounter_id") REFERENCES "cln_encounters" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_nutrition_assessments_encounter_id_ix" ON "cln_nutrition_assessments" ("encounter_id");
ALTER TABLE "cln_nutrition_assessments" ADD CONSTRAINT "e02_cln_nutrition_assessments_created_by_id_fk" FOREIGN KEY ("created_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_nutrition_assessments_created_by_id_ix" ON "cln_nutrition_assessments" ("created_by_id");
ALTER TABLE "cln_nutrition_assessments" ADD CONSTRAINT "e02_cln_nutrition_assessments_updated_by_id_fk" FOREIGN KEY ("updated_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_nutrition_assessments_updated_by_id_ix" ON "cln_nutrition_assessments" ("updated_by_id");
ALTER TABLE "cln_encounters" ADD CONSTRAINT "e02_cln_encounters_pregnancy_episode_id_fk" FOREIGN KEY ("pregnancy_episode_id") REFERENCES "cln_pregnancy_episodes" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_encounters_pregnancy_episode_id_ix" ON "cln_encounters" ("pregnancy_episode_id");
ALTER TABLE "cln_obstetric_assessments" ADD CONSTRAINT "e02_cln_obstetric_assessments_pregnancy_dating_id_fk" FOREIGN KEY ("pregnancy_dating_id") REFERENCES "cln_pregnancy_datings" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_obstetric_assessments_pregnancy_dating_id_ix" ON "cln_obstetric_assessments" ("pregnancy_dating_id");
ALTER TABLE "reg_registrations" ADD CONSTRAINT "e02_reg_registrations_patient_coverage_id_fk" FOREIGN KEY ("patient_coverage_id") REFERENCES "pat_patient_coverages" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_reg_registrations_patient_coverage_id_ix" ON "reg_registrations" ("patient_coverage_id");
ALTER TABLE "pat_patient_related_persons" ADD CONSTRAINT "e02_pat_patient_related_persons_link_verified_by_id_fk" FOREIGN KEY ("link_verified_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_pat_patient_related_persons_link_verified_by_id_ix" ON "pat_patient_related_persons" ("link_verified_by_id");
ALTER TABLE "pat_patient_related_persons" ADD CONSTRAINT "e02_pat_patient_related_persons_link_source_document_id_fk" FOREIGN KEY ("link_source_document_id") REFERENCES "cln_clinical_documents" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_pat_patient_related_persons_link_source_document_id_ix" ON "pat_patient_related_persons" ("link_source_document_id");
ALTER TABLE "cln_diagnoses" ADD CONSTRAINT "e02_cln_diagnoses_terminology_code_id_fk" FOREIGN KEY ("terminology_code_id") REFERENCES "core_terminology_codes" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_diagnoses_terminology_code_id_ix" ON "cln_diagnoses" ("terminology_code_id");
ALTER TABLE "cln_diagnoses" ADD CONSTRAINT "e02_cln_diagnoses_recorded_by_id_fk" FOREIGN KEY ("recorded_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_diagnoses_recorded_by_id_ix" ON "cln_diagnoses" ("recorded_by_id");
ALTER TABLE "cln_procedures" ADD CONSTRAINT "e02_cln_procedures_terminology_code_id_fk" FOREIGN KEY ("terminology_code_id") REFERENCES "core_terminology_codes" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_procedures_terminology_code_id_ix" ON "cln_procedures" ("terminology_code_id");
ALTER TABLE "cln_procedures" ADD CONSTRAINT "e02_cln_procedures_performed_by_id_fk" FOREIGN KEY ("performed_by_id") REFERENCES "core_users" ("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
CREATE INDEX "e02_cln_procedures_performed_by_id_ix" ON "cln_procedures" ("performed_by_id");
CREATE UNIQUE INDEX "e02_pregnancy_dating_one_current" ON "cln_pregnancy_datings" ("pregnancy_episode_id") WHERE "is_current";

ALTER TABLE "cln_allergy_reviews" ADD CONSTRAINT "e02_allergy_review_status" CHECK ("status" IN ('UNKNOWN','NO_KNOWN_ALLERGY','ALLERGY_PRESENT'));
ALTER TABLE "cln_problems" ADD CONSTRAINT "e02_problem_dates" CHECK ("resolved_date" IS NULL OR "onset_date" IS NULL OR "resolved_date" >= "onset_date");
ALTER TABLE "cln_medication_statements" ADD CONSTRAINT "e02_medication_dates" CHECK ("ended_on" IS NULL OR "started_on" IS NULL OR "ended_on" >= "started_on");
ALTER TABLE "cln_consents" ADD CONSTRAINT "e02_consent_dates" CHECK (("valid_until" IS NULL OR "valid_until" >= "decided_at") AND ("revoked_at" IS NULL OR "revoked_at" >= "decided_at"));
ALTER TABLE "cln_diagnostic_results" ADD CONSTRAINT "e02_diagnostic_value" CHECK (num_nonnulls("value_numeric","value_text","value_code_id","value_boolean","absent_reason") <= 1 AND ("reference_low" IS NULL OR "reference_high" IS NULL OR "reference_low" <= "reference_high"));
ALTER TABLE "cln_clinical_documents" ADD CONSTRAINT "e02_document_version_size" CHECK ("document_version" >= 1 AND ("size_bytes" IS NULL OR "size_bytes" >= 0) AND ("content_sha256" IS NULL OR "content_sha256" ~ '^[0-9a-fA-F]{64}$'));
ALTER TABLE "cln_immunizations" ADD CONSTRAINT "e02_immunization_dose" CHECK ("dose_number" IS NULL OR "dose_number" > 0);
ALTER TABLE "cln_pregnancy_episodes" ADD CONSTRAINT "e02_pregnancy_dates" CHECK ("end_date" IS NULL OR "estimated_start_date" IS NULL OR "end_date" >= "estimated_start_date");
ALTER TABLE "cln_pregnancy_datings" ADD CONSTRAINT "e02_dating_current_verified" CHECK (NOT "is_current" OR ("status" = 'APPROVED' AND "verified_at" IS NOT NULL AND "verified_by_id" IS NOT NULL));
ALTER TABLE "cln_pregnancy_datings" ADD CONSTRAINT "e02_dating_gestational_age" CHECK ("gestational_age_days" IS NULL OR "gestational_age_days" >= 0);
ALTER TABLE "cln_fetuses" ADD CONSTRAINT "e02_fetus_number" CHECK ("fetus_number" > 0);
ALTER TABLE "cln_birth_histories" ADD CONSTRAINT "e02_birth_apgar" CHECK (("apgar1" IS NULL OR "apgar1" BETWEEN 0 AND 10) AND ("apgar5" IS NULL OR "apgar5" BETWEEN 0 AND 10) AND ("apgar10" IS NULL OR "apgar10" BETWEEN 0 AND 10));
ALTER TABLE "cln_growth_assessments" ADD CONSTRAINT "e02_growth_age" CHECK ("age_days" >= 0 AND ("corrected_age_days" IS NULL OR "corrected_age_days" >= 0));
ALTER TABLE "cln_growth_indicators" ADD CONSTRAINT "e02_growth_percentile" CHECK ("percentile" IS NULL OR "percentile" BETWEEN 0 AND 100);
ALTER TABLE "cln_development_screenings" ADD CONSTRAINT "e02_screening_age" CHECK ("age_days" >= 0 AND ("corrected_age_days" IS NULL OR "corrected_age_days" >= 0));



-- DB-level scope enforcement. Functions use fixed public-qualified relations; no client-provided SQL.
CREATE FUNCTION public.e02_assert_equal(actual text, expected text, reason text) RETURNS void
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF actual IS NULL OR expected IS NULL OR actual IS DISTINCT FROM expected THEN
    RAISE EXCEPTION 'EMR scope violation: %', reason USING ERRCODE = '23514';
  END IF;
END $$;

CREATE FUNCTION public.e02_encounter_patient(enc_id text) RETURNS text
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE result text;
BEGIN
  SELECT r.patient_id INTO result FROM public.cln_encounters e
    JOIN public.reg_registrations r ON r.id=e.registration_id WHERE e.id=enc_id FOR SHARE OF e,r;
  RETURN result;
END $$;

CREATE FUNCTION public.e02_encounter_episode(enc_id text) RETURNS text
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE result text;
BEGIN
  SELECT pregnancy_episode_id INTO result FROM public.cln_encounters WHERE id=enc_id FOR SHARE;
  RETURN result;
END $$;

CREATE FUNCTION public.e02_check_scope() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE n jsonb := to_jsonb(NEW); p text; e text; ep text; v text; w text; k text;
BEGIN
  -- Scope keys of new records cannot be reparented after creation.
  IF TG_OP='UPDATE' THEN
    FOREACH k IN ARRAY TG_ARGV LOOP
      IF n->k IS DISTINCT FROM to_jsonb(OLD)->k THEN
        RAISE EXCEPTION 'EMR immutable scope: %.%', TG_TABLE_NAME,k USING ERRCODE='23514';
      END IF;
    END LOOP;
    IF n->'id' IS DISTINCT FROM to_jsonb(OLD)->'id' OR n->'created_by_id' IS DISTINCT FROM to_jsonb(OLD)->'created_by_id'
      OR n->'created_at' IS DISTINCT FROM to_jsonb(OLD)->'created_at' THEN
      RAISE EXCEPTION 'EMR immutable provenance' USING ERRCODE='23514';
    END IF;
  END IF;
  p := n->>'patient_id';
  e := COALESCE(n->>'encounter_id',n->>'source_encounter_id');
  IF p IS NOT NULL AND e IS NOT NULL THEN
    PERFORM public.e02_assert_equal(public.e02_encounter_patient(e),p,'patient / encounter');
  END IF;
  IF TG_TABLE_NAME IN ('cln_pregnancy_datings','cln_pregnancy_risks') AND e IS NOT NULL THEN
    PERFORM public.e02_assert_equal(public.e02_encounter_episode(e),n->>'pregnancy_episode_id','pregnancy / encounter');
  ELSIF TG_TABLE_NAME='cln_fetal_assessments' THEN
    SELECT pregnancy_episode_id INTO ep FROM public.cln_fetuses WHERE id=n->>'fetus_id' FOR SHARE;
    PERFORM public.e02_assert_equal(public.e02_encounter_episode(e),ep,'fetus / encounter');
  ELSIF TG_TABLE_NAME='cln_fetal_biometries' THEN
    SELECT d.encounter_id INTO v FROM public.cln_ultrasound_reports u JOIN public.cln_diagnostic_reports d
      ON d.id=u.diagnostic_report_id WHERE u.id=n->>'ultrasound_report_id' FOR SHARE OF u,d;
    SELECT pregnancy_episode_id INTO ep FROM public.cln_fetuses WHERE id=n->>'fetus_id' FOR SHARE;
    PERFORM public.e02_assert_equal(public.e02_encounter_episode(v),ep,'biometry / fetus / ultrasound');
  ELSIF TG_TABLE_NAME='cln_diagnostic_reports' AND n->>'request_id' IS NOT NULL THEN
    SELECT encounter_id INTO v FROM public.cln_service_requests WHERE id=n->>'request_id' FOR SHARE;
    PERFORM public.e02_assert_equal(v,e,'report / request');
  ELSIF TG_TABLE_NAME='cln_clinical_documents' AND n->>'report_id' IS NOT NULL THEN
    SELECT encounter_id INTO v FROM public.cln_diagnostic_reports WHERE id=n->>'report_id' FOR SHARE;
    PERFORM public.e02_assert_equal(public.e02_encounter_patient(v),p,'document / report patient');
    IF e IS NOT NULL THEN PERFORM public.e02_assert_equal(v,e,'document / report encounter'); END IF;
  ELSIF TG_TABLE_NAME='cln_consents' THEN
    IF n->>'document_id' IS NOT NULL THEN
      SELECT patient_id,encounter_id INTO v,w FROM public.cln_clinical_documents WHERE id=n->>'document_id' FOR SHARE;
      PERFORM public.e02_assert_equal(v,p,'consent / document patient');
      IF e IS NOT NULL AND w IS NOT NULL THEN PERFORM public.e02_assert_equal(w,e,'consent / document encounter'); END IF;
    END IF;
    IF n->>'related_person_id' IS NOT NULL THEN
      SELECT patient_id INTO v FROM public.pat_patient_related_persons WHERE id=(n->>'related_person_id')::uuid FOR SHARE;
      PERFORM public.e02_assert_equal(v,p,'consent / signer patient');
    END IF;
  ELSIF TG_TABLE_NAME='cln_pediatric_assessments' AND n->>'caregiver_related_person_id' IS NOT NULL THEN
    SELECT patient_id INTO v FROM public.pat_patient_related_persons WHERE id=(n->>'caregiver_related_person_id')::uuid FOR SHARE;
    PERFORM public.e02_assert_equal(v,public.e02_encounter_patient(e),'pediatric / caregiver');
  ELSIF TG_TABLE_NAME='cln_birth_histories' THEN
    IF n->>'maternal_related_person_id' IS NOT NULL THEN
      SELECT patient_id,related_patient_id INTO v,w FROM public.pat_patient_related_persons WHERE id=(n->>'maternal_related_person_id')::uuid FOR SHARE;
      PERFORM public.e02_assert_equal(v,p,'birth / maternal relationship owner');
    END IF;
    IF n->>'fetus_id' IS NOT NULL THEN
      SELECT pe.patient_id INTO v FROM public.cln_fetuses f JOIN public.cln_pregnancy_episodes pe ON pe.id=f.pregnancy_episode_id
        WHERE f.id=n->>'fetus_id' FOR SHARE OF f,pe;
      PERFORM public.e02_assert_equal(v,w,'birth / fetus mother');
      IF v=p THEN RAISE EXCEPTION 'EMR mother and newborn must be different patients' USING ERRCODE='23514'; END IF;
    END IF;
    IF n->>'source_document_id' IS NOT NULL THEN
      SELECT patient_id INTO v FROM public.cln_clinical_documents WHERE id=n->>'source_document_id' FOR SHARE;
      -- Require child-owned document; maternal provenance must be linked through verified relationship, not direct chart exposure.
      PERFORM public.e02_assert_equal(v,p,'birth / source document');
    END IF;
  END IF;
  IF n->>'supersedes_id' IS NOT NULL THEN
    IF n->>'supersedes_id'=n->>'id' THEN RAISE EXCEPTION 'EMR self supersession' USING ERRCODE='23514'; END IF;
    CASE TG_TABLE_NAME
      WHEN 'cln_consents' THEN
        SELECT patient_id,consent_type INTO v,w FROM public.cln_consents WHERE id=n->>'supersedes_id' FOR SHARE;
        PERFORM public.e02_assert_equal(v,p,'consent supersession patient');
        PERFORM public.e02_assert_equal(w,n->>'consent_type','consent supersession type');
      WHEN 'cln_clinical_documents' THEN
        SELECT patient_id,document_type INTO v,w FROM public.cln_clinical_documents WHERE id=n->>'supersedes_id' FOR SHARE;
        PERFORM public.e02_assert_equal(v,p,'document supersession patient');
        PERFORM public.e02_assert_equal(w,n->>'document_type','document supersession type');
      WHEN 'cln_diagnostic_reports' THEN
        SELECT encounter_id,report_type INTO v,w FROM public.cln_diagnostic_reports WHERE id=n->>'supersedes_id' FOR SHARE;
        PERFORM public.e02_assert_equal(v,e,'report supersession encounter');
        PERFORM public.e02_assert_equal(w,n->>'report_type','report supersession type');
      WHEN 'cln_pregnancy_datings' THEN
        SELECT pregnancy_episode_id INTO v FROM public.cln_pregnancy_datings WHERE id=n->>'supersedes_id' FOR SHARE;
        PERFORM public.e02_assert_equal(v,n->>'pregnancy_episode_id','dating supersession episode');
      ELSE RAISE EXCEPTION 'Unexpected EMR supersession table' USING ERRCODE='23514';
    END CASE;
  END IF;
  RETURN NEW;
END $$;

-- Prevent parent reassignment that would invalidate a previously validated child.
CREATE FUNCTION public.e02_legacy_scope() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE v text; ep text;
BEGIN
  IF TG_TABLE_NAME='reg_registrations' THEN
    IF TG_OP='UPDATE' THEN
      IF NEW.patient_id IS DISTINCT FROM OLD.patient_id THEN
        IF EXISTS(SELECT 1 FROM public.cln_encounters WHERE registration_id=OLD.id) THEN
          RAISE EXCEPTION 'EMR registration patient immutable after encounter' USING ERRCODE='23514';
        END IF;
      END IF;
      IF OLD.payer_snapshot_at IS NOT NULL AND
        (NEW.patient_coverage_id,NEW.payer_snapshot,NEW.payer_snapshot_at) IS DISTINCT FROM
        (OLD.patient_coverage_id,OLD.payer_snapshot,OLD.payer_snapshot_at) THEN
        RAISE EXCEPTION 'EMR payer snapshot immutable' USING ERRCODE='23514';
      END IF;
    END IF;
    IF NEW.patient_coverage_id IS NOT NULL THEN
      SELECT patient_id INTO v FROM public.pat_patient_coverages WHERE id=NEW.patient_coverage_id FOR SHARE;
      PERFORM public.e02_assert_equal(v,NEW.patient_id,'registration / coverage');
    END IF;
  ELSIF TG_TABLE_NAME='cln_encounters' THEN
    IF TG_OP='UPDATE' THEN
      IF NEW.registration_id IS DISTINCT FROM OLD.registration_id OR
        (OLD.pregnancy_episode_id IS NOT NULL AND NEW.pregnancy_episode_id IS DISTINCT FROM OLD.pregnancy_episode_id) THEN
        RAISE EXCEPTION 'EMR encounter scope immutable' USING ERRCODE='23514';
      END IF;
    END IF;
    SELECT patient_id INTO v FROM public.reg_registrations WHERE id=NEW.registration_id FOR SHARE;
    IF NEW.pregnancy_episode_id IS NOT NULL THEN
      SELECT patient_id INTO ep FROM public.cln_pregnancy_episodes WHERE id=NEW.pregnancy_episode_id FOR SHARE;
      PERFORM public.e02_assert_equal(v,ep,'encounter / pregnancy patient');
    END IF;
  ELSIF TG_TABLE_NAME='cln_obstetric_assessments' THEN
    IF TG_OP='UPDATE' AND NEW.encounter_id IS DISTINCT FROM OLD.encounter_id THEN
      RAISE EXCEPTION 'EMR obstetric encounter immutable' USING ERRCODE='23514';
    END IF;
    IF NEW.pregnancy_dating_id IS NOT NULL THEN
      SELECT pregnancy_episode_id INTO v FROM public.cln_pregnancy_datings WHERE id=NEW.pregnancy_dating_id FOR SHARE;
      PERFORM public.e02_assert_equal(v,public.e02_encounter_episode(NEW.encounter_id),'obstetric assessment / dating');
    END IF;
  ELSIF TG_TABLE_NAME='pat_patient_related_persons' THEN
    IF TG_OP='UPDATE' AND (NEW.patient_id IS DISTINCT FROM OLD.patient_id OR
      (OLD.related_patient_id IS NOT NULL AND NEW.related_patient_id IS DISTINCT FROM OLD.related_patient_id
       AND EXISTS(SELECT 1 FROM public.cln_birth_histories WHERE maternal_related_person_id=OLD.id))) THEN
      RAISE EXCEPTION 'EMR related-person scope immutable' USING ERRCODE='23514';
    END IF;
    IF NEW.link_source_document_id IS NOT NULL THEN
      SELECT patient_id INTO v FROM public.cln_clinical_documents WHERE id=NEW.link_source_document_id FOR SHARE;
      PERFORM public.e02_assert_equal(v,NEW.patient_id,'relationship / source document');
    END IF;
    IF NEW.link_verification_status='VERIFIED' AND
      (NEW.related_patient_id IS NULL OR NEW.link_verified_by_id IS NULL OR NEW.link_verified_at IS NULL) THEN
      RAISE EXCEPTION 'EMR verified relationship missing provenance' USING ERRCODE='23514';
    END IF;
  ELSIF TG_TABLE_NAME='pat_patient_coverages' THEN
    IF NEW.patient_id IS DISTINCT FROM OLD.patient_id THEN RAISE EXCEPTION 'EMR coverage patient immutable' USING ERRCODE='23514'; END IF;
  ELSIF TG_TABLE_NAME='cln_vital_signs' THEN
    IF NEW.encounter_id IS DISTINCT FROM OLD.encounter_id THEN RAISE EXCEPTION 'EMR measurement encounter immutable' USING ERRCODE='23514'; END IF;
    IF EXISTS(SELECT 1 FROM public.cln_growth_assessments WHERE vital_sign_id=OLD.id) AND NEW IS DISTINCT FROM OLD THEN
      RAISE EXCEPTION 'EMR measurement referenced by growth assessment; create a new measurement' USING ERRCODE='23514';
    END IF;
  END IF;
  RETURN NEW;
END $$;

-- Preserve final SOAP and allow the existing additive AMENDED transition.
CREATE FUNCTION public.e02_protect_encounter() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF OLD.signed_at IS NOT NULL OR OLD.status IN ('SIGNED','AMENDED') THEN
    IF TG_OP='DELETE' THEN RAISE EXCEPTION 'EMR final encounter cannot be deleted' USING ERRCODE='23514'; END IF;
    IF (to_jsonb(NEW)-ARRAY['status','updated_at','updated_by']) IS DISTINCT FROM
       (to_jsonb(OLD)-ARRAY['status','updated_at','updated_by'])
       OR NOT (NEW.status=OLD.status OR (OLD.status='SIGNED' AND NEW.status='AMENDED')) THEN
      RAISE EXCEPTION 'EMR final encounter immutable' USING ERRCODE='23514';
    END IF;
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;

CREATE FUNCTION public.e02_protect_signed_child() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE eid text; locked boolean;
BEGIN
  IF TG_OP='DELETE' THEN eid:=OLD.encounter_id; ELSE eid:=NEW.encounter_id; END IF;
  IF TG_OP='UPDATE' AND NEW.encounter_id IS DISTINCT FROM OLD.encounter_id THEN
    RAISE EXCEPTION 'EMR clinical child cannot be reparented' USING ERRCODE='23514';
  END IF;
  SELECT (signed_at IS NOT NULL OR status IN ('SIGNED','AMENDED')) INTO locked FROM public.cln_encounters WHERE id=eid FOR SHARE;
  IF locked THEN RAISE EXCEPTION 'EMR final clinical child immutable' USING ERRCODE='23514'; END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END $$;

CREATE FUNCTION public.e02_protect_addendum() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN RAISE EXCEPTION 'EMR addendum is append-only' USING ERRCODE='23514'; END $$;

CREATE FUNCTION public.e02_protect_new_record() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE o jsonb:=to_jsonb(OLD); n jsonb;
BEGIN
  IF TG_OP='DELETE' THEN RAISE EXCEPTION 'EMR clinical records retained; use correction workflow' USING ERRCODE='23514'; END IF;
  n:=to_jsonb(NEW);
  IF TG_TABLE_NAME='cln_consents' THEN
    IF (n-'revoked_at'-'updated_at'-'updated_by_id') IS DISTINCT FROM (o-'revoked_at'-'updated_at'-'updated_by_id')
       OR (o->>'revoked_at' IS NOT NULL AND n->'revoked_at' IS DISTINCT FROM o->'revoked_at') THEN
       RAISE EXCEPTION 'EMR consent decision immutable' USING ERRCODE='23514'; END IF;
  ELSIF TG_TABLE_NAME='cln_pregnancy_datings' AND o->>'status'='APPROVED' THEN
    IF (n-'is_current'-'updated_at'-'updated_by_id') IS DISTINCT FROM (o-'is_current'-'updated_at'-'updated_by_id')
       OR (o->>'is_current'='false' AND n->>'is_current'='true') THEN
       RAISE EXCEPTION 'EMR approved dating immutable' USING ERRCODE='23514'; END IF;
  ELSIF TG_TABLE_NAME IN ('cln_clinical_documents','cln_diagnostic_reports') AND
     (o->>'status' IN ('FINAL','SIGNED','AMENDED','CORRECTED') OR o->>'signed_at' IS NOT NULL OR o->>'verified_at' IS NOT NULL) THEN
    IF n IS DISTINCT FROM o THEN RAISE EXCEPTION 'EMR final report/document immutable; supersede' USING ERRCODE='23514'; END IF;
  END IF;
  RETURN NEW;
END $$;

CREATE FUNCTION public.e02_protect_report_child() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
DECLARE rid text; frozen boolean;
BEGIN
  IF TG_TABLE_NAME='cln_diagnostic_results' THEN rid:=NEW.report_id;
  ELSIF TG_TABLE_NAME='cln_ultrasound_reports' THEN rid:=NEW.diagnostic_report_id;
  ELSE SELECT diagnostic_report_id INTO rid FROM public.cln_ultrasound_reports WHERE id=NEW.ultrasound_report_id FOR SHARE;
  END IF;
  SELECT (status IN ('FINAL','SIGNED','AMENDED','CORRECTED') OR verified_at IS NOT NULL) INTO frozen
     FROM public.cln_diagnostic_reports WHERE id=rid FOR SHARE;
  IF frozen THEN RAISE EXCEPTION 'EMR final diagnostic report child immutable' USING ERRCODE='23514'; END IF;
  RETURN NEW;
END $$;

CREATE TRIGGER e02_scope BEFORE INSERT OR UPDATE ON public.cln_allergy_reviews FOR EACH ROW EXECUTE FUNCTION public.e02_check_scope('patient_id','encounter_id');
CREATE TRIGGER e02_retention BEFORE UPDATE OR DELETE ON public.cln_allergy_reviews FOR EACH ROW EXECUTE FUNCTION public.e02_protect_new_record();
CREATE TRIGGER e02_scope BEFORE INSERT OR UPDATE ON public.cln_allergies FOR EACH ROW EXECUTE FUNCTION public.e02_check_scope('patient_id','source_encounter_id');
CREATE TRIGGER e02_retention BEFORE UPDATE OR DELETE ON public.cln_allergies FOR EACH ROW EXECUTE FUNCTION public.e02_protect_new_record();
CREATE TRIGGER e02_scope BEFORE INSERT OR UPDATE ON public.cln_allergy_reactions FOR EACH ROW EXECUTE FUNCTION public.e02_check_scope('allergy_id');
CREATE TRIGGER e02_retention BEFORE UPDATE OR DELETE ON public.cln_allergy_reactions FOR EACH ROW EXECUTE FUNCTION public.e02_protect_new_record();
CREATE TRIGGER e02_scope BEFORE INSERT OR UPDATE ON public.cln_problems FOR EACH ROW EXECUTE FUNCTION public.e02_check_scope('patient_id','source_encounter_id');
CREATE TRIGGER e02_retention BEFORE UPDATE OR DELETE ON public.cln_problems FOR EACH ROW EXECUTE FUNCTION public.e02_protect_new_record();
CREATE TRIGGER e02_scope BEFORE INSERT OR UPDATE ON public.cln_medication_statements FOR EACH ROW EXECUTE FUNCTION public.e02_check_scope('patient_id','source_encounter_id');
CREATE TRIGGER e02_retention BEFORE UPDATE OR DELETE ON public.cln_medication_statements FOR EACH ROW EXECUTE FUNCTION public.e02_protect_new_record();
CREATE TRIGGER e02_scope BEFORE INSERT OR UPDATE ON public.cln_consents FOR EACH ROW EXECUTE FUNCTION public.e02_check_scope('patient_id','encounter_id','document_id','related_person_id','supersedes_id');
CREATE TRIGGER e02_retention BEFORE UPDATE OR DELETE ON public.cln_consents FOR EACH ROW EXECUTE FUNCTION public.e02_protect_new_record();
CREATE TRIGGER e02_scope BEFORE INSERT OR UPDATE ON public.cln_history_items FOR EACH ROW EXECUTE FUNCTION public.e02_check_scope('patient_id','source_encounter_id');
CREATE TRIGGER e02_retention BEFORE UPDATE OR DELETE ON public.cln_history_items FOR EACH ROW EXECUTE FUNCTION public.e02_protect_new_record();
CREATE TRIGGER e02_scope BEFORE INSERT OR UPDATE ON public.cln_physical_exams FOR EACH ROW EXECUTE FUNCTION public.e02_check_scope('encounter_id');
CREATE TRIGGER e02_retention BEFORE UPDATE OR DELETE ON public.cln_physical_exams FOR EACH ROW EXECUTE FUNCTION public.e02_protect_new_record();
CREATE TRIGGER e02_scope BEFORE INSERT OR UPDATE ON public.cln_service_requests FOR EACH ROW EXECUTE FUNCTION public.e02_check_scope('encounter_id');
CREATE TRIGGER e02_retention BEFORE UPDATE OR DELETE ON public.cln_service_requests FOR EACH ROW EXECUTE FUNCTION public.e02_protect_new_record();
CREATE TRIGGER e02_scope BEFORE INSERT OR UPDATE ON public.cln_diagnostic_reports FOR EACH ROW EXECUTE FUNCTION public.e02_check_scope('encounter_id','request_id','supersedes_id');
CREATE TRIGGER e02_retention BEFORE UPDATE OR DELETE ON public.cln_diagnostic_reports FOR EACH ROW EXECUTE FUNCTION public.e02_protect_new_record();
CREATE TRIGGER e02_scope BEFORE INSERT OR UPDATE ON public.cln_diagnostic_results FOR EACH ROW EXECUTE FUNCTION public.e02_check_scope('report_id');
CREATE TRIGGER e02_retention BEFORE UPDATE OR DELETE ON public.cln_diagnostic_results FOR EACH ROW EXECUTE FUNCTION public.e02_protect_new_record();
CREATE TRIGGER e02_scope BEFORE INSERT OR UPDATE ON public.cln_clinical_documents FOR EACH ROW EXECUTE FUNCTION public.e02_check_scope('patient_id','encounter_id','report_id','supersedes_id');
CREATE TRIGGER e02_retention BEFORE UPDATE OR DELETE ON public.cln_clinical_documents FOR EACH ROW EXECUTE FUNCTION public.e02_protect_new_record();
CREATE TRIGGER e02_scope BEFORE INSERT OR UPDATE ON public.cln_immunizations FOR EACH ROW EXECUTE FUNCTION public.e02_check_scope('patient_id','encounter_id');
CREATE TRIGGER e02_retention BEFORE UPDATE OR DELETE ON public.cln_immunizations FOR EACH ROW EXECUTE FUNCTION public.e02_protect_new_record();
CREATE TRIGGER e02_scope BEFORE INSERT OR UPDATE ON public.cln_pregnancy_episodes FOR EACH ROW EXECUTE FUNCTION public.e02_check_scope('patient_id');
CREATE TRIGGER e02_retention BEFORE UPDATE OR DELETE ON public.cln_pregnancy_episodes FOR EACH ROW EXECUTE FUNCTION public.e02_protect_new_record();
CREATE TRIGGER e02_scope BEFORE INSERT OR UPDATE ON public.cln_pregnancy_datings FOR EACH ROW EXECUTE FUNCTION public.e02_check_scope('pregnancy_episode_id','source_encounter_id','supersedes_id');
CREATE TRIGGER e02_retention BEFORE UPDATE OR DELETE ON public.cln_pregnancy_datings FOR EACH ROW EXECUTE FUNCTION public.e02_protect_new_record();
CREATE TRIGGER e02_scope BEFORE INSERT OR UPDATE ON public.cln_pregnancy_risks FOR EACH ROW EXECUTE FUNCTION public.e02_check_scope('pregnancy_episode_id','source_encounter_id');
CREATE TRIGGER e02_retention BEFORE UPDATE OR DELETE ON public.cln_pregnancy_risks FOR EACH ROW EXECUTE FUNCTION public.e02_protect_new_record();
CREATE TRIGGER e02_scope BEFORE INSERT OR UPDATE ON public.cln_fetuses FOR EACH ROW EXECUTE FUNCTION public.e02_check_scope('pregnancy_episode_id','fetus_number');
CREATE TRIGGER e02_retention BEFORE UPDATE OR DELETE ON public.cln_fetuses FOR EACH ROW EXECUTE FUNCTION public.e02_protect_new_record();
CREATE TRIGGER e02_scope BEFORE INSERT OR UPDATE ON public.cln_fetal_assessments FOR EACH ROW EXECUTE FUNCTION public.e02_check_scope('encounter_id','fetus_id');
CREATE TRIGGER e02_retention BEFORE UPDATE OR DELETE ON public.cln_fetal_assessments FOR EACH ROW EXECUTE FUNCTION public.e02_protect_new_record();
CREATE TRIGGER e02_scope BEFORE INSERT OR UPDATE ON public.cln_ultrasound_reports FOR EACH ROW EXECUTE FUNCTION public.e02_check_scope('diagnostic_report_id');
CREATE TRIGGER e02_retention BEFORE UPDATE OR DELETE ON public.cln_ultrasound_reports FOR EACH ROW EXECUTE FUNCTION public.e02_protect_new_record();
CREATE TRIGGER e02_scope BEFORE INSERT OR UPDATE ON public.cln_fetal_biometries FOR EACH ROW EXECUTE FUNCTION public.e02_check_scope('ultrasound_report_id','fetus_id');
CREATE TRIGGER e02_retention BEFORE UPDATE OR DELETE ON public.cln_fetal_biometries FOR EACH ROW EXECUTE FUNCTION public.e02_protect_new_record();
CREATE TRIGGER e02_scope BEFORE INSERT OR UPDATE ON public.cln_gynecology_assessments FOR EACH ROW EXECUTE FUNCTION public.e02_check_scope('encounter_id');
CREATE TRIGGER e02_retention BEFORE UPDATE OR DELETE ON public.cln_gynecology_assessments FOR EACH ROW EXECUTE FUNCTION public.e02_protect_new_record();
CREATE TRIGGER e02_scope BEFORE INSERT OR UPDATE ON public.cln_postnatal_assessments FOR EACH ROW EXECUTE FUNCTION public.e02_check_scope('encounter_id');
CREATE TRIGGER e02_retention BEFORE UPDATE OR DELETE ON public.cln_postnatal_assessments FOR EACH ROW EXECUTE FUNCTION public.e02_protect_new_record();
CREATE TRIGGER e02_scope BEFORE INSERT OR UPDATE ON public.cln_birth_histories FOR EACH ROW EXECUTE FUNCTION public.e02_check_scope('patient_id','maternal_related_person_id','fetus_id','source_document_id');
CREATE TRIGGER e02_retention BEFORE UPDATE OR DELETE ON public.cln_birth_histories FOR EACH ROW EXECUTE FUNCTION public.e02_protect_new_record();
CREATE TRIGGER e02_scope BEFORE INSERT OR UPDATE ON public.cln_pediatric_assessments FOR EACH ROW EXECUTE FUNCTION public.e02_check_scope('encounter_id','caregiver_related_person_id');
CREATE TRIGGER e02_retention BEFORE UPDATE OR DELETE ON public.cln_pediatric_assessments FOR EACH ROW EXECUTE FUNCTION public.e02_protect_new_record();
CREATE TRIGGER e02_scope BEFORE INSERT OR UPDATE ON public.cln_growth_assessments FOR EACH ROW EXECUTE FUNCTION public.e02_check_scope('vital_sign_id','reference_name','reference_version','algorithm_version');
CREATE TRIGGER e02_retention BEFORE UPDATE OR DELETE ON public.cln_growth_assessments FOR EACH ROW EXECUTE FUNCTION public.e02_protect_new_record();
CREATE TRIGGER e02_scope BEFORE INSERT OR UPDATE ON public.cln_growth_indicators FOR EACH ROW EXECUTE FUNCTION public.e02_check_scope('growth_assessment_id','indicator');
CREATE TRIGGER e02_retention BEFORE UPDATE OR DELETE ON public.cln_growth_indicators FOR EACH ROW EXECUTE FUNCTION public.e02_protect_new_record();
CREATE TRIGGER e02_scope BEFORE INSERT OR UPDATE ON public.cln_development_screenings FOR EACH ROW EXECUTE FUNCTION public.e02_check_scope('encounter_id');
CREATE TRIGGER e02_retention BEFORE UPDATE OR DELETE ON public.cln_development_screenings FOR EACH ROW EXECUTE FUNCTION public.e02_protect_new_record();
CREATE TRIGGER e02_scope BEFORE INSERT OR UPDATE ON public.cln_nutrition_assessments FOR EACH ROW EXECUTE FUNCTION public.e02_check_scope('encounter_id');
CREATE TRIGGER e02_retention BEFORE UPDATE OR DELETE ON public.cln_nutrition_assessments FOR EACH ROW EXECUTE FUNCTION public.e02_protect_new_record();
CREATE TRIGGER e02_legacy_scope BEFORE INSERT OR UPDATE ON public.reg_registrations FOR EACH ROW EXECUTE FUNCTION public.e02_legacy_scope();
CREATE TRIGGER e02_legacy_scope BEFORE INSERT OR UPDATE ON public.cln_encounters FOR EACH ROW EXECUTE FUNCTION public.e02_legacy_scope();
CREATE TRIGGER e02_legacy_scope BEFORE INSERT OR UPDATE ON public.cln_obstetric_assessments FOR EACH ROW EXECUTE FUNCTION public.e02_legacy_scope();
CREATE TRIGGER e02_legacy_scope BEFORE INSERT OR UPDATE ON public.pat_patient_related_persons FOR EACH ROW EXECUTE FUNCTION public.e02_legacy_scope();
CREATE TRIGGER e02_legacy_scope BEFORE UPDATE ON public.pat_patient_coverages FOR EACH ROW EXECUTE FUNCTION public.e02_legacy_scope();
CREATE TRIGGER e02_legacy_scope BEFORE UPDATE ON public.cln_vital_signs FOR EACH ROW EXECUTE FUNCTION public.e02_legacy_scope();
CREATE TRIGGER e02_final_encounter BEFORE UPDATE OR DELETE ON public.cln_encounters FOR EACH ROW EXECUTE FUNCTION public.e02_protect_encounter();
CREATE TRIGGER e02_addendum_append_only BEFORE UPDATE OR DELETE ON public.cln_addendums FOR EACH ROW EXECUTE FUNCTION public.e02_protect_addendum();
CREATE TRIGGER e02_signed_child BEFORE INSERT OR UPDATE OR DELETE ON public.cln_vital_signs FOR EACH ROW EXECUTE FUNCTION public.e02_protect_signed_child();
CREATE TRIGGER e02_signed_child BEFORE INSERT OR UPDATE OR DELETE ON public.cln_diagnoses FOR EACH ROW EXECUTE FUNCTION public.e02_protect_signed_child();
CREATE TRIGGER e02_signed_child BEFORE INSERT OR UPDATE OR DELETE ON public.cln_procedures FOR EACH ROW EXECUTE FUNCTION public.e02_protect_signed_child();
CREATE TRIGGER e02_signed_child BEFORE INSERT OR UPDATE OR DELETE ON public.cln_obstetric_assessments FOR EACH ROW EXECUTE FUNCTION public.e02_protect_signed_child();
CREATE TRIGGER e02_signed_child BEFORE INSERT OR UPDATE OR DELETE ON public.cln_physical_exams FOR EACH ROW EXECUTE FUNCTION public.e02_protect_signed_child();
CREATE TRIGGER e02_signed_child BEFORE INSERT OR UPDATE OR DELETE ON public.cln_fetal_assessments FOR EACH ROW EXECUTE FUNCTION public.e02_protect_signed_child();
CREATE TRIGGER e02_signed_child BEFORE INSERT OR UPDATE OR DELETE ON public.cln_gynecology_assessments FOR EACH ROW EXECUTE FUNCTION public.e02_protect_signed_child();
CREATE TRIGGER e02_signed_child BEFORE INSERT OR UPDATE OR DELETE ON public.cln_postnatal_assessments FOR EACH ROW EXECUTE FUNCTION public.e02_protect_signed_child();
CREATE TRIGGER e02_signed_child BEFORE INSERT OR UPDATE OR DELETE ON public.cln_pediatric_assessments FOR EACH ROW EXECUTE FUNCTION public.e02_protect_signed_child();
CREATE TRIGGER e02_signed_child BEFORE INSERT OR UPDATE OR DELETE ON public.cln_development_screenings FOR EACH ROW EXECUTE FUNCTION public.e02_protect_signed_child();
CREATE TRIGGER e02_signed_child BEFORE INSERT OR UPDATE OR DELETE ON public.cln_nutrition_assessments FOR EACH ROW EXECUTE FUNCTION public.e02_protect_signed_child();
CREATE TRIGGER e02_report_child BEFORE INSERT OR UPDATE ON public.cln_diagnostic_results FOR EACH ROW EXECUTE FUNCTION public.e02_protect_report_child();
CREATE TRIGGER e02_report_child BEFORE INSERT OR UPDATE ON public.cln_ultrasound_reports FOR EACH ROW EXECUTE FUNCTION public.e02_protect_report_child();
CREATE TRIGGER e02_report_child BEFORE INSERT OR UPDATE ON public.cln_fetal_biometries FOR EACH ROW EXECUTE FUNCTION public.e02_protect_report_child();

COMMIT;
