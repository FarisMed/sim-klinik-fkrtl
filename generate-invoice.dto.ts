import { Type } from 'class-transformer';
import { IsNumber, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';

export class GenerateInvoiceDto {
  @IsUUID()
  registrationId!: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  registrationFee?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  discountAmount?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
