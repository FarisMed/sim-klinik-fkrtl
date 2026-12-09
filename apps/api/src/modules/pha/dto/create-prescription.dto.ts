import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsObject,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class PrescriptionItemInputDto {
  @IsUUID()
  medicineId!: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  quantity!: number;

  @IsString()
  @MinLength(2)
  @MaxLength(200)
  dosageSigna!: string;

  @IsOptional()
  @IsIn(['ORAL', 'TOPICAL', 'INJECTION', 'INHALATION'])
  route?: 'ORAL' | 'TOPICAL' | 'INJECTION' | 'INHALATION';

  @IsOptional()
  @IsString()
  @MaxLength(300)
  notes?: string;
}

export class CreatePrescriptionDto {
  @IsOptional()
  @IsUUID()
  requestId?: string;

  @IsUUID()
  encounterId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @IsArray()
  @ArrayMinSize(1, { message: 'Resep minimal berisi 1 item obat' })
  @IsObject({ each: true })
  @ValidateNested({ each: true })
  @Type(() => PrescriptionItemInputDto)
  items!: PrescriptionItemInputDto[];
}
