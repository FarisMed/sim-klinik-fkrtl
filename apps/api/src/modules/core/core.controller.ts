import {
  Body,
  Controller,
  Get,
  Headers,
  Ip,
  Post,
  Query,
  Req,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { CoreService } from './core.service';
import { LoginDto } from './dto/login.dto';
import { CreateClinicUnitDto } from './dto/create-clinic-unit.dto';
import { AuthenticatedRequest, JwtAuthGuard } from './guards/jwt-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { Roles } from './decorators/roles.decorator';

@Controller('core')
export class CoreController {
  constructor(private readonly coreService: CoreService) {}

  @Get('health')
  health() {
    return this.coreService.getHealth();
  }

  @Post('auth/login')
  login(
    @Body() dto: LoginDto,
    @Ip() ip: string,
    @Headers('user-agent') userAgent?: string,
  ) {
    return this.coreService.login(dto.username, dto.password, ip, userAgent);
  }

  @Get('auth/me')
  @UseGuards(JwtAuthGuard)
  me(@Req() req: AuthenticatedRequest) {
    if (!req.user?.sub) {
      throw new UnauthorizedException('Token tidak valid');
    }
    return this.coreService.getCurrentUser(req.user.sub);
  }

  @Get('units')
  @UseGuards(JwtAuthGuard)
  units() {
    return this.coreService.listClinicUnits();
  }

  @Post('units')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  createUnit(
    @Body() dto: CreateClinicUnitDto,
    @Req() req: AuthenticatedRequest,
    @Ip() ip: string,
  ) {
    if (!req.user?.sub) {
      throw new UnauthorizedException('Token tidak valid');
    }
    return this.coreService.createClinicUnit(dto, req.user.sub, ip);
  }

  @Get('audit-logs')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN', 'MANAGEMENT')
  auditLogs(@Query('limit') limit?: string) {
    const parsed = limit ? Number.parseInt(limit, 10) : 50;
    return this.coreService.listAuditLogs(Number.isNaN(parsed) ? 50 : parsed);
  }
}
