import { Module } from '@nestjs/common';
import { CoreModule } from '../core/core.module';
import { RegModule } from '../reg/reg.module';
import { ClnController } from './cln.controller';
import { ClnService } from './cln.service';

@Module({
  imports: [CoreModule, RegModule],
  controllers: [ClnController],
  providers: [ClnService],
  exports: [ClnService],
})
export class ClnModule {}
