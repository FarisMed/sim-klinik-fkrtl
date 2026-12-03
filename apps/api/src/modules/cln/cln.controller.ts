import {
  Body,
  Controller,
  Get,
  Ip,
  Param,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { ClnService } from './cln.service';
import { UpsertEncounterDto } from './dto/upsert-encounter.dto';
import { CreateAddendumDto } from './dto/create-addendum.dto';
import { AuthenticatedRequest, JwtAuthGuard } from '../core/guards/jwt-auth.guard';
import { RolesGuard } from '../core/guards/roles.guard';
import { Roles } from '../core/decorators/roles.decorator';

@Controller('cln')
@UseGuards(JwtAuthGuard, RolesGuard)
export class ClnController {
  constructor(private readonly clnService: ClnService) {}

  @Get('encounters')
  @Roles('ADMIN', 'DOCTOR', 'NURSE', 'PHARMACY', 'CASHIER')
  listEncounters(
    @Query('date') date?: string,
    @Query('polyclinicId') polyclinicId?: string,
  ) {
    return this.clnService.listEncounters(date, polyclinicId);
  }

  @Get('encounters/by-registration/:registrationId')
  @Roles('ADMIN', 'DOCTOR', 'NURSE', 'PHARMACY', 'CASHIER')
  getByRegistration(@Param('registrationId') registrationId: string) {
    return this.clnService.getByRegistrationId(registrationId);
  }

  @Get('patients/:patientId/history')
  @Roles('ADMIN', 'DOCTOR', 'NURSE')
  getPatientHistory(@Param('patientId') patientId: string) {
    return this.clnService.getPatientClinicalHistory(patientId);
  }

  @Post('encounters')
  @Roles('ADMIN', 'DOCTOR', 'NURSE')
  upsertEncounter(
    @Body() dto: UpsertEncounterDto,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.clnService.upsertEncounter(dto, req.user.sub, req.user.roleCode, ip);
  }

  @Post('encounters/:id/sign')
  @Roles('ADMIN', 'DOCTOR')
  signEncounter(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.clnService.signEncounter(id, req.user.sub, req.user.roleCode, ip);
  }

  @Post('encounters/:id/addendums')
  @Roles('ADMIN', 'DOCTOR')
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
