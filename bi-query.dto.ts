import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

export class BiPeriodQueryDto {
  @IsOptional()
  @IsDateString()
  fromDate?: string;

  @IsOptional()
  @IsDateString()
  toDate?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}

export class BiExportQueryDto extends BiPeriodQueryDto {
  @IsOptional()
  @IsIn(['summary', 'polyclinic', 'top-diagnoses', 'revenue'])
  dataset?: 'summary' | 'polyclinic' | 'top-diagnoses' | 'revenue';
}
