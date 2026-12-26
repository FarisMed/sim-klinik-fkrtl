import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  ArrayMaxSize,
  IsDateString,
  IsObject,
  Matches,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  ValidateIf,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class VitalSignInputDto {
  @ValidateIf((_object, value) => value !== undefined)
  @IsInt()
  @Min(40)
  @Max(300)
  systolicBp?: number;

  @ValidateIf((_object, value) => value !== undefined)
  @IsInt()
  @Min(20)
  @Max(200)
  diastolicBp?: number;

  @ValidateIf((_object, value) => value !== undefined)
  @IsInt()
  @Min(20)
  @Max(250)
  heartRate?: number;

  @ValidateIf((_object, value) => value !== undefined)
  @IsInt()
  @Min(5)
  @Max(80)
  respiratory?: number;

  @ValidateIf((_object, value) => value !== undefined)
  @IsNumber()
  @Min(30)
  @Max(45)
  temperatureC?: number;

  @ValidateIf((_object, value) => value !== undefined)
  @IsInt()
  @Min(40)
  @Max(100)
  spo2?: number;

  @ValidateIf((_object, value) => value !== undefined)
  @IsNumber()
  @Min(0.5)
  @Max(400)
  weightKg?: number;

  @ValidateIf((_object, value) => value !== undefined)
  @IsNumber()
  @Min(20)
  @Max(260)
  heightCm?: number;

  @ValidateIf((_object, value) => value !== undefined)
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/)
  measuredAt?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsIn(['RECUMBENT_LENGTH', 'STANDING_HEIGHT'])
  heightMeasurementMethod?: 'RECUMBENT_LENGTH' | 'STANDING_HEIGHT';

  // Recorded measurements only; these bounds are input limits, not growth classifications.
  @ValidateIf((_object, value) => value !== undefined)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(999.99)
  headCircumferenceCm?: number;

  @ValidateIf((_object, value) => value !== undefined)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0.01)
  @Max(999.99)
  midUpperArmCircumferenceCm?: number;

  @ValidateIf((_object, value) => value !== undefined)
  @IsInt()
  @Min(0)
  @Max(10)
  painScale?: number;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  notes?: string;
}

export class DiagnosisInputDto {
  @IsString()
  @MinLength(2)
  @MaxLength(16)
  icd10Code!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(250)
  icd10Name!: string;

  @IsOptional()
  @IsIn(['PRIMARY', 'SECONDARY', 'COMPLICATION'])
  diagnosisType?: 'PRIMARY' | 'SECONDARY' | 'COMPLICATION';

  @IsOptional()
  @IsString()
  @MaxLength(300)
  clinicalNote?: string;
}

export class ProcedureInputDto {
  @IsOptional()
  @IsString()
  @MaxLength(16)
  icd9cmCode?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(250)
  procedureName!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  quantity?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  unitPrice?: number;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  clinicalNote?: string;
}

export class ObstetricAssessmentDto {
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  fetalMovement?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  maternalSymptoms?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  leopoldFindings?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  edema?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  obstetricExam?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  dangerSigns?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  counseling?: string | null;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  hpht?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(999)
  gravida?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(999)
  para?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(999)
  abortus?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(999)
  gestationalAgeWeeks?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(6)
  gestationalAgeDays?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(999)
  fetalHeartRateBpm?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(9999.99)
  fundalHeightCm?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  ultrasoundFindings?: string | null;
}

export class PregnancyDatingDto {
  @IsIn(['HPHT', 'ULTRASOUND', 'CLINICAL'])
  method!: string;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true })
  referenceDate!: string;

  @IsInt()
  @Min(0)
  @Max(315)
  gestationalAgeDays!: number;

  @IsOptional()
  @IsUUID()
  supersedesId?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  notes!: string;
}

export class PregnancyLinkDto {
  @IsIn(['CREATE', 'SELECT'])
  action!: string;

  @IsOptional()
  @IsUUID()
  episodeId?: string;
}

export class FetalAssessmentDto {
  @IsUUID()
  fetusId!: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(300)
  heartRateBpm?: number;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  presentation?: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  movement?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class FetalBiometryDto {
  @IsUUID()
  fetusId!: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(315)
  gestationalAgeDays?: number | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(300)
  heartRateBpm?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(999999)
  bpdMm?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(999999)
  hcMm?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(999999)
  acMm?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(999999)
  flMm?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(999999)
  crlMm?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(999999)
  efwGrams?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(999999)
  amnioticFluidCm?: number | null;
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  efwFormula?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  efwFormulaVersion?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  presentation?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  placentaLocation?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  amnioticFluidMethod?: string | null;

}

export class UltrasoundDraftDto {
  @IsOptional()
  @IsUUID()
  reportId?: string;

  @IsOptional()
  @IsUUID()
  supersedesId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  correctionReason?: string;

  @IsString()
  @MinLength(1)
  @MaxLength(100)
  examType!: string;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 4 })
  @Min(0)
  @Max(999)
  cervixLengthMm?: number | null;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  indication?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  approach?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  uterusFindings?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  adnexaFindings?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  chorionicity?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  amnionicity?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  conclusion?: string | null;

  @IsArray()
  @ArrayMaxSize(10)
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => FetalBiometryDto)
  measurements!: FetalBiometryDto[];
}

export class ImageChangeDto {
  @IsUUID()
  patientId!: string;
  @IsUUID()
  reportId!: string;

  @IsIn(['ADD', 'EDIT', 'REMOVE'])
  action!: 'ADD' | 'EDIT' | 'REMOVE';

  @IsOptional() @IsUUID()
  documentId?: string;

  @IsOptional() @IsUUID()
  fetusId?: string;

  @IsOptional() @IsString() @MaxLength(300)
  caption?: string;

  @IsIn(['2D', '3D', '4D', 'DOPPLER', 'OTHER'])
  examType!: string;

  @ValidateIf((_o, v) => v !== undefined)
  @IsInt() @Min(1) @Max(9999)
  sortOrder?: number;

  @IsBoolean()
  includeInPrint = false;
}

export class UpsertEncounterDto {
  @ValidateIf((_object, value) => value !== undefined)
  @IsObject() @ValidateNested() @Type(() => ImageChangeDto)
  ultrasoundImage?: ImageChangeDto;

  @ValidateIf((_object, value) => value !== undefined)
  @IsObject()
  @ValidateNested()
  @Type(() => UltrasoundDraftDto)
  ultrasoundDraft?: UltrasoundDraftDto;

  @ValidateIf((_object, value) => value !== undefined)
  @IsUUID()
  finalizeUltrasoundId?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsInt()
  @Min(1)
  @Max(10)
  fetusCount?: number;

  @ValidateIf((_object, value) => value !== undefined)
  @IsObject()
  @ValidateNested()
  @Type(() => FetalAssessmentDto)
  fetalAssessment?: FetalAssessmentDto;

  @ValidateIf((_object, value) => value !== undefined)
  @IsObject()
  @ValidateNested()
  @Type(() => PregnancyLinkDto)
  pregnancyLink?: PregnancyLinkDto;

  @ValidateIf((_object, value) => value !== undefined)
  @IsObject()
  @ValidateNested()
  @Type(() => PregnancyDatingDto)
  pregnancyDating?: PregnancyDatingDto;

  @IsUUID()
  registrationId!: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MaxLength(4000)
  subjective?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MaxLength(4000)
  objective?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MaxLength(4000)
  assessment?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MaxLength(4000)
  plan?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MaxLength(2000)
  clinicalInstruction?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MaxLength(500)
  followUpPlan?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsObject()
  @ValidateNested()
  @Type(() => VitalSignInputDto)
  vitalSign?: VitalSignInputDto;

  @ValidateIf((_object, value) => value !== undefined)
  @IsObject()
  @ValidateNested()
  @Type(() => ObstetricAssessmentDto)
  obstetricAssessment?: ObstetricAssessmentDto;

  @ValidateIf((_object, value) => value !== undefined)
  @IsArray()
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => DiagnosisInputDto)
  diagnoses?: DiagnosisInputDto[];

  @ValidateIf((_object, value) => value !== undefined)
  @IsArray()
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => ProcedureInputDto)
  procedures?: ProcedureInputDto[];
}
