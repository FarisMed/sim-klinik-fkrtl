import { Module } from '@nestjs/common';
import { CoreModule } from '../core/core.module';
import { BilController } from './bil.controller';
import { BilService } from './bil.service';

@Module({
  imports: [CoreModule],
  controllers: [BilController],
  providers: [BilService],
  exports: [BilService],
})
export class BilModule {}
