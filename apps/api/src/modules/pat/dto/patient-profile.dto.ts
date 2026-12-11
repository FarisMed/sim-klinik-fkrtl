import { PatientMaritalStatus, PatientReligion, PatientEducationLevel, PatientCitizenship, PatientStatus, PatientRelationshipType } from '@prisma/client';
import { IsBoolean, IsDateString, IsEmail, IsEnum, IsInt, IsOptional, IsString, IsUUID, Matches, MaxLength, Min, MinLength, ValidateIf } from 'class-validator';

export class PatientProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  aliasName?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(16)
  @Matches(/^\d{16}$/)
  familyCardNumber?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(16)
  @Matches(/^\d{16}$/)
  motherNik?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  ihsPatientId?: string | null;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  isUnidentified?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  birthPlace?: string | null;

  @IsOptional()
  @IsDateString({ strict: true })
  birthDate?: string | null;

  @IsOptional()
  @IsEnum(PatientMaritalStatus)
  maritalStatus?: PatientMaritalStatus | null;

  @IsOptional()
  @IsEnum(PatientReligion)
  religion?: PatientReligion | null;

  @IsOptional()
  @IsEnum(PatientEducationLevel)
  educationLevel?: PatientEducationLevel | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  occupationId?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  ethnicity?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(35)
  languageCode?: string | null;

  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(PatientCitizenship)
  citizenship?: PatientCitizenship;

  @IsOptional()
  @IsString()
  @MaxLength(2)
  @Matches(/^[A-Z]{2}$/)
  countryCode?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(5)
  rt?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(5)
  rw?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2)
  @Matches(/^\d{2}$/)
  provinceCode?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(4)
  @Matches(/^\d{4}$/)
  regencyCode?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(6)
  @Matches(/^\d{6}$/)
  districtCode?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  @Matches(/^\d{10}$/)
  villageCode?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  postalCode?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  domicileAddress?: string | null;

  @ValidateIf((_object, value) => value !== undefined)
  @IsEnum(PatientStatus)
  patientStatus?: PatientStatus;

  @IsOptional()
  @IsDateString({ strict: true })
  deceasedAt?: string | null;
}

export class PatientCoverageInputDto {
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  payerId!: string;

  @IsString()
  @MinLength(1)
  @MaxLength(50)
  memberNumber!: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  policyNumber?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  coverageClass?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  primaryFacilityCode?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  primaryFacilityName?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  participantStatus?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  participantStatusCode?: string | null;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  isDefault?: boolean;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  validFrom?: string | null;

  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  validUntil?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

export class PatientRelatedPersonInputDto {
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  relatedPatientId?: string | null;

  @IsEnum(PatientRelationshipType)
  relationship!: PatientRelationshipType;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  relationshipOther?: string | null;

  @IsString()
  @MinLength(1)
  @MaxLength(150)
  fullName!: string;

  @IsOptional()
  @IsString()
  @MaxLength(16)
  @Matches(/^\d{16}$/)
  nik?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  phone?: string | null;

  @IsOptional()
  @IsEmail()
  @MaxLength(100)
  email?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  address?: string | null;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  isEmergencyContact?: boolean;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  isLegalGuardian?: boolean;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  isFinancialGuarantor?: boolean;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  isPrimary?: boolean;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}
