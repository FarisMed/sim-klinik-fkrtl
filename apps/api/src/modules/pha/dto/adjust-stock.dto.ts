import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsString, IsUUID, Max, MaxLength, Min, MinLength, NotEquals } from 'class-validator';

export class AdjustStockDto {
  @IsUUID()
  medicineId!: string;

  @IsUUID()
  batchId!: string;

  @IsIn(['ADJUSTMENT', 'EXPIRED_WRITE_OFF'])
  movementType!: 'ADJUSTMENT' | 'EXPIRED_WRITE_OFF';

  @IsInt()
  @Min(-1000000)
  @Max(1000000)
  @NotEquals(0)
  quantityChange!: number;

  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @MinLength(3)
  @MaxLength(300)
  reason!: string;
}
