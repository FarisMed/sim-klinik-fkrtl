import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from './audit.service';

@Injectable()
export class CoreService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly auditService: AuditService,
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
    const user = await this.prisma.coreUser.findUnique({
      where: { username },
      include: { role: true },
    });

    if (!user || !user.isActive) {
      await this.auditService.record({
        moduleCode: 'CORE',
        action: 'LOGIN_FAILED',
        entityType: 'CoreUser',
        metadata: { username, reason: 'USER_NOT_FOUND_OR_INACTIVE' },
        ipAddress: ip,
        userAgent,
      });
      throw new UnauthorizedException('Username atau password tidak valid');
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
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
      throw new UnauthorizedException('Username atau password tidak valid');
    }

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

  async listClinicUnits() {
    return this.prisma.coreClinicUnit.findMany({
      where: { isActive: true },
      orderBy: { code: 'asc' },
    });
  }
}
