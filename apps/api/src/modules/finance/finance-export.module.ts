import { Controller, Get, Header, Ip, Module, Query, Req, StreamableFile, UnauthorizedException } from '@nestjs/common';
import { Roles } from '../core/decorators/roles.decorator';
import { AuthenticatedRequest } from '../core/guards/jwt-auth.guard';
import { FinanceExportQuery } from './finance-export.query';
import { FinanceExportService } from './finance-export.service';

@Controller('finance')
class FinanceExportController {
  constructor(private readonly finance: FinanceExportService) {}

  @Get('exports/csv')
  @Roles('ADMIN')
  @Header('Cache-Control', 'no-store')
  async export(@Query() query: FinanceExportQuery, @Req() req: AuthenticatedRequest, @Ip() ip: string) {
    if (!req.user?.sub) throw new UnauthorizedException('Token tidak valid.');
    const { bytes, filename } = await this.finance.build(query, req.user.sub, ip);
    return new StreamableFile(bytes, { type: 'application/zip', disposition: `attachment; filename="${filename}"` });
  }
}

@Module({
  controllers: [FinanceExportController],
  providers: [FinanceExportService],
})
export class FinanceExportModule {}
