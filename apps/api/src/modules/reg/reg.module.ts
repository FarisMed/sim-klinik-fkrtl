import { Module } from '@nestjs/common';
import { CoreModule } from '../core/core.module';
import { PatModule } from '../pat/pat.module';
import { RegController } from './reg.controller';
import { RegService } from './reg.service';

@Module({
  imports: [CoreModule, PatModule],
  controllers: [RegController],
  providers: [RegService],
  exports: [RegService],
})
export class RegModule {}
