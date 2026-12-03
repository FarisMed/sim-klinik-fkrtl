import { Controller, Get, Header, Ip, Query, Req, UseGuards } from '@nestjs/common';
import { BiService } from './bi.service';
import { BiExportQueryDto, BiPeriodQueryDto } from './dto/bi-query.dto';
import { AuthenticatedRequest, JwtAuthGuard } from '../core/guards/jwt-auth.guard';
import { RolesGuard } from '../core/guards/roles.guard';
import { Roles } from '../core/decorators/roles.decorator';

@Controller('bi')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN', 'MANAGEMENT', 'DOCTOR', 'CASHIER')
export class BiController {
  constructor(private readonly biService: BiService) {}

  @Get('executive-summary')
  getExecutiveSummary(@Query() query: BiPeriodQueryDto) {
    return this.biService.getExecutiveSummary(query.fromDate, query.toDate);
  }

  @Get('visits/by-polyclinic')
  getPolyclinicVisits(@Query() query: BiPeriodQueryDto) {
    return this.biService.getPolyclinicVisits(query.fromDate, query.toDate);
  }

  @Get('diagnoses/top')
  getTopDiagnoses(@Query() query: BiPeriodQueryDto) {
    return this.biService.getTopDiagnoses(query.fromDate, query.toDate, query.limit ?? 10);
  }

  @Get('revenue/breakdown')
  getRevenueBreakdown(@Query() query: BiPeriodQueryDto) {
    return this.biService.getRevenueBreakdown(query.fromDate, query.toDate);
  }

  @Get('export/csv')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  async exportCsv(
    @Query() query: BiExportQueryDto,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    const result = await this.biService.exportCsv(
      query.dataset ?? 'polyclinic',
      query.fromDate,
      query.toDate,
      req.user?.sub,
      ip,
    );
    return result.csv;
  }
}
