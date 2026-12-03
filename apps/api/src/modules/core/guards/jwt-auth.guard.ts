import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Request } from 'express';
import { PrismaService } from '../../../prisma/prisma.service';

export interface AuthUserPayload {
  sub: string;
  username: string;
  role: string;
}

export interface AuthenticatedRequest extends Request {
  user?: AuthUserPayload;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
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

    if (!payload || typeof payload.sub !== 'string' || !payload.sub.trim()) {
      throw new UnauthorizedException('Token tidak valid atau sudah kedaluwarsa');
    }

    const user = await this.prisma.coreUser.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        username: true,
        isActive: true,
        role: { select: { code: true } },
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Akun pengguna tidak aktif atau tidak ditemukan');
    }

    req.user = {
      sub: user.id,
      username: user.username,
      role: user.role.code,
    };
    return true;
  }
}
