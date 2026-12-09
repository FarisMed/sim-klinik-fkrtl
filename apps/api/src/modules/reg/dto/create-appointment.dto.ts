import { IsDateString, IsIn, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';

export class CreateAppointmentDto {
  @IsOptional()
  @IsUUID()
  clinicSessionId?: string;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{1,64}$/)
  externalBookingCode?: string;

  @IsUUID()
  patientId!: string;

  @IsUUID()
  polyclinicId!: string;

  @IsOptional()
  @IsUUID()
  practitionerId?: string;

  @IsDateString()
  scheduledDate!: string;

  @IsOptional()
  @Matches(/^([01]\d|2[0-3]):([0-5]\d)$/, { message: 'Format waktu harus HH:mm' })
  scheduledTime?: string;

  @IsOptional()
  @IsIn(['SELF_PAY', 'BPJS', 'INSURANCE'])
  payerType?: 'SELF_PAY' | 'BPJS' | 'INSURANCE';

  @IsOptional()
  @IsIn(['WALK_IN', 'PHONE', 'ONLINE', 'MOBILE_JKN'])
  bookingSource?: 'WALK_IN' | 'PHONE' | 'ONLINE' | 'MOBILE_JKN';

  @IsOptional()
  @IsString()
  @MaxLength(500)
  notes?: string;
}
