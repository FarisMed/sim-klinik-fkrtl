CREATE TABLE "cln_obstetric_assessments" (
    "encounter_id" TEXT NOT NULL,
    "hpht" DATE,
    "gravida" INTEGER,
    "para" INTEGER,
    "abortus" INTEGER,
    "gestational_age_weeks" INTEGER,
    "gestational_age_days" INTEGER,
    "fundal_height_cm" DECIMAL(6,2),
    "fetal_heart_rate_bpm" INTEGER,
    "ultrasound_findings" TEXT,

    CONSTRAINT "cln_obstetric_assessments_pkey" PRIMARY KEY ("encounter_id"),
    CONSTRAINT "cln_obstetric_assessments_encounter_id_fkey"
      FOREIGN KEY ("encounter_id") REFERENCES "cln_encounters"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
