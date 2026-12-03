import { IsString, MaxLength, MinLength } from 'class-validator';

export class CancelRegistrationDto {
  @IsString()
  @MinLength(3, { message: 'Alasan pembatalan wajib diisi minimal 3 karakter' })
  @MaxLength(300)
  cancelReason!: string;
}
