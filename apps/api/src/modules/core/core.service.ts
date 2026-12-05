import {
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { createHmac } from 'node:crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from './audit.service';
import { CreateClinicUnitDto } from './dto/create-clinic-unit.dto';

const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_LOCKOUT_MS = 15 * 60 * 1000;
const MAX_ACCOUNT_FAILURES = 15;
const MAX_IP_FAILURES = 100;

@Injectable()
export class CoreService {
  private lastLoginThrottleCleanupAt = 0;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly auditService: AuditService,
    private readonly configService: ConfigService,
  ) {}

  async getHealth() {
    await this.prisma.$queryRaw`SELECT 1`;
    return {
      status: 'ok',
      module: 'CORE',
      timestamp: new Date().toISOString(),
    };
  }

  async login(username: string, password: string, ip?: string, userAgent?: string) {
    const normalizedUsername = username.trim().toLowerCase();
    const requestIp = ip?.trim() || 'unknown';
    const throttleKeys = [
      {
        key: this.loginThrottleKey(`account:${normalizedUsername}`),
        limit: MAX_ACCOUNT_FAILURES,
      },
      { key: this.loginThrottleKey(`ip:${requestIp}`), limit: MAX_IP_FAILURES },
    ];

    await this.cleanupExpiredLoginThrottleBuckets();
    await this.rejectIfLoginThrottled(throttleKeys);

    const user = await this.prisma.coreUser.findFirst({
      where: {
        OR: [{ username: normalizedUsername }, { email: normalizedUsername }],
      },
      include: { role: true },
    });

    if (!user || !user.isActive) {
      const throttled = await this.recordFailedLogin(throttleKeys);
      await this.auditService.record({
        moduleCode: 'CORE',
        action: 'LOGIN_FAILED',
        entityType: 'CoreUser',
        metadata: { username, reason: 'USER_NOT_FOUND_OR_INACTIVE' },
        ipAddress: ip,
        userAgent,
      });
      if (throttled) this.throwLoginRateLimit(throttled);
      throw new UnauthorizedException('Username atau password tidak valid');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      const throttled = await this.recordFailedLogin(throttleKeys);
      await this.auditService.record({
        actorId: user.id,
        moduleCode: 'CORE',
        action: 'LOGIN_FAILED',
        entityType: 'CoreUser',
        entityId: user.id,
        metadata: { username, reason: 'INVALID_PASSWORD' },
        ipAddress: ip,
        userAgent,
      });
      if (throttled) this.throwLoginRateLimit(throttled);
      throw new UnauthorizedException('Username atau password tidak valid');
    }

    await this.prisma.coreLoginThrottle.deleteMany({
      where: { key: throttleKeys[0].key },
    });

    await this.prisma.coreUser.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await this.auditService.record({
      actorId: user.id,
      moduleCode: 'CORE',
      action: 'LOGIN_SUCCESS',
      entityType: 'CoreUser',
      entityId: user.id,
      metadata: { role: user.role.code },
      ipAddress: ip,
      userAgent,
    });

    const payload = {
      sub: user.id,
      username: user.username,
      role: user.role.code,
    };

    return {
      accessToken: await this.jwtService.signAsync(payload),
      user: {
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        roleCode: user.role.code,
        roleName: user.role.name,
        isDummy: user.isDummy,
      },
    };
  }

  private loginThrottleKey(scope: string): string {
    const secret = this.configService.get<string>('JWT_SECRET');
    if (!secret) throw new Error('JWT_SECRET must be configured to protect login throttling.');
    return createHmac('sha256', secret).update(scope).digest('hex');
  }

  private async cleanupExpiredLoginThrottleBuckets(): Promise<void> {
    const now = Date.now();
    if (now - this.lastLoginThrottleCleanupAt < 5 * 60 * 1000) return;
    this.lastLoginThrottleCleanupAt = now;

    await this.prisma.coreLoginThrottle.deleteMany({
      where: { updatedAt: { lt: new Date(now - 60 * 60 * 1000) } },
    });
  }

  private async rejectIfLoginThrottled(
    buckets: Array<{ key: string; limit: number }>,
  ): Promise<void> {
    const now = new Date();
    const locked = await this.prisma.coreLoginThrottle.findMany({
      where: { key: { in: buckets.map(({ key }) => key) }, lockedUntil: { gt: now } },
      select: { lockedUntil: true },
    });
    if (!locked.length) return;

    const retryAt = locked.reduce(
      (latest, bucket) => (bucket.lockedUntil! > latest ? bucket.lockedUntil! : latest),
      now,
    );
    this.throwLoginRateLimit(retryAt);
  }

  private async recordFailedLogin(
    buckets: Array<{ key: string; limit: number }>,
  ): Promise<Date | null> {
    const now = new Date();
    const windowCutoff = new Date(now.getTime() - LOGIN_WINDOW_MS);
    const lockUntil = new Date(now.getTime() + LOGIN_LOCKOUT_MS);

    for (const bucket of buckets) {
      await this.prisma.$executeRaw`
        INSERT INTO "core_login_throttles"
          ("key", "failed_attempts", "window_started_at", "locked_until", "updated_at")
        VALUES (${bucket.key}, 1, ${now}, NULL, ${now})
        ON CONFLICT ("key") DO UPDATE SET
          "failed_attempts" = CASE
            WHEN "core_login_throttles"."window_started_at" <= ${windowCutoff} THEN 1
            ELSE "core_login_throttles"."failed_attempts" + 1
          END,
          "window_started_at" = CASE
            WHEN "core_login_throttles"."window_started_at" <= ${windowCutoff} THEN ${now}
            ELSE "core_login_throttles"."window_started_at"
          END,
          "locked_until" = CASE
            WHEN "core_login_throttles"."window_started_at" <= ${windowCutoff} THEN NULL
            WHEN "core_login_throttles"."failed_attempts" + 1 >= ${bucket.limit} THEN ${lockUntil}
            ELSE "core_login_throttles"."locked_until"
          END,
          "updated_at" = ${now}
      `;
    }

    const locked = await this.prisma.coreLoginThrottle.findMany({
      where: { key: { in: buckets.map(({ key }) => key) }, lockedUntil: { gt: now } },
      select: { lockedUntil: true },
    });
    if (!locked.length) return null;
    return locked.reduce(
      (latest, bucket) => (bucket.lockedUntil! > latest ? bucket.lockedUntil! : latest),
      now,
    );
  }

  private throwLoginRateLimit(retryAt: Date): never {
    const retryAfterSeconds = Math.max(1, Math.ceil((retryAt.getTime() - Date.now()) / 1000));
    throw new HttpException({
      statusCode: 429,
      message: 'Terlalu banyak percobaan login. Coba kembali setelah masa pembatasan berakhir.',
      retryAfterSeconds,
    }, HttpStatus.TOO_MANY_REQUESTS);
  }

  async getCurrentUser(userId: string) {
    const user = await this.prisma.coreUser.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        email: true,
        fullName: true,
        isActive: true,
        isDummy: true,
        lastLoginAt: true,
        role: {
          select: {
            id: true,
            code: true,
            name: true,
          },
        },
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Sesi pengguna tidak aktif');
    }

    return user;
  }

  async listClinicUnits() {
    return this.prisma.coreClinicUnit.findMany({
      where: { isActive: true },
      orderBy: { code: 'asc' },
    });
  }

  async createClinicUnit(dto: CreateClinicUnitDto, actorId: string, ip?: string) {
    const normalizedCode = dto.code.trim().toUpperCase();
    const existing = await this.prisma.coreClinicUnit.findUnique({
      where: { code: normalizedCode },
    });

    if (existing) {
      throw new ConflictException(`Kode unit ${normalizedCode} sudah digunakan`);
    }

    const created = await this.prisma.coreClinicUnit.create({
      data: {
        code: normalizedCode,
        name: dto.name.trim(),
        unitType: dto.unitType,
        bpjsCode: dto.bpjsCode ?? null,
        isActive: dto.isActive ?? true,
      },
    });

    await this.auditService.record({
      actorId,
      moduleCode: 'CORE',
      action: 'CREATE',
      entityType: 'CoreClinicUnit',
      entityId: created.id,
      metadata: {
        code: created.code,
        name: created.name,
        unitType: created.unitType,
      } as Prisma.InputJsonValue,
      ipAddress: ip,
    });

    return created;
  }

  async listAuditLogs(limit = 50) {
    const safeLimit = Math.min(Math.max(limit, 1), 200);
    return this.prisma.coreAuditLog.findMany({
      take: safeLimit,
      orderBy: { createdAt: 'desc' },
      include: {
        actor: {
          select: {
            id: true,
            username: true,
            fullName: true,
          },
        },
      },
    });
  }
}
