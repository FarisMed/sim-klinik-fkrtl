import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export class CreateMedicineDto {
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

  @IsString()
  @MinLength(2)
  @MaxLength(32)
  code!: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  kfaCode?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  genericName?: string;

  @IsOptional()
  @IsIn(['TABLET', 'CAPSULE', 'SYRUP', 'INJECTION', 'OINTMENT', 'DROPS'])
  dosageForm?: 'TABLET' | 'CAPSULE' | 'SYRUP' | 'INJECTION' | 'OINTMENT' | 'DROPS';

  @IsOptional()
  @IsString()
  @MaxLength(64)
  strength?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  unit?: string;

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  unitPrice!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minStock?: number;

  @IsOptional()
  @IsBoolean()
  isFornas?: boolean;

  @IsOptional()
  @IsBoolean()
  isDummy?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  initialBatchNumber?: string;

  @IsOptional()
  @IsDateString()
  initialExpiredDate?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  initialQty?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  purchasePrice?: number;
}
