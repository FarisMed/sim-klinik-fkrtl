import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';

export const ACCESS_TOKEN_SECONDS = 15 * 60;
const SESSION_DURATION_MS = 8 * 60 * 60 * 1000;

type SessionUser = {
  id: string;
  username: string;
  fullName: string;
  isDummy: boolean;
  role: { code: string; name: string };
};

@Injectable()
export class AuthSessionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  private hash(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }

  private async credentials(sessionId: string, expiresAt: Date, refreshToken: string, user: SessionUser) {
    return {
      refreshToken,
      expiresAt,
      body: {
        accessToken: await this.jwt.signAsync({ sub: user.id, sid: sessionId, username: user.username, role: user.role.code }),
        expiresIn: ACCESS_TOKEN_SECONDS,
        user: {
          id: user.id,
          username: user.username,
          fullName: user.fullName,
          roleCode: user.role.code,
          roleName: user.role.name,
          isDummy: user.isDummy,
        },
      },
    };
  }

  async start(user: SessionUser) {
    const refreshToken = randomBytes(32).toString('base64url');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + SESSION_DURATION_MS);
    await this.prisma.coreAuthSession.deleteMany({ where: { userId: user.id, expiresAt: { lte: now } } });
    const session = await this.prisma.coreAuthSession.create({
      data: { userId: user.id, refreshHash: this.hash(refreshToken), expiresAt },
    });
    return this.credentials(session.id, expiresAt, refreshToken, user);
  }

  async refresh(token: string | undefined) {
    if (!token) throw new UnauthorizedException('Sesi tidak valid atau sudah kedaluwarsa');
    const refreshHash = this.hash(token);
    const now = new Date();
    const session = await this.prisma.coreAuthSession.findUnique({
      where: { refreshHash },
      include: { user: { include: { role: true } } },
    });
    if (!session || session.expiresAt <= now || !session.user.isActive) {
      throw new UnauthorizedException('Sesi tidak valid atau sudah kedaluwarsa');
    }
    const refreshToken = randomBytes(32).toString('base64url');
    const rotated = await this.prisma.coreAuthSession.updateMany({
      where: { id: session.id, refreshHash, expiresAt: { gt: now }, user: { isActive: true } },
      data: { refreshHash: this.hash(refreshToken) },
    });
    if (rotated.count !== 1) throw new UnauthorizedException('Sesi tidak valid atau sudah kedaluwarsa');
    return this.credentials(session.id, session.expiresAt, refreshToken, session.user);
  }

  async end(token: string | undefined) {
    if (token) await this.prisma.coreAuthSession.deleteMany({ where: { refreshHash: this.hash(token) } });
  }
}
