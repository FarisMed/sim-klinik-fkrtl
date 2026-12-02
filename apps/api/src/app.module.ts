import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { CoreModule } from './modules/core/core.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    CoreModule,
    // Future Phase 2-5 modules will be registered here:
    // PatModule, RegModule, ClnModule, PhaModule, BilModule, IntBpjsModule, IntSsModule, BiModule
  ],
})
export class AppModule {}
