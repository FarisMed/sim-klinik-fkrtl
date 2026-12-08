import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';

export const ACCESS_TOKEN_SECONDS = 15 * 60;
const SESSION_DURATION_MS = 8 * 60 * 60 * 1000;
const LEGACY_REFRESH_FORMAT = /^[A-Za-z0-9_-]{43}$/;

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

  private signRefreshToken(sessionId: string, expiresAt: Date) {
    return this.jwt.signAsync(
      { refreshSessionId: sessionId, purpose: 'refresh-revocation', nonce: randomBytes(32).toString('base64url') },
      { expiresIn: Math.max(1, Math.ceil((expiresAt.getTime() - Date.now()) / 1000)) },
    );
  }

  private async credentials(sessionId: string, expiresAt: Date, refreshToken: string, user: SessionUser) {
    return {
      refreshToken,
      expiresAt,
      body: {
        accessToken: await this.jwt.signAsync({ sub: user.id, sid: sessionId, username: user.username, role: user.role.code }),
        expiresIn: ACCESS_TOKEN_SECONDS,
        sessionId,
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
    const id = randomUUID();
    const now = new Date();
    const expiresAt = new Date(now.getTime() + SESSION_DURATION_MS);
    const refreshToken = await this.signRefreshToken(id, expiresAt);
    const credentials = await this.credentials(id, expiresAt, refreshToken, user);
    await this.prisma.coreAuthSession.deleteMany({ where: { userId: user.id, expiresAt: { lte: now } } });
    await this.prisma.coreAuthSession.create({
      data: { id, userId: user.id, refreshHash: this.hash(refreshToken), expiresAt },
    });
    return credentials;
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
    const refreshToken = await this.signRefreshToken(session.id, session.expiresAt);
    const credentials = await this.credentials(session.id, session.expiresAt, refreshToken, session.user);
    const rotated = await this.prisma.coreAuthSession.updateMany({
      where: { id: session.id, refreshHash, expiresAt: { gt: new Date() }, user: { isActive: true } },
      data: {
        refreshHash: this.hash(refreshToken),
        ...(LEGACY_REFRESH_FORMAT.test(token) ? { legacyRefreshHash: refreshHash } : {}),
      },
    });
    if (rotated.count !== 1) throw new UnauthorizedException('Sesi tidak valid atau sudah kedaluwarsa');
    return credentials;
  }

  async end(token: string | undefined) {
    if (!token) return;
    // A rotated credential can revoke its own session, but only the current hash can refresh it.
    const proof = await this.jwt.verifyAsync<{ purpose?: string; refreshSessionId?: string }>(token).catch(() => null);
    if (proof?.purpose === 'refresh-revocation' && typeof proof.refreshSessionId === 'string') {
      await this.prisma.coreAuthSession.deleteMany({ where: { id: proof.refreshSessionId } });
      return;
    }
    if (LEGACY_REFRESH_FORMAT.test(token)) {
      const hash = this.hash(token);
      await this.prisma.coreAuthSession.deleteMany({
        where: { OR: [{ refreshHash: hash }, { legacyRefreshHash: hash }] },
      });
    }
  }
}
