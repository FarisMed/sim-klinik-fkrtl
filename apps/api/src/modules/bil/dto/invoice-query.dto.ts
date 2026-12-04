import { IsDateString, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

export class InvoiceQueryDto {
  @IsOptional()
  @IsIn(['DRAFT', 'ISSUED', 'PARTIAL', 'PARTIALLY_PAID', 'PAID', 'VOID'])
  status?: string;

  @IsOptional()
  @IsIn(['SELF_PAY', 'BPJS', 'INSURANCE'])
  payerType?: string;

  @IsOptional()
  @IsDateString()
  date?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;
}
