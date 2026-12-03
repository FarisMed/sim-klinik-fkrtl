import { IsOptional, IsString, IsUUID, Matches } from 'class-validator';

export class ResolveIhsDto {
  @IsString()
  @Matches(/^\d{16}$/, { message: 'NIK harus terdiri dari 16 digit angka' })
  nik!: string;

  @IsOptional()
  @IsUUID()
  patientId?: string;
}
