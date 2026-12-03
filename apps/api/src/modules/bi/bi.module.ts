import { Module } from '@nestjs/common';
import { CoreModule } from '../core/core.module';
import { BiController } from './bi.controller';
import { BiService } from './bi.service';

@Module({
  imports: [CoreModule],
  controllers: [BiController],
  providers: [BiService],
  exports: [BiService],
})
export class BiModule {}
