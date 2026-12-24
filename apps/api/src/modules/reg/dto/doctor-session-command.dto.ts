import { IsIn, IsOptional, IsUUID } from 'class-validator';

export class DoctorSessionCommandDto {
  @IsUUID()
  requestId!: string;

  @IsOptional()
  @IsIn(['REST', 'EMERGENCY', 'OTHER'])
  reason?: 'REST' | 'EMERGENCY' | 'OTHER';

  @IsOptional()
  @IsUUID()
  expectedQueueId?: string;
}
