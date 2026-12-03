import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';

export class BiQueryDto {
  @IsOptional()
  @IsDateString()
  fromDate?: string;

  @IsOptional()
  @IsDateString()
  toDate?: string;

  @IsOptional()
  @IsDateString()
  startDate?: string;

  @IsOptional()
  @IsDateString()
  endDate?: string;

  @IsOptional()
  @IsUUID()
  polyclinicId?: string;

  @IsOptional()
  @IsIn(['SELF_PAY', 'BPJS', 'INSURANCE'])
  payerType?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class ExportBiQueryDto extends BiQueryDto {
  @IsIn(['summary', 'polyclinic', 'top-diagnoses', 'revenue'])
  dataset!: 'summary' | 'polyclinic' | 'top-diagnoses' | 'revenue';
}
