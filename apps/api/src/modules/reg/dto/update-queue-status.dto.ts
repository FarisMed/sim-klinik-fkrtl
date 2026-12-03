import { IsIn } from 'class-validator';

export class UpdateQueueStatusDto {
  @IsIn(['WAITING', 'CALLED', 'IN_SERVICE', 'DONE', 'SKIPPED'])
  status!: 'WAITING' | 'CALLED' | 'IN_SERVICE' | 'DONE' | 'SKIPPED';
}
