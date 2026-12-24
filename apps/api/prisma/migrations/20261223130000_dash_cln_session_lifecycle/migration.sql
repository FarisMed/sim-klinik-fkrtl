-- Additive only; existing nullable session status is deliberately not backfilled.
ALTER TYPE "ClinicSessionStatus" ADD VALUE 'PAUSED' AFTER 'OPEN';

CREATE TABLE "reg_clinic_session_pauses" (
  "id" TEXT NOT NULL,
  "session_id" TEXT NOT NULL,
  "actor_id" TEXT NOT NULL,
  "paused_at" TIMESTAMP(3) NOT NULL,
  "resumed_at" TIMESTAMP(3),
  "reason" VARCHAR(20),
  CONSTRAINT "reg_clinic_session_pauses_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "reg_clinic_session_pauses_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "reg_clinic_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "reg_clinic_session_pauses_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "reg_clinic_session_pauses_time_ck" CHECK ("resumed_at" IS NULL OR "resumed_at" >= "paused_at"),
  CONSTRAINT "reg_clinic_session_pauses_reason_ck" CHECK ("reason" IS NULL OR "reason" IN ('REST','EMERGENCY','OTHER'))
);
CREATE INDEX "reg_clinic_session_pauses_session_id_paused_at_idx" ON "reg_clinic_session_pauses"("session_id","paused_at");
CREATE UNIQUE INDEX "reg_clinic_session_pauses_one_open_ix" ON "reg_clinic_session_pauses"("session_id") WHERE "resumed_at" IS NULL;

CREATE TABLE "reg_doctor_session_commands" (
  "request_id" TEXT NOT NULL,
  "session_id" TEXT NOT NULL,
  "actor_id" TEXT NOT NULL,
  "action" VARCHAR(20) NOT NULL,
  "payload_hash" VARCHAR(64) NOT NULL,
  "queue_id" TEXT,
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "reg_doctor_session_commands_pkey" PRIMARY KEY ("request_id"),
  CONSTRAINT "reg_doctor_session_commands_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "reg_clinic_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "reg_doctor_session_commands_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT "reg_doctor_session_commands_action_ck" CHECK ("action" IN ('OPEN','PAUSE','RESUME','CLOSE','CALL_NEXT'))
);
CREATE INDEX "reg_doctor_session_commands_session_id_created_at_idx" ON "reg_doctor_session_commands"("session_id","created_at");
