import {
  Body,
  Controller,
  Get,
  Header,
  Ip,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { AuthenticatedRequest, JwtAuthGuard } from '../core/guards/jwt-auth.guard';
import { RolesGuard } from '../core/guards/roles.guard';
import { Roles } from '../core/decorators/roles.decorator';
import { BiService } from './bi.service';
import { BiQueryDto, ExportBiQueryDto } from './dto/bi-query.dto';

@Controller('bi')
@UseGuards(JwtAuthGuard, RolesGuard)
export class BiController {
  constructor(private readonly biService: BiService) {}

  @Get(['executive-summary', 'dashboard/summary'])
  @Roles('ADMIN', 'MANAGEMENT')
  summary(@Query() query: BiQueryDto) {
    return this.biService.getSummary(query);
  }

  @Get('visits/by-polyclinic')
  @Roles('ADMIN', 'MANAGEMENT')
  visitsByPolyclinic(@Query() query: BiQueryDto) {
    return this.biService.getVisitsByPolyclinic(query);
  }

  @Get('diagnoses/top')
  @Roles('ADMIN', 'MANAGEMENT')
  topDiagnoses(@Query() query: BiQueryDto) {
    return this.biService.getTopDiagnoses(query);
  }

  @Get(['revenue/breakdown', 'revenue'])
  @Roles('ADMIN', 'MANAGEMENT')
  revenue(@Query() query: BiQueryDto) {
    return this.biService.getRevenueBreakdown(query);
  }

  @Get('patients/analytics')
  @Roles('ADMIN', 'MANAGEMENT')
  patientsAnalytics(@Query() query: BiQueryDto) {
    return this.biService.getPatientAnalytics(query);
  }

  @Get('performance')
  @Roles('ADMIN', 'MANAGEMENT')
  performance(@Query() query: BiQueryDto) {
    return this.biService.getPerformance(query);
  }

  @Get('export/csv')
  @Roles('ADMIN', 'MANAGEMENT')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  exportCsv(@Query() query: ExportBiQueryDto) {
    return this.biService.exportCsv(query);
  }

  @Post('refresh')
  @Roles('ADMIN', 'MANAGEMENT')
  refresh(@Req() req: AuthenticatedRequest, @Ip() ip: string) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid');
    return this.biService.refresh(req.user.sub, ip);
  }
}
