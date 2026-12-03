import { Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class VitalSignInputDto {
  @IsOptional()
  @IsInt()
  @Min(40)
  @Max(300)
  systolicBp?: number;

  @IsOptional()
  @IsInt()
  @Min(20)
  @Max(200)
  diastolicBp?: number;

  @IsOptional()
  @IsInt()
  @Min(20)
  @Max(250)
  heartRate?: number;

  @IsOptional()
  @IsInt()
  @Min(5)
  @Max(80)
  respiratory?: number;

  @IsOptional()
  @IsNumber()
  @Min(30)
  @Max(45)
  temperatureC?: number;

  @IsOptional()
  @IsInt()
  @Min(40)
  @Max(100)
  spo2?: number;

  @IsOptional()
  @IsNumber()
  @Min(0.5)
  @Max(400)
  weightKg?: number;

  @IsOptional()
  @IsNumber()
  @Min(20)
  @Max(260)
  heightCm?: number;

  @IsOptional()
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

export class UpsertEncounterDto {
  @IsUUID()
  registrationId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  subjective?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  objective?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  assessment?: string;

  @IsOptional()
  @IsString()
  @MaxLength(4000)
  plan?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  clinicalInstruction?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  followUpPlan?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => VitalSignInputDto)
  vitalSign?: VitalSignInputDto;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DiagnosisInputDto)
  diagnoses?: DiagnosisInputDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProcedureInputDto)
  procedures?: ProcedureInputDto[];
}
