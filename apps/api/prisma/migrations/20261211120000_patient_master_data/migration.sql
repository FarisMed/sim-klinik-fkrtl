-- MPI-WP08.8 | Apply on a verified development baseline.
BEGIN;

LOCK TABLE "pat_patients", "pat_patient_identities" IN ACCESS EXCLUSIVE MODE;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM "pat_patients"
    WHERE char_length("mrn") > 20 OR char_length("full_name") > 160
       OR char_length("phone") > 32 OR char_length("email") > 100
       OR "gender" NOT IN ('MALE', 'FEMALE', 'UNKNOWN', 'UNDETERMINED')
       OR "blood_type" NOT IN ('A', 'B', 'AB', 'O', 'UNKNOWN')
       OR "rhesus" NOT IN ('POSITIVE', 'NEGATIVE', 'UNKNOWN')
  ) THEN
    RAISE EXCEPTION 'MPI-WP08: patient length or enum reconciliation required';
  END IF;

  -- The verified development baseline has no patients. On a populated
  -- database, approve and implement a historical backfill before applying.
  IF EXISTS (SELECT 1 FROM "pat_patients") THEN
    RAISE EXCEPTION 'MPI-WP08: historical status, citizenship and identity classification backfill required';
  END IF;
END;
$$;

-- CreateEnum
CREATE TYPE "PatientGender" AS ENUM ('MALE', 'FEMALE', 'UNKNOWN', 'UNDETERMINED');

-- CreateEnum
CREATE TYPE "PatientBloodType" AS ENUM ('A', 'B', 'AB', 'O', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "PatientRhesus" AS ENUM ('POSITIVE', 'NEGATIVE', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "PatientMaritalStatus" AS ENUM ('SINGLE', 'MARRIED', 'DIVORCED', 'WIDOWED', 'UNKNOWN');

-- CreateEnum
CREATE TYPE "PatientCitizenship" AS ENUM ('WNI', 'WNA');

-- CreateEnum
CREATE TYPE "PatientStatus" AS ENUM ('ACTIVE', 'INACTIVE', 'DECEASED');

-- CreateEnum
CREATE TYPE "PatientIdentityType" AS ENUM ('NIK', 'PASSPORT', 'OTHER', 'BPJS_CARD', 'SATUSEHAT_IHS', 'INSURANCE');

-- CreateEnum
CREATE TYPE "PatientReligion" AS ENUM ('ISLAM', 'KRISTEN', 'KATOLIK', 'HINDU', 'BUDDHA', 'KHONGHUCU', 'KEPERCAYAAN');

-- CreateEnum
CREATE TYPE "PatientEducationLevel" AS ENUM ('TIDAK_SEKOLAH', 'BELUM_TAMAT_SD', 'SD', 'SMP', 'SMA', 'D1_D2', 'D3', 'D4_S1', 'S2', 'S3');

-- CreateEnum
CREATE TYPE "PatientCoverageVerificationStatus" AS ENUM ('UNVERIFIED', 'PENDING', 'VERIFIED', 'FAILED');

-- CreateEnum
CREATE TYPE "PatientRelationshipType" AS ENUM ('FATHER', 'MOTHER', 'PARENT', 'SPOUSE', 'CHILD', 'SIBLING', 'GRANDPARENT', 'GRANDCHILD', 'GUARDIAN', 'RELATIVE', 'OTHER');

-- CreateEnum
CREATE TYPE "RegencyType" AS ENUM ('REGENCY', 'CITY');

-- CreateEnum
CREATE TYPE "VillageType" AS ENUM ('VILLAGE', 'URBAN_VILLAGE');

-- AlterTable
ALTER TABLE "pat_patients" ADD COLUMN     "alias_name" VARCHAR(100),
ADD COLUMN     "birth_place" VARCHAR(100),
ADD COLUMN     "citizenship" "PatientCitizenship" NOT NULL DEFAULT 'WNI',
ADD COLUMN     "country_code" CHAR(2),
ADD COLUMN     "deceased_at" TIMESTAMP(3),
ADD COLUMN     "district_code" CHAR(6),
ADD COLUMN     "domicile_address" TEXT,
ADD COLUMN     "education_level" "PatientEducationLevel",
ADD COLUMN     "ethnicity" VARCHAR(100),
ADD COLUMN     "family_card_number" VARCHAR(16),
ADD COLUMN     "ihs_patient_id" VARCHAR(100),
ADD COLUMN     "is_unidentified" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "language_code" VARCHAR(35),
ADD COLUMN     "marital_status" "PatientMaritalStatus",
ADD COLUMN     "mother_nik" VARCHAR(16),
ADD COLUMN     "occupation_id" INTEGER,
ADD COLUMN     "patient_status" "PatientStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN     "postal_code" VARCHAR(10),
ADD COLUMN     "province_code" CHAR(2),
ADD COLUMN     "regency_code" CHAR(4),
ADD COLUMN     "religion" "PatientReligion",
ADD COLUMN     "rt" VARCHAR(5),
ADD COLUMN     "rw" VARCHAR(5),
ADD COLUMN     "village_code" CHAR(10),
ALTER COLUMN "mrn" SET DATA TYPE VARCHAR(20),
ALTER COLUMN "full_name" SET DATA TYPE VARCHAR(160),
ALTER COLUMN "gender" TYPE "PatientGender" USING ("gender"::"PatientGender"),
ALTER COLUMN "birth_date" DROP NOT NULL,
ALTER COLUMN "phone" SET DATA TYPE VARCHAR(32),
ALTER COLUMN "email" SET DATA TYPE VARCHAR(100),
ALTER COLUMN "blood_type" TYPE "PatientBloodType" USING ("blood_type"::"PatientBloodType"),
ALTER COLUMN "rhesus" TYPE "PatientRhesus" USING ("rhesus"::"PatientRhesus");

-- CreateTable
CREATE TABLE "ref_provinces" (
    "code" CHAR(2) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ref_provinces_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "ref_regencies" (
    "code" CHAR(4) NOT NULL,
    "province_code" CHAR(2) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "region_type" "RegencyType" NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ref_regencies_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "ref_districts" (
    "code" CHAR(6) NOT NULL,
    "regency_code" CHAR(4) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ref_districts_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "ref_villages" (
    "code" CHAR(10) NOT NULL,
    "district_code" CHAR(6) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "region_type" "VillageType" NOT NULL,
    "postal_code" VARCHAR(10),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ref_villages_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "ref_occupations" (
    "id" SERIAL NOT NULL,
    "code" VARCHAR(20) NOT NULL,
    "dukcapil_code" VARCHAR(20),
    "name" VARCHAR(150) NOT NULL,
    "description" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ref_occupations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ref_languages" (
    "code" VARCHAR(35) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "native_name" VARCHAR(100),
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ref_languages_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "ref_countries" (
    "code" CHAR(2) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "name_en" VARCHAR(100),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ref_countries_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "pat_patient_coverages" (
    "id" UUID NOT NULL,
    "patient_id" TEXT NOT NULL,
    "payer_id" TEXT NOT NULL,
    "member_number" VARCHAR(50) NOT NULL,
    "policy_number" VARCHAR(50),
    "coverage_class" VARCHAR(20),
    "primary_facility_code" VARCHAR(30),
    "primary_facility_name" VARCHAR(100),
    "participant_status" VARCHAR(50),
    "participant_status_code" VARCHAR(20),
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "valid_from" DATE,
    "valid_until" DATE,
    "verification_status" "PatientCoverageVerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "last_verified_at" TIMESTAMP(3),
    "notes" TEXT,
    "created_by" TEXT,
    "updated_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pat_patient_coverages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pat_patient_related_persons" (
    "id" UUID NOT NULL,
    "patient_id" TEXT NOT NULL,
    "related_patient_id" TEXT,
    "relationship" "PatientRelationshipType" NOT NULL,
    "relationship_other" VARCHAR(100),
    "full_name" VARCHAR(150) NOT NULL,
    "nik" VARCHAR(16),
    "phone" VARCHAR(20),
    "email" VARCHAR(100),
    "address" TEXT,
    "is_emergency_contact" BOOLEAN NOT NULL DEFAULT true,
    "is_legal_guardian" BOOLEAN NOT NULL DEFAULT false,
    "is_financial_guarantor" BOOLEAN NOT NULL DEFAULT false,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "created_by" TEXT,
    "updated_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pat_patient_related_persons_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ref_regencies_province_code_idx" ON "ref_regencies"("province_code");

-- CreateIndex
CREATE INDEX "ref_districts_regency_code_idx" ON "ref_districts"("regency_code");

-- CreateIndex
CREATE INDEX "ref_villages_district_code_idx" ON "ref_villages"("district_code");

-- CreateIndex
CREATE INDEX "ref_villages_postal_code_idx" ON "ref_villages"("postal_code");

-- CreateIndex
CREATE UNIQUE INDEX "ref_occupations_code_key" ON "ref_occupations"("code");

-- CreateIndex
CREATE UNIQUE INDEX "ref_occupations_dukcapil_code_key" ON "ref_occupations"("dukcapil_code");

-- CreateIndex
CREATE INDEX "pat_patient_coverages_patient_id_idx" ON "pat_patient_coverages"("patient_id");

-- CreateIndex
CREATE INDEX "pat_patient_coverages_payer_id_idx" ON "pat_patient_coverages"("payer_id");

-- CreateIndex
CREATE INDEX "pat_patient_coverages_member_number_idx" ON "pat_patient_coverages"("member_number");

-- CreateIndex
CREATE INDEX "pat_patient_coverages_created_by_idx" ON "pat_patient_coverages"("created_by");

-- CreateIndex
CREATE INDEX "pat_patient_coverages_updated_by_idx" ON "pat_patient_coverages"("updated_by");

-- CreateIndex
CREATE INDEX "pat_patient_related_persons_patient_id_idx" ON "pat_patient_related_persons"("patient_id");

-- CreateIndex
CREATE INDEX "pat_patient_related_persons_related_patient_id_idx" ON "pat_patient_related_persons"("related_patient_id");

-- CreateIndex
CREATE INDEX "pat_patient_related_persons_created_by_idx" ON "pat_patient_related_persons"("created_by");

-- CreateIndex
CREATE INDEX "pat_patient_related_persons_updated_by_idx" ON "pat_patient_related_persons"("updated_by");

-- CreateIndex
CREATE UNIQUE INDEX "pat_patients_ihs_patient_id_key" ON "pat_patients"("ihs_patient_id");

-- CreateIndex
CREATE INDEX "pat_patients_family_card_number_idx" ON "pat_patients"("family_card_number");

-- CreateIndex
CREATE INDEX "pat_patients_mother_nik_idx" ON "pat_patients"("mother_nik");

-- CreateIndex
CREATE INDEX "pat_patients_occupation_id_idx" ON "pat_patients"("occupation_id");

-- CreateIndex
CREATE INDEX "pat_patients_language_code_idx" ON "pat_patients"("language_code");

-- CreateIndex
CREATE INDEX "pat_patients_country_code_idx" ON "pat_patients"("country_code");

-- CreateIndex
CREATE INDEX "pat_patients_province_code_idx" ON "pat_patients"("province_code");

-- CreateIndex
CREATE INDEX "pat_patients_regency_code_idx" ON "pat_patients"("regency_code");

-- CreateIndex
CREATE INDEX "pat_patients_district_code_idx" ON "pat_patients"("district_code");

-- CreateIndex
CREATE INDEX "pat_patients_village_code_idx" ON "pat_patients"("village_code");

-- CreateIndex
CREATE INDEX "pat_patients_created_by_idx" ON "pat_patients"("created_by");

-- CreateIndex
CREATE INDEX "pat_patients_updated_by_idx" ON "pat_patients"("updated_by");

-- AddForeignKey
ALTER TABLE "ref_regencies" ADD CONSTRAINT "ref_regencies_province_code_fkey" FOREIGN KEY ("province_code") REFERENCES "ref_provinces"("code") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "ref_districts" ADD CONSTRAINT "ref_districts_regency_code_fkey" FOREIGN KEY ("regency_code") REFERENCES "ref_regencies"("code") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "ref_villages" ADD CONSTRAINT "ref_villages_district_code_fkey" FOREIGN KEY ("district_code") REFERENCES "ref_districts"("code") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "pat_patients" ADD CONSTRAINT "pat_patients_occupation_id_fkey" FOREIGN KEY ("occupation_id") REFERENCES "ref_occupations"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "pat_patients" ADD CONSTRAINT "pat_patients_language_code_fkey" FOREIGN KEY ("language_code") REFERENCES "ref_languages"("code") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "pat_patients" ADD CONSTRAINT "pat_patients_country_code_fkey" FOREIGN KEY ("country_code") REFERENCES "ref_countries"("code") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "pat_patients" ADD CONSTRAINT "pat_patients_province_code_fkey" FOREIGN KEY ("province_code") REFERENCES "ref_provinces"("code") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "pat_patients" ADD CONSTRAINT "pat_patients_regency_code_fkey" FOREIGN KEY ("regency_code") REFERENCES "ref_regencies"("code") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "pat_patients" ADD CONSTRAINT "pat_patients_district_code_fkey" FOREIGN KEY ("district_code") REFERENCES "ref_districts"("code") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "pat_patients" ADD CONSTRAINT "pat_patients_village_code_fkey" FOREIGN KEY ("village_code") REFERENCES "ref_villages"("code") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "pat_patients" ADD CONSTRAINT "pat_patients_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "pat_patients" ADD CONSTRAINT "pat_patients_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "pat_patient_coverages" ADD CONSTRAINT "pat_patient_coverages_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "pat_patients"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "pat_patient_coverages" ADD CONSTRAINT "pat_patient_coverages_payer_id_fkey" FOREIGN KEY ("payer_id") REFERENCES "core_payers"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "pat_patient_coverages" ADD CONSTRAINT "pat_patient_coverages_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "pat_patient_coverages" ADD CONSTRAINT "pat_patient_coverages_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "pat_patient_related_persons" ADD CONSTRAINT "pat_patient_related_persons_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "pat_patients"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "pat_patient_related_persons" ADD CONSTRAINT "pat_patient_related_persons_related_patient_id_fkey" FOREIGN KEY ("related_patient_id") REFERENCES "pat_patients"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "pat_patient_related_persons" ADD CONSTRAINT "pat_patient_related_persons_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- AddForeignKey
ALTER TABLE "pat_patient_related_persons" ADD CONSTRAINT "pat_patient_related_persons_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Active defaults and primary contacts.
CREATE UNIQUE INDEX "pat_patient_coverages_one_active_default"
  ON "pat_patient_coverages" ("patient_id") WHERE "is_active" AND "is_default";
CREATE UNIQUE INDEX "pat_patient_related_persons_one_active_primary"
  ON "pat_patient_related_persons" ("patient_id") WHERE "is_active" AND "is_primary";

ALTER TABLE "pat_patient_identities"
  ADD CONSTRAINT "pat_patient_identities_nik_format"
  CHECK ("identity_type" <> 'NIK' OR "identity_number" ~ '^[0-9]{16}$');

ALTER TABLE "pat_patients"
  ADD CONSTRAINT "pat_patients_family_card_format" CHECK ("family_card_number" ~ '^[0-9]{16}$'),
  ADD CONSTRAINT "pat_patients_mother_nik_format" CHECK ("mother_nik" ~ '^[0-9]{16}$'),
  ADD CONSTRAINT "pat_patients_deceased_status"
    CHECK (("patient_status" = 'DECEASED') = ("deceased_at" IS NOT NULL)),
  ADD CONSTRAINT "pat_patients_citizenship_country"
    CHECK ("country_code" IS NULL OR (("citizenship" = 'WNI') = ("country_code" = 'ID'))),
  ADD CONSTRAINT "pat_patients_region_ancestors"
    CHECK (("regency_code" IS NULL OR "province_code" IS NOT NULL)
       AND ("district_code" IS NULL OR "regency_code" IS NOT NULL)
       AND ("village_code" IS NULL OR "district_code" IS NOT NULL));

ALTER TABLE "pat_patient_coverages"
  ADD CONSTRAINT "pat_patient_coverages_valid_period" CHECK ("valid_from" <= "valid_until");

ALTER TABLE "pat_patient_related_persons"
  ADD CONSTRAINT "pat_patient_related_persons_nik_format" CHECK ("nik" ~ '^[0-9]{16}$'),
  ADD CONSTRAINT "pat_patient_related_persons_not_self" CHECK ("patient_id" <> "related_patient_id"),
  ADD CONSTRAINT "pat_patient_related_persons_emergency_phone"
    CHECK (NOT ("is_active" AND "is_emergency_contact") OR COALESCE("phone" ~ '[^[:space:]]', false));

-- Match each supplied child code to its parent. Composite foreign keys
-- also protect existing patients when a reference row changes.
ALTER TABLE "ref_regencies" ADD CONSTRAINT "ref_regencies_code_province_key" UNIQUE ("code", "province_code");
ALTER TABLE "ref_districts" ADD CONSTRAINT "ref_districts_code_regency_key" UNIQUE ("code", "regency_code");
ALTER TABLE "ref_villages" ADD CONSTRAINT "ref_villages_code_district_key" UNIQUE ("code", "district_code");

ALTER TABLE "pat_patients"
  ADD CONSTRAINT "pat_patients_regency_province_fkey"
    FOREIGN KEY ("regency_code", "province_code") REFERENCES "ref_regencies" ("code", "province_code") ON DELETE RESTRICT ON UPDATE RESTRICT,
  ADD CONSTRAINT "pat_patients_district_regency_fkey"
    FOREIGN KEY ("district_code", "regency_code") REFERENCES "ref_districts" ("code", "regency_code") ON DELETE RESTRICT ON UPDATE RESTRICT,
  ADD CONSTRAINT "pat_patients_village_district_fkey"
    FOREIGN KEY ("village_code", "district_code") REFERENCES "ref_villages" ("code", "district_code") ON DELETE RESTRICT ON UPDATE RESTRICT;

-- Write the same payer row on both paths so a stale transaction
-- snapshot cannot admit an incompatible coverage during reclassification.
CREATE FUNCTION "pat_check_jkn_member_number"() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  coverage_payer_type "PayerType";
BEGIN
  UPDATE "core_payers" SET "is_active" = "is_active"
  WHERE "id" = NEW."payer_id"
  RETURNING "payer_type" INTO coverage_payer_type;
  IF coverage_payer_type = 'JKN' AND NEW."member_number" !~ '^[0-9]{13}$' THEN
    RAISE EXCEPTION 'JKN member number must contain 13 digits' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "pat_check_jkn_member_number"
  BEFORE INSERT OR UPDATE OF "payer_id", "member_number" ON "pat_patient_coverages"
  FOR EACH ROW EXECUTE FUNCTION "pat_check_jkn_member_number"();

CREATE FUNCTION "pat_check_payer_reclassification"() RETURNS trigger
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
BEGIN
  IF NEW."payer_type" = 'JKN' AND OLD."payer_type" IS DISTINCT FROM NEW."payer_type"
     AND EXISTS (SELECT 1 FROM "pat_patient_coverages"
                 WHERE "payer_id" = OLD."id" AND "member_number" !~ '^[0-9]{13}$') THEN
    RAISE EXCEPTION 'Existing coverage has a member number incompatible with JKN' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "pat_check_payer_reclassification"
  BEFORE UPDATE OF "payer_type" ON "core_payers"
  FOR EACH ROW EXECUTE FUNCTION "pat_check_payer_reclassification"();

COMMIT;
