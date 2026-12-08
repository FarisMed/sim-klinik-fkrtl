import { lockClinicVisit } from '../../clinic-visit-lock';
import { clinicDate } from '../../clinic-date';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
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
    const dateObj = clinicDate(raw);
    const isoDate = dateObj.toISOString().slice(0, 10);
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

  private async assertPractitioner(tx: Prisma.TransactionClient, id?: string) {
    if (!id) return;
    const doctor = await tx.coreUser.findFirst({
      where: { id, isActive: true, role: { code: 'DOCTOR' } }, select: { id: true },
    });
    if (!doctor) throw new BadRequestException('Praktisi harus dokter aktif');
  }

  private async assertWorkflowActor(tx: Prisma.TransactionClient, actorId: string, roles: string[]) {
    const actor = await tx.coreUser.findFirst({
      where: { id: actorId, isActive: true, role: { code: { in: roles } } }, select: { id: true },
    });
    if (!actor) throw new ForbiddenException('Aktor tidak berwenang mengubah alur kunjungan');
  }

  async completeRegistration(id: string, actorId: string, ip?: string) {
    return this.prisma.$transaction(async (tx) => {
      await lockClinicVisit(tx, id);
      await this.assertWorkflowActor(tx, actorId, ['ADMIN', 'REGISTRATION']);
      const registration = await tx.regRegistration.findUnique({
        where: { id }, include: { encounter: true, queue: true },
      });
      if (!registration) throw new NotFoundException('Data registrasi tidak ditemukan');
      if (registration.status !== 'IN_PROGRESS' ||
          !registration.encounter?.signedAt || !['SIGNED', 'AMENDED'].includes(registration.encounter.status) ||
          (registration.queue && !['DONE', 'SKIPPED'].includes(registration.queue.status))) {
        throw new ConflictException('Registrasi memerlukan catatan final dan antrean yang sudah ditutup');
      }
      const completed = await tx.regRegistration.update({
        where: { id }, data: { status: 'COMPLETED', updatedBy: actorId },
      });
      await this.auditService.record({
        actorId, moduleCode: 'REG', action: 'COMPLETE', entityType: 'RegRegistration',
        entityId: id, ipAddress: ip,
      }, tx);
      return completed;
    });
  }

  async createAppointment(dto: CreateAppointmentDto, actorId: string, ip?: string) {
    return this.prisma.$transaction(async (tx) => {
      const patient = await tx.patPatient.findUnique({ where: { id: dto.patientId } });
      if (!patient || !patient.isActive) {
        throw new BadRequestException('Pasien tidak ditemukan atau tidak aktif');
      }

      const polyclinic = await tx.coreClinicUnit.findUnique({ where: { id: dto.polyclinicId } });
      if (!polyclinic || !polyclinic.isActive || polyclinic.unitType !== 'POLYCLINIC') {
        throw new BadRequestException('Poliklinik tidak valid atau tidak aktif');
      }

      const { dateObj, yyyymmdd } = this.normalizeDateOnly(dto.scheduledDate);

      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`REG:APT:${yyyymmdd}`}))::text AS lock_status`;
      await this.assertPractitioner(tx, dto.practitionerId);
      const appointmentCode = await this.generateAppointmentCode(tx, dateObj, yyyymmdd);
      const created = await tx.regAppointment.create({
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

      await this.auditService.record({
        actorId,
        moduleCode: 'REG',
        action: 'APPOINTMENT_CREATE',
        entityType: 'RegAppointment',
        entityId: created.id,
        metadata: {
          appointmentCode: created.appointmentCode,
          polyclinicCode: created.polyclinic.code,
        } as Prisma.InputJsonValue,
        ipAddress: ip,
      }, tx);
      return created;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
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
    return this.prisma.$transaction(async (tx) => {
      const patient = await tx.patPatient.findUnique({ where: { id: dto.patientId } });
      if (!patient || !patient.isActive) {
        throw new BadRequestException('Pasien tidak ditemukan atau nonaktif');
      }

      const polyclinic = await tx.coreClinicUnit.findUnique({ where: { id: dto.polyclinicId } });
      if (!polyclinic || !polyclinic.isActive || polyclinic.unitType !== 'POLYCLINIC') {
        throw new BadRequestException('Unit tujuan harus berupa poliklinik aktif');
      }

      const { dateObj, yyyymmdd } = this.normalizeDateOnly(dto.registrationDate);

      const prefix = this.buildQueuePrefix(polyclinic.code);

      // Registration numbers share one daily sequence across clinics.
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`REG:VISIT:${yyyymmdd}`}))::text AS lock_status`;

      if (dto.forceDuplicateSameDay) throw new ForbiddenException('Override duplikasi belum diotorisasi');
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

      const appointment = dto.appointmentId
        ? await tx.regAppointment.findUnique({ where: { id: dto.appointmentId }, select: { practitionerId: true } })
        : null;
      const practitionerId = dto.practitionerId ?? appointment?.practitionerId ?? null;
      await this.assertPractitioner(tx, practitionerId ?? undefined);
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
            scheduledDate: dateObj,
            practitionerId: appointment?.practitionerId ?? null,
            patientId: dto.patientId,
            polyclinicId: dto.polyclinicId,
            registration: null,
          },
          data: { status: 'CHECKED_IN', updatedBy: actorId },
        });
        if (checkedIn.count !== 1) throw new ConflictException('Janji temu tidak tersedia untuk check-in ini');
      }

      const created = await tx.regRegistration.create({
        data: {
          registrationNumber,
          appointmentId: dto.appointmentId ?? null,
          patientId: dto.patientId,
          polyclinicId: dto.polyclinicId,
          practitionerId,
          registrationDate: dateObj,
          visitType: dto.visitType ?? 'NEW_VISIT',
          careType: 'OUTPATIENT',
          payerType: dto.payerType ?? 'SELF_PAY',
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

      await this.auditService.record({
        actorId,
        moduleCode: 'REG',
        action: 'CREATE',
        entityType: 'RegRegistration',
        entityId: created.id,
        metadata: {
          registrationNumber: created.registrationNumber,
          displayNumber: created.queue?.displayNumber ?? null,
          polyclinicCode: created.polyclinic.code,
          payerType: created.payerType,
          practitionerSubstituted: Boolean(appointment && appointment.practitionerId !== practitionerId),
        } as Prisma.InputJsonValue,
        ipAddress: ip,
      }, tx);
      return created;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });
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
    return this.prisma.$transaction(async (tx) => {
      await lockClinicVisit(tx, id);
      await this.assertWorkflowActor(tx, actorId, ['ADMIN', 'REGISTRATION']);
      const reg = await tx.regRegistration.findUnique({
        where: { id },
        include: { queue: true, encounter: true },
      });

      if (!reg) {
        throw new NotFoundException('Data registrasi tidak ditemukan');
      }
      if (reg.status === 'CANCELLED' || reg.status === 'COMPLETED' || (reg.encounter && reg.encounter.status !== 'IN_PROGRESS')) {
        throw new ConflictException(`Registrasi berstatus ${reg.status} dan tidak dapat dibatalkan`);
      }

      if (reg.queue && reg.queue.status !== 'DONE') {
        await tx.regQueue.update({
          where: { id: reg.queue.id },
          data: { status: 'SKIPPED' },
        });
      }

      const updated = await tx.regRegistration.update({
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

      await this.auditService.record({
        actorId,
        moduleCode: 'REG',
        action: 'CANCEL',
        entityType: 'RegRegistration',
        entityId: updated.id,
        metadata: {
          registrationNumber: updated.registrationNumber,
          reasonCode: 'REGISTRATION_CANCELLED',
        } as Prisma.InputJsonValue,
        ipAddress: ip,
      }, tx);
      return updated;
    });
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
            encounter: { select: { signedAt: true } },
            patient: { select: { id: true, mrn: true, fullName: true, allergiesNote: true } },
          },
        },
      },
    });
  }

  async updateQueueStatus(queueId: string, dto: UpdateQueueStatusDto, actorId: string, ip?: string) {
    return this.prisma.$transaction(async (tx) => {
      const locator = await tx.regQueue.findUnique({ where: { id: queueId }, select: { registrationId: true } });
      if (!locator) throw new NotFoundException('Data antrean tidak ditemukan');
      await lockClinicVisit(tx, locator.registrationId);
      await this.assertWorkflowActor(tx, actorId, ['ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE']);
      const queue = await tx.regQueue.findUnique({
        where: { id: queueId },
        include: { registration: true },
      });

      if (!queue) {
        throw new NotFoundException('Data antrean tidak ditemukan');
      }
      if (['CANCELLED', 'COMPLETED'].includes(queue.registration.status)) {
        throw new ConflictException('Registrasi sudah ditutup');
      }

      const now = new Date();
      const queueData: Prisma.RegQueueUpdateInput = {
        status: dto.status,
      };
      const allowed: Record<string, string[]> = {
        WAITING: ['CALLED', 'IN_SERVICE', 'SKIPPED'],
        CALLED: ['IN_SERVICE', 'SKIPPED'],
        IN_SERVICE: ['DONE', 'SKIPPED'],
        DONE: [],
        SKIPPED: [],
      };
      if (dto.status !== queue.status && !allowed[queue.status]?.includes(dto.status)) {
        throw new ConflictException('Transisi status antrean tidak valid');
      }
      if (dto.status === 'CALLED') queueData.calledAt = queue.calledAt ?? now;
      if (dto.status === 'IN_SERVICE') queueData.serviceStartAt = queue.serviceStartAt ?? now;
      if (dto.status === 'DONE') queueData.serviceEndAt = queue.serviceEndAt ?? now;

      const updated = await tx.regQueue.update({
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
      }, tx);
      return updated;
    });
  }
}
