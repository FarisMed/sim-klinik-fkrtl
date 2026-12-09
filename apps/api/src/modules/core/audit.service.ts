import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

export interface AuditLogInput {
  actorId?: string | null;
  moduleCode: 'CORE' | 'PAT' | 'REG' | 'CLN' | 'PHA' | 'BIL' | 'INT-BPJS' | 'INT-SS' | 'BI';
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Prisma.InputJsonValue;
  ipAddress?: string | null;
  userAgent?: string | null;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async record(input: AuditLogInput, db: Prisma.TransactionClient = this.prisma): Promise<void> {
    await db.coreAuditLog.create({
      data: {
        actorId: input.actorId ?? null,
        moduleCode: input.moduleCode,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        metadata: input.metadata ?? Prisma.JsonNull,
        ipAddress: input.ipAddress ?? null,
        userAgent: input.userAgent ?? null,
      },
    });
  }
}
