import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { CoreController } from './core.controller';
import { CoreService } from './core.service';
import { AuditService } from './audit.service';

@Module({
  imports: [
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET') || 'dev-secret-change-me',
        signOptions: { expiresIn: '8h' },
      }),
    }),
  ],
  controllers: [CoreController],
  providers: [CoreService, AuditService],
  exports: [CoreService, AuditService, JwtModule],
})
export class CoreModule {}
