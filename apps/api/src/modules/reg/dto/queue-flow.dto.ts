import { IsDateString, IsIn, IsInt, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min } from 'class-validator';

export class CreateClinicSessionDto {
  @IsUUID()
  polyclinicId!: string;

  @IsUUID()
  practitionerId!: string;

  @IsDateString()
  sessionDate!: string;

  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  startsAt!: string;

  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/)
  endsAt!: string;

  @IsInt()
  @Min(1)
  @Max(500)
  capacity!: number;
}

export class IssueAdmissionTicketDto {
  @IsUUID()
  requestId!: string;

  @IsIn(['ADM_BPJS', 'ADM_UMUM'])
  service!: 'ADM_BPJS' | 'ADM_UMUM';
}

export class UpdateServiceTicketDto {
  @IsIn(['CALLED', 'IN_SERVICE', 'SKIPPED', 'WAITING'])
  status!: 'CALLED' | 'IN_SERVICE' | 'SKIPPED' | 'WAITING';
}

export class CheckInBookingDto {
  @IsString()
  @MaxLength(64)
  bookingCode!: string;

  @IsOptional()
  @IsUUID()
  admissionTicketId?: string;
}

export class PharmacyLaneDto {
  @IsIn(['COMPOUND', 'NON_COMPOUND'])
  lane!: 'COMPOUND' | 'NON_COMPOUND';
}
