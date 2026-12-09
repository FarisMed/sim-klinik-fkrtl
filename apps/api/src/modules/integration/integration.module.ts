import { Controller, Get, Module } from '@nestjs/common';
import { Roles } from '../core/decorators/roles.decorator';
import { BpjsClient } from './bpjs-client';
import { IntegrationSettings } from './integration-settings';
import { IntegrationWorker } from './integration-worker';
import { SatusehatClient } from './satusehat-client';

@Controller('integrations')
class IntegrationReadinessController {
  constructor(private readonly settings: IntegrationSettings) {}

  @Get('readiness')
  @Roles('ADMIN')
  readiness() {
    return this.settings.status();
  }
}

@Module({
  controllers: [IntegrationReadinessController],
  providers: [IntegrationSettings, BpjsClient, SatusehatClient, IntegrationWorker],
  exports: [IntegrationSettings, BpjsClient, SatusehatClient],
})
export class IntegrationModule {}
