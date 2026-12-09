import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Ip,
  Param,
  Post,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { IntBpjsService } from './int-bpjs.service';
import {
  ParticipantLookupQueryDto,
  PesertaByKartuQueryDto,
  PesertaByNikQueryDto,
  RujukanQueryDto,
} from './dto/peserta-query.dto';
import { CreateSepDto, DeleteSepDto } from './dto/create-sep.dto';
import { UpdateAntreanTaskDto, IcareValidateDto } from './dto/antrean-icare.dto';
import { AuthenticatedRequest } from '../core/guards/jwt-auth.guard';
import { Roles } from '../core/decorators/roles.decorator';

@Controller('int-bpjs')

export class IntBpjsController {
  constructor(private readonly bpjsService: IntBpjsService) {}

  // Specification route: exactly one of noKartu or nik must be supplied.
  @Get('participants')
  @Roles('ADMIN', 'REGISTRATION')
  participants(@Query() query: ParticipantLookupQueryDto, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    if (Boolean(query.noKartu) === Boolean(query.nik)) {
      throw new BadRequestException('Isi tepat satu parameter noKartu atau nik.');
    }
    return query.noKartu
      ? this.bpjsService.lookupPesertaByKartu(query.noKartu, query.tglPelayanan, req.user?.sub, ip)
      : this.bpjsService.lookupPesertaByNik(query.nik!, query.tglPelayanan, req.user?.sub, ip);
  }

  // Panel compatibility routes.
  @Get('vclaim/peserta/nokartu')
  @Roles('ADMIN', 'REGISTRATION')
  pesertaByKartu(@Query() query: PesertaByKartuQueryDto, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    return this.bpjsService.lookupPesertaByKartu(query.noKartu, query.tglPelayanan, req.user?.sub, ip);
  }

  @Get('vclaim/peserta/nik')
  @Roles('ADMIN', 'REGISTRATION')
  pesertaByNik(@Query() query: PesertaByNikQueryDto, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    return this.bpjsService.lookupPesertaByNik(query.nik, query.tglPelayanan, req.user?.sub, ip);
  }

  @Get('referrals')
  @Get('vclaim/rujukan')
  @Roles('ADMIN', 'REGISTRATION')
  rujukan(@Query() query: RujukanQueryDto, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    return this.bpjsService.lookupRujukan(query.noRujukan, req.user?.sub, ip);
  }

  @Get('vclaim/fingerprint-status')
  @Roles('ADMIN', 'REGISTRATION')
  fingerprintStatus(@Query() dto: PesertaByKartuQueryDto, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.bpjsService.lookupFingerprint(dto.noKartu, dto.tglPelayanan, req.user.sub, ip);
  }

  @Get('vclaim/sep')
  @Roles('ADMIN', 'REGISTRATION')
  listSeps() {
    return this.bpjsService.listSeps();
  }

  @Post(['seps', 'vclaim/sep'])
  @Roles('ADMIN', 'REGISTRATION')
  createSep(@Body() dto: CreateSepDto, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.bpjsService.createSep(dto, req.user.sub, ip);
  }

  @Delete('seps/:sepId')
  @Roles('ADMIN', 'REGISTRATION')
  deleteSepBySpec(
    @Param('sepId') id: string,
    @Body() dto: DeleteSepDto,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.bpjsService.deleteSep(id, dto, req.user.sub, ip);
  }

  @Delete('vclaim/sep/:id')
  @Roles('ADMIN', 'REGISTRATION')
  deleteSep(@Param('id') id: string, @Body() dto: DeleteSepDto, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.bpjsService.deleteSep(id, dto, req.user.sub, ip);
  }

  @Get('antrean/tasks')
  @Roles('ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE', 'PHARMACY')
  listAntreanTasks(@Query('registrationId') registrationId?: string) {
    return this.bpjsService.listAntreanTasks(registrationId);
  }

  @Post('antrean/task')
  @Roles('ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE', 'PHARMACY')
  updateAntreanTask(@Body() dto: UpdateAntreanTaskDto, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.bpjsService.updateAntreanTask(dto, req.user.sub, ip);
  }

  @Get('icare')
  @Roles('ADMIN', 'DOCTOR')
  icare(@Query() query: IcareValidateDto, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.bpjsService.validateIcare(query, req.user.sub, ip);
  }

  @Post('icare/validate')
  @Roles('ADMIN', 'DOCTOR')
  validateIcare(@Body() dto: IcareValidateDto, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.bpjsService.validateIcare(dto, req.user.sub, ip);
  }

  @Get('outbox')
  @Roles('ADMIN', 'REGISTRATION')
  listOutbox() {
    return this.bpjsService.listOutbox();
  }

  @Post('outbox/:id/retry')
  @Roles('ADMIN')
  retryOutbox(@Param('id') id: string, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.bpjsService.retryOutbox(id, req.user.sub, ip);
  }

  @Get('logs')
  @Roles('ADMIN')
  listLogs() {
    return this.bpjsService.listLogs();
  }
}
