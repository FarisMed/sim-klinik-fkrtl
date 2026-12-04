import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class SyncEncounterDto {
  @IsUUID()
  encounterId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  ihsPatientId?: string;
}

export class SyncMedicationDto {
  @IsUUID()
  prescriptionId!: string;
}
