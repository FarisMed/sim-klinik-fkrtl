import {
  Body,
  Controller,
  Get,
  Header,
  Headers,
  HttpCode,
  HttpException,
  Ip,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { parse } from 'cookie';
import { AuthSessionService } from './auth-session.service';
import { CoreService } from './core.service';
import { LoginDto } from './dto/login.dto';
import { CreateClinicUnitDto } from './dto/create-clinic-unit.dto';
import { AuthenticatedRequest } from './guards/jwt-auth.guard';
import { Public, Roles } from './decorators/roles.decorator';

const REFRESH_COOKIE = 'sim_klinik_refresh';
const AUTH_PATH = '/api/v1/core/auth';

@Controller('core')
export class CoreController {
  constructor(
    private readonly coreService: CoreService,
    private readonly sessions: AuthSessionService,
  ) {}

  private cookieOptions(req: Request) {
    return { httpOnly: true, secure: process.env.NODE_ENV === 'production' || req.secure, sameSite: 'strict' as const, path: AUTH_PATH };
  }


  @Get('health')
  @Public()
  health() {
    return this.coreService.getHealth();
  }

  @Post('auth/login')
  @Public()
  @Header('Cache-Control', 'no-store')
  async login(
    @Body() dto: LoginDto,
    @Ip() ip: string,
    @Req() req: Request,
    @Res({ passthrough: true }) response: Response,
    @Headers('user-agent') userAgent?: string,
  ) {
    try {
      const { body, expiresAt, refreshToken } = await this.coreService.login(dto.username, dto.password, ip, userAgent);
      // Replace any browser session associated with the existing refresh cookie.
      await this.sessions.end(parse(req.headers.cookie ?? '')[REFRESH_COOKIE]);
      response.cookie(REFRESH_COOKIE, refreshToken, { ...this.cookieOptions(req), expires: expiresAt });
      return body;
    } catch (error) {
      if (error instanceof HttpException && error.getStatus() === 429) {
        const body = error.getResponse() as { retryAfterSeconds?: number };
        if (body.retryAfterSeconds) response.setHeader('Retry-After', String(body.retryAfterSeconds));
      }
      throw error;
    }
  }

  @Post('auth/refresh')
  @Public()
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  async refresh(@Req() req: Request, @Res({ passthrough: true }) response: Response) {
    const { body, expiresAt, refreshToken } = await this.sessions.refresh(parse(req.headers.cookie ?? '')[REFRESH_COOKIE]);
    response.cookie(REFRESH_COOKIE, refreshToken, { ...this.cookieOptions(req), expires: expiresAt });
    return body;
  }

  @Post('auth/logout')
  @Public()
  @HttpCode(204)
  @Header('Cache-Control', 'no-store')
  async logout(@Req() req: Request, @Res({ passthrough: true }) response: Response) {
    await this.sessions.end(parse(req.headers.cookie ?? '')[REFRESH_COOKIE]);
    response.clearCookie(REFRESH_COOKIE, this.cookieOptions(req));
  }

  @Get('auth/me')
  @Roles('ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE', 'PHARMACY', 'CASHIER', 'MANAGEMENT')
  me(@Req() req: AuthenticatedRequest) {
    if (!req.user?.sub) {
      throw new UnauthorizedException('Token tidak valid');
    }
    return this.coreService.getCurrentUser(req.user.sub);
  }

  @Get('units')
  @Roles('ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE', 'PHARMACY', 'CASHIER', 'MANAGEMENT')
  units() {
    return this.coreService.listClinicUnits();
  }

  @Post('units')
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
  @Roles('ADMIN', 'MANAGEMENT')
  auditLogs(@Query('limit') limit?: string) {
    const parsed = limit ? Number.parseInt(limit, 10) : 50;
    return this.coreService.listAuditLogs(Number.isNaN(parsed) ? 50 : parsed);
  }
}
