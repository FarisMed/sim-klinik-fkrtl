import { Module } from '@nestjs/common';
import { CoreModule } from '../core/core.module';
import { IntSsController } from './int-ss.controller';
import { IntSsService } from './int-ss.service';

@Module({
  imports: [CoreModule],
  controllers: [IntSsController],
  providers: [IntSsService],
  exports: [IntSsService],
})
export class IntSsModule {}
