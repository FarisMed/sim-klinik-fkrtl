import { Type } from 'class-transformer';
import { IsIn, IsNumber, IsOptional, IsString, MaxLength, Min } from 'class-validator';

export class RecordPaymentDto {
  @IsIn(['CASH', 'DEBIT_CARD', 'TRANSFER', 'QRIS', 'BPJS_CLAIM', 'INSURANCE_CLAIM'])
  paymentMethod!: 'CASH' | 'DEBIT_CARD' | 'TRANSFER' | 'QRIS' | 'BPJS_CLAIM' | 'INSURANCE_CLAIM';

  @Type(() => Number)
  @IsNumber()
  @Min(1, { message: 'Nominal pembayaran harus lebih dari 0' })
  amount!: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  referenceNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  notes?: string;
}
