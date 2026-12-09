import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PUBLIC_KEY } from '../decorators/roles.decorator';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { PrismaService } from '../../../prisma/prisma.service';

export interface AuthUserPayload {
  sub: string;
  sid: string;
  username: string;
  role: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUserPayload;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, [context.getHandler(), context.getClass()])) {
      return true;
    }

    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Token autentikasi tidak ditemukan');
    }

    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) {
      throw new UnauthorizedException('Token autentikasi tidak valid');
    }

    let payload: AuthUserPayload;
    try {
      payload = await this.jwtService.verifyAsync<AuthUserPayload>(token);
    } catch {
      throw new UnauthorizedException('Token tidak valid atau sudah kedaluwarsa');
    }

    if (!payload || typeof payload.sub !== 'string' || !payload.sub.trim() || typeof payload.sid !== 'string' || !payload.sid) {
      throw new UnauthorizedException('Token tidak valid atau sudah kedaluwarsa');
    }

    const session = await this.prisma.coreAuthSession.findUnique({
      where: { id: payload.sid },
      select: {
        userId: true,
        expiresAt: true,
        user: { select: { id: true, username: true, isActive: true, role: { select: { code: true } } } },
      },
    });

    if (!session || session.userId !== payload.sub || session.expiresAt <= new Date() || !session.user.isActive) {
      throw new UnauthorizedException('Sesi tidak valid atau sudah kedaluwarsa');
    }

    req.user = {
      sub: session.user.id,
      sid: payload.sid,
      username: session.user.username,
      role: session.user.role.code,
    };
    return true;
  }
}
