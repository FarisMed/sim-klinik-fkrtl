import { IsBoolean, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateClinicUnitDto {
  @IsString()
  @MinLength(2)
  @MaxLength(32)
  code!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsIn(['POLYCLINIC', 'SUPPORT', 'ADMIN'])
  unitType!: 'POLYCLINIC' | 'SUPPORT' | 'ADMIN';

  @IsOptional()
  @IsString()
  @MaxLength(32)
  bpjsCode?: string | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
