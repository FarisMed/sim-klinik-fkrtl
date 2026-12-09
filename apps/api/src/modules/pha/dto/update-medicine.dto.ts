import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsNumber,
  IsOptional,
  ValidateIf,
  IsString,
  IsInt,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class UpdateMedicineDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  dphoCode?: string | null;

  @IsOptional()
  @IsIn(['OBAT', 'ALKES', 'BHP'])
  itemKind?: string | null;

  @IsOptional()
  @IsIn(['BEBAS', 'BEBAS_TERBATAS', 'KERAS', 'NARKOTIKA', 'PSIKOTROPIKA'])
  drugClass?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  packagingUnit?: string | null;

  @IsOptional()
  @IsInt()
  @Min(1)
  unitsPerPackage?: number | null;

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MinLength(2)
  @MaxLength(32)
  code?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  kfaCode?: string | null;

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  genericName?: string | null;

  @ValidateIf((_object, value) => value !== undefined)
  @IsIn(['TABLET', 'CAPSULE', 'SYRUP', 'INJECTION', 'OINTMENT', 'DROPS'])
  dosageForm?: 'TABLET' | 'CAPSULE' | 'SYRUP' | 'INJECTION' | 'OINTMENT' | 'DROPS';

  @IsOptional()
  @IsString()
  @MaxLength(64)
  strength?: string | null;

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MaxLength(32)
  unit?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  unitPrice?: number;

  @ValidateIf((_object, value) => value !== undefined)
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minStock?: number;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  isFornas?: boolean;

  @ValidateIf((_object, value) => value !== undefined)
  @IsBoolean()
  isActive?: boolean;
}
