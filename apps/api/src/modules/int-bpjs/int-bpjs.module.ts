import { Module } from '@nestjs/common';
import { IntegrationModule } from '../integration/integration.module';
import { CoreModule } from '../core/core.module';
import { IntBpjsController } from './int-bpjs.controller';
import { IntBpjsService } from './int-bpjs.service';

@Module({
  imports: [CoreModule, IntegrationModule],
  controllers: [IntBpjsController],
  providers: [IntBpjsService],
  exports: [IntBpjsService],
})
export class IntBpjsModule {}
