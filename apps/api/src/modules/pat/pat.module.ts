import { Module } from '@nestjs/common';
import { CoreModule } from '../core/core.module';
import { PatController } from './pat.controller';
import { PatService } from './pat.service';

@Module({
  imports: [CoreModule],
  controllers: [PatController],
  providers: [PatService],
  exports: [PatService],
})
export class PatModule {}
