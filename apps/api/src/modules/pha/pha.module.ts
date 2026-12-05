import { Module } from '@nestjs/common';
import { BilModule } from '../bil/bil.module';
import { CoreModule } from '../core/core.module';
import { ClnModule } from '../cln/cln.module';
import { PhaController } from './pha.controller';
import { PhaService } from './pha.service';

@Module({
  imports: [CoreModule, ClnModule, BilModule],
  controllers: [PhaController],
  providers: [PhaService],
  exports: [PhaService],
})
export class PhaModule {}
