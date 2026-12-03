import {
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
  UseGuards,
} from '@nestjs/common';
import { IntBpjsService } from './int-bpjs.service';
import {
  PesertaByKartuQueryDto,
  PesertaByNikQueryDto,
  RujukanQueryDto,
} from './dto/peserta-query.dto';
import { CreateSepDto, DeleteSepDto } from './dto/create-sep.dto';
import { UpdateAntreanTaskDto, IcareValidateDto } from './dto/antrean-icare.dto';
import { AuthenticatedRequest, JwtAuthGuard } from '../core/guards/jwt-auth.guard';
import { RolesGuard } from '../core/guards/roles.guard';
import { Roles } from '../core/decorators/roles.decorator';

@Controller('int-bpjs')
@UseGuards(JwtAuthGuard, RolesGuard)
export class IntBpjsController {
  constructor(private readonly bpjsService: IntBpjsService) {}

  @Get('vclaim/peserta/nokartu')
  @Roles('ADMIN', 'REGISTRATION', 'DOCTOR', 'CASHIER')
  pesertaByKartu(@Query() query: PesertaByKartuQueryDto, @Req() req: AuthenticatedRequest) {
    return this.bpjsService.lookupPesertaByKartu(query.noKartu, query.tglPelayanan, req.user?.sub);
  }

  @Get('vclaim/peserta/nik')
  @Roles('ADMIN', 'REGISTRATION', 'DOCTOR', 'CASHIER')
  pesertaByNik(@Query() query: PesertaByNikQueryDto, @Req() req: AuthenticatedRequest) {
    return this.bpjsService.lookupPesertaByNik(query.nik, query.tglPelayanan, req.user?.sub);
  }

  @Get('vclaim/rujukan')
  @Roles('ADMIN', 'REGISTRATION', 'DOCTOR')
  rujukan(@Query() query: RujukanQueryDto, @Req() req: AuthenticatedRequest) {
    return this.bpjsService.lookupRujukan(query.noRujukan, req.user?.sub);
  }

  @Get('vclaim/sep')
  @Roles('ADMIN', 'REGISTRATION', 'DOCTOR', 'CASHIER', 'MANAGEMENT')
  listSeps() {
    return this.bpjsService.listSeps();
  }

  @Post('vclaim/sep')
  @Roles('ADMIN', 'REGISTRATION')
  createSep(
    @Body() dto: CreateSepDto,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.bpjsService.createSep(dto, req.user.sub, ip);
  }

  @Delete('vclaim/sep/:id')
  @Roles('ADMIN', 'REGISTRATION')
  deleteSep(
    @Param('id') id: string,
    @Body() dto: DeleteSepDto,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.bpjsService.deleteSep(id, dto, req.user.sub, ip);
  }

  @Get('antrean/tasks')
  @Roles('ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE', 'PHARMACY', 'MANAGEMENT')
  listAntreanTasks(@Query('registrationId') registrationId?: string) {
    return this.bpjsService.listAntreanTasks(registrationId);
  }

  @Post('antrean/task')
  @Roles('ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE', 'PHARMACY')
  updateAntreanTask(
    @Body() dto: UpdateAntreanTaskDto,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.bpjsService.updateAntreanTask(dto, req.user.sub, ip);
  }

  @Post('icare/validate')
  @Roles('ADMIN', 'DOCTOR')
  validateIcare(@Body() dto: IcareValidateDto, @Req() req: AuthenticatedRequest) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.bpjsService.validateIcare(dto, req.user.sub);
  }

  @Get('logs')
  @Roles('ADMIN', 'MANAGEMENT')
  listLogs() {
    return this.bpjsService.listLogs();
  }
}
