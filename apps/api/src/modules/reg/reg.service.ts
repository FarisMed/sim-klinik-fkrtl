import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../core/audit.service';
import { CreateRegistrationDto } from './dto/create-registration.dto';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { UpdateQueueStatusDto } from './dto/update-queue-status.dto';
import { CancelRegistrationDto } from './dto/cancel-registration.dto';

@Injectable()
export class RegService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private normalizeDateOnly(input?: string): { dateObj: Date; yyyymmdd: string } {
    const raw = input ? new Date(input) : new Date();
    if (Number.isNaN(raw.getTime())) {
      throw new BadRequestException('Format tanggal tidak valid');
    }
    const isoDate = raw.toISOString().slice(0, 10); // YYYY-MM-DD
    const dateObj = new Date(`${isoDate}T00:00:00.000Z`);
    const yyyymmdd = isoDate.replace(/-/g, '');
    return { dateObj, yyyymmdd };
  }

  private buildQueuePrefix(unitCode: string): string {
    const cleaned = unitCode.replace(/^POLI-/i, '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    return cleaned.slice(0, 4) || 'POL';
  }

  private async generateRegistrationNumber(tx: Prisma.TransactionClient, dateObj: Date, yyyymmdd: string): Promise<string> {
    const count = await tx.regRegistration.count({
      where: { registrationDate: dateObj },
    });
    let seq = count + 1;
    while (true) {
      const candidate = `REG-${yyyymmdd}-${String(seq).padStart(4, '0')}`;
      const exists = await tx.regRegistration.findUnique({
        where: { registrationNumber: candidate },
        select: { id: true },
      });
      if (!exists) return candidate;
      seq += 1;
    }
  }

  private async generateAppointmentCode(tx: Prisma.TransactionClient, dateObj: Date, yyyymmdd: string): Promise<string> {
    const count = await tx.regAppointment.count({
      where: { scheduledDate: dateObj },
    });
    let seq = count + 1;
    while (true) {
      const candidate = `APT-${yyyymmdd}-${String(seq).padStart(4, '0')}`;
      const exists = await tx.regAppointment.findUnique({
        where: { appointmentCode: candidate },
        select: { id: true },
      });
      if (!exists) return candidate;
      seq += 1;
    }
  }

  async createAppointment(dto: CreateAppointmentDto, actorId: string, ip?: string) {
    const patient = await this.prisma.patPatient.findUnique({ where: { id: dto.patientId } });
    if (!patient || !patient.isActive) {
      throw new BadRequestException('Pasien tidak ditemukan atau tidak aktif');
    }

    const polyclinic = await this.prisma.coreClinicUnit.findUnique({ where: { id: dto.polyclinicId } });
    if (!polyclinic || !polyclinic.isActive || polyclinic.unitType !== 'POLYCLINIC') {
      throw new BadRequestException('Poliklinik tidak valid atau tidak aktif');
    }

    const { dateObj, yyyymmdd } = this.normalizeDateOnly(dto.scheduledDate);

    const created = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`REG:APT:${yyyymmdd}`}))::text AS lock_status`;
      const appointmentCode = await this.generateAppointmentCode(tx, dateObj, yyyymmdd);
      return tx.regAppointment.create({
        data: {
          appointmentCode,
          patientId: dto.patientId,
          polyclinicId: dto.polyclinicId,
          practitionerId: dto.practitionerId ?? null,
          scheduledDate: dateObj,
          scheduledTime: dto.scheduledTime ?? null,
          payerType: dto.payerType ?? 'SELF_PAY',
          bookingSource: dto.bookingSource ?? 'WALK_IN',
          status: 'BOOKED',
          notes: dto.notes?.trim() ?? null,
          createdBy: actorId,
          updatedBy: actorId,
        },
        include: {
          patient: { select: { id: true, mrn: true, fullName: true } },
          polyclinic: { select: { id: true, code: true, name: true } },
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });

    await this.auditService.record({
      actorId,
      moduleCode: 'REG',
      action: 'APPOINTMENT_CREATE',
      entityType: 'RegAppointment',
      entityId: created.id,
      metadata: {
        appointmentCode: created.appointmentCode,
        patientMrn: created.patient.mrn,
        polyclinicCode: created.polyclinic.code,
      } as Prisma.InputJsonValue,
      ipAddress: ip,
    });

    return created;
  }

  async listAppointments(date?: string, polyclinicId?: string) {
    const where: Prisma.RegAppointmentWhereInput = {};
    if (date) {
      where.scheduledDate = this.normalizeDateOnly(date).dateObj;
    }
    if (polyclinicId) {
      where.polyclinicId = polyclinicId;
    }

    return this.prisma.regAppointment.findMany({
      where,
      take: 100,
      orderBy: [{ scheduledDate: 'desc' }, { createdAt: 'desc' }],
      include: {
        patient: { select: { id: true, mrn: true, fullName: true } },
        polyclinic: { select: { id: true, code: true, name: true } },
        registration: { select: { id: true, registrationNumber: true } },
      },
    });
  }

  async checkInAppointment(appointmentId: string, actorId: string, ip?: string) {
    const appt = await this.prisma.regAppointment.findUnique({
      where: { id: appointmentId },
      include: { registration: true },
    });

    if (!appt) {
      throw new NotFoundException('Data janji temu tidak ditemukan');
    }
    if (appt.status !== 'BOOKED') {
      throw new ConflictException(`Janji temu berstatus ${appt.status} dan tidak dapat check-in`);
    }

    return this.createRegistration(
      {
        patientId: appt.patientId,
        polyclinicId: appt.polyclinicId,
        practitionerId: appt.practitionerId ?? undefined,
        appointmentId: appt.id,
        registrationDate: appt.scheduledDate.toISOString().slice(0, 10),
        visitType: 'FOLLOW_UP',
        payerType: appt.payerType as 'SELF_PAY' | 'BPJS' | 'INSURANCE',
        chiefComplaint: appt.notes ?? undefined,
      },
      actorId,
      ip,
    );
  }

  async createRegistration(dto: CreateRegistrationDto, actorId: string, ip?: string) {
    const patient = await this.prisma.patPatient.findUnique({ where: { id: dto.patientId } });
    if (!patient || !patient.isActive) {
      throw new BadRequestException('Pasien tidak ditemukan atau nonaktif');
    }

    const polyclinic = await this.prisma.coreClinicUnit.findUnique({ where: { id: dto.polyclinicId } });
    if (!polyclinic || !polyclinic.isActive || polyclinic.unitType !== 'POLYCLINIC') {
      throw new BadRequestException('Unit tujuan harus berupa poliklinik aktif');
    }

    const { dateObj, yyyymmdd } = this.normalizeDateOnly(dto.registrationDate);

    const prefix = this.buildQueuePrefix(polyclinic.code);

    const created = await this.prisma.$transaction(async (tx) => {
      // Registration numbers share one daily sequence across clinics.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`REG:VISIT:${yyyymmdd}`}))::text AS lock_status`;

      if (!dto.forceDuplicateSameDay) {
        const activeSameDay = await tx.regRegistration.findFirst({
          where: {
            patientId: dto.patientId,
            polyclinicId: dto.polyclinicId,
            registrationDate: dateObj,
            status: { in: ['REGISTERED', 'IN_PROGRESS'] },
          },
        });
        if (activeSameDay) {
          throw new ConflictException(
            `Pasien sudah memiliki registrasi aktif hari ini pada poli tersebut (${activeSameDay.registrationNumber})`,
          );
        }
      }

      const registrationNumber = await this.generateRegistrationNumber(tx, dateObj, yyyymmdd);

      const maxQueue = await tx.regQueue.aggregate({
        where: {
          polyclinicId: dto.polyclinicId,
          queueDate: dateObj,
        },
        _max: { queueNumber: true },
      });

      const nextQueueNumber = (maxQueue._max.queueNumber ?? 0) + 1;
      const displayNumber = `${prefix}-${String(nextQueueNumber).padStart(3, '0')}`;

      if (dto.appointmentId) {
        const checkedIn = await tx.regAppointment.updateMany({
          where: {
            id: dto.appointmentId,
            status: 'BOOKED',
            patientId: dto.patientId,
            polyclinicId: dto.polyclinicId,
            registration: null,
          },
          data: { status: 'CHECKED_IN', updatedBy: actorId },
        });
        if (checkedIn.count !== 1) throw new ConflictException('Janji temu tidak tersedia untuk check-in ini');
      }

      return tx.regRegistration.create({
        data: {
          registrationNumber,
          appointmentId: dto.appointmentId ?? null,
          patientId: dto.patientId,
          polyclinicId: dto.polyclinicId,
          practitionerId: dto.practitionerId ?? null,
          registrationDate: dateObj,
          visitType: dto.visitType ?? 'NEW_VISIT',
          careType: 'OUTPATIENT',
          payerType: dto.payerType ?? 'SELF_PAY',
          bpjsSepNumber: dto.bpjsSepNumber?.trim() ?? null,
          chiefComplaint: dto.chiefComplaint?.trim() ?? null,
          status: 'REGISTERED',
          isDummy: true,
          createdBy: actorId,
          updatedBy: actorId,
          queue: {
            create: {
              polyclinicId: dto.polyclinicId,
              queueDate: dateObj,
              queueNumber: nextQueueNumber,
              displayNumber,
              status: 'WAITING',
            },
          },
        },
        include: {
          patient: { select: { id: true, mrn: true, fullName: true, allergiesNote: true } },
          polyclinic: { select: { id: true, code: true, name: true } },
          queue: true,
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });

    await this.auditService.record({
      actorId,
      moduleCode: 'REG',
      action: 'CREATE',
      entityType: 'RegRegistration',
      entityId: created.id,
      metadata: {
        registrationNumber: created.registrationNumber,
        displayNumber: created.queue?.displayNumber ?? null,
        patientMrn: created.patient.mrn,
        polyclinicCode: created.polyclinic.code,
        payerType: created.payerType,
      } as Prisma.InputJsonValue,
      ipAddress: ip,
    });

    return created;
  }

  async listRegistrations(date?: string, polyclinicId?: string) {
    const where: Prisma.RegRegistrationWhereInput = {};
    if (date) {
      where.registrationDate = this.normalizeDateOnly(date).dateObj;
    }
    if (polyclinicId) {
      where.polyclinicId = polyclinicId;
    }

    return this.prisma.regRegistration.findMany({
      where,
      take: 100,
      orderBy: [{ createdAt: 'desc' }],
      include: {
        patient: { select: { id: true, mrn: true, fullName: true, allergiesNote: true } },
        polyclinic: { select: { id: true, code: true, name: true } },
        queue: true,
      },
    });
  }

  async cancelRegistration(id: string, dto: CancelRegistrationDto, actorId: string, ip?: string) {
    const reg = await this.prisma.regRegistration.findUnique({
      where: { id },
      include: { queue: true },
    });

    if (!reg) {
      throw new NotFoundException('Data registrasi tidak ditemukan');
    }
    if (reg.status === 'CANCELLED' || reg.status === 'COMPLETED') {
      throw new ConflictException(`Registrasi berstatus ${reg.status} dan tidak dapat dibatalkan`);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (reg.queue && reg.queue.status !== 'DONE') {
        await tx.regQueue.update({
          where: { id: reg.queue.id },
          data: { status: 'SKIPPED' },
        });
      }

      return tx.regRegistration.update({
        where: { id },
        data: {
          status: 'CANCELLED',
          cancelReason: dto.cancelReason.trim(),
          updatedBy: actorId,
        },
        include: {
          patient: { select: { id: true, mrn: true, fullName: true } },
          polyclinic: { select: { id: true, code: true, name: true } },
          queue: true,
        },
      });
    });

    await this.auditService.record({
      actorId,
      moduleCode: 'REG',
      action: 'CANCEL',
      entityType: 'RegRegistration',
      entityId: updated.id,
      metadata: {
        registrationNumber: updated.registrationNumber,
        cancelReason: updated.cancelReason,
      } as Prisma.InputJsonValue,
      ipAddress: ip,
    });

    return updated;
  }

  async listQueues(date?: string, polyclinicId?: string) {
    const { dateObj } = this.normalizeDateOnly(date);
    const where: Prisma.RegQueueWhereInput = {
      queueDate: dateObj,
    };
    if (polyclinicId) {
      where.polyclinicId = polyclinicId;
    }

    return this.prisma.regQueue.findMany({
      where,
      orderBy: [{ polyclinicId: 'asc' }, { queueNumber: 'asc' }],
      include: {
        polyclinic: { select: { id: true, code: true, name: true } },
        registration: {
          select: {
            id: true,
            registrationNumber: true,
            payerType: true,
            visitType: true,
            status: true,
            patient: { select: { id: true, mrn: true, fullName: true, allergiesNote: true } },
          },
        },
      },
    });
  }

  async updateQueueStatus(queueId: string, dto: UpdateQueueStatusDto, actorId: string, ip?: string) {
    const queue = await this.prisma.regQueue.findUnique({
      where: { id: queueId },
      include: { registration: true },
    });

    if (!queue) {
      throw new NotFoundException('Data antrean tidak ditemukan');
    }
    if (queue.registration.status === 'CANCELLED') {
      throw new ConflictException('Registrasi sudah dibatalkan');
    }

    const now = new Date();
    const queueData: Prisma.RegQueueUpdateInput = {
      status: dto.status,
    };
    let regStatus: string | undefined;

    if (dto.status === 'CALLED') {
      queueData.calledAt = now;
    } else if (dto.status === 'IN_SERVICE') {
      queueData.serviceStartAt = queue.serviceStartAt ?? now;
      regStatus = 'IN_PROGRESS';
    } else if (dto.status === 'DONE') {
      queueData.serviceEndAt = now;
      regStatus = 'COMPLETED';
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      if (regStatus) {
        await tx.regRegistration.update({
          where: { id: queue.registrationId },
          data: { status: regStatus, updatedBy: actorId },
        });
      }

      return tx.regQueue.update({
        where: { id: queueId },
        data: queueData,
        include: {
          polyclinic: { select: { id: true, code: true, name: true } },
          registration: {
            select: {
              id: true,
              registrationNumber: true,
              status: true,
              patient: { select: { id: true, mrn: true, fullName: true } },
            },
          },
        },
      });
    });

    await this.auditService.record({
      actorId,
      moduleCode: 'REG',
      action: 'QUEUE_STATUS_UPDATE',
      entityType: 'RegQueue',
      entityId: updated.id,
      metadata: {
        displayNumber: updated.displayNumber,
        newStatus: updated.status,
        registrationNumber: updated.registration.registrationNumber,
      } as Prisma.InputJsonValue,
      ipAddress: ip,
    });

    return updated;
  }
}
