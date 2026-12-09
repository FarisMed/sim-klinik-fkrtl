import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { CoreModule } from './modules/core/core.module';
import { PatModule } from './modules/pat/pat.module';
import { RegModule } from './modules/reg/reg.module';
import { ClnModule } from './modules/cln/cln.module';
import { PhaModule } from './modules/pha/pha.module';
import { BilModule } from './modules/bil/bil.module';
import { IntBpjsModule } from './modules/int-bpjs/int-bpjs.module';
import { IntSsModule } from './modules/int-ss/int-ss.module';
import { BiModule } from './modules/bi/bi.module';
import { MasterModule } from './modules/master/master.module';
import { FinanceExportModule } from './modules/finance/finance-export.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    CoreModule,
    PatModule,
    RegModule,
    ClnModule,
    PhaModule,
    BilModule,
    IntBpjsModule,
    IntSsModule,
    BiModule,
    FinanceExportModule,
    MasterModule,
  ],
})
export class AppModule {}
