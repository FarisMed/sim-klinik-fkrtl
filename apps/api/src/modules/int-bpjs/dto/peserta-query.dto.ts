import { IsDateString, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

export class PesertaByKartuQueryDto {
  @IsString()
  @Matches(/^[0-9]{13}$/, { message: 'Nomor kartu BPJS harus terdiri dari 13 digit angka' })
  noKartu!: string;

  @IsOptional()
  @IsDateString()
  tglPelayanan?: string;
}

export class PesertaByNikQueryDto {
  @IsString()
  @Matches(/^[0-9]{16}$/, { message: 'NIK harus terdiri dari 16 digit angka' })
  nik!: string;

  @IsOptional()
  @IsDateString()
  tglPelayanan?: string;
}

export class RujukanQueryDto {
  @IsString()
  @MaxLength(64)
  noRujukan!: string;
}

export class ParticipantLookupQueryDto {
  @IsOptional()
  @IsString()
  @Matches(/^[0-9]{13}$/, { message: 'Nomor kartu BPJS harus terdiri dari 13 digit angka' })
  noKartu?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[0-9]{16}$/, { message: 'NIK harus terdiri dari 16 digit angka' })
  nik?: string;

  @IsOptional()
  @IsDateString()
  tglPelayanan?: string;
}
