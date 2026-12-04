import {
  Body,
  Controller,
  Get,
  Ip,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { AuthenticatedRequest, JwtAuthGuard } from '../core/guards/jwt-auth.guard';
import { RolesGuard } from '../core/guards/roles.guard';
import { Roles } from '../core/decorators/roles.decorator';
import { IntSsService } from './int-ss.service';
import { ResolveIhsDto } from './dto/resolve-ihs.dto';
import { SyncEncounterDto, SyncMedicationDto } from './dto/sync-resource.dto';

@Controller('int-ss')
@UseGuards(JwtAuthGuard, RolesGuard)
export class IntSsController {
  constructor(private readonly ssService: IntSsService) {}

  @Get('syncs')
  @Roles('ADMIN', 'MANAGEMENT', 'DOCTOR', 'PHARMACY')
  listSyncs() {
    return this.ssService.listSyncs();
  }

  @Post('patient/resolve-ihs')
  @Roles('ADMIN', 'REGISTRATION', 'DOCTOR')
  resolveIhs(@Body() dto: ResolveIhsDto, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.ssService.resolveIhs(dto, req.user.sub, ip);
  }

  @Post('patients/:patientId/sync')
  @Roles('ADMIN', 'REGISTRATION', 'DOCTOR')
  syncPatient(
    @Param('patientId', new ParseUUIDPipe()) patientId: string,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.ssService.syncPatient(patientId, req.user.sub, ip);
  }

  @Post('encounter/sync')
  @Roles('ADMIN', 'DOCTOR')
  syncEncounter(@Body() dto: SyncEncounterDto, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.ssService.syncEncounter(dto, req.user.sub, ip);
  }

  @Post('encounters/:encounterId/enqueue')
  @Roles('ADMIN', 'DOCTOR')
  enqueueEncounter(
    @Param('encounterId', new ParseUUIDPipe()) encounterId: string,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.ssService.syncEncounter({ encounterId }, req.user.sub, ip);
  }

  @Post('medication/sync')
  @Roles('ADMIN', 'DOCTOR', 'PHARMACY')
  syncMedication(@Body() dto: SyncMedicationDto, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.ssService.syncMedication(dto.prescriptionId, req.user.sub, ip);
  }

  @Get('mappings')
  @Roles('ADMIN', 'MANAGEMENT', 'DOCTOR')
  listMappings(@Query('resourceType') resourceType?: string) {
    return this.ssService.listMappings(resourceType);
  }

  @Get('outbox')
  @Roles('ADMIN', 'MANAGEMENT')
  listOutbox(@Query('status') status?: string) {
    return this.ssService.listOutbox(status);
  }

  @Post('outbox/:id/retry')
  @Roles('ADMIN')
  retryOutbox(@Param('id', new ParseUUIDPipe()) id: string, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.ssService.retryOutbox(id, req.user.sub, ip);
  }
}
