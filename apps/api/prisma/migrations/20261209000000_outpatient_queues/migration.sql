CREATE TABLE "reg_clinic_sessions" (
    "id" TEXT NOT NULL,
    "polyclinic_id" TEXT NOT NULL,
    "practitioner_id" TEXT NOT NULL,
    "session_date" DATE NOT NULL,
    "starts_at" VARCHAR(5) NOT NULL,
    "ends_at" VARCHAR(5) NOT NULL,
    "capacity" INTEGER NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "reg_clinic_sessions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "reg_service_tickets" (
    "id" TEXT NOT NULL,
    "ticket_key" TEXT NOT NULL,
    "registration_id" TEXT,
    "prescription_id" TEXT,
    "service" TEXT NOT NULL,
    "lane" TEXT,
    "ticket_date" DATE NOT NULL,
    "queue_number" INTEGER NOT NULL,
    "display_number" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'WAITING',
    "called_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "reg_service_tickets_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "reg_appointments"
ADD COLUMN "clinic_session_id" TEXT,
ADD COLUMN "external_booking_code" TEXT;

ALTER TABLE "reg_queues"
ADD COLUMN "clinic_session_id" TEXT,
ADD COLUMN "stage" TEXT,
ADD COLUMN "admitted_at" TIMESTAMP(3),
ADD COLUMN "ready_at" TIMESTAMP(3),
ADD COLUMN "triaged_at" TIMESTAMP(3);

CREATE UNIQUE INDEX "reg_clinic_sessions_practitioner_id_session_date_starts_at_key"
ON "reg_clinic_sessions"("practitioner_id", "session_date", "starts_at");
CREATE INDEX "reg_clinic_sessions_polyclinic_id_session_date_idx"
ON "reg_clinic_sessions"("polyclinic_id", "session_date");
CREATE UNIQUE INDEX "reg_appointments_external_booking_code_key" ON "reg_appointments"("external_booking_code");
CREATE INDEX "reg_appointments_clinic_session_id_status_idx" ON "reg_appointments"("clinic_session_id", "status");
CREATE INDEX "reg_queues_clinic_session_id_stage_status_ready_at_idx"
ON "reg_queues"("clinic_session_id", "stage", "status", "ready_at");
CREATE UNIQUE INDEX "reg_service_tickets_ticket_key_key" ON "reg_service_tickets"("ticket_key");
CREATE UNIQUE INDEX "reg_service_tickets_prescription_id_key" ON "reg_service_tickets"("prescription_id");
CREATE UNIQUE INDEX "reg_service_tickets_service_ticket_date_queue_number_key"
ON "reg_service_tickets"("service", "ticket_date", "queue_number");
CREATE INDEX "reg_service_tickets_service_ticket_date_status_queue_number_idx"
ON "reg_service_tickets"("service", "ticket_date", "status", "queue_number");
CREATE INDEX "reg_service_tickets_registration_id_idx" ON "reg_service_tickets"("registration_id");

ALTER TABLE "reg_clinic_sessions" ADD CONSTRAINT "reg_clinic_sessions_polyclinic_id_fkey"
FOREIGN KEY ("polyclinic_id") REFERENCES "core_clinic_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "reg_clinic_sessions" ADD CONSTRAINT "reg_clinic_sessions_practitioner_id_fkey"
FOREIGN KEY ("practitioner_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "reg_appointments" ADD CONSTRAINT "reg_appointments_clinic_session_id_fkey"
FOREIGN KEY ("clinic_session_id") REFERENCES "reg_clinic_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "reg_queues" ADD CONSTRAINT "reg_queues_clinic_session_id_fkey"
FOREIGN KEY ("clinic_session_id") REFERENCES "reg_clinic_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "reg_service_tickets" ADD CONSTRAINT "reg_service_tickets_registration_id_fkey"
FOREIGN KEY ("registration_id") REFERENCES "reg_registrations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "reg_service_tickets" ADD CONSTRAINT "reg_service_tickets_prescription_id_fkey"
FOREIGN KEY ("prescription_id") REFERENCES "pha_prescriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;
