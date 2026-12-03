import { IsBoolean, IsDateString, IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class CreateRegistrationDto {
  @IsUUID()
  patientId!: string;

  @IsUUID()
  polyclinicId!: string;

  @IsOptional()
  @IsUUID()
  practitionerId?: string;

  @IsOptional()
  @IsUUID()
  appointmentId?: string;

  @IsOptional()
  @IsDateString()
  registrationDate?: string;

  @IsOptional()
  @IsIn(['NEW_VISIT', 'FOLLOW_UP', 'REFERRAL'])
  visitType?: 'NEW_VISIT' | 'FOLLOW_UP' | 'REFERRAL';

  @IsOptional()
  @IsIn(['SELF_PAY', 'BPJS', 'INSURANCE'])
  payerType?: 'SELF_PAY' | 'BPJS' | 'INSURANCE';

  @IsOptional()
  @IsString()
  @MaxLength(64)
  bpjsSepNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  chiefComplaint?: string;

  @IsOptional()
  @IsBoolean()
  forceDuplicateSameDay?: boolean;
}
