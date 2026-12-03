import { IsString, MaxLength, MinLength } from 'class-validator';

export class CreateAddendumDto {
  @IsString()
  @MinLength(3, { message: 'Alasan addendum minimal 3 karakter' })
  @MaxLength(300)
  reason!: string;

  @IsString()
  @MinLength(3, { message: 'Catatan tambahan klinis minimal 3 karakter' })
  @MaxLength(4000)
  addendumNote!: string;
}
