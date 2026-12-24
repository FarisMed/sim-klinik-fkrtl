import {
  Body,
  Controller,
  Get,
  Ip,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { RegService } from './reg.service';
import { DoctorSessionCommandDto } from './dto/doctor-session-command.dto';
import type { SessionAction } from './doctor-workspace-policy';
import { CreateRegistrationDto } from './dto/create-registration.dto';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { UpdateQueueStatusDto } from './dto/update-queue-status.dto';
import { CancelRegistrationDto } from './dto/cancel-registration.dto';
import { AuthenticatedRequest } from '../core/guards/jwt-auth.guard';
import { Roles } from '../core/decorators/roles.decorator';
import { CreateClinicSessionDto, IssueAdmissionTicketDto, UpdateServiceTicketDto, PharmacyLaneDto, CheckInBookingDto } from './dto/queue-flow.dto';
import { ServiceQueueService } from './service-queue.service';
import type { QueueService } from './queue-flow';

@Controller('reg')

export class RegController {
  constructor(private readonly regService: RegService, private readonly serviceQueue: ServiceQueueService) {}

  @Get('doctor-workspace')
  @Roles('DOCTOR')
  doctorWorkspace(@Req() req: AuthenticatedRequest, @Query('sessionId', new ParseUUIDPipe({ optional: true })) sessionId?: string) {
    if (!req.user) throw new UnauthorizedException('Token tidak valid');
    return this.regService.doctorWorkspace(req.user.sub, sessionId);
  }

  @Post('doctor-workspace/sessions/:id/commands/:action')
  @Roles('DOCTOR')
  doctorSessionCommand(@Param('id', ParseUUIDPipe) id: string, @Param('action') action: SessionAction,
    @Body() dto: DoctorSessionCommandDto, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    if (!req.user) throw new UnauthorizedException('Token tidak valid');
    return this.regService.doctorSessionCommand(id, action, dto, req.user.sub, ip);
  }

  @Get('clinic-sessions')
  @Roles('ADMIN', 'REGISTRATION')
  listClinicSessions(@Req() req: AuthenticatedRequest, @Query('date') date?: string) {
    if (!req.user) throw new UnauthorizedException('Token tidak valid');
    return this.regService.listClinicSessions(req.user, date);
  }

  @Get('clinic-doctors')
  @Roles('ADMIN', 'REGISTRATION')
  listClinicDoctors() {
    return this.regService.listClinicDoctors();
  }

  @Post('clinic-sessions')
  @Roles('ADMIN', 'REGISTRATION')
  createClinicSession(@Body() dto: CreateClinicSessionDto, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    if (!req.user) throw new UnauthorizedException('Token tidak valid');
    return this.regService.createClinicSession(dto, req.user.sub, ip);
  }

  @Post('bookings/check-in')
  @Roles('ADMIN', 'REGISTRATION')
  checkInBooking(@Body() dto: CheckInBookingDto, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    if (!req.user) throw new UnauthorizedException('Token tidak valid');
    return this.regService.checkInBooking(dto.bookingCode, req.user.sub, ip, dto.admissionTicketId);
  }

  @Patch('registrations/:id/admit')
  @Roles('ADMIN', 'REGISTRATION')
  confirmAdmission(@Param('id', ParseUUIDPipe) id: string, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    if (!req.user) throw new UnauthorizedException('Token tidak valid');
    return this.regService.confirmAdmission(id, req.user.sub, ip);
  }

  @Get('service-queues/:service')
  @Roles('ADMIN', 'REGISTRATION', 'CASHIER', 'PHARMACY')
  listServiceQueue(@Param('service') service: QueueService, @Req() req: AuthenticatedRequest) {
    if (!req.user) throw new UnauthorizedException('Token tidak valid');
    return this.serviceQueue.list(service, req.user.role);
  }

  @Post('service-queues/admission')
  @Roles('ADMIN', 'REGISTRATION')
  issueAdmissionTicket(@Body() dto: IssueAdmissionTicketDto, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    if (!req.user) throw new UnauthorizedException('Token tidak valid');
    return this.serviceQueue.issueAdmission(dto, req.user.sub, ip);
  }

  @Patch('service-queues/tickets/:id')
  @Roles('ADMIN', 'REGISTRATION', 'CASHIER', 'PHARMACY')
  updateServiceTicket(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateServiceTicketDto, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    if (!req.user) throw new UnauthorizedException('Token tidak valid');
    return this.serviceQueue.update(id, dto, { id: req.user.sub, role: req.user.role }, ip);
  }

  @Patch('service-queues/tickets/:id/pharmacy-lane')
  @Roles('ADMIN', 'PHARMACY')
  classifyPharmacy(@Param('id', ParseUUIDPipe) id: string, @Body() dto: PharmacyLaneDto, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    if (!req.user) throw new UnauthorizedException('Token tidak valid');
    return this.serviceQueue.classifyPharmacy(id, dto, req.user.sub, ip);
  }

  @Get('queue-display')
  @Roles('ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE', 'CASHIER', 'PHARMACY')
  queueDisplay() {
    return this.serviceQueue.callDisplay();
  }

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
    @Req() req: AuthenticatedRequest,
    @Query('date') date?: string,
    @Query('polyclinicId') polyclinicId?: string,
  ) {
    if (!req.user) throw new UnauthorizedException('Token tidak valid');
    return this.regService.listAppointments(req.user, date, polyclinicId);
  }

  @Patch('appointments/:id/cancel')
  @Roles('ADMIN', 'REGISTRATION')
  cancelBookedAppointment(@Param('id', ParseUUIDPipe) id: string, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    if (!req.user) throw new UnauthorizedException('Token tidak valid');
    return this.regService.cancelBookedAppointment(id, req.user.sub, ip);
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
    @Req() req: AuthenticatedRequest,
    @Query('date') date?: string,
    @Query('polyclinicId') polyclinicId?: string,
  ) {
    if (!req.user) throw new UnauthorizedException('Token tidak valid');
    return this.regService.listRegistrations(req.user, date, polyclinicId);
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

  @Patch('registrations/:id/complete')
  @Roles('ADMIN', 'REGISTRATION')
  completeRegistration(@Param('id') id: string, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.regService.completeRegistration(id, req.user.sub, ip);
  }

  @Get('queues')
  @Roles('ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE')
  listQueues(
    @Req() req: AuthenticatedRequest,
    @Query('date') date?: string,
    @Query('polyclinicId') polyclinicId?: string,
  ) {
    if (!req.user) throw new UnauthorizedException('Token tidak valid');
    return this.regService.listQueues(date, polyclinicId, req.user);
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
