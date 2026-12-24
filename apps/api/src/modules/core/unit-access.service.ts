import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Prisma } from '@prisma/client';
import { IsISO8601, IsOptional, IsUUID, Matches } from 'class-validator';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from './audit.service';

export interface UnitActor {
  sub: string;
  role: string;
}

const scopedRoles = ['REGISTRATION', 'DOCTOR', 'NURSE'];
const timeZone = /(?:Z|[+-]\d{2}:\d{2})$/;

export class CreateUnitAssignmentDto {
  @IsUUID()
  userId!: string;

  @IsUUID()
  unitId!: string;

  @IsISO8601({ strict: true })
  @Matches(timeZone)
  startsAt!: string;

  @IsOptional()
  @IsISO8601({ strict: true })
  @Matches(timeZone)
  endsAt?: string;
}

@Injectable()
export class UnitAccessService {
  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {
    const unitEnforced = this.enforced();
    const workspaceMode = this.config.get<string>('DOCTOR_WORKSPACE_MODE')?.trim() || 'OFF';
    if (workspaceMode !== 'OFF' && workspaceMode !== 'ENFORCE') throw new Error('DOCTOR_WORKSPACE_MODE harus OFF atau ENFORCE.');
    if (workspaceMode === 'ENFORCE' && !unitEnforced) throw new Error('Workspace dokter membutuhkan OUTPATIENT_ABAC_MODE=ENFORCE.');
  }

  enforced() {
    const value = this.config.get<string>('OUTPATIENT_ABAC_MODE')?.trim() || 'OFF';
    if (value !== 'OFF' && value !== 'ENFORCE') throw new Error('OUTPATIENT_ABAC_MODE harus OFF atau ENFORCE.');
    return value === 'ENFORCE';
  }

  unitScope(actor: UnitActor): Prisma.CoreClinicUnitWhereInput {
    if (!this.enforced() || !scopedRoles.includes(actor.role)) return {};
    const now = new Date();
    return {
      isActive: true,
      unitAssignments: { some: {
        userId: actor.sub, roleCode: actor.role, user: { isActive: true, role: { code: actor.role } },
        revokedAt: null, startsAt: { lte: now }, OR: [{ endsAt: null }, { endsAt: { gt: now } }],
      } },
    };
  }

  async assertUnit(tx: Prisma.TransactionClient, actor: UnitActor, unitId: string) {
    if (!this.enforced() || !scopedRoles.includes(actor.role)) return;
    // Shared row locks allow concurrent care while a revocation waits for in-flight writes.
    const now = new Date();
    const grants = await tx.$queryRaw<{ id: string }[]>`
      SELECT assignment.id
      FROM core_unit_assignments assignment
      JOIN core_users staff ON staff.id = assignment.user_id
      JOIN core_roles role ON role.id = staff.role_id
      JOIN core_clinic_units unit ON unit.id = assignment.unit_id
      WHERE staff.id = ${actor.sub} AND staff.is_active AND role.code = ${actor.role}
        AND unit.id = ${unitId} AND unit.is_active AND assignment.revoked_at IS NULL
        AND assignment.role_code = role.code
        AND assignment.starts_at <= ${now} AND (assignment.ends_at IS NULL OR assignment.ends_at > ${now})
      ORDER BY assignment.id LIMIT 1 FOR SHARE OF assignment
    `;
    if (!grants.length) throw new ForbiddenException('Tidak ada penugasan aktif pada unit layanan ini.');
  }

  private async lockStaff(tx: Prisma.TransactionClient, userId: string) {
    await tx.$queryRaw`SELECT id FROM core_users WHERE id = ${userId} FOR UPDATE`;
  }

  list(userId: string) {
    return this.prisma.coreUnitAssignment.findMany({
      where: { userId }, orderBy: [{ startsAt: 'desc' }, { id: 'asc' }],
      include: { unit: { select: { id: true, code: true, name: true } } },
    });
  }

  async grant(dto: CreateUnitAssignmentDto, actorId: string, ip?: string) {
    const startsAt = new Date(dto.startsAt);
    const endsAt = dto.endsAt ? new Date(dto.endsAt) : null;
    if (!Number.isFinite(startsAt.getTime()) || (endsAt && (!Number.isFinite(endsAt.getTime()) || endsAt <= startsAt))) {
      throw new BadRequestException('Waktu berakhir harus setelah waktu mulai penugasan.');
    }
    return this.prisma.$transaction(async (tx) => {
      await this.lockStaff(tx, dto.userId);
      const member = await tx.coreUser.findFirst({
        where: { id: dto.userId, isActive: true, role: { code: { in: scopedRoles } } }, select: { role: { select: { code: true } } },
      });
      const unit = await tx.coreClinicUnit.findFirst({
        where: { id: dto.unitId, isActive: true }, select: { id: true },
      });
      if (!member || !unit) throw new BadRequestException('Petugas dengan peran yang sesuai dan unit aktif diperlukan.');
      const assignmentData = { userId: dto.userId, unitId: dto.unitId, startsAt, endsAt, roleCode: member.role.code };
      const existing = await tx.coreUnitAssignment.findFirst({ where: { ...assignmentData, revokedAt: null } });
      if (existing) return existing;
      const assignment = await tx.coreUnitAssignment.create({ data: assignmentData });
      await this.audit.record({
        actorId, ipAddress: ip, moduleCode: 'CORE', action: 'UNIT_ASSIGNMENT_GRANT',
        entityType: 'CoreUnitAssignment', entityId: assignment.id,
      }, tx);
      return assignment;
    });
  }

  async revoke(id: string, actorId: string, ip?: string) {
    return this.prisma.$transaction(async (tx) => {
      const assignment = await tx.coreUnitAssignment.findUnique({ where: { id } });
      if (!assignment) throw new NotFoundException('Penugasan unit tidak ditemukan.');
      await this.lockStaff(tx, assignment.userId);
      const changed = await tx.coreUnitAssignment.updateMany({ where: { id, revokedAt: null }, data: { revokedAt: new Date() } });
      if (changed.count) await this.audit.record({
        actorId, ipAddress: ip, moduleCode: 'CORE', action: 'UNIT_ASSIGNMENT_REVOKE',
        entityType: 'CoreUnitAssignment', entityId: id,
      }, tx);
    });
  }
}
