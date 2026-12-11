import { Type } from 'class-transformer';
import { IsBoolean, IsEmail, IsIn, IsObject, IsOptional, ValidateIf, IsString, MaxLength, MinLength, ValidateNested } from 'class-validator';
import { PatientCoverageInputDto, PatientProfileDto, PatientRelatedPersonInputDto } from './patient-profile.dto';

export class UpdatePatientDto extends PatientProfileDto {
  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => PatientCoverageInputDto)
  coverage?: PatientCoverageInputDto;

  @IsOptional()
  @IsObject()
  @ValidateNested()
  @Type(() => PatientRelatedPersonInputDto)
  relatedPerson?: PatientRelatedPersonInputDto;
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  fullName?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsIn(['MALE', 'FEMALE', 'UNKNOWN', 'UNDETERMINED'])
  gender?: 'MALE' | 'FEMALE' | 'UNKNOWN' | 'UNDETERMINED';

  @IsOptional()
  @IsString()
  @MaxLength(32)
  phone?: string | null;

  @IsOptional()
  @IsEmail()
  @MaxLength(100)
  email?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  addressLine?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string | null;

  @IsOptional()
  @IsIn(['A', 'B', 'AB', 'O', 'UNKNOWN'])
  bloodType?: 'A' | 'B' | 'AB' | 'O' | 'UNKNOWN' | null;

  @IsOptional()
  @IsIn(['POSITIVE', 'NEGATIVE', 'UNKNOWN'])
  rhesus?: 'POSITIVE' | 'NEGATIVE' | 'UNKNOWN' | null;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  allergiesNote?: string | null;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  isActive?: boolean;

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MaxLength(300)
  deactivatedReason?: string;
}
