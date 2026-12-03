import { Module } from '@nestjs/common';
import { CoreModule } from '../core/core.module';
import { RegModule } from '../reg/reg.module';
import { ClnModule } from '../cln/cln.module';
import { PhaModule } from '../pha/pha.module';
import { BilController } from './bil.controller';
import { BilService } from './bil.service';

@Module({
  imports: [CoreModule, RegModule, ClnModule, PhaModule],
  controllers: [BilController],
  providers: [BilService],
  exports: [BilService],
})
export class BilModule {}
