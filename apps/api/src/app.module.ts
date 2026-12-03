import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { CoreModule } from './modules/core/core.module';
import { PatModule } from './modules/pat/pat.module';
import { RegModule } from './modules/reg/reg.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    CoreModule,
    PatModule,
    RegModule,
    // Future Phase 3-5 modules:
    // ClnModule, PhaModule, BilModule, IntBpjsModule, IntSsModule, BiModule
  ],
})
export class AppModule {}
