import { Module } from '@nestjs/common';
import { CoreModule } from '../core/core.module';
import { IntBpjsController } from './int-bpjs.controller';
import { IntBpjsService } from './int-bpjs.service';

@Module({
  imports: [CoreModule],
  controllers: [IntBpjsController],
  providers: [IntBpjsService],
  exports: [IntBpjsService],
})
export class IntBpjsModule {}
