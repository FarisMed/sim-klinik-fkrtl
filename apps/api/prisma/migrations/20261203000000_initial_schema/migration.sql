-- CreateTable
CREATE TABLE "core_roles" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "permissions" JSONB NOT NULL DEFAULT '[]',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_clinic_units" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "unit_type" TEXT NOT NULL,
    "bpjs_code" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_clinic_units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_users" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "email" TEXT,
    "full_name" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role_id" TEXT NOT NULL,
    "sip_number" TEXT,
    "ihs_practitioner_id" TEXT,
    "bpjs_doctor_code" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_dummy" BOOLEAN NOT NULL DEFAULT true,
    "last_login_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_audit_logs" (
    "id" TEXT NOT NULL,
    "actor_id" TEXT,
    "module_code" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "entity_type" TEXT NOT NULL,
    "entity_id" TEXT,
    "metadata" JSONB,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "core_audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pat_patients" (
    "id" TEXT NOT NULL,
    "mrn" TEXT NOT NULL,
    "full_name" TEXT NOT NULL,
    "gender" TEXT NOT NULL,
    "birth_date" DATE NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "address_line" TEXT,
    "city" TEXT,
    "blood_type" TEXT,
    "rhesus" TEXT,
    "allergies_note" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "deactivated_reason" TEXT,
    "is_dummy" BOOLEAN NOT NULL DEFAULT true,
    "created_by" TEXT,
    "updated_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pat_patients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pat_patient_identities" (
    "id" TEXT NOT NULL,
    "patient_id" TEXT NOT NULL,
    "identity_type" TEXT NOT NULL,
    "identity_number" TEXT NOT NULL,
    "is_primary" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pat_patient_identities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reg_appointments" (
    "id" TEXT NOT NULL,
    "appointment_code" TEXT NOT NULL,
    "patient_id" TEXT NOT NULL,
    "polyclinic_id" TEXT NOT NULL,
    "practitioner_id" TEXT,
    "scheduled_date" DATE NOT NULL,
    "scheduled_time" TEXT,
    "payer_type" TEXT NOT NULL DEFAULT 'SELF_PAY',
    "booking_source" TEXT NOT NULL DEFAULT 'WALK_IN',
    "status" TEXT NOT NULL DEFAULT 'BOOKED',
    "notes" TEXT,
    "cancel_reason" TEXT,
    "created_by" TEXT,
    "updated_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reg_appointments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reg_registrations" (
    "id" TEXT NOT NULL,
    "registration_number" TEXT NOT NULL,
    "appointment_id" TEXT,
    "patient_id" TEXT NOT NULL,
    "polyclinic_id" TEXT NOT NULL,
    "practitioner_id" TEXT,
    "registration_date" DATE NOT NULL,
    "visit_type" TEXT NOT NULL DEFAULT 'NEW_VISIT',
    "care_type" TEXT NOT NULL DEFAULT 'OUTPATIENT',
    "payer_type" TEXT NOT NULL DEFAULT 'SELF_PAY',
    "bpjs_sep_number" TEXT,
    "chief_complaint" TEXT,
    "status" TEXT NOT NULL DEFAULT 'REGISTERED',
    "cancel_reason" TEXT,
    "is_dummy" BOOLEAN NOT NULL DEFAULT true,
    "created_by" TEXT,
    "updated_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reg_registrations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reg_queues" (
    "id" TEXT NOT NULL,
    "registration_id" TEXT NOT NULL,
    "polyclinic_id" TEXT NOT NULL,
    "queue_date" DATE NOT NULL,
    "queue_number" INTEGER NOT NULL,
    "display_number" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'WAITING',
    "called_at" TIMESTAMP(3),
    "service_start_at" TIMESTAMP(3),
    "service_end_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reg_queues_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cln_encounters" (
    "id" TEXT NOT NULL,
    "encounter_number" TEXT NOT NULL,
    "registration_id" TEXT NOT NULL,
    "practitioner_id" TEXT,
    "status" TEXT NOT NULL DEFAULT 'IN_PROGRESS',
    "subjective" TEXT,
    "objective" TEXT,
    "assessment" TEXT,
    "plan" TEXT,
    "clinical_instruction" TEXT,
    "follow_up_plan" TEXT,
    "signed_at" TIMESTAMP(3),
    "signed_by" TEXT,
    "is_dummy" BOOLEAN NOT NULL DEFAULT true,
    "created_by" TEXT,
    "updated_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cln_encounters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cln_vital_signs" (
    "id" TEXT NOT NULL,
    "encounter_id" TEXT NOT NULL,
    "systolic_bp" INTEGER,
    "diastolic_bp" INTEGER,
    "heart_rate" INTEGER,
    "respiratory" INTEGER,
    "temperature_c" DECIMAL(4,1),
    "spo2" INTEGER,
    "weight_kg" DECIMAL(5,2),
    "height_cm" DECIMAL(5,2),
    "pain_scale" INTEGER,
    "notes" TEXT,
    "recorded_by" TEXT,
    "recorded_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cln_vital_signs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cln_diagnoses" (
    "id" TEXT NOT NULL,
    "encounter_id" TEXT NOT NULL,
    "icd10_code" TEXT NOT NULL,
    "icd10_name" TEXT NOT NULL,
    "diagnosis_type" TEXT NOT NULL DEFAULT 'PRIMARY',
    "clinical_note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cln_diagnoses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cln_procedures" (
    "id" TEXT NOT NULL,
    "encounter_id" TEXT NOT NULL,
    "icd9cm_code" TEXT,
    "procedure_name" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unit_price" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "clinical_note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cln_procedures_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cln_addendums" (
    "id" TEXT NOT NULL,
    "encounter_id" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "addendum_note" TEXT NOT NULL,
    "created_by" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cln_addendums_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pha_medicines" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "kfa_code" TEXT,
    "name" TEXT NOT NULL,
    "generic_name" TEXT,
    "dosage_form" TEXT NOT NULL DEFAULT 'TABLET',
    "strength" TEXT,
    "unit" TEXT NOT NULL DEFAULT 'TABLET',
    "unit_price" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "min_stock" INTEGER NOT NULL DEFAULT 10,
    "is_fornas" BOOLEAN NOT NULL DEFAULT true,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "is_dummy" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pha_medicines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pha_stock_batches" (
    "id" TEXT NOT NULL,
    "medicine_id" TEXT NOT NULL,
    "batch_number" TEXT NOT NULL,
    "expired_date" DATE NOT NULL,
    "initial_qty" INTEGER NOT NULL,
    "remaining_qty" INTEGER NOT NULL,
    "purchase_price" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "received_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pha_stock_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pha_stock_movements" (
    "id" TEXT NOT NULL,
    "medicine_id" TEXT NOT NULL,
    "batch_id" TEXT,
    "movement_type" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "balance_after" INTEGER NOT NULL,
    "reference_type" TEXT,
    "reference_id" TEXT,
    "notes" TEXT,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pha_stock_movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pha_prescriptions" (
    "id" TEXT NOT NULL,
    "prescription_number" TEXT NOT NULL,
    "encounter_id" TEXT NOT NULL,
    "prescriber_id" TEXT,
    "status" TEXT NOT NULL DEFAULT 'ORDERED',
    "notes" TEXT,
    "dispensed_by" TEXT,
    "dispensed_at" TIMESTAMP(3),
    "cancel_reason" TEXT,
    "is_dummy" BOOLEAN NOT NULL DEFAULT true,
    "created_by" TEXT,
    "updated_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pha_prescriptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pha_prescription_items" (
    "id" TEXT NOT NULL,
    "prescription_id" TEXT NOT NULL,
    "medicine_id" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "dispensed_qty" INTEGER NOT NULL DEFAULT 0,
    "dosage_signa" TEXT NOT NULL,
    "route" TEXT NOT NULL DEFAULT 'ORAL',
    "unit_price" DECIMAL(12,2) NOT NULL,
    "subtotal" DECIMAL(12,2) NOT NULL,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pha_prescription_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bil_invoices" (
    "id" TEXT NOT NULL,
    "invoice_number" TEXT NOT NULL,
    "registration_id" TEXT NOT NULL,
    "payer_type" TEXT NOT NULL DEFAULT 'SELF_PAY',
    "subtotal_amount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "discount_amount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "tax_amount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "total_amount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "paid_amount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "remaining_amount" DECIMAL(14,2) NOT NULL DEFAULT 0,
    "status" TEXT NOT NULL DEFAULT 'ISSUED',
    "notes" TEXT,
    "void_reason" TEXT,
    "voided_at" TIMESTAMP(3),
    "voided_by" TEXT,
    "is_dummy" BOOLEAN NOT NULL DEFAULT true,
    "created_by" TEXT,
    "updated_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bil_invoices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bil_invoice_items" (
    "id" TEXT NOT NULL,
    "invoice_id" TEXT NOT NULL,
    "item_category" TEXT NOT NULL,
    "reference_type" TEXT,
    "reference_id" TEXT,
    "description" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 1,
    "unit_price" DECIMAL(12,2) NOT NULL,
    "subtotal" DECIMAL(14,2) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bil_invoice_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bil_payments" (
    "id" TEXT NOT NULL,
    "receipt_number" TEXT NOT NULL,
    "invoice_id" TEXT NOT NULL,
    "payment_method" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "reference_number" TEXT,
    "notes" TEXT,
    "paid_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "received_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bil_payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bpjs_sep_records" (
    "id" TEXT NOT NULL,
    "sep_number" TEXT NOT NULL,
    "registration_id" TEXT NOT NULL,
    "no_kartu" TEXT NOT NULL,
    "nik" TEXT,
    "peserta_nama" TEXT,
    "hak_kelas" TEXT,
    "jenis_pelayanan" TEXT NOT NULL DEFAULT 'RJTL',
    "poli_tujuan" TEXT NOT NULL,
    "ppk_rujukan" TEXT,
    "no_rujukan" TEXT,
    "tgl_rujukan" DATE,
    "diag_awal" TEXT,
    "catatan" TEXT,
    "sep_date" DATE NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "delete_reason" TEXT,
    "bridge_mode" TEXT NOT NULL DEFAULT 'SANDBOX_MOCK',
    "request_payload" JSONB,
    "response_payload" JSONB,
    "created_by" TEXT,
    "updated_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bpjs_sep_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bpjs_queue_tasks" (
    "id" TEXT NOT NULL,
    "kode_booking" TEXT NOT NULL,
    "registration_id" TEXT NOT NULL,
    "task_id" INTEGER NOT NULL,
    "task_name" TEXT NOT NULL,
    "timestamp_ms" BIGINT NOT NULL,
    "sync_status" TEXT NOT NULL DEFAULT 'SYNCED',
    "response_code" TEXT,
    "response_message" TEXT,
    "request_payload" JSONB,
    "response_payload" JSONB,
    "created_by" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bpjs_queue_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bpjs_bridge_logs" (
    "id" TEXT NOT NULL,
    "service_type" TEXT NOT NULL,
    "endpoint_path" TEXT NOT NULL,
    "http_method" TEXT NOT NULL,
    "bridge_mode" TEXT NOT NULL DEFAULT 'SANDBOX_MOCK',
    "is_success" BOOLEAN NOT NULL DEFAULT true,
    "response_code" TEXT,
    "response_message" TEXT,
    "duration_ms" INTEGER,
    "request_payload" JSONB,
    "response_payload" JSONB,
    "actor_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "bpjs_bridge_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "core_roles_code_key" ON "core_roles"("code");

-- CreateIndex
CREATE UNIQUE INDEX "core_clinic_units_code_key" ON "core_clinic_units"("code");

-- CreateIndex
CREATE UNIQUE INDEX "core_users_username_key" ON "core_users"("username");

-- CreateIndex
CREATE UNIQUE INDEX "core_users_email_key" ON "core_users"("email");

-- CreateIndex
CREATE INDEX "core_audit_logs_module_code_created_at_idx" ON "core_audit_logs"("module_code", "created_at");

-- CreateIndex
CREATE INDEX "core_audit_logs_actor_id_created_at_idx" ON "core_audit_logs"("actor_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "pat_patients_mrn_key" ON "pat_patients"("mrn");

-- CreateIndex
CREATE INDEX "pat_patients_full_name_birth_date_idx" ON "pat_patients"("full_name", "birth_date");

-- CreateIndex
CREATE INDEX "pat_patients_phone_idx" ON "pat_patients"("phone");

-- CreateIndex
CREATE INDEX "pat_patient_identities_patient_id_idx" ON "pat_patient_identities"("patient_id");

-- CreateIndex
CREATE UNIQUE INDEX "pat_patient_identities_identity_type_identity_number_key" ON "pat_patient_identities"("identity_type", "identity_number");

-- CreateIndex
CREATE UNIQUE INDEX "reg_appointments_appointment_code_key" ON "reg_appointments"("appointment_code");

-- CreateIndex
CREATE INDEX "reg_appointments_scheduled_date_polyclinic_id_idx" ON "reg_appointments"("scheduled_date", "polyclinic_id");

-- CreateIndex
CREATE INDEX "reg_appointments_patient_id_idx" ON "reg_appointments"("patient_id");

-- CreateIndex
CREATE UNIQUE INDEX "reg_registrations_registration_number_key" ON "reg_registrations"("registration_number");

-- CreateIndex
CREATE UNIQUE INDEX "reg_registrations_appointment_id_key" ON "reg_registrations"("appointment_id");

-- CreateIndex
CREATE INDEX "reg_registrations_registration_date_polyclinic_id_idx" ON "reg_registrations"("registration_date", "polyclinic_id");

-- CreateIndex
CREATE INDEX "reg_registrations_patient_id_registration_date_idx" ON "reg_registrations"("patient_id", "registration_date");

-- CreateIndex
CREATE UNIQUE INDEX "reg_queues_registration_id_key" ON "reg_queues"("registration_id");

-- CreateIndex
CREATE INDEX "reg_queues_polyclinic_id_queue_date_status_idx" ON "reg_queues"("polyclinic_id", "queue_date", "status");

-- CreateIndex
CREATE UNIQUE INDEX "reg_queues_polyclinic_id_queue_date_queue_number_key" ON "reg_queues"("polyclinic_id", "queue_date", "queue_number");

-- CreateIndex
CREATE UNIQUE INDEX "cln_encounters_encounter_number_key" ON "cln_encounters"("encounter_number");

-- CreateIndex
CREATE UNIQUE INDEX "cln_encounters_registration_id_key" ON "cln_encounters"("registration_id");

-- CreateIndex
CREATE INDEX "cln_encounters_status_created_at_idx" ON "cln_encounters"("status", "created_at");

-- CreateIndex
CREATE INDEX "cln_vital_signs_encounter_id_idx" ON "cln_vital_signs"("encounter_id");

-- CreateIndex
CREATE INDEX "cln_diagnoses_encounter_id_idx" ON "cln_diagnoses"("encounter_id");

-- CreateIndex
CREATE INDEX "cln_diagnoses_icd10_code_idx" ON "cln_diagnoses"("icd10_code");

-- CreateIndex
CREATE INDEX "cln_procedures_encounter_id_idx" ON "cln_procedures"("encounter_id");

-- CreateIndex
CREATE INDEX "cln_addendums_encounter_id_idx" ON "cln_addendums"("encounter_id");

-- CreateIndex
CREATE UNIQUE INDEX "pha_medicines_code_key" ON "pha_medicines"("code");

-- CreateIndex
CREATE INDEX "pha_medicines_name_idx" ON "pha_medicines"("name");

-- CreateIndex
CREATE INDEX "pha_stock_batches_medicine_id_expired_date_idx" ON "pha_stock_batches"("medicine_id", "expired_date");

-- CreateIndex
CREATE UNIQUE INDEX "pha_stock_batches_medicine_id_batch_number_key" ON "pha_stock_batches"("medicine_id", "batch_number");

-- CreateIndex
CREATE INDEX "pha_stock_movements_medicine_id_created_at_idx" ON "pha_stock_movements"("medicine_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "pha_prescriptions_prescription_number_key" ON "pha_prescriptions"("prescription_number");

-- CreateIndex
CREATE INDEX "pha_prescriptions_encounter_id_idx" ON "pha_prescriptions"("encounter_id");

-- CreateIndex
CREATE INDEX "pha_prescriptions_status_created_at_idx" ON "pha_prescriptions"("status", "created_at");

-- CreateIndex
CREATE INDEX "pha_prescription_items_prescription_id_idx" ON "pha_prescription_items"("prescription_id");

-- CreateIndex
CREATE UNIQUE INDEX "bil_invoices_invoice_number_key" ON "bil_invoices"("invoice_number");

-- CreateIndex
CREATE UNIQUE INDEX "bil_invoices_registration_id_key" ON "bil_invoices"("registration_id");

-- CreateIndex
CREATE INDEX "bil_invoices_status_created_at_idx" ON "bil_invoices"("status", "created_at");

-- CreateIndex
CREATE INDEX "bil_invoice_items_invoice_id_idx" ON "bil_invoice_items"("invoice_id");

-- CreateIndex
CREATE UNIQUE INDEX "bil_payments_receipt_number_key" ON "bil_payments"("receipt_number");

-- CreateIndex
CREATE INDEX "bil_payments_invoice_id_idx" ON "bil_payments"("invoice_id");

-- CreateIndex
CREATE INDEX "bil_payments_paid_at_idx" ON "bil_payments"("paid_at");

-- CreateIndex
CREATE UNIQUE INDEX "bpjs_sep_records_sep_number_key" ON "bpjs_sep_records"("sep_number");

-- CreateIndex
CREATE INDEX "bpjs_sep_records_registration_id_idx" ON "bpjs_sep_records"("registration_id");

-- CreateIndex
CREATE INDEX "bpjs_sep_records_no_kartu_idx" ON "bpjs_sep_records"("no_kartu");

-- CreateIndex
CREATE UNIQUE INDEX "bpjs_queue_tasks_kode_booking_key" ON "bpjs_queue_tasks"("kode_booking");

-- CreateIndex
CREATE INDEX "bpjs_queue_tasks_registration_id_task_id_idx" ON "bpjs_queue_tasks"("registration_id", "task_id");

-- CreateIndex
CREATE INDEX "bpjs_queue_tasks_kode_booking_idx" ON "bpjs_queue_tasks"("kode_booking");

-- CreateIndex
CREATE INDEX "bpjs_bridge_logs_service_type_created_at_idx" ON "bpjs_bridge_logs"("service_type", "created_at");

-- AddForeignKey
ALTER TABLE "core_users" ADD CONSTRAINT "core_users_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "core_roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_audit_logs" ADD CONSTRAINT "core_audit_logs_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "core_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pat_patient_identities" ADD CONSTRAINT "pat_patient_identities_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "pat_patients"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reg_appointments" ADD CONSTRAINT "reg_appointments_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "pat_patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reg_appointments" ADD CONSTRAINT "reg_appointments_polyclinic_id_fkey" FOREIGN KEY ("polyclinic_id") REFERENCES "core_clinic_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reg_appointments" ADD CONSTRAINT "reg_appointments_practitioner_id_fkey" FOREIGN KEY ("practitioner_id") REFERENCES "core_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reg_registrations" ADD CONSTRAINT "reg_registrations_appointment_id_fkey" FOREIGN KEY ("appointment_id") REFERENCES "reg_appointments"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reg_registrations" ADD CONSTRAINT "reg_registrations_patient_id_fkey" FOREIGN KEY ("patient_id") REFERENCES "pat_patients"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reg_registrations" ADD CONSTRAINT "reg_registrations_polyclinic_id_fkey" FOREIGN KEY ("polyclinic_id") REFERENCES "core_clinic_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reg_registrations" ADD CONSTRAINT "reg_registrations_practitioner_id_fkey" FOREIGN KEY ("practitioner_id") REFERENCES "core_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reg_queues" ADD CONSTRAINT "reg_queues_registration_id_fkey" FOREIGN KEY ("registration_id") REFERENCES "reg_registrations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reg_queues" ADD CONSTRAINT "reg_queues_polyclinic_id_fkey" FOREIGN KEY ("polyclinic_id") REFERENCES "core_clinic_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cln_encounters" ADD CONSTRAINT "cln_encounters_registration_id_fkey" FOREIGN KEY ("registration_id") REFERENCES "reg_registrations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cln_encounters" ADD CONSTRAINT "cln_encounters_practitioner_id_fkey" FOREIGN KEY ("practitioner_id") REFERENCES "core_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cln_vital_signs" ADD CONSTRAINT "cln_vital_signs_encounter_id_fkey" FOREIGN KEY ("encounter_id") REFERENCES "cln_encounters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cln_diagnoses" ADD CONSTRAINT "cln_diagnoses_encounter_id_fkey" FOREIGN KEY ("encounter_id") REFERENCES "cln_encounters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cln_procedures" ADD CONSTRAINT "cln_procedures_encounter_id_fkey" FOREIGN KEY ("encounter_id") REFERENCES "cln_encounters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cln_addendums" ADD CONSTRAINT "cln_addendums_encounter_id_fkey" FOREIGN KEY ("encounter_id") REFERENCES "cln_encounters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pha_stock_batches" ADD CONSTRAINT "pha_stock_batches_medicine_id_fkey" FOREIGN KEY ("medicine_id") REFERENCES "pha_medicines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pha_stock_movements" ADD CONSTRAINT "pha_stock_movements_medicine_id_fkey" FOREIGN KEY ("medicine_id") REFERENCES "pha_medicines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pha_stock_movements" ADD CONSTRAINT "pha_stock_movements_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "pha_stock_batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pha_prescriptions" ADD CONSTRAINT "pha_prescriptions_encounter_id_fkey" FOREIGN KEY ("encounter_id") REFERENCES "cln_encounters"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pha_prescriptions" ADD CONSTRAINT "pha_prescriptions_prescriber_id_fkey" FOREIGN KEY ("prescriber_id") REFERENCES "core_users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pha_prescription_items" ADD CONSTRAINT "pha_prescription_items_prescription_id_fkey" FOREIGN KEY ("prescription_id") REFERENCES "pha_prescriptions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pha_prescription_items" ADD CONSTRAINT "pha_prescription_items_medicine_id_fkey" FOREIGN KEY ("medicine_id") REFERENCES "pha_medicines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bil_invoices" ADD CONSTRAINT "bil_invoices_registration_id_fkey" FOREIGN KEY ("registration_id") REFERENCES "reg_registrations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bil_invoice_items" ADD CONSTRAINT "bil_invoice_items_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "bil_invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bil_payments" ADD CONSTRAINT "bil_payments_invoice_id_fkey" FOREIGN KEY ("invoice_id") REFERENCES "bil_invoices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bpjs_sep_records" ADD CONSTRAINT "bpjs_sep_records_registration_id_fkey" FOREIGN KEY ("registration_id") REFERENCES "reg_registrations"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bpjs_queue_tasks" ADD CONSTRAINT "bpjs_queue_tasks_registration_id_fkey" FOREIGN KEY ("registration_id") REFERENCES "reg_registrations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
