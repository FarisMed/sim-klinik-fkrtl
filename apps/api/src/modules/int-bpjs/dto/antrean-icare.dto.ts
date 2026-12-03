import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min } from 'class-validator';

export class UpdateAntreanTaskDto {
  @IsUUID()
  registrationId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  kodeBooking?: string;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(7)
  taskId!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  timestampMs?: number;
}

export class IcareValidateDto {
  @IsString()
  @Matches(/^[0-9]{13}$/, { message: 'Nomor kartu BPJS harus 13 digit angka' })
  noKartu!: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  kodeDokterBpjs?: string;
}
