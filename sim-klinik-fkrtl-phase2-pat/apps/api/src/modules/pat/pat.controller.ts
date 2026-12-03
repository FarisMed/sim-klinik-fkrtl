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
import { PatService } from './pat.service';
import { CreatePatientDto } from './dto/create-patient.dto';
import { UpdatePatientDto } from './dto/update-patient.dto';
import { AuthenticatedRequest, JwtAuthGuard } from '../core/guards/jwt-auth.guard';
import { RolesGuard } from '../core/guards/roles.guard';
import { Roles } from '../core/decorators/roles.decorator';

@Controller('pat/patients')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PatController {
  constructor(private readonly patService: PatService) {}

  @Post()
  @Roles('ADMIN', 'REGISTRATION')
  create(
    @Body() dto: CreatePatientDto,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) {
      throw new UnauthorizedException('Token tidak valid');
    }
    return this.patService.createPatient(dto, req.user.sub, ip);
  }

  @Get()
  @Roles('ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE', 'PHARMACY', 'CASHIER')
  search(@Query('q') q?: string) {
    return this.patService.searchPatients(q);
  }

  @Get(':id')
  @Roles('ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE', 'PHARMACY', 'CASHIER')
  detail(@Param('id') id: string) {
    return this.patService.getPatientById(id);
  }

  @Patch(':id')
  @Roles('ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE')
  update(
    @Param('id') id: string,
    @Body() dto: UpdatePatientDto,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) {
      throw new UnauthorizedException('Token tidak valid');
    }
    return this.patService.updatePatient(id, dto, req.user.sub, ip);
  }
}
