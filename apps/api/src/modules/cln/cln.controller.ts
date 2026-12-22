import {
  Body,
  Controller,
  Get,
  Headers,
  Ip,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ClnService } from './cln.service';
import { UpsertEncounterDto } from './dto/upsert-encounter.dto';
import { CreateAddendumDto } from './dto/create-addendum.dto';
import { AuthenticatedRequest } from '../core/guards/jwt-auth.guard';
import { Roles } from '../core/decorators/roles.decorator';

@Controller('cln')

export class ClnController {
  constructor(private readonly clnService: ClnService) {}

  @Get('encounters')
  @Roles('DOCTOR', 'NURSE')
  listEncounters(
    @Req() req: AuthenticatedRequest,
    @Query('date') date?: string,
    @Query('polyclinicId') polyclinicId?: string,
  ) {
    if (!req.user) throw new UnauthorizedException('Token tidak valid');
    return this.clnService.listEncounters(req.user.sub, req.user.role, date, polyclinicId);
  }

  @Get('encounters/by-registration/:registrationId')
  @Roles('DOCTOR', 'NURSE')
  getByRegistration(@Param('registrationId') registrationId: string, @Req() req: AuthenticatedRequest) {
    if (!req.user) throw new UnauthorizedException('Token tidak valid');
    return this.clnService.getByRegistrationId(registrationId, req.user.sub, req.user.role);
  }

  @Get('patients/:patientId/registrations/:registrationId/summary')
  @Roles('DOCTOR', 'NURSE')
  getClinicalSummary(@Param('patientId', new ParseUUIDPipe()) patientId: string,
    @Param('registrationId', new ParseUUIDPipe()) registrationId: string, @Req() req: AuthenticatedRequest) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.clnService.getClinicalSummary(patientId, registrationId, req.user.sub, req.user.role);
  }

  @Get('patients/:patientId/registrations/:registrationId/specialty-context')
  @Roles('DOCTOR')
  getSpecialtyContext(@Param('patientId', new ParseUUIDPipe()) patientId: string,
    @Param('registrationId', new ParseUUIDPipe()) registrationId: string, @Req() req: AuthenticatedRequest) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.clnService.getSpecialtyContext(patientId, registrationId, req.user.sub, req.user.role);
  }

  @Get('encounters/:id/pharmacy-tickets')
  @Roles('DOCTOR')
  getPharmacyTickets(@Param('id', new ParseUUIDPipe()) id: string, @Req() req: AuthenticatedRequest) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.clnService.getPharmacyTickets(id, req.user.sub);
  }

  @Get('patients/:patientId/history')
  @Roles('DOCTOR')
  getPatientHistory(@Param('patientId') patientId: string, @Req() req: AuthenticatedRequest) {
    if (!req.user) throw new UnauthorizedException('Token tidak valid');
    return this.clnService.getPatientClinicalHistory(patientId, req.user.sub);
  }

  @Post('encounters')
  @Roles('DOCTOR', 'NURSE')
  upsertEncounter(
    @Body() dto: UpsertEncounterDto,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
    @Headers('if-match') expectedVersion?: string,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.clnService.upsertEncounter(dto, req.user.sub, req.user.role, ip, expectedVersion, idempotencyKey);
  }

  @Post('encounters/:id/sign')
  @Roles('DOCTOR')
  signEncounter(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
    @Headers('if-match') expectedVersion?: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.clnService.signEncounter(id, req.user.sub, req.user.role, ip, expectedVersion);
  }

  @Post('encounters/:id/addendums')
  @Roles('DOCTOR')
  createAddendum(
    @Param('id') id: string,
    @Body() dto: CreateAddendumDto,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.clnService.createAddendum(id, dto, req.user.sub, ip);
  }
}
