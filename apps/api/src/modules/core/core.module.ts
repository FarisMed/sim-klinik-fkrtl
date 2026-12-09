import { UnitAccessService } from './unit-access.service';
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { ACCESS_TOKEN_SECONDS, AuthSessionService } from './auth-session.service';
import { CoreController } from './core.controller';
import { CoreService } from './core.service';
import { AuditService } from './audit.service';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { PrismaModule } from '../../prisma/prisma.module';

@Module({
  imports: [
    PrismaModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const secret = config.get<string>('JWT_SECRET')?.trim();
        if (!secret || Buffer.byteLength(secret, 'utf8') < 32) {
          throw new Error('JWT_SECRET must be configured with at least 32 bytes of random data.');
        }
        return {
          secret,
          signOptions: { expiresIn: ACCESS_TOKEN_SECONDS },
        };
      },
    }),
  ],
  controllers: [CoreController],
  providers: [
    CoreService, AuthSessionService, AuditService, UnitAccessService, JwtAuthGuard, RolesGuard,
    { provide: APP_GUARD, useExisting: JwtAuthGuard },
    { provide: APP_GUARD, useExisting: RolesGuard },
  ],
  exports: [CoreService, AuditService, UnitAccessService, JwtAuthGuard, RolesGuard, JwtModule],
})
export class CoreModule {}
