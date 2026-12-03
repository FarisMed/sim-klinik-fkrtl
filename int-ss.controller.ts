import {
  Body,
  Controller,
  Get,
  Ip,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { IntSsService } from './int-ss.service';
import {
  ResolvePatientIhsDto,
  SyncEncounterFhirDto,
  SyncMedicationRequestFhirDto,
} from './dto/sync-fhir.dto';
import { AuthenticatedRequest, JwtAuthGuard } from '../core/guards/jwt-auth.guard';
import { RolesGuard } from '../core/guards/roles.guard';
import { Roles } from '../core/decorators/roles.decorator';

@Controller('int-ss')
@UseGuards(JwtAuthGuard, RolesGuard)
export class IntSsController {
  constructor(private readonly ssService: IntSsService) {}

  @Post('patient/resolve-ihs')
  @Roles('ADMIN', 'REGISTRATION', 'DOCTOR')
  resolvePatientIhs(
    @Body() dto: ResolvePatientIhsDto,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.ssService.resolvePatientIhs(dto, req.user.sub, ip);
  }

  @Post('encounter/sync')
  @Roles('ADMIN', 'DOCTOR', 'NURSE')
  syncEncounter(
    @Body() dto: SyncEncounterFhirDto,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.ssService.syncEncounterBundle(dto, req.user.sub, ip);
  }

  @Post('medication/sync')
  @Roles('ADMIN', 'DOCTOR', 'PHARMACY')
  syncMedication(
    @Body() dto: SyncMedicationRequestFhirDto,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.ssService.syncMedicationResource(dto, req.user.sub, ip);
  }

  @Get('syncs')
  @Roles('ADMIN', 'DOCTOR', 'PHARMACY', 'MANAGEMENT')
  listSyncs(@Query('resourceType') resourceType?: string) {
    return this.ssService.listSyncs(resourceType);
  }
}
