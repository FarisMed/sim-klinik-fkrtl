import {
  IsArray,
  IsObject,
  IsBoolean,
  IsDateString,
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';

export class PatientIdentityInputDto {
  @IsIn(['NIK', 'BPJS_CARD', 'SATUSEHAT_IHS', 'PASSPORT', 'INSURANCE'])
  identityType!: 'NIK' | 'BPJS_CARD' | 'SATUSEHAT_IHS' | 'PASSPORT' | 'INSURANCE';

  @IsString()
  @MinLength(3)
  @MaxLength(64)
  identityNumber!: string;

  @IsOptional()
  @IsBoolean()
  isPrimary?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  notes?: string;
}

export class CreatePatientDto {
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  fullName!: string;

  @IsIn(['MALE', 'FEMALE', 'UNKNOWN'])
  gender!: 'MALE' | 'FEMALE' | 'UNKNOWN';

  @IsDateString()
  birthDate!: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  phone?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  addressLine?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string;

  @IsOptional()
  @IsIn(['A', 'B', 'AB', 'O', 'UNKNOWN'])
  bloodType?: 'A' | 'B' | 'AB' | 'O' | 'UNKNOWN';

  @IsOptional()
  @IsIn(['POSITIVE', 'NEGATIVE', 'UNKNOWN'])
  rhesus?: 'POSITIVE' | 'NEGATIVE' | 'UNKNOWN';

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  allergiesNote?: string;

  @IsOptional()
  @IsBoolean()
  isDummy?: boolean;

  @IsOptional()
  @IsArray()
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => PatientIdentityInputDto)
  identities?: PatientIdentityInputDto[];
}
