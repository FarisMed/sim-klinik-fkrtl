import {
  Body,
  Controller,
  Get,
  Ip,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { RegService } from './reg.service';
import { CreateRegistrationDto } from './dto/create-registration.dto';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { UpdateQueueStatusDto } from './dto/update-queue-status.dto';
import { CancelRegistrationDto } from './dto/cancel-registration.dto';
import { AuthenticatedRequest, JwtAuthGuard } from '../core/guards/jwt-auth.guard';
import { RolesGuard } from '../core/guards/roles.guard';
import { Roles } from '../core/decorators/roles.decorator';

@Controller('reg')
@UseGuards(JwtAuthGuard, RolesGuard)
export class RegController {
  constructor(private readonly regService: RegService) {}

  @Post('appointments')
  @Roles('ADMIN', 'REGISTRATION')
  createAppointment(
    @Body() dto: CreateAppointmentDto,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.regService.createAppointment(dto, req.user.sub, ip);
  }

  @Get('appointments')
  @Roles('ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE')
  listAppointments(
    @Query('date') date?: string,
    @Query('polyclinicId') polyclinicId?: string,
  ) {
    return this.regService.listAppointments(date, polyclinicId);
  }

  @Post('appointments/:id/check-in')
  @Roles('ADMIN', 'REGISTRATION')
  checkInAppointment(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.regService.checkInAppointment(id, req.user.sub, ip);
  }

  @Post('registrations')
  @Roles('ADMIN', 'REGISTRATION')
  createRegistration(
    @Body() dto: CreateRegistrationDto,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.regService.createRegistration(dto, req.user.sub, ip);
  }

  @Get('registrations')
  @Roles('ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE', 'PHARMACY', 'CASHIER')
  listRegistrations(
    @Query('date') date?: string,
    @Query('polyclinicId') polyclinicId?: string,
  ) {
    return this.regService.listRegistrations(date, polyclinicId);
  }

  @Patch('registrations/:id/cancel')
  @Roles('ADMIN', 'REGISTRATION')
  cancelRegistration(
    @Param('id') id: string,
    @Body() dto: CancelRegistrationDto,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.regService.cancelRegistration(id, dto, req.user.sub, ip);
  }

  @Get('queues')
  @Roles('ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE')
  listQueues(
    @Query('date') date?: string,
    @Query('polyclinicId') polyclinicId?: string,
  ) {
    return this.regService.listQueues(date, polyclinicId);
  }

  @Patch('queues/:id/status')
  @Roles('ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE')
  updateQueueStatus(
    @Param('id') id: string,
    @Body() dto: UpdateQueueStatusDto,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.regService.updateQueueStatus(id, dto, req.user.sub, ip);
  }
}
