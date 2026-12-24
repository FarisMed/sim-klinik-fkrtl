-- Separate migration: PAUSED enum must have been committed before use in an index.
-- Preflight: verify no existing duplicate open/paused sessions per practitioner.
CREATE UNIQUE INDEX "reg_clinic_sessions_one_active_doctor_ix"
  ON "reg_clinic_sessions"("practitioner_id")
  WHERE "session_status" IN ('OPEN'::"ClinicSessionStatus", 'PAUSED'::"ClinicSessionStatus");
