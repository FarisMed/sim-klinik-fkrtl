-- CreateEnum
CREATE TYPE "ProfessionCategory" AS ENUM ('MEDICAL', 'HEALTHCARE', 'NON_MEDICAL');

-- CreateEnum
CREATE TYPE "DoctorType" AS ENUM ('GENERAL', 'DENTIST', 'SPECIALIST', 'SUBSPECIALIST', 'DENTAL_SPECIALIST', 'DENTAL_SUBSPECIALIST');

-- CreateEnum
CREATE TYPE "DoctorPracticeStatus" AS ENUM ('ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'INACTIVE');

-- CreateEnum
CREATE TYPE "ProfessionalLicenseType" AS ENUM ('STR', 'SIP', 'SIK', 'SIPA', 'OTHER');

-- CreateEnum
CREATE TYPE "LicenseVerificationStatus" AS ENUM ('UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED');

-- CreateEnum
CREATE TYPE "LicenseRenewalStatus" AS ENUM ('NONE', 'IN_PROGRESS', 'COMPLETED');

-- CreateEnum
CREATE TYPE "UserAccountType" AS ENUM ('EMPLOYEE', 'EXTERNAL', 'SYSTEM');

-- CreateEnum
CREATE TYPE "PermissionEffect" AS ENUM ('ALLOW', 'DENY');

-- CreateEnum
CREATE TYPE "ClinicUnitType" AS ENUM ('OUTPATIENT', 'INPATIENT', 'EMERGENCY', 'ANCILLARY', 'PHARMACY', 'PROCEDURE', 'ADMINISTRATION', 'FINANCE', 'SUPPORT', 'MANAGEMENT');

-- CreateEnum
CREATE TYPE "StaffAssignmentType" AS ENUM ('PERMANENT', 'TEMPORARY', 'ROTATION', 'SUPPORT', 'ACTING');

-- CreateEnum
CREATE TYPE "OrganizationType" AS ENUM ('LEGAL_ENTITY', 'HEADQUARTERS', 'FACILITY', 'BRANCH', 'DEPARTMENT');

-- CreateEnum
CREATE TYPE "FacilityType" AS ENUM ('PRIMARY_CLINIC', 'SPECIALIST_CLINIC', 'HOSPITAL', 'HEALTH_CENTER', 'LABORATORY', 'PHARMACY', 'OTHER');

-- CreateEnum
CREATE TYPE "LocationType" AS ENUM ('SITE', 'BUILDING', 'FLOOR', 'AREA', 'ROOM', 'BED', 'CHAIR', 'STORAGE');

-- CreateEnum
CREATE TYPE "LocationOperationalStatus" AS ENUM ('OPERATIONAL', 'MAINTENANCE', 'CLEANING', 'TEMPORARILY_CLOSED', 'OUT_OF_SERVICE');

-- CreateEnum
CREATE TYPE "LocationIhsSyncStatus" AS ENUM ('NOT_SYNCED', 'PENDING', 'SYNCED', 'FAILED');

-- CreateEnum
CREATE TYPE "ScheduleBpjsSyncStatus" AS ENUM ('NOT_SYNCED', 'PENDING', 'SYNCED', 'FAILED');

-- CreateEnum
CREATE TYPE "DoctorScheduleExceptionType" AS ENUM ('CANCELLED', 'TIME_CHANGE', 'LOCATION_CHANGE', 'SUBSTITUTE_DOCTOR', 'QUOTA_CHANGE', 'ADDITIONAL_SESSION');

-- CreateEnum
CREATE TYPE "ScheduleExceptionApprovalStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ClinicSessionStatus" AS ENUM ('PLANNED', 'OPEN', 'CLOSED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ServiceType" AS ENUM ('CONSULTATION', 'MEDICAL_PROCEDURE', 'DENTAL_PROCEDURE', 'NURSING_PROCEDURE', 'MIDWIFERY_PROCEDURE', 'LABORATORY', 'RADIOLOGY', 'DIAGNOSTIC', 'ADMINISTRATION', 'ACCOMMODATION', 'EQUIPMENT_USAGE', 'PACKAGE', 'OTHER');

-- CreateEnum
CREATE TYPE "PayerType" AS ENUM ('SELF_PAY', 'JKN', 'INSURANCE', 'CORPORATE', 'GOVERNMENT', 'OTHER');

-- CreateEnum
CREATE TYPE "ServiceBillingMode" AS ENUM ('FEE_FOR_SERVICE', 'PACKAGE_INCLUDED', 'CLAIM_BASED', 'INTERNAL_ONLY', 'NO_CHARGE');

-- CreateEnum
CREATE TYPE "TariffApprovalStatus" AS ENUM ('DRAFT', 'PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "TariffComponentType" AS ENUM ('FACILITY', 'CONSUMABLE', 'PROFESSIONAL', 'MANAGEMENT', 'EQUIPMENT', 'OTHER');

-- CreateEnum
CREATE TYPE "ServiceMappingTarget" AS ENUM ('SATUSEHAT', 'BPJS_FKRTL', 'BPJS_PCARE', 'E_KLAIM', 'INSURANCE', 'OTHER');

-- CreateEnum
CREATE TYPE "ServiceMappingVerificationStatus" AS ENUM ('UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED');

-- CreateEnum
CREATE TYPE "IntegrationType" AS ENUM ('REST_API', 'FHIR_API', 'SOAP_API', 'FILE_EXCHANGE', 'MANUAL', 'OTHER');

-- CreateEnum
CREATE TYPE "IntegrationEnvironment" AS ENUM ('SANDBOX', 'STAGING', 'PRODUCTION');

-- CreateEnum
CREATE TYPE "IntegrationAuthenticationType" AS ENUM ('NONE', 'API_KEY', 'BASIC_AUTH', 'OAUTH2', 'HMAC', 'CUSTOM');

-- CreateEnum
CREATE TYPE "IntegrationConnectionStatus" AS ENUM ('NOT_CONFIGURED', 'NOT_VERIFIED', 'CONNECTED', 'DEGRADED', 'DISCONNECTED', 'DISABLED');

-- CreateEnum
CREATE TYPE "ExternalMappingVerificationStatus" AS ENUM ('UNVERIFIED', 'PENDING', 'VERIFIED', 'REJECTED');

-- CreateEnum
CREATE TYPE "ExternalMappingSyncStatus" AS ENUM ('NOT_SYNCED', 'PENDING', 'SYNCED', 'FAILED', 'OUTDATED');

-- CreateEnum
CREATE TYPE "ScheduleReconciliationStatus" AS ENUM ('NOT_CHECKED', 'MATCHED', 'MISMATCHED', 'EXTERNAL_NOT_FOUND', 'LOCAL_NOT_FOUND');

-- CreateEnum
CREATE TYPE "MedicineExternalProductLevel" AS ENUM ('INGREDIENT', 'GENERIC_PRODUCT', 'BRANDED_PRODUCT', 'PACKAGED_PRODUCT', 'OTHER');

-- CreateEnum
CREATE TYPE "MasterSyncOperation" AS ENUM ('FETCH', 'CREATE', 'UPDATE', 'VERIFY', 'RECONCILE', 'DELETE', 'OTHER');

-- CreateEnum
CREATE TYPE "MasterSyncDirection" AS ENUM ('INBOUND', 'OUTBOUND');

-- CreateEnum
CREATE TYPE "MasterSyncStatus" AS ENUM ('PENDING', 'RUNNING', 'SUCCEEDED', 'FAILED', 'SKIPPED');

-- AlterTable
ALTER TABLE "bpjs_bridge_logs" ADD COLUMN     "connection_id" TEXT,
ADD COLUMN     "correlation_id" VARCHAR(100),
ADD COLUMN     "http_status_code" INTEGER;

-- AlterTable
ALTER TABLE "bpjs_queue_tasks" ADD COLUMN     "connection_id" TEXT,
ADD COLUMN     "correlation_id" VARCHAR(100);

-- AlterTable
ALTER TABLE "bpjs_sep_records" ADD COLUMN     "connection_id" TEXT;

-- AlterTable
ALTER TABLE "core_clinic_units" ADD COLUMN     "accepts_registration" BOOLEAN,
ADD COLUMN     "description" TEXT,
ADD COLUMN     "display_order" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "organization_id" TEXT,
ADD COLUMN     "parent_unit_id" TEXT,
ADD COLUMN     "pcare_code" VARCHAR(20),
ADD COLUMN     "queue_enabled" BOOLEAN,
ADD COLUMN     "queue_prefix" VARCHAR(5);

-- AlterTable
ALTER TABLE "core_roles" ADD COLUMN     "is_active" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN     "is_system" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "core_staff_profiles" ADD COLUMN     "address" TEXT,
ADD COLUMN     "birth_date" DATE,
ADD COLUMN     "birth_place" TEXT,
ADD COLUMN     "email" TEXT,
ADD COLUMN     "employee_number" TEXT,
ADD COLUMN     "employment_type" TEXT,
ADD COLUMN     "first_name" TEXT,
ADD COLUMN     "gender" TEXT,
ADD COLUMN     "ihs_sync_status" TEXT NOT NULL DEFAULT 'NOT_SYNCED',
ADD COLUMN     "ihs_synced_at" TIMESTAMP(3),
ADD COLUMN     "joined_at" DATE,
ADD COLUMN     "last_name" TEXT,
ADD COLUMN     "phone" TEXT,
ADD COLUMN     "photo_key" TEXT,
ADD COLUMN     "position_id" TEXT,
ADD COLUMN     "profession_id" TEXT,
ADD COLUMN     "title_prefix" TEXT,
ADD COLUMN     "title_suffix" TEXT;

-- AlterTable
ALTER TABLE "core_users" ADD COLUMN     "account_type" "UserAccountType",
ADD COLUMN     "failed_login_attempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "locked_until" TIMESTAMP(3),
ADD COLUMN     "must_change_password" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "password_changed_at" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "int_outbox_events" ADD COLUMN     "connection_id" TEXT,
ADD COLUMN     "correlation_id" VARCHAR(100),
ADD COLUMN     "idempotency_key" VARCHAR(150);

-- AlterTable
ALTER TABLE "int_ss_mappings" ADD COLUMN     "connection_id" TEXT,
ADD COLUMN     "last_verified_at" TIMESTAMP(3),
ADD COLUMN     "resource_version" VARCHAR(100),
ADD COLUMN     "sync_status" "ExternalMappingSyncStatus";

-- AlterTable
ALTER TABLE "reg_clinic_sessions" ADD COLUMN     "closed_at" TIMESTAMP(3),
ADD COLUMN     "closed_by_id" TEXT,
ADD COLUMN     "doctor_id" TEXT,
ADD COLUMN     "doctor_unit_id" TEXT,
ADD COLUMN     "estimated_minutes_per_patient" INTEGER,
ADD COLUMN     "exception_id" TEXT,
ADD COLUMN     "location_id" TEXT,
ADD COLUMN     "opened_at" TIMESTAMP(3),
ADD COLUMN     "opened_by_id" TEXT,
ADD COLUMN     "quota_jkn" INTEGER,
ADD COLUMN     "quota_non_jkn" INTEGER,
ADD COLUMN     "quota_total" INTEGER,
ADD COLUMN     "schedule_id" TEXT,
ADD COLUMN     "session_status" "ClinicSessionStatus";

-- CreateTable
CREATE TABLE "core_professions" (
    "id" TEXT NOT NULL,
    "code" VARCHAR(20) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "category" "ProfessionCategory" NOT NULL,
    "requires_str" BOOLEAN NOT NULL DEFAULT false,
    "requires_sip" BOOLEAN NOT NULL DEFAULT false,
    "requires_ihs" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_professions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_positions" (
    "id" TEXT NOT NULL,
    "code" VARCHAR(20) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_positions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_specialties" (
    "id" TEXT NOT NULL,
    "code" VARCHAR(20) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "title" VARCHAR(30),
    "profession_id" TEXT NOT NULL,
    "bpjs_code" VARCHAR(20),
    "pcare_code" VARCHAR(20),
    "satusehat_code" VARCHAR(50),
    "satusehat_code_system" VARCHAR(255),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_specialties_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_doctors" (
    "id" TEXT NOT NULL,
    "staff_profile_id" TEXT NOT NULL,
    "specialty_id" TEXT NOT NULL,
    "code" VARCHAR(20) NOT NULL,
    "doctor_type" "DoctorType" NOT NULL,
    "bpjs_doctor_code" VARCHAR(30),
    "pcare_doctor_code" VARCHAR(30),
    "bpjs_verified_at" TIMESTAMP(3),
    "signature_key" VARCHAR(255),
    "stamp_key" VARCHAR(255),
    "practice_status" "DoctorPracticeStatus" NOT NULL DEFAULT 'INACTIVE',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_doctors_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_professional_licenses" (
    "id" TEXT NOT NULL,
    "staff_profile_id" TEXT NOT NULL,
    "document_type" "ProfessionalLicenseType" NOT NULL,
    "document_number" VARCHAR(100) NOT NULL,
    "issuing_authority" VARCHAR(150),
    "issued_date" DATE,
    "valid_from" DATE NOT NULL,
    "valid_until" DATE,
    "is_lifetime" BOOLEAN NOT NULL DEFAULT false,
    "practice_location" VARCHAR(255),
    "document_key" VARCHAR(255),
    "verification_status" "LicenseVerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "verified_at" TIMESTAMP(3),
    "verified_by_id" TEXT,
    "renewal_status" "LicenseRenewalStatus" NOT NULL DEFAULT 'NONE',
    "previous_license_id" TEXT,
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_professional_licenses_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_permissions" (
    "id" TEXT NOT NULL,
    "code" VARCHAR(100) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "module" VARCHAR(50) NOT NULL,
    "resource" VARCHAR(100) NOT NULL,
    "action" VARCHAR(50) NOT NULL,
    "description" TEXT,
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_role_permissions" (
    "id" TEXT NOT NULL,
    "role_id" TEXT NOT NULL,
    "permission_id" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "core_role_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_user_roles" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "role_id" TEXT NOT NULL,
    "assigned_by_id" TEXT NOT NULL,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_user_roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_user_permissions" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "permission_id" TEXT NOT NULL,
    "effect" "PermissionEffect" NOT NULL,
    "unit_id" TEXT,
    "reason" TEXT NOT NULL,
    "assigned_by_id" TEXT NOT NULL,
    "starts_at" TIMESTAMP(3) NOT NULL,
    "ends_at" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_user_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_staff_unit_assignments" (
    "id" TEXT NOT NULL,
    "staff_profile_id" TEXT NOT NULL,
    "unit_id" TEXT NOT NULL,
    "position_id" TEXT,
    "unit_role_description" VARCHAR(100),
    "assignment_type" "StaffAssignmentType" NOT NULL DEFAULT 'PERMANENT',
    "is_primary_unit" BOOLEAN NOT NULL DEFAULT false,
    "start_date" DATE NOT NULL,
    "end_date" DATE,
    "assignment_letter_number" VARCHAR(100),
    "assignment_document_key" VARCHAR(255),
    "assigned_by_id" TEXT NOT NULL,
    "termination_reason" TEXT,
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_staff_unit_assignments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_organizations" (
    "id" TEXT NOT NULL,
    "parent_id" TEXT,
    "code" VARCHAR(30) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "display_name" VARCHAR(100),
    "organization_type" "OrganizationType" NOT NULL,
    "facility_type" "FacilityType",
    "kemenkes_facility_code" VARCHAR(30),
    "bpjs_facility_code" VARCHAR(30),
    "ihs_organization_id" VARCHAR(64),
    "npwp" VARCHAR(30),
    "operational_license_number" VARCHAR(100),
    "license_issued_date" DATE,
    "license_expiry_date" DATE,
    "address" TEXT,
    "province_code" VARCHAR(20),
    "regency_code" VARCHAR(20),
    "district_code" VARCHAR(20),
    "village_code" VARCHAR(20),
    "postal_code" VARCHAR(10),
    "phone" VARCHAR(30),
    "email" VARCHAR(254),
    "logo_key" VARCHAR(255),
    "timezone" VARCHAR(50) NOT NULL DEFAULT 'Asia/Jakarta',
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_organizations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_locations" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "parent_id" TEXT,
    "code" VARCHAR(30) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "location_type" "LocationType" NOT NULL,
    "ihs_location_id" VARCHAR(64),
    "operational_status" "LocationOperationalStatus" NOT NULL DEFAULT 'OPERATIONAL',
    "capacity" INTEGER,
    "longitude" DECIMAL(11,8),
    "latitude" DECIMAL(10,8),
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "ihs_sync_status" "LocationIhsSyncStatus" NOT NULL DEFAULT 'NOT_SYNCED',
    "ihs_synced_at" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_unit_locations" (
    "id" TEXT NOT NULL,
    "unit_id" TEXT NOT NULL,
    "location_id" TEXT NOT NULL,
    "is_primary_location" BOOLEAN NOT NULL DEFAULT false,
    "start_date" DATE NOT NULL,
    "end_date" DATE,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_unit_locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_doctor_units" (
    "id" TEXT NOT NULL,
    "doctor_id" TEXT NOT NULL,
    "unit_id" TEXT NOT NULL,
    "practice_license_id" TEXT,
    "is_primary_unit" BOOLEAN NOT NULL DEFAULT false,
    "accepts_jkn" BOOLEAN NOT NULL DEFAULT false,
    "accepts_non_jkn" BOOLEAN NOT NULL DEFAULT true,
    "start_date" DATE NOT NULL,
    "end_date" DATE,
    "assignment_letter_number" VARCHAR(100),
    "assignment_document_key" VARCHAR(255),
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_doctor_units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_doctor_schedules" (
    "id" TEXT NOT NULL,
    "doctor_unit_id" TEXT NOT NULL,
    "location_id" TEXT,
    "day_of_week" SMALLINT NOT NULL,
    "session_label" VARCHAR(30),
    "start_time" TIME(0) NOT NULL,
    "end_time" TIME(0) NOT NULL,
    "quota_non_jkn" INTEGER,
    "quota_jkn" INTEGER NOT NULL DEFAULT 0,
    "quota_total" INTEGER,
    "estimated_minutes_per_patient" INTEGER NOT NULL DEFAULT 15,
    "effective_from" DATE NOT NULL,
    "effective_until" DATE,
    "bpjs_schedule_code" VARCHAR(50),
    "bpjs_sync_status" "ScheduleBpjsSyncStatus" NOT NULL DEFAULT 'NOT_SYNCED',
    "bpjs_synced_at" TIMESTAMP(3),
    "online_booking_enabled" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_doctor_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_doctor_schedule_assistants" (
    "id" TEXT NOT NULL,
    "schedule_id" TEXT NOT NULL,
    "staff_profile_id" TEXT NOT NULL,
    "assistant_role" VARCHAR(50) NOT NULL,
    "is_primary_assistant" BOOLEAN NOT NULL DEFAULT false,
    "effective_from" DATE NOT NULL,
    "effective_until" DATE,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_doctor_schedule_assistants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_doctor_schedule_exceptions" (
    "id" TEXT NOT NULL,
    "doctor_id" TEXT NOT NULL,
    "schedule_id" TEXT,
    "exception_type" "DoctorScheduleExceptionType" NOT NULL,
    "exception_date" DATE NOT NULL,
    "replacement_doctor_unit_id" TEXT,
    "replacement_location_id" TEXT,
    "replacement_start_time" TIME(0),
    "replacement_end_time" TIME(0),
    "replacement_quota_jkn" INTEGER,
    "replacement_quota_non_jkn" INTEGER,
    "replacement_quota_total" INTEGER,
    "reason" TEXT NOT NULL,
    "approval_status" "ScheduleExceptionApprovalStatus" NOT NULL DEFAULT 'PENDING',
    "approved_by_id" TEXT,
    "approved_at" TIMESTAMP(3),
    "bpjs_sync_status" "ScheduleBpjsSyncStatus" NOT NULL DEFAULT 'NOT_SYNCED',
    "bpjs_synced_at" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_doctor_schedule_exceptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "reg_clinic_session_assistants" (
    "id" TEXT NOT NULL,
    "session_id" TEXT NOT NULL,
    "staff_profile_id" TEXT NOT NULL,
    "assistant_role" VARCHAR(50) NOT NULL,
    "is_primary_assistant" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "reg_clinic_session_assistants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_service_categories" (
    "id" TEXT NOT NULL,
    "parent_id" TEXT,
    "code" VARCHAR(30) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_service_categories_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_services" (
    "id" TEXT NOT NULL,
    "category_id" TEXT NOT NULL,
    "code" VARCHAR(30) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "description" TEXT,
    "service_type" "ServiceType" NOT NULL,
    "billing_unit" VARCHAR(30) NOT NULL,
    "requires_doctor" BOOLEAN NOT NULL DEFAULT true,
    "requires_assistant" BOOLEAN NOT NULL DEFAULT false,
    "requires_clinical_record" BOOLEAN NOT NULL DEFAULT true,
    "requires_order" BOOLEAN NOT NULL DEFAULT false,
    "requires_result" BOOLEAN NOT NULL DEFAULT false,
    "estimated_duration_minutes" INTEGER,
    "is_billable" BOOLEAN NOT NULL DEFAULT true,
    "is_package" BOOLEAN NOT NULL DEFAULT false,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_services_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_service_units" (
    "id" TEXT NOT NULL,
    "service_id" TEXT NOT NULL,
    "unit_id" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "notes" TEXT,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_service_units_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_payers" (
    "id" TEXT NOT NULL,
    "code" VARCHAR(30) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "payer_type" "PayerType" NOT NULL,
    "legal_name" VARCHAR(200),
    "address" TEXT,
    "phone" VARCHAR(30),
    "email" VARCHAR(254),
    "contact_person" VARCHAR(100),
    "contract_number" VARCHAR(100),
    "contract_start_date" DATE,
    "contract_end_date" DATE,
    "payment_term_days" INTEGER NOT NULL DEFAULT 0,
    "requires_authorization" BOOLEAN NOT NULL DEFAULT false,
    "requires_membership" BOOLEAN NOT NULL DEFAULT false,
    "is_cashless" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_payers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_service_classes" (
    "id" TEXT NOT NULL,
    "code" VARCHAR(30) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_service_classes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_service_tariffs" (
    "id" TEXT NOT NULL,
    "service_id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "payer_id" TEXT NOT NULL,
    "unit_id" TEXT,
    "doctor_id" TEXT,
    "service_class_id" TEXT,
    "tariff_code" VARCHAR(50) NOT NULL,
    "tariff_name" VARCHAR(150) NOT NULL,
    "billing_mode" "ServiceBillingMode" NOT NULL,
    "total_amount" DECIMAL(14,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL DEFAULT 'IDR',
    "effective_from" DATE NOT NULL,
    "effective_until" DATE,
    "previous_tariff_id" TEXT,
    "approval_status" "TariffApprovalStatus" NOT NULL DEFAULT 'DRAFT',
    "approved_by_id" TEXT,
    "approved_at" TIMESTAMP(3),
    "change_reason" TEXT,
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_service_tariffs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_tariff_components" (
    "id" TEXT NOT NULL,
    "code" VARCHAR(30) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "component_type" "TariffComponentType" NOT NULL,
    "description" TEXT,
    "is_distributable" BOOLEAN NOT NULL DEFAULT false,
    "display_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_tariff_components_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_service_tariff_components" (
    "id" TEXT NOT NULL,
    "tariff_id" TEXT NOT NULL,
    "component_id" TEXT NOT NULL,
    "amount" DECIMAL(14,2) NOT NULL,
    "notes" TEXT,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_service_tariff_components_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_service_external_mappings" (
    "id" TEXT NOT NULL,
    "service_id" TEXT NOT NULL,
    "target_system" "ServiceMappingTarget" NOT NULL,
    "code_system" VARCHAR(255) NOT NULL,
    "external_code" VARCHAR(100) NOT NULL,
    "external_display" VARCHAR(255),
    "code_version" VARCHAR(30),
    "effective_from" DATE NOT NULL,
    "effective_until" DATE,
    "verification_status" "ServiceMappingVerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "verified_by_id" TEXT,
    "verified_at" TIMESTAMP(3),
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "connection_id" TEXT,
    "terminology_code_id" TEXT,
    "sync_status" "ExternalMappingSyncStatus" NOT NULL DEFAULT 'NOT_SYNCED',
    "last_synced_at" TIMESTAMP(3),

    CONSTRAINT "core_service_external_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_integration_systems" (
    "id" TEXT NOT NULL,
    "code" VARCHAR(30) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "provider" VARCHAR(100) NOT NULL,
    "integration_type" "IntegrationType" NOT NULL,
    "description" TEXT,
    "api_version" VARCHAR(30),
    "documentation_url" VARCHAR(500),
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_integration_systems_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_integration_connections" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "integration_system_id" TEXT NOT NULL,
    "connection_code" VARCHAR(50) NOT NULL,
    "connection_name" VARCHAR(150) NOT NULL,
    "environment" "IntegrationEnvironment" NOT NULL,
    "base_url" VARCHAR(500) NOT NULL,
    "authentication_type" "IntegrationAuthenticationType" NOT NULL,
    "credential_secret_ref" VARCHAR(255),
    "configuration" JSONB,
    "timeout_seconds" INTEGER NOT NULL DEFAULT 30,
    "max_retry_attempts" INTEGER NOT NULL DEFAULT 3,
    "connection_status" "IntegrationConnectionStatus" NOT NULL DEFAULT 'NOT_CONFIGURED',
    "last_health_check_at" TIMESTAMP(3),
    "last_success_at" TIMESTAMP(3),
    "last_failure_at" TIMESTAMP(3),
    "is_active" BOOLEAN NOT NULL DEFAULT false,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_integration_connections_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_organization_external_mappings" (
    "id" TEXT NOT NULL,
    "organization_id" TEXT NOT NULL,
    "connection_id" TEXT NOT NULL,
    "mapping_type" VARCHAR(50) NOT NULL,
    "code_system" VARCHAR(255),
    "external_code" VARCHAR(150) NOT NULL,
    "external_display" VARCHAR(255),
    "external_version" VARCHAR(50),
    "effective_from" DATE NOT NULL,
    "effective_until" DATE,
    "verification_status" "ExternalMappingVerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "verified_by_id" TEXT,
    "verified_at" TIMESTAMP(3),
    "sync_status" "ExternalMappingSyncStatus" NOT NULL DEFAULT 'NOT_SYNCED',
    "last_synced_at" TIMESTAMP(3),
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_organization_external_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_profession_external_mappings" (
    "id" TEXT NOT NULL,
    "profession_id" TEXT NOT NULL,
    "connection_id" TEXT NOT NULL,
    "mapping_type" VARCHAR(50) NOT NULL,
    "code_system" VARCHAR(255),
    "external_code" VARCHAR(150) NOT NULL,
    "external_display" VARCHAR(255),
    "external_version" VARCHAR(50),
    "effective_from" DATE NOT NULL,
    "effective_until" DATE,
    "verification_status" "ExternalMappingVerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "verified_by_id" TEXT,
    "verified_at" TIMESTAMP(3),
    "sync_status" "ExternalMappingSyncStatus" NOT NULL DEFAULT 'NOT_SYNCED',
    "last_synced_at" TIMESTAMP(3),
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_profession_external_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_specialty_external_mappings" (
    "id" TEXT NOT NULL,
    "specialty_id" TEXT NOT NULL,
    "connection_id" TEXT NOT NULL,
    "mapping_type" VARCHAR(50) NOT NULL,
    "code_system" VARCHAR(255),
    "external_code" VARCHAR(150) NOT NULL,
    "external_display" VARCHAR(255),
    "external_version" VARCHAR(50),
    "effective_from" DATE NOT NULL,
    "effective_until" DATE,
    "verification_status" "ExternalMappingVerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "verified_by_id" TEXT,
    "verified_at" TIMESTAMP(3),
    "sync_status" "ExternalMappingSyncStatus" NOT NULL DEFAULT 'NOT_SYNCED',
    "last_synced_at" TIMESTAMP(3),
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_specialty_external_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_staff_external_mappings" (
    "id" TEXT NOT NULL,
    "staff_profile_id" TEXT NOT NULL,
    "connection_id" TEXT NOT NULL,
    "mapping_type" VARCHAR(50) NOT NULL,
    "code_system" VARCHAR(255),
    "external_code" VARCHAR(150) NOT NULL,
    "external_display" VARCHAR(255),
    "external_version" VARCHAR(50),
    "effective_from" DATE NOT NULL,
    "effective_until" DATE,
    "verification_status" "ExternalMappingVerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "verified_by_id" TEXT,
    "verified_at" TIMESTAMP(3),
    "sync_status" "ExternalMappingSyncStatus" NOT NULL DEFAULT 'NOT_SYNCED',
    "last_synced_at" TIMESTAMP(3),
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_staff_external_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_doctor_external_mappings" (
    "id" TEXT NOT NULL,
    "doctor_id" TEXT NOT NULL,
    "connection_id" TEXT NOT NULL,
    "mapping_type" VARCHAR(50) NOT NULL,
    "code_system" VARCHAR(255),
    "external_code" VARCHAR(150) NOT NULL,
    "external_display" VARCHAR(255),
    "external_version" VARCHAR(50),
    "effective_from" DATE NOT NULL,
    "effective_until" DATE,
    "verification_status" "ExternalMappingVerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "verified_by_id" TEXT,
    "verified_at" TIMESTAMP(3),
    "sync_status" "ExternalMappingSyncStatus" NOT NULL DEFAULT 'NOT_SYNCED',
    "last_synced_at" TIMESTAMP(3),
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_doctor_external_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_unit_external_mappings" (
    "id" TEXT NOT NULL,
    "unit_id" TEXT NOT NULL,
    "connection_id" TEXT NOT NULL,
    "mapping_type" VARCHAR(50) NOT NULL,
    "code_system" VARCHAR(255),
    "external_code" VARCHAR(150) NOT NULL,
    "external_display" VARCHAR(255),
    "external_version" VARCHAR(50),
    "effective_from" DATE NOT NULL,
    "effective_until" DATE,
    "verification_status" "ExternalMappingVerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "verified_by_id" TEXT,
    "verified_at" TIMESTAMP(3),
    "sync_status" "ExternalMappingSyncStatus" NOT NULL DEFAULT 'NOT_SYNCED',
    "last_synced_at" TIMESTAMP(3),
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_unit_external_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_location_external_mappings" (
    "id" TEXT NOT NULL,
    "location_id" TEXT NOT NULL,
    "connection_id" TEXT NOT NULL,
    "mapping_type" VARCHAR(50) NOT NULL,
    "code_system" VARCHAR(255),
    "external_code" VARCHAR(150) NOT NULL,
    "external_display" VARCHAR(255),
    "external_version" VARCHAR(50),
    "effective_from" DATE NOT NULL,
    "effective_until" DATE,
    "verification_status" "ExternalMappingVerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "verified_by_id" TEXT,
    "verified_at" TIMESTAMP(3),
    "sync_status" "ExternalMappingSyncStatus" NOT NULL DEFAULT 'NOT_SYNCED',
    "last_synced_at" TIMESTAMP(3),
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_location_external_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_payer_external_mappings" (
    "id" TEXT NOT NULL,
    "payer_id" TEXT NOT NULL,
    "connection_id" TEXT NOT NULL,
    "mapping_type" VARCHAR(50) NOT NULL,
    "code_system" VARCHAR(255),
    "external_code" VARCHAR(150) NOT NULL,
    "external_display" VARCHAR(255),
    "external_version" VARCHAR(50),
    "effective_from" DATE NOT NULL,
    "effective_until" DATE,
    "verification_status" "ExternalMappingVerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "verified_by_id" TEXT,
    "verified_at" TIMESTAMP(3),
    "sync_status" "ExternalMappingSyncStatus" NOT NULL DEFAULT 'NOT_SYNCED',
    "last_synced_at" TIMESTAMP(3),
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_payer_external_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_schedule_external_mappings" (
    "id" TEXT NOT NULL,
    "schedule_id" TEXT NOT NULL,
    "connection_id" TEXT NOT NULL,
    "mapping_type" VARCHAR(50) NOT NULL,
    "code_system" VARCHAR(255),
    "external_code" VARCHAR(150) NOT NULL,
    "external_display" VARCHAR(255),
    "external_version" VARCHAR(50),
    "effective_from" DATE NOT NULL,
    "effective_until" DATE,
    "verification_status" "ExternalMappingVerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "verified_by_id" TEXT,
    "verified_at" TIMESTAMP(3),
    "sync_status" "ExternalMappingSyncStatus" NOT NULL DEFAULT 'NOT_SYNCED',
    "last_synced_at" TIMESTAMP(3),
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "external_schedule_payload" JSONB,
    "last_reconciled_at" TIMESTAMP(3),
    "reconciliation_status" "ScheduleReconciliationStatus" NOT NULL DEFAULT 'NOT_CHECKED',
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_schedule_external_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_terminology_systems" (
    "id" TEXT NOT NULL,
    "code" VARCHAR(30) NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "canonical_uri" VARCHAR(255) NOT NULL,
    "version" VARCHAR(50),
    "publisher" VARCHAR(150),
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_terminology_systems_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_terminology_codes" (
    "id" TEXT NOT NULL,
    "terminology_system_id" TEXT NOT NULL,
    "parent_id" TEXT,
    "code" VARCHAR(100) NOT NULL,
    "display" VARCHAR(500) NOT NULL,
    "display_id" VARCHAR(500),
    "description" TEXT,
    "search_keywords" TEXT,
    "version" VARCHAR(50) NOT NULL DEFAULT '',
    "effective_from" DATE,
    "effective_until" DATE,
    "is_selectable" BOOLEAN NOT NULL DEFAULT true,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_terminology_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core_medicine_external_mappings" (
    "id" TEXT NOT NULL,
    "medicine_id" TEXT NOT NULL,
    "connection_id" TEXT NOT NULL,
    "mapping_type" VARCHAR(50) NOT NULL,
    "code_system" VARCHAR(255),
    "external_code" VARCHAR(150) NOT NULL,
    "external_display" VARCHAR(255),
    "external_version" VARCHAR(50),
    "effective_from" DATE NOT NULL,
    "effective_until" DATE,
    "verification_status" "ExternalMappingVerificationStatus" NOT NULL DEFAULT 'UNVERIFIED',
    "verified_by_id" TEXT,
    "verified_at" TIMESTAMP(3),
    "sync_status" "ExternalMappingSyncStatus" NOT NULL DEFAULT 'NOT_SYNCED',
    "last_synced_at" TIMESTAMP(3),
    "notes" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "terminology_code_id" TEXT,
    "product_level" "MedicineExternalProductLevel" NOT NULL,
    "manufacturer_name" VARCHAR(150),
    "strength_display" VARCHAR(100),
    "dosage_form_display" VARCHAR(100),
    "package_display" VARCHAR(100),
    "created_by_id" TEXT NOT NULL,
    "updated_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "core_medicine_external_mappings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "int_master_sync_logs" (
    "id" TEXT NOT NULL,
    "connection_id" TEXT NOT NULL,
    "entity_type" VARCHAR(50) NOT NULL,
    "entity_id" TEXT,
    "operation" "MasterSyncOperation" NOT NULL,
    "direction" "MasterSyncDirection" NOT NULL,
    "correlation_id" VARCHAR(100) NOT NULL,
    "idempotency_key" VARCHAR(150),
    "status" "MasterSyncStatus" NOT NULL DEFAULT 'PENDING',
    "http_status_code" INTEGER,
    "external_response_code" VARCHAR(50),
    "error_code" VARCHAR(100),
    "error_message" TEXT,
    "attempt_number" INTEGER NOT NULL DEFAULT 1,
    "duration_ms" INTEGER,
    "started_at" TIMESTAMP(3) NOT NULL,
    "completed_at" TIMESTAMP(3),
    "next_retry_at" TIMESTAMP(3),
    "triggered_by_id" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "int_master_sync_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "core_professions_code_key" ON "core_professions"("code");

-- CreateIndex
CREATE INDEX "core_professions_category_is_active_idx" ON "core_professions"("category", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "core_positions_code_key" ON "core_positions"("code");

-- CreateIndex
CREATE UNIQUE INDEX "core_specialties_code_key" ON "core_specialties"("code");

-- CreateIndex
CREATE INDEX "core_specialties_profession_id_is_active_idx" ON "core_specialties"("profession_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "core_doctors_staff_profile_id_key" ON "core_doctors"("staff_profile_id");

-- CreateIndex
CREATE UNIQUE INDEX "core_doctors_code_key" ON "core_doctors"("code");

-- CreateIndex
CREATE INDEX "core_doctors_specialty_id_idx" ON "core_doctors"("specialty_id");

-- CreateIndex
CREATE INDEX "core_doctors_bpjs_doctor_code_idx" ON "core_doctors"("bpjs_doctor_code");

-- CreateIndex
CREATE INDEX "core_doctors_pcare_doctor_code_idx" ON "core_doctors"("pcare_doctor_code");

-- CreateIndex
CREATE INDEX "core_doctors_practice_status_is_active_idx" ON "core_doctors"("practice_status", "is_active");

-- CreateIndex
CREATE INDEX "core_professional_licenses_staff_profile_id_document_type_idx" ON "core_professional_licenses"("staff_profile_id", "document_type");

-- CreateIndex
CREATE INDEX "core_professional_licenses_document_number_idx" ON "core_professional_licenses"("document_number");

-- CreateIndex
CREATE INDEX "core_professional_licenses_valid_until_is_active_idx" ON "core_professional_licenses"("valid_until", "is_active");

-- CreateIndex
CREATE INDEX "core_professional_licenses_verification_status_idx" ON "core_professional_licenses"("verification_status");

-- CreateIndex
CREATE INDEX "core_professional_licenses_verified_by_id_idx" ON "core_professional_licenses"("verified_by_id");

-- CreateIndex
CREATE INDEX "core_professional_licenses_previous_license_id_idx" ON "core_professional_licenses"("previous_license_id");

-- CreateIndex
CREATE UNIQUE INDEX "core_permissions_code_key" ON "core_permissions"("code");

-- CreateIndex
CREATE UNIQUE INDEX "core_permissions_module_resource_action_key" ON "core_permissions"("module", "resource", "action");

-- CreateIndex
CREATE INDEX "core_role_permissions_permission_id_idx" ON "core_role_permissions"("permission_id");

-- CreateIndex
CREATE UNIQUE INDEX "core_role_permissions_role_id_permission_id_key" ON "core_role_permissions"("role_id", "permission_id");

-- CreateIndex
CREATE INDEX "core_user_roles_user_id_role_id_starts_at_ends_at_idx" ON "core_user_roles"("user_id", "role_id", "starts_at", "ends_at");

-- CreateIndex
CREATE INDEX "core_user_roles_role_id_idx" ON "core_user_roles"("role_id");

-- CreateIndex
CREATE INDEX "core_user_roles_assigned_by_id_idx" ON "core_user_roles"("assigned_by_id");

-- CreateIndex
CREATE INDEX "core_user_permissions_user_id_permission_id_unit_id_starts__idx" ON "core_user_permissions"("user_id", "permission_id", "unit_id", "starts_at", "ends_at");

-- CreateIndex
CREATE INDEX "core_user_permissions_permission_id_idx" ON "core_user_permissions"("permission_id");

-- CreateIndex
CREATE INDEX "core_user_permissions_unit_id_idx" ON "core_user_permissions"("unit_id");

-- CreateIndex
CREATE INDEX "core_user_permissions_assigned_by_id_idx" ON "core_user_permissions"("assigned_by_id");

-- CreateIndex
CREATE INDEX "core_staff_unit_assignments_staff_profile_id_is_active_idx" ON "core_staff_unit_assignments"("staff_profile_id", "is_active");

-- CreateIndex
CREATE INDEX "core_staff_unit_assignments_unit_id_is_active_idx" ON "core_staff_unit_assignments"("unit_id", "is_active");

-- CreateIndex
CREATE INDEX "core_staff_unit_assignments_position_id_idx" ON "core_staff_unit_assignments"("position_id");

-- CreateIndex
CREATE INDEX "core_staff_unit_assignments_staff_profile_id_start_date_end_idx" ON "core_staff_unit_assignments"("staff_profile_id", "start_date", "end_date");

-- CreateIndex
CREATE INDEX "core_staff_unit_assignments_staff_profile_id_is_primary_uni_idx" ON "core_staff_unit_assignments"("staff_profile_id", "is_primary_unit", "start_date", "end_date");

-- CreateIndex
CREATE INDEX "core_staff_unit_assignments_assigned_by_id_idx" ON "core_staff_unit_assignments"("assigned_by_id");

-- CreateIndex
CREATE INDEX "core_staff_unit_assignments_created_by_id_idx" ON "core_staff_unit_assignments"("created_by_id");

-- CreateIndex
CREATE INDEX "core_staff_unit_assignments_updated_by_id_idx" ON "core_staff_unit_assignments"("updated_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "core_organizations_code_key" ON "core_organizations"("code");

-- CreateIndex
CREATE UNIQUE INDEX "core_organizations_ihs_organization_id_key" ON "core_organizations"("ihs_organization_id");

-- CreateIndex
CREATE INDEX "core_organizations_parent_id_idx" ON "core_organizations"("parent_id");

-- CreateIndex
CREATE INDEX "core_organizations_organization_type_is_active_idx" ON "core_organizations"("organization_type", "is_active");

-- CreateIndex
CREATE INDEX "core_organizations_facility_type_idx" ON "core_organizations"("facility_type");

-- CreateIndex
CREATE INDEX "core_organizations_kemenkes_facility_code_idx" ON "core_organizations"("kemenkes_facility_code");

-- CreateIndex
CREATE INDEX "core_organizations_bpjs_facility_code_idx" ON "core_organizations"("bpjs_facility_code");

-- CreateIndex
CREATE INDEX "core_organizations_created_by_id_idx" ON "core_organizations"("created_by_id");

-- CreateIndex
CREATE INDEX "core_organizations_updated_by_id_idx" ON "core_organizations"("updated_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "core_locations_ihs_location_id_key" ON "core_locations"("ihs_location_id");

-- CreateIndex
CREATE INDEX "core_locations_organization_id_is_active_idx" ON "core_locations"("organization_id", "is_active");

-- CreateIndex
CREATE INDEX "core_locations_parent_id_idx" ON "core_locations"("parent_id");

-- CreateIndex
CREATE INDEX "core_locations_location_type_operational_status_idx" ON "core_locations"("location_type", "operational_status");

-- CreateIndex
CREATE INDEX "core_locations_ihs_sync_status_idx" ON "core_locations"("ihs_sync_status");

-- CreateIndex
CREATE INDEX "core_locations_created_by_id_idx" ON "core_locations"("created_by_id");

-- CreateIndex
CREATE INDEX "core_locations_updated_by_id_idx" ON "core_locations"("updated_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "core_locations_organization_id_code_key" ON "core_locations"("organization_id", "code");

-- CreateIndex
CREATE INDEX "core_unit_locations_unit_id_is_active_idx" ON "core_unit_locations"("unit_id", "is_active");

-- CreateIndex
CREATE INDEX "core_unit_locations_location_id_is_active_idx" ON "core_unit_locations"("location_id", "is_active");

-- CreateIndex
CREATE INDEX "core_unit_locations_unit_id_location_id_start_date_end_date_idx" ON "core_unit_locations"("unit_id", "location_id", "start_date", "end_date");

-- CreateIndex
CREATE INDEX "core_unit_locations_unit_id_is_primary_location_start_date__idx" ON "core_unit_locations"("unit_id", "is_primary_location", "start_date", "end_date");

-- CreateIndex
CREATE INDEX "core_unit_locations_created_by_id_idx" ON "core_unit_locations"("created_by_id");

-- CreateIndex
CREATE INDEX "core_unit_locations_updated_by_id_idx" ON "core_unit_locations"("updated_by_id");

-- CreateIndex
CREATE INDEX "core_doctor_units_doctor_id_is_active_idx" ON "core_doctor_units"("doctor_id", "is_active");

-- CreateIndex
CREATE INDEX "core_doctor_units_unit_id_is_active_idx" ON "core_doctor_units"("unit_id", "is_active");

-- CreateIndex
CREATE INDEX "core_doctor_units_doctor_id_unit_id_start_date_end_date_idx" ON "core_doctor_units"("doctor_id", "unit_id", "start_date", "end_date");

-- CreateIndex
CREATE INDEX "core_doctor_units_practice_license_id_idx" ON "core_doctor_units"("practice_license_id");

-- CreateIndex
CREATE INDEX "core_doctor_units_created_by_id_idx" ON "core_doctor_units"("created_by_id");

-- CreateIndex
CREATE INDEX "core_doctor_units_updated_by_id_idx" ON "core_doctor_units"("updated_by_id");

-- CreateIndex
CREATE INDEX "core_doctor_schedules_doctor_unit_id_day_of_week_is_active_idx" ON "core_doctor_schedules"("doctor_unit_id", "day_of_week", "is_active");

-- CreateIndex
CREATE INDEX "core_doctor_schedules_location_id_day_of_week_idx" ON "core_doctor_schedules"("location_id", "day_of_week");

-- CreateIndex
CREATE INDEX "core_doctor_schedules_effective_from_effective_until_idx" ON "core_doctor_schedules"("effective_from", "effective_until");

-- CreateIndex
CREATE INDEX "core_doctor_schedules_bpjs_sync_status_idx" ON "core_doctor_schedules"("bpjs_sync_status");

-- CreateIndex
CREATE INDEX "core_doctor_schedules_bpjs_schedule_code_idx" ON "core_doctor_schedules"("bpjs_schedule_code");

-- CreateIndex
CREATE INDEX "core_doctor_schedules_created_by_id_idx" ON "core_doctor_schedules"("created_by_id");

-- CreateIndex
CREATE INDEX "core_doctor_schedules_updated_by_id_idx" ON "core_doctor_schedules"("updated_by_id");

-- CreateIndex
CREATE INDEX "core_doctor_schedule_assistants_schedule_id_is_active_idx" ON "core_doctor_schedule_assistants"("schedule_id", "is_active");

-- CreateIndex
CREATE INDEX "core_doctor_schedule_assistants_staff_profile_id_effective__idx" ON "core_doctor_schedule_assistants"("staff_profile_id", "effective_from", "effective_until");

-- CreateIndex
CREATE INDEX "core_doctor_schedule_assistants_created_by_id_idx" ON "core_doctor_schedule_assistants"("created_by_id");

-- CreateIndex
CREATE INDEX "core_doctor_schedule_assistants_updated_by_id_idx" ON "core_doctor_schedule_assistants"("updated_by_id");

-- CreateIndex
CREATE INDEX "core_doctor_schedule_exceptions_doctor_id_exception_date_ap_idx" ON "core_doctor_schedule_exceptions"("doctor_id", "exception_date", "approval_status");

-- CreateIndex
CREATE INDEX "core_doctor_schedule_exceptions_schedule_id_exception_date_idx" ON "core_doctor_schedule_exceptions"("schedule_id", "exception_date");

-- CreateIndex
CREATE INDEX "core_doctor_schedule_exceptions_replacement_doctor_unit_id_idx" ON "core_doctor_schedule_exceptions"("replacement_doctor_unit_id");

-- CreateIndex
CREATE INDEX "core_doctor_schedule_exceptions_replacement_location_id_idx" ON "core_doctor_schedule_exceptions"("replacement_location_id");

-- CreateIndex
CREATE INDEX "core_doctor_schedule_exceptions_approved_by_id_idx" ON "core_doctor_schedule_exceptions"("approved_by_id");

-- CreateIndex
CREATE INDEX "core_doctor_schedule_exceptions_created_by_id_idx" ON "core_doctor_schedule_exceptions"("created_by_id");

-- CreateIndex
CREATE INDEX "core_doctor_schedule_exceptions_updated_by_id_idx" ON "core_doctor_schedule_exceptions"("updated_by_id");

-- CreateIndex
CREATE INDEX "reg_clinic_session_assistants_staff_profile_id_is_active_idx" ON "reg_clinic_session_assistants"("staff_profile_id", "is_active");

-- CreateIndex
CREATE INDEX "reg_clinic_session_assistants_created_by_id_idx" ON "reg_clinic_session_assistants"("created_by_id");

-- CreateIndex
CREATE INDEX "reg_clinic_session_assistants_updated_by_id_idx" ON "reg_clinic_session_assistants"("updated_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "reg_clinic_session_assistants_session_id_staff_profile_id_key" ON "reg_clinic_session_assistants"("session_id", "staff_profile_id");

-- CreateIndex
CREATE UNIQUE INDEX "core_service_categories_code_key" ON "core_service_categories"("code");

-- CreateIndex
CREATE INDEX "core_service_categories_parent_id_idx" ON "core_service_categories"("parent_id");

-- CreateIndex
CREATE INDEX "core_service_categories_created_by_id_idx" ON "core_service_categories"("created_by_id");

-- CreateIndex
CREATE INDEX "core_service_categories_updated_by_id_idx" ON "core_service_categories"("updated_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "core_services_code_key" ON "core_services"("code");

-- CreateIndex
CREATE INDEX "core_services_category_id_is_active_idx" ON "core_services"("category_id", "is_active");

-- CreateIndex
CREATE INDEX "core_services_created_by_id_idx" ON "core_services"("created_by_id");

-- CreateIndex
CREATE INDEX "core_services_updated_by_id_idx" ON "core_services"("updated_by_id");

-- CreateIndex
CREATE INDEX "core_service_units_unit_id_is_active_idx" ON "core_service_units"("unit_id", "is_active");

-- CreateIndex
CREATE INDEX "core_service_units_created_by_id_idx" ON "core_service_units"("created_by_id");

-- CreateIndex
CREATE INDEX "core_service_units_updated_by_id_idx" ON "core_service_units"("updated_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "core_service_units_service_id_unit_id_key" ON "core_service_units"("service_id", "unit_id");

-- CreateIndex
CREATE UNIQUE INDEX "core_payers_code_key" ON "core_payers"("code");

-- CreateIndex
CREATE INDEX "core_payers_payer_type_is_active_idx" ON "core_payers"("payer_type", "is_active");

-- CreateIndex
CREATE INDEX "core_payers_created_by_id_idx" ON "core_payers"("created_by_id");

-- CreateIndex
CREATE INDEX "core_payers_updated_by_id_idx" ON "core_payers"("updated_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "core_service_classes_code_key" ON "core_service_classes"("code");

-- CreateIndex
CREATE INDEX "core_service_classes_created_by_id_idx" ON "core_service_classes"("created_by_id");

-- CreateIndex
CREATE INDEX "core_service_classes_updated_by_id_idx" ON "core_service_classes"("updated_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "core_service_tariffs_tariff_code_key" ON "core_service_tariffs"("tariff_code");

-- CreateIndex
CREATE INDEX "core_service_tariffs_organization_id_service_id_payer_id_ef_idx" ON "core_service_tariffs"("organization_id", "service_id", "payer_id", "effective_from");

-- CreateIndex
CREATE INDEX "core_service_tariffs_unit_id_doctor_id_service_class_id_idx" ON "core_service_tariffs"("unit_id", "doctor_id", "service_class_id");

-- CreateIndex
CREATE INDEX "core_service_tariffs_previous_tariff_id_idx" ON "core_service_tariffs"("previous_tariff_id");

-- CreateIndex
CREATE INDEX "core_service_tariffs_approval_status_is_active_idx" ON "core_service_tariffs"("approval_status", "is_active");

-- CreateIndex
CREATE INDEX "core_service_tariffs_created_by_id_idx" ON "core_service_tariffs"("created_by_id");

-- CreateIndex
CREATE INDEX "core_service_tariffs_updated_by_id_idx" ON "core_service_tariffs"("updated_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "core_tariff_components_code_key" ON "core_tariff_components"("code");

-- CreateIndex
CREATE INDEX "core_tariff_components_created_by_id_idx" ON "core_tariff_components"("created_by_id");

-- CreateIndex
CREATE INDEX "core_tariff_components_updated_by_id_idx" ON "core_tariff_components"("updated_by_id");

-- CreateIndex
CREATE INDEX "core_service_tariff_components_component_id_idx" ON "core_service_tariff_components"("component_id");

-- CreateIndex
CREATE INDEX "core_service_tariff_components_created_by_id_idx" ON "core_service_tariff_components"("created_by_id");

-- CreateIndex
CREATE INDEX "core_service_tariff_components_updated_by_id_idx" ON "core_service_tariff_components"("updated_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "core_service_tariff_components_tariff_id_component_id_key" ON "core_service_tariff_components"("tariff_id", "component_id");

-- CreateIndex
CREATE INDEX "core_service_external_mappings_service_id_target_system_is__idx" ON "core_service_external_mappings"("service_id", "target_system", "is_active");

-- CreateIndex
CREATE INDEX "core_service_external_mappings_target_system_code_system_ex_idx" ON "core_service_external_mappings"("target_system", "code_system", "external_code");

-- CreateIndex
CREATE INDEX "core_service_external_mappings_created_by_id_idx" ON "core_service_external_mappings"("created_by_id");

-- CreateIndex
CREATE INDEX "core_service_external_mappings_updated_by_id_idx" ON "core_service_external_mappings"("updated_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "core_integration_systems_code_key" ON "core_integration_systems"("code");

-- CreateIndex
CREATE INDEX "core_integration_systems_created_by_id_idx" ON "core_integration_systems"("created_by_id");

-- CreateIndex
CREATE INDEX "core_integration_systems_updated_by_id_idx" ON "core_integration_systems"("updated_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "core_integration_connections_connection_code_key" ON "core_integration_connections"("connection_code");

-- CreateIndex
CREATE INDEX "core_integration_connections_organization_id_integration_sy_idx" ON "core_integration_connections"("organization_id", "integration_system_id", "environment");

-- CreateIndex
CREATE INDEX "core_integration_connections_created_by_id_idx" ON "core_integration_connections"("created_by_id");

-- CreateIndex
CREATE INDEX "core_integration_connections_updated_by_id_idx" ON "core_integration_connections"("updated_by_id");

-- CreateIndex
CREATE INDEX "core_organization_external_mappings_organization_id_connect_idx" ON "core_organization_external_mappings"("organization_id", "connection_id", "mapping_type", "is_active");

-- CreateIndex
CREATE INDEX "core_organization_external_mappings_connection_id_mapping_t_idx" ON "core_organization_external_mappings"("connection_id", "mapping_type", "external_code");

-- CreateIndex
CREATE INDEX "core_organization_external_mappings_verified_by_id_idx" ON "core_organization_external_mappings"("verified_by_id");

-- CreateIndex
CREATE INDEX "core_organization_external_mappings_created_by_id_idx" ON "core_organization_external_mappings"("created_by_id");

-- CreateIndex
CREATE INDEX "core_organization_external_mappings_updated_by_id_idx" ON "core_organization_external_mappings"("updated_by_id");

-- CreateIndex
CREATE INDEX "core_profession_external_mappings_profession_id_connection__idx" ON "core_profession_external_mappings"("profession_id", "connection_id", "mapping_type", "is_active");

-- CreateIndex
CREATE INDEX "core_profession_external_mappings_connection_id_mapping_typ_idx" ON "core_profession_external_mappings"("connection_id", "mapping_type", "external_code");

-- CreateIndex
CREATE INDEX "core_profession_external_mappings_verified_by_id_idx" ON "core_profession_external_mappings"("verified_by_id");

-- CreateIndex
CREATE INDEX "core_profession_external_mappings_created_by_id_idx" ON "core_profession_external_mappings"("created_by_id");

-- CreateIndex
CREATE INDEX "core_profession_external_mappings_updated_by_id_idx" ON "core_profession_external_mappings"("updated_by_id");

-- CreateIndex
CREATE INDEX "core_specialty_external_mappings_specialty_id_connection_id_idx" ON "core_specialty_external_mappings"("specialty_id", "connection_id", "mapping_type", "is_active");

-- CreateIndex
CREATE INDEX "core_specialty_external_mappings_connection_id_mapping_type_idx" ON "core_specialty_external_mappings"("connection_id", "mapping_type", "external_code");

-- CreateIndex
CREATE INDEX "core_specialty_external_mappings_verified_by_id_idx" ON "core_specialty_external_mappings"("verified_by_id");

-- CreateIndex
CREATE INDEX "core_specialty_external_mappings_created_by_id_idx" ON "core_specialty_external_mappings"("created_by_id");

-- CreateIndex
CREATE INDEX "core_specialty_external_mappings_updated_by_id_idx" ON "core_specialty_external_mappings"("updated_by_id");

-- CreateIndex
CREATE INDEX "core_staff_external_mappings_staff_profile_id_connection_id_idx" ON "core_staff_external_mappings"("staff_profile_id", "connection_id", "mapping_type", "is_active");

-- CreateIndex
CREATE INDEX "core_staff_external_mappings_connection_id_mapping_type_ext_idx" ON "core_staff_external_mappings"("connection_id", "mapping_type", "external_code");

-- CreateIndex
CREATE INDEX "core_staff_external_mappings_verified_by_id_idx" ON "core_staff_external_mappings"("verified_by_id");

-- CreateIndex
CREATE INDEX "core_staff_external_mappings_created_by_id_idx" ON "core_staff_external_mappings"("created_by_id");

-- CreateIndex
CREATE INDEX "core_staff_external_mappings_updated_by_id_idx" ON "core_staff_external_mappings"("updated_by_id");

-- CreateIndex
CREATE INDEX "core_doctor_external_mappings_doctor_id_connection_id_mappi_idx" ON "core_doctor_external_mappings"("doctor_id", "connection_id", "mapping_type", "is_active");

-- CreateIndex
CREATE INDEX "core_doctor_external_mappings_connection_id_mapping_type_ex_idx" ON "core_doctor_external_mappings"("connection_id", "mapping_type", "external_code");

-- CreateIndex
CREATE INDEX "core_doctor_external_mappings_verified_by_id_idx" ON "core_doctor_external_mappings"("verified_by_id");

-- CreateIndex
CREATE INDEX "core_doctor_external_mappings_created_by_id_idx" ON "core_doctor_external_mappings"("created_by_id");

-- CreateIndex
CREATE INDEX "core_doctor_external_mappings_updated_by_id_idx" ON "core_doctor_external_mappings"("updated_by_id");

-- CreateIndex
CREATE INDEX "core_unit_external_mappings_unit_id_connection_id_mapping_t_idx" ON "core_unit_external_mappings"("unit_id", "connection_id", "mapping_type", "is_active");

-- CreateIndex
CREATE INDEX "core_unit_external_mappings_connection_id_mapping_type_exte_idx" ON "core_unit_external_mappings"("connection_id", "mapping_type", "external_code");

-- CreateIndex
CREATE INDEX "core_unit_external_mappings_verified_by_id_idx" ON "core_unit_external_mappings"("verified_by_id");

-- CreateIndex
CREATE INDEX "core_unit_external_mappings_created_by_id_idx" ON "core_unit_external_mappings"("created_by_id");

-- CreateIndex
CREATE INDEX "core_unit_external_mappings_updated_by_id_idx" ON "core_unit_external_mappings"("updated_by_id");

-- CreateIndex
CREATE INDEX "core_location_external_mappings_location_id_connection_id_m_idx" ON "core_location_external_mappings"("location_id", "connection_id", "mapping_type", "is_active");

-- CreateIndex
CREATE INDEX "core_location_external_mappings_connection_id_mapping_type__idx" ON "core_location_external_mappings"("connection_id", "mapping_type", "external_code");

-- CreateIndex
CREATE INDEX "core_location_external_mappings_verified_by_id_idx" ON "core_location_external_mappings"("verified_by_id");

-- CreateIndex
CREATE INDEX "core_location_external_mappings_created_by_id_idx" ON "core_location_external_mappings"("created_by_id");

-- CreateIndex
CREATE INDEX "core_location_external_mappings_updated_by_id_idx" ON "core_location_external_mappings"("updated_by_id");

-- CreateIndex
CREATE INDEX "core_payer_external_mappings_payer_id_connection_id_mapping_idx" ON "core_payer_external_mappings"("payer_id", "connection_id", "mapping_type", "is_active");

-- CreateIndex
CREATE INDEX "core_payer_external_mappings_connection_id_mapping_type_ext_idx" ON "core_payer_external_mappings"("connection_id", "mapping_type", "external_code");

-- CreateIndex
CREATE INDEX "core_payer_external_mappings_verified_by_id_idx" ON "core_payer_external_mappings"("verified_by_id");

-- CreateIndex
CREATE INDEX "core_payer_external_mappings_created_by_id_idx" ON "core_payer_external_mappings"("created_by_id");

-- CreateIndex
CREATE INDEX "core_payer_external_mappings_updated_by_id_idx" ON "core_payer_external_mappings"("updated_by_id");

-- CreateIndex
CREATE INDEX "core_schedule_external_mappings_schedule_id_connection_id_m_idx" ON "core_schedule_external_mappings"("schedule_id", "connection_id", "mapping_type", "is_active");

-- CreateIndex
CREATE INDEX "core_schedule_external_mappings_connection_id_mapping_type__idx" ON "core_schedule_external_mappings"("connection_id", "mapping_type", "external_code");

-- CreateIndex
CREATE INDEX "core_schedule_external_mappings_verified_by_id_idx" ON "core_schedule_external_mappings"("verified_by_id");

-- CreateIndex
CREATE INDEX "core_schedule_external_mappings_created_by_id_idx" ON "core_schedule_external_mappings"("created_by_id");

-- CreateIndex
CREATE INDEX "core_schedule_external_mappings_updated_by_id_idx" ON "core_schedule_external_mappings"("updated_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "core_terminology_systems_code_key" ON "core_terminology_systems"("code");

-- CreateIndex
CREATE INDEX "core_terminology_systems_created_by_id_idx" ON "core_terminology_systems"("created_by_id");

-- CreateIndex
CREATE INDEX "core_terminology_systems_updated_by_id_idx" ON "core_terminology_systems"("updated_by_id");

-- CreateIndex
CREATE INDEX "core_terminology_codes_parent_id_idx" ON "core_terminology_codes"("parent_id");

-- CreateIndex
CREATE INDEX "core_terminology_codes_created_by_id_idx" ON "core_terminology_codes"("created_by_id");

-- CreateIndex
CREATE INDEX "core_terminology_codes_updated_by_id_idx" ON "core_terminology_codes"("updated_by_id");

-- CreateIndex
CREATE UNIQUE INDEX "core_terminology_codes_terminology_system_id_code_version_key" ON "core_terminology_codes"("terminology_system_id", "code", "version");

-- CreateIndex
CREATE INDEX "core_medicine_external_mappings_medicine_id_connection_id_m_idx" ON "core_medicine_external_mappings"("medicine_id", "connection_id", "mapping_type", "is_active");

-- CreateIndex
CREATE INDEX "core_medicine_external_mappings_connection_id_mapping_type__idx" ON "core_medicine_external_mappings"("connection_id", "mapping_type", "external_code");

-- CreateIndex
CREATE INDEX "core_medicine_external_mappings_verified_by_id_idx" ON "core_medicine_external_mappings"("verified_by_id");

-- CreateIndex
CREATE INDEX "core_medicine_external_mappings_created_by_id_idx" ON "core_medicine_external_mappings"("created_by_id");

-- CreateIndex
CREATE INDEX "core_medicine_external_mappings_updated_by_id_idx" ON "core_medicine_external_mappings"("updated_by_id");

-- CreateIndex
CREATE INDEX "int_master_sync_logs_connection_id_created_at_idx" ON "int_master_sync_logs"("connection_id", "created_at");

-- CreateIndex
CREATE INDEX "int_master_sync_logs_correlation_id_idx" ON "int_master_sync_logs"("correlation_id");

-- CreateIndex
CREATE INDEX "int_master_sync_logs_entity_type_entity_id_idx" ON "int_master_sync_logs"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "core_clinic_units_unit_type_is_active_idx" ON "core_clinic_units"("unit_type", "is_active");

-- CreateIndex
CREATE INDEX "core_clinic_units_parent_unit_id_idx" ON "core_clinic_units"("parent_unit_id");

-- CreateIndex
CREATE INDEX "core_clinic_units_bpjs_code_idx" ON "core_clinic_units"("bpjs_code");

-- CreateIndex
CREATE INDEX "core_clinic_units_pcare_code_idx" ON "core_clinic_units"("pcare_code");

-- CreateIndex
CREATE INDEX "core_clinic_units_location_ihs_id_idx" ON "core_clinic_units"("location_ihs_id");

-- CreateIndex
CREATE INDEX "core_clinic_units_organization_id_is_active_idx" ON "core_clinic_units"("organization_id", "is_active");

-- CreateIndex
CREATE UNIQUE INDEX "core_staff_profiles_employee_number_key" ON "core_staff_profiles"("employee_number");

-- CreateIndex
CREATE INDEX "core_staff_profiles_profession_id_idx" ON "core_staff_profiles"("profession_id");

-- CreateIndex
CREATE INDEX "core_staff_profiles_position_id_idx" ON "core_staff_profiles"("position_id");

-- CreateIndex
CREATE INDEX "reg_clinic_sessions_schedule_id_session_date_idx" ON "reg_clinic_sessions"("schedule_id", "session_date");

-- CreateIndex
CREATE INDEX "reg_clinic_sessions_exception_id_idx" ON "reg_clinic_sessions"("exception_id");

-- CreateIndex
CREATE INDEX "reg_clinic_sessions_doctor_unit_id_session_date_idx" ON "reg_clinic_sessions"("doctor_unit_id", "session_date");

-- CreateIndex
CREATE INDEX "reg_clinic_sessions_doctor_id_session_date_idx" ON "reg_clinic_sessions"("doctor_id", "session_date");

-- CreateIndex
CREATE INDEX "reg_clinic_sessions_location_id_session_date_idx" ON "reg_clinic_sessions"("location_id", "session_date");

-- AddForeignKey
ALTER TABLE "core_clinic_units" ADD CONSTRAINT "core_clinic_units_parent_unit_id_fkey" FOREIGN KEY ("parent_unit_id") REFERENCES "core_clinic_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_clinic_units" ADD CONSTRAINT "core_clinic_units_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core_organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_specialties" ADD CONSTRAINT "core_specialties_profession_id_fkey" FOREIGN KEY ("profession_id") REFERENCES "core_professions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_doctors" ADD CONSTRAINT "core_doctors_staff_profile_id_fkey" FOREIGN KEY ("staff_profile_id") REFERENCES "core_staff_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_doctors" ADD CONSTRAINT "core_doctors_specialty_id_fkey" FOREIGN KEY ("specialty_id") REFERENCES "core_specialties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_professional_licenses" ADD CONSTRAINT "core_professional_licenses_staff_profile_id_fkey" FOREIGN KEY ("staff_profile_id") REFERENCES "core_staff_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_professional_licenses" ADD CONSTRAINT "core_professional_licenses_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_professional_licenses" ADD CONSTRAINT "core_professional_licenses_previous_license_id_fkey" FOREIGN KEY ("previous_license_id") REFERENCES "core_professional_licenses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_staff_profiles" ADD CONSTRAINT "core_staff_profiles_profession_id_fkey" FOREIGN KEY ("profession_id") REFERENCES "core_professions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_staff_profiles" ADD CONSTRAINT "core_staff_profiles_position_id_fkey" FOREIGN KEY ("position_id") REFERENCES "core_positions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reg_clinic_sessions" ADD CONSTRAINT "reg_clinic_sessions_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "core_doctor_schedules"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reg_clinic_sessions" ADD CONSTRAINT "reg_clinic_sessions_exception_id_fkey" FOREIGN KEY ("exception_id") REFERENCES "core_doctor_schedule_exceptions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reg_clinic_sessions" ADD CONSTRAINT "reg_clinic_sessions_doctor_unit_id_fkey" FOREIGN KEY ("doctor_unit_id") REFERENCES "core_doctor_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reg_clinic_sessions" ADD CONSTRAINT "reg_clinic_sessions_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "core_doctors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reg_clinic_sessions" ADD CONSTRAINT "reg_clinic_sessions_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "core_locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reg_clinic_sessions" ADD CONSTRAINT "reg_clinic_sessions_opened_by_id_fkey" FOREIGN KEY ("opened_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reg_clinic_sessions" ADD CONSTRAINT "reg_clinic_sessions_closed_by_id_fkey" FOREIGN KEY ("closed_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bpjs_sep_records" ADD CONSTRAINT "bpjs_sep_records_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "core_integration_connections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bpjs_queue_tasks" ADD CONSTRAINT "bpjs_queue_tasks_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "core_integration_connections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "int_outbox_events" ADD CONSTRAINT "int_outbox_events_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "core_integration_connections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "int_ss_mappings" ADD CONSTRAINT "int_ss_mappings_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "core_integration_connections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bpjs_bridge_logs" ADD CONSTRAINT "bpjs_bridge_logs_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "core_integration_connections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_role_permissions" ADD CONSTRAINT "core_role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "core_roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_role_permissions" ADD CONSTRAINT "core_role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "core_permissions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_user_roles" ADD CONSTRAINT "core_user_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_user_roles" ADD CONSTRAINT "core_user_roles_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "core_roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_user_roles" ADD CONSTRAINT "core_user_roles_assigned_by_id_fkey" FOREIGN KEY ("assigned_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_user_permissions" ADD CONSTRAINT "core_user_permissions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_user_permissions" ADD CONSTRAINT "core_user_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "core_permissions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_user_permissions" ADD CONSTRAINT "core_user_permissions_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "core_clinic_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_user_permissions" ADD CONSTRAINT "core_user_permissions_assigned_by_id_fkey" FOREIGN KEY ("assigned_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_staff_unit_assignments" ADD CONSTRAINT "core_staff_unit_assignments_staff_profile_id_fkey" FOREIGN KEY ("staff_profile_id") REFERENCES "core_staff_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_staff_unit_assignments" ADD CONSTRAINT "core_staff_unit_assignments_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "core_clinic_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_staff_unit_assignments" ADD CONSTRAINT "core_staff_unit_assignments_position_id_fkey" FOREIGN KEY ("position_id") REFERENCES "core_positions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_staff_unit_assignments" ADD CONSTRAINT "core_staff_unit_assignments_assigned_by_id_fkey" FOREIGN KEY ("assigned_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_staff_unit_assignments" ADD CONSTRAINT "core_staff_unit_assignments_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_staff_unit_assignments" ADD CONSTRAINT "core_staff_unit_assignments_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_organizations" ADD CONSTRAINT "core_organizations_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "core_organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_organizations" ADD CONSTRAINT "core_organizations_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_organizations" ADD CONSTRAINT "core_organizations_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_locations" ADD CONSTRAINT "core_locations_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core_organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_locations" ADD CONSTRAINT "core_locations_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "core_locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_locations" ADD CONSTRAINT "core_locations_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_locations" ADD CONSTRAINT "core_locations_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_unit_locations" ADD CONSTRAINT "core_unit_locations_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "core_clinic_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_unit_locations" ADD CONSTRAINT "core_unit_locations_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "core_locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_unit_locations" ADD CONSTRAINT "core_unit_locations_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_unit_locations" ADD CONSTRAINT "core_unit_locations_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_doctor_units" ADD CONSTRAINT "core_doctor_units_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "core_doctors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_doctor_units" ADD CONSTRAINT "core_doctor_units_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "core_clinic_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_doctor_units" ADD CONSTRAINT "core_doctor_units_practice_license_id_fkey" FOREIGN KEY ("practice_license_id") REFERENCES "core_professional_licenses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_doctor_units" ADD CONSTRAINT "core_doctor_units_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_doctor_units" ADD CONSTRAINT "core_doctor_units_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_doctor_schedules" ADD CONSTRAINT "core_doctor_schedules_doctor_unit_id_fkey" FOREIGN KEY ("doctor_unit_id") REFERENCES "core_doctor_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_doctor_schedules" ADD CONSTRAINT "core_doctor_schedules_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "core_locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_doctor_schedules" ADD CONSTRAINT "core_doctor_schedules_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_doctor_schedules" ADD CONSTRAINT "core_doctor_schedules_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_doctor_schedule_assistants" ADD CONSTRAINT "core_doctor_schedule_assistants_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "core_doctor_schedules"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_doctor_schedule_assistants" ADD CONSTRAINT "core_doctor_schedule_assistants_staff_profile_id_fkey" FOREIGN KEY ("staff_profile_id") REFERENCES "core_staff_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_doctor_schedule_assistants" ADD CONSTRAINT "core_doctor_schedule_assistants_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_doctor_schedule_assistants" ADD CONSTRAINT "core_doctor_schedule_assistants_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_doctor_schedule_exceptions" ADD CONSTRAINT "core_doctor_schedule_exceptions_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "core_doctors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_doctor_schedule_exceptions" ADD CONSTRAINT "core_doctor_schedule_exceptions_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "core_doctor_schedules"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_doctor_schedule_exceptions" ADD CONSTRAINT "core_doctor_schedule_exceptions_replacement_doctor_unit_id_fkey" FOREIGN KEY ("replacement_doctor_unit_id") REFERENCES "core_doctor_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_doctor_schedule_exceptions" ADD CONSTRAINT "core_doctor_schedule_exceptions_replacement_location_id_fkey" FOREIGN KEY ("replacement_location_id") REFERENCES "core_locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_doctor_schedule_exceptions" ADD CONSTRAINT "core_doctor_schedule_exceptions_approved_by_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_doctor_schedule_exceptions" ADD CONSTRAINT "core_doctor_schedule_exceptions_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_doctor_schedule_exceptions" ADD CONSTRAINT "core_doctor_schedule_exceptions_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reg_clinic_session_assistants" ADD CONSTRAINT "reg_clinic_session_assistants_session_id_fkey" FOREIGN KEY ("session_id") REFERENCES "reg_clinic_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reg_clinic_session_assistants" ADD CONSTRAINT "reg_clinic_session_assistants_staff_profile_id_fkey" FOREIGN KEY ("staff_profile_id") REFERENCES "core_staff_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reg_clinic_session_assistants" ADD CONSTRAINT "reg_clinic_session_assistants_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reg_clinic_session_assistants" ADD CONSTRAINT "reg_clinic_session_assistants_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_service_categories" ADD CONSTRAINT "core_service_categories_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "core_service_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_service_categories" ADD CONSTRAINT "core_service_categories_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_service_categories" ADD CONSTRAINT "core_service_categories_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_services" ADD CONSTRAINT "core_services_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "core_service_categories"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_services" ADD CONSTRAINT "core_services_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_services" ADD CONSTRAINT "core_services_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_service_units" ADD CONSTRAINT "core_service_units_service_id_fkey" FOREIGN KEY ("service_id") REFERENCES "core_services"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_service_units" ADD CONSTRAINT "core_service_units_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "core_clinic_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_service_units" ADD CONSTRAINT "core_service_units_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_service_units" ADD CONSTRAINT "core_service_units_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_payers" ADD CONSTRAINT "core_payers_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_payers" ADD CONSTRAINT "core_payers_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_service_classes" ADD CONSTRAINT "core_service_classes_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_service_classes" ADD CONSTRAINT "core_service_classes_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_service_tariffs" ADD CONSTRAINT "core_service_tariffs_service_id_fkey" FOREIGN KEY ("service_id") REFERENCES "core_services"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_service_tariffs" ADD CONSTRAINT "core_service_tariffs_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core_organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_service_tariffs" ADD CONSTRAINT "core_service_tariffs_payer_id_fkey" FOREIGN KEY ("payer_id") REFERENCES "core_payers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_service_tariffs" ADD CONSTRAINT "core_service_tariffs_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "core_clinic_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_service_tariffs" ADD CONSTRAINT "core_service_tariffs_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "core_doctors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_service_tariffs" ADD CONSTRAINT "core_service_tariffs_service_class_id_fkey" FOREIGN KEY ("service_class_id") REFERENCES "core_service_classes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_service_tariffs" ADD CONSTRAINT "core_service_tariffs_previous_tariff_id_fkey" FOREIGN KEY ("previous_tariff_id") REFERENCES "core_service_tariffs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_service_tariffs" ADD CONSTRAINT "core_service_tariffs_approved_by_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_service_tariffs" ADD CONSTRAINT "core_service_tariffs_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_service_tariffs" ADD CONSTRAINT "core_service_tariffs_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_tariff_components" ADD CONSTRAINT "core_tariff_components_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_tariff_components" ADD CONSTRAINT "core_tariff_components_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_service_tariff_components" ADD CONSTRAINT "core_service_tariff_components_tariff_id_fkey" FOREIGN KEY ("tariff_id") REFERENCES "core_service_tariffs"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_service_tariff_components" ADD CONSTRAINT "core_service_tariff_components_component_id_fkey" FOREIGN KEY ("component_id") REFERENCES "core_tariff_components"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_service_tariff_components" ADD CONSTRAINT "core_service_tariff_components_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_service_tariff_components" ADD CONSTRAINT "core_service_tariff_components_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_service_external_mappings" ADD CONSTRAINT "core_service_external_mappings_service_id_fkey" FOREIGN KEY ("service_id") REFERENCES "core_services"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_service_external_mappings" ADD CONSTRAINT "core_service_external_mappings_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_service_external_mappings" ADD CONSTRAINT "core_service_external_mappings_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_service_external_mappings" ADD CONSTRAINT "core_service_external_mappings_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_service_external_mappings" ADD CONSTRAINT "core_service_external_mappings_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "core_integration_connections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_service_external_mappings" ADD CONSTRAINT "core_service_external_mappings_terminology_code_id_fkey" FOREIGN KEY ("terminology_code_id") REFERENCES "core_terminology_codes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_integration_systems" ADD CONSTRAINT "core_integration_systems_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_integration_systems" ADD CONSTRAINT "core_integration_systems_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_integration_connections" ADD CONSTRAINT "core_integration_connections_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core_organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_integration_connections" ADD CONSTRAINT "core_integration_connections_integration_system_id_fkey" FOREIGN KEY ("integration_system_id") REFERENCES "core_integration_systems"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_integration_connections" ADD CONSTRAINT "core_integration_connections_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_integration_connections" ADD CONSTRAINT "core_integration_connections_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_organization_external_mappings" ADD CONSTRAINT "core_organization_external_mappings_organization_id_fkey" FOREIGN KEY ("organization_id") REFERENCES "core_organizations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_organization_external_mappings" ADD CONSTRAINT "core_organization_external_mappings_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "core_integration_connections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_organization_external_mappings" ADD CONSTRAINT "core_organization_external_mappings_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_organization_external_mappings" ADD CONSTRAINT "core_organization_external_mappings_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_organization_external_mappings" ADD CONSTRAINT "core_organization_external_mappings_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_profession_external_mappings" ADD CONSTRAINT "core_profession_external_mappings_profession_id_fkey" FOREIGN KEY ("profession_id") REFERENCES "core_professions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_profession_external_mappings" ADD CONSTRAINT "core_profession_external_mappings_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "core_integration_connections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_profession_external_mappings" ADD CONSTRAINT "core_profession_external_mappings_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_profession_external_mappings" ADD CONSTRAINT "core_profession_external_mappings_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_profession_external_mappings" ADD CONSTRAINT "core_profession_external_mappings_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_specialty_external_mappings" ADD CONSTRAINT "core_specialty_external_mappings_specialty_id_fkey" FOREIGN KEY ("specialty_id") REFERENCES "core_specialties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_specialty_external_mappings" ADD CONSTRAINT "core_specialty_external_mappings_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "core_integration_connections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_specialty_external_mappings" ADD CONSTRAINT "core_specialty_external_mappings_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_specialty_external_mappings" ADD CONSTRAINT "core_specialty_external_mappings_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_specialty_external_mappings" ADD CONSTRAINT "core_specialty_external_mappings_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_staff_external_mappings" ADD CONSTRAINT "core_staff_external_mappings_staff_profile_id_fkey" FOREIGN KEY ("staff_profile_id") REFERENCES "core_staff_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_staff_external_mappings" ADD CONSTRAINT "core_staff_external_mappings_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "core_integration_connections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_staff_external_mappings" ADD CONSTRAINT "core_staff_external_mappings_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_staff_external_mappings" ADD CONSTRAINT "core_staff_external_mappings_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_staff_external_mappings" ADD CONSTRAINT "core_staff_external_mappings_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_doctor_external_mappings" ADD CONSTRAINT "core_doctor_external_mappings_doctor_id_fkey" FOREIGN KEY ("doctor_id") REFERENCES "core_doctors"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_doctor_external_mappings" ADD CONSTRAINT "core_doctor_external_mappings_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "core_integration_connections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_doctor_external_mappings" ADD CONSTRAINT "core_doctor_external_mappings_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_doctor_external_mappings" ADD CONSTRAINT "core_doctor_external_mappings_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_doctor_external_mappings" ADD CONSTRAINT "core_doctor_external_mappings_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_unit_external_mappings" ADD CONSTRAINT "core_unit_external_mappings_unit_id_fkey" FOREIGN KEY ("unit_id") REFERENCES "core_clinic_units"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_unit_external_mappings" ADD CONSTRAINT "core_unit_external_mappings_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "core_integration_connections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_unit_external_mappings" ADD CONSTRAINT "core_unit_external_mappings_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_unit_external_mappings" ADD CONSTRAINT "core_unit_external_mappings_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_unit_external_mappings" ADD CONSTRAINT "core_unit_external_mappings_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_location_external_mappings" ADD CONSTRAINT "core_location_external_mappings_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "core_locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_location_external_mappings" ADD CONSTRAINT "core_location_external_mappings_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "core_integration_connections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_location_external_mappings" ADD CONSTRAINT "core_location_external_mappings_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_location_external_mappings" ADD CONSTRAINT "core_location_external_mappings_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_location_external_mappings" ADD CONSTRAINT "core_location_external_mappings_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_payer_external_mappings" ADD CONSTRAINT "core_payer_external_mappings_payer_id_fkey" FOREIGN KEY ("payer_id") REFERENCES "core_payers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_payer_external_mappings" ADD CONSTRAINT "core_payer_external_mappings_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "core_integration_connections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_payer_external_mappings" ADD CONSTRAINT "core_payer_external_mappings_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_payer_external_mappings" ADD CONSTRAINT "core_payer_external_mappings_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_payer_external_mappings" ADD CONSTRAINT "core_payer_external_mappings_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_schedule_external_mappings" ADD CONSTRAINT "core_schedule_external_mappings_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "core_doctor_schedules"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_schedule_external_mappings" ADD CONSTRAINT "core_schedule_external_mappings_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "core_integration_connections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_schedule_external_mappings" ADD CONSTRAINT "core_schedule_external_mappings_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_schedule_external_mappings" ADD CONSTRAINT "core_schedule_external_mappings_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_schedule_external_mappings" ADD CONSTRAINT "core_schedule_external_mappings_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_terminology_systems" ADD CONSTRAINT "core_terminology_systems_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_terminology_systems" ADD CONSTRAINT "core_terminology_systems_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_terminology_codes" ADD CONSTRAINT "core_terminology_codes_terminology_system_id_fkey" FOREIGN KEY ("terminology_system_id") REFERENCES "core_terminology_systems"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_terminology_codes" ADD CONSTRAINT "core_terminology_codes_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "core_terminology_codes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_terminology_codes" ADD CONSTRAINT "core_terminology_codes_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_terminology_codes" ADD CONSTRAINT "core_terminology_codes_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_medicine_external_mappings" ADD CONSTRAINT "core_medicine_external_mappings_medicine_id_fkey" FOREIGN KEY ("medicine_id") REFERENCES "pha_medicines"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_medicine_external_mappings" ADD CONSTRAINT "core_medicine_external_mappings_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "core_integration_connections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_medicine_external_mappings" ADD CONSTRAINT "core_medicine_external_mappings_verified_by_id_fkey" FOREIGN KEY ("verified_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_medicine_external_mappings" ADD CONSTRAINT "core_medicine_external_mappings_terminology_code_id_fkey" FOREIGN KEY ("terminology_code_id") REFERENCES "core_terminology_codes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_medicine_external_mappings" ADD CONSTRAINT "core_medicine_external_mappings_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core_medicine_external_mappings" ADD CONSTRAINT "core_medicine_external_mappings_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "int_master_sync_logs" ADD CONSTRAINT "int_master_sync_logs_connection_id_fkey" FOREIGN KEY ("connection_id") REFERENCES "core_integration_connections"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "int_master_sync_logs" ADD CONSTRAINT "int_master_sync_logs_triggered_by_id_fkey" FOREIGN KEY ("triggered_by_id") REFERENCES "core_users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
