import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import { MAX_PURCHASE_PRICE, MAX_STOCK_QUANTITY } from '../inventory-validation';

export function hasInitialStock(dto: CreateMedicineDto): boolean {
  return dto.initialBatchNumber !== undefined || dto.initialExpiredDate !== undefined ||
    dto.initialQty !== undefined || dto.purchasePrice !== undefined;
}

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

  @ValidateIf(hasInitialStock)
  @Transform(({ value }) => typeof value === 'string' ? value.trim().toUpperCase() : value)
  @IsString()
  @MinLength(2)
  @MaxLength(64)
  initialBatchNumber?: string;

  @ValidateIf(hasInitialStock)
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  @IsDateString({ strict: true, strictSeparator: true })
  initialExpiredDate?: string;

  @ValidateIf(hasInitialStock)
  @IsInt()
  @Min(1)
  @Max(MAX_STOCK_QUANTITY)
  initialQty?: number;

  @ValidateIf((_object, value) => value !== undefined)
  @IsNumber({ allowNaN: false, allowInfinity: false, maxDecimalPlaces: 2 })
  @Min(0)
  @Max(MAX_PURCHASE_PRICE)
  purchasePrice?: number;
}
