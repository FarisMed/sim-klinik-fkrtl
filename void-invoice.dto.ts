import { IsString, MaxLength, MinLength } from 'class-validator';

export class VoidInvoiceDto {
  @IsString()
  @MinLength(3, { message: 'Alasan pembatalan (void) tagihan wajib diisi minimal 3 karakter' })
  @MaxLength(300)
  voidReason!: string;
}
