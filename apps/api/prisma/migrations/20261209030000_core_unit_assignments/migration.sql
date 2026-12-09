CREATE TABLE "core_unit_assignments" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "unit_id" TEXT NOT NULL,
    "role_code" TEXT NOT NULL,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "core_unit_assignments_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "core_unit_assignments_valid_interval" CHECK ("ends_at" IS NULL OR "ends_at" > "starts_at")
);

CREATE INDEX "core_unit_assignments_user_unit_time_idx" ON "core_unit_assignments"("user_id", "unit_id", "starts_at", "ends_at");
CREATE INDEX "core_unit_assignments_unit_idx" ON "core_unit_assignments"("unit_id");
ALTER TABLE "core_unit_assignments" ADD CONSTRAINT "core_unit_assignments_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "core_users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "core_unit_assignments" ADD CONSTRAINT "core_unit_assignments_unit_id_fkey"
    FOREIGN KEY ("unit_id") REFERENCES "core_clinic_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
