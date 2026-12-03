import { Type } from 'class-transformer';
import { IsDateString, IsInt, IsNumber, IsOptional, IsString, IsUUID, MaxLength, Min, MinLength } from 'class-validator';

export class StockInDto {
  @IsUUID()
  medicineId!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(64)
  batchNumber!: string;

  @IsDateString()
  expiredDate!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity!: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  purchasePrice?: number;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  notes?: string;
}
