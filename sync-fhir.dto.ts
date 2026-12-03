import { IsIn, IsOptional, IsString, IsUUID, Matches, MaxLength } from 'class-validator';

export class ResolvePatientIhsDto {
  @IsString()
  @Matches(/^[0-9]{16}$/, { message: 'NIK pasien harus 16 digit angka' })
  nik!: string;

  @IsOptional()
  @IsUUID()
  patientId?: string;
}

export class SyncEncounterFhirDto {
  @IsUUID()
  encounterId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  ihsPatientId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  ihsPractitionerId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  locationFhirId?: string;
}

export class SyncMedicationRequestFhirDto {
  @IsUUID()
  prescriptionId!: string;

  @IsOptional()
  @IsIn(['MedicationRequest', 'MedicationDispense'])
  resourceType?: 'MedicationRequest' | 'MedicationDispense';
}
