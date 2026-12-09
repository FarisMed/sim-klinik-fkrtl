ALTER TABLE "core_clinic_units" ADD COLUMN "location_ihs_id" TEXT, ADD COLUMN "physical_location" TEXT;
ALTER TABLE "pha_medicines" ADD COLUMN "dpho_code" TEXT, ADD COLUMN "item_kind" TEXT, ADD COLUMN "drug_class" TEXT,
    ADD COLUMN "packaging_unit" TEXT, ADD COLUMN "units_per_package" INTEGER;

CREATE TABLE "core_master_records" (
    "id" TEXT NOT NULL,
    "catalog" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "details" JSONB NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "core_master_records_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "core_master_records_catalog_code_key" ON "core_master_records"("catalog", "code");

CREATE TABLE "core_staff_profiles" (
    "id" TEXT NOT NULL,
    "user_id" TEXT,
    "full_name" TEXT NOT NULL,
    "profession" TEXT NOT NULL,
    "specialty" TEXT,
    "nik" TEXT,
    "str_number" TEXT,
    "sip_number" TEXT,
    "bpjs_doctor_code" TEXT,
    "ihs_practitioner_id" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "core_staff_profiles_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "core_staff_profiles_user_id_key" ON "core_staff_profiles"("user_id");
CREATE UNIQUE INDEX "core_staff_profiles_nik_key" ON "core_staff_profiles"("nik");
ALTER TABLE "core_staff_profiles" ADD CONSTRAINT "core_staff_profiles_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "core_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
