import { IsDateString, IsIn, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';

export class CreateSepDto {
  @IsUUID()
  registrationId!: string;

  @IsString()
  @Matches(/^[0-9]{13}$/, { message: 'Nomor kartu BPJS harus terdiri dari 13 digit angka' })
  noKartu!: string;

  @IsOptional()
  @IsString()
  @Matches(/^[0-9]{16}$/, { message: 'NIK harus 16 digit angka' })
  nik?: string;

  @IsOptional()
  @IsString()
  @MaxLength(150)
  pesertaNama?: string;

  @IsOptional()
  @IsIn(['KELAS_1', 'KELAS_2', 'KELAS_3'])
  hakKelas?: 'KELAS_1' | 'KELAS_2' | 'KELAS_3';

  @IsOptional()
  @IsIn(['RJTL', 'RITL'])
  jenisPelayanan?: 'RJTL' | 'RITL';

  @IsString()
  @MaxLength(20)
  poliTujuan!: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  ppkRujukan?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  noRujukan?: string;

  @IsOptional()
  @IsDateString()
  tglRujukan?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  diagAwal?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  catatan?: string;
}

export class DeleteSepDto {
  @IsString()
  @MaxLength(300)
  deleteReason!: string;
}
