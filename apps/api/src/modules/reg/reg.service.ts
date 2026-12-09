import { UnitAccessService, type UnitActor } from '../core/unit-access.service';
import { activeClinicalVisitScope } from '../../clinic-care-scope';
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
import { CreateClinicSessionDto } from './dto/queue-flow.dto';
import { assertAdmitted, lockQueueKey } from './queue-flow';

@Injectable()
export class RegService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly unitAccess: UnitAccessService,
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
      where: { id: actorId, isActive: true, role: { code: { in: roles } } }, select: { role: { select: { code: true } } },
    });
    if (!actor) throw new ForbiddenException('Aktor tidak berwenang mengubah alur kunjungan');
    return { sub: actorId, role: actor.role.code };
  }

  async completeRegistration(id: string, actorId: string, ip?: string) {
    return this.prisma.$transaction(async (tx) => {
      await lockClinicVisit(tx, id);
      const actor = await this.assertWorkflowActor(tx, actorId, ['ADMIN', 'REGISTRATION']);
      const registration = await tx.regRegistration.findUnique({
        where: { id }, include: { encounter: true, queue: true },
      });
      if (!registration) throw new NotFoundException('Data registrasi tidak ditemukan');
      await this.unitAccess.assertUnit(tx, actor, registration.polyclinicId);
      if (registration.status !== 'IN_PROGRESS' ||
          !registration.encounter?.signedAt || !['SIGNED', 'AMENDED'].includes(registration.encounter.status) ||
          (registration.queue && !['DONE', 'SKIPPED'].includes(registration.queue.status))) {
        throw new ConflictException('Registrasi memerlukan catatan final dan antrean yang sudah ditutup');
      }
      if (registration.queue?.stage && await tx.regServiceTicket.findFirst({
        where: { registrationId: id, status: { notIn: ['DONE', 'CANCELLED'] } }, select: { id: true },
      })) {
        throw new ConflictException('Selesaikan antrean kasir dan farmasi yang masih aktif sebelum menutup registrasi.');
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

  async listClinicDoctors() {
    return this.prisma.coreUser.findMany({
      where: { isActive: true, role: { code: 'DOCTOR' } },
      select: { id: true, fullName: true },
      orderBy: { fullName: 'asc' },
    });
  }

  async listClinicSessions(actor: UnitActor, date?: string) {
    return this.prisma.regClinicSession.findMany({
      where: { sessionDate: this.normalizeDateOnly(date).dateObj, polyclinic: this.unitAccess.unitScope(actor) },
      include: {
        polyclinic: { select: { id: true, name: true } },
        practitioner: { select: { id: true, fullName: true } },
        _count: { select: {
          appointments: { where: { status: 'BOOKED' } },
          queues: { where: { registration: { status: { not: 'CANCELLED' } } } },
        } },
      },
      orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
    });
  }

  async createClinicSession(dto: CreateClinicSessionDto, actorId: string, ip?: string) {
    const { dateObj, yyyymmdd } = this.normalizeDateOnly(dto.sessionDate);
    if (dto.startsAt >= dto.endsAt || dateObj < clinicDate()) {
      throw new BadRequestException('Tanggal atau rentang waktu sesi tidak valid.');
    }
    return this.prisma.$transaction(async (tx) => {
      const actor = await this.assertWorkflowActor(tx, actorId, ['ADMIN', 'REGISTRATION']);
      await this.unitAccess.assertUnit(tx, actor, dto.polyclinicId);
      await lockQueueKey(tx, `REG:DOCTOR-SESSION:${dto.practitionerId}:${yyyymmdd}`);
      await this.assertPractitioner(tx, dto.practitionerId);
      const found = await tx.coreClinicUnit.findFirst({
        where: { id: dto.polyclinicId, unitType: 'POLYCLINIC', isActive: true }, select: { id: true },
      });
      if (!found) throw new BadRequestException('Poliklinik tidak aktif.');
      const sameTime = await tx.regClinicSession.findFirst({
        where: {
          practitionerId: dto.practitionerId, sessionDate: dateObj,
          startsAt: { lt: dto.endsAt }, endsAt: { gt: dto.startsAt },
        },
      });
      if (sameTime) throw new ConflictException('Jadwal dokter bertumpang tindih dengan sesi lain.');
      const session = await tx.regClinicSession.create({ data: { ...dto, sessionDate: dateObj } });
      await this.auditService.record({
        actorId, moduleCode: 'REG', action: 'CLINIC_SESSION_CREATE', entityType: 'RegClinicSession',
        entityId: session.id, ipAddress: ip,
      }, tx);
      return session;
    });
  }

  private async reserveClinicSession(
    tx: Prisma.TransactionClient, id: string, polyclinicId: string, date: Date, doctorId?: string, hasReservation = false,
  ) {
    await tx.$queryRaw`SELECT id FROM reg_clinic_sessions WHERE id = ${id} FOR UPDATE`;
    const session = await tx.regClinicSession.findUnique({ where: { id } });
    if (!session || session.polyclinicId !== polyclinicId || session.sessionDate.getTime() !== date.getTime() ||
        (doctorId && session.practitionerId !== doctorId)) {
      throw new BadRequestException('Sesi dokter tidak sesuai dengan poli, tanggal, atau dokter tujuan.');
    }
    if (!hasReservation) {
      const reserved = await tx.regAppointment.count({ where: { clinicSessionId: id, status: 'BOOKED' } });
      const arrived = await tx.regQueue.count({
        where: { clinicSessionId: id, registration: { status: { not: 'CANCELLED' } } },
      });
      if (reserved + arrived >= session.capacity) throw new ConflictException('Kuota sesi dokter sudah penuh.');
    }
    return session;
  }

  async createAppointment(dto: CreateAppointmentDto, actorId: string, ip?: string) {
    return this.prisma.$transaction(async (tx) => {
      const actor = await this.assertWorkflowActor(tx, actorId, ['ADMIN', 'REGISTRATION']);
      await this.unitAccess.assertUnit(tx, actor, dto.polyclinicId);
      const patient = await tx.patPatient.findUnique({ where: { id: dto.patientId } });
      if (!patient || !patient.isActive) {
        throw new BadRequestException('Pasien tidak ditemukan atau tidak aktif');
      }

      const polyclinic = await tx.coreClinicUnit.findUnique({ where: { id: dto.polyclinicId } });
      if (!polyclinic || !polyclinic.isActive || polyclinic.unitType !== 'POLYCLINIC') {
        throw new BadRequestException('Poliklinik tidak valid atau tidak aktif');
      }

      const { dateObj, yyyymmdd } = this.normalizeDateOnly(dto.scheduledDate);

      if (dto.clinicSessionId) await lockQueueKey(tx, `REG:VISIT:${yyyymmdd}`);
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`REG:APT:${yyyymmdd}`}))::text AS lock_status`;
      if (dto.externalBookingCode && dto.bookingSource !== 'MOBILE_JKN') {
        throw new BadRequestException('Kode booking eksternal hanya untuk booking Mobile JKN.');
      }
      if (dto.bookingSource === 'MOBILE_JKN' && (!dto.externalBookingCode || !dto.clinicSessionId || dto.payerType !== 'BPJS')) {
        throw new BadRequestException('Booking Mobile JKN perlu kode booking, sesi dokter, dan penjamin BPJS.');
      }
      if (dto.externalBookingCode) {
        await lockQueueKey(tx, `REG:EXTERNAL-BOOKING:${dto.externalBookingCode}`);
        const existing = await tx.regAppointment.findUnique({ where: { externalBookingCode: dto.externalBookingCode } });
        if (existing) throw new ConflictException('Kode booking Mobile JKN sudah tercatat. Gunakan check-in booking.');
      }
      if (dto.clinicSessionId && await tx.regRegistration.findFirst({
        where: {
          patientId: dto.patientId, polyclinicId: dto.polyclinicId, registrationDate: dateObj,
          status: { in: ['REGISTERED', 'IN_PROGRESS'] },
        }, select: { id: true },
      })) {
        throw new ConflictException('Pasien sudah terdaftar pada poli dan tanggal ini.');
      }
      if (dto.clinicSessionId && await tx.regAppointment.findFirst({
        where: { patientId: dto.patientId, polyclinicId: dto.polyclinicId, scheduledDate: dateObj, status: 'BOOKED' },
        select: { id: true },
      })) {
        throw new ConflictException('Pasien sudah memiliki booking aktif pada poli dan tanggal ini.');
      }
      const session = dto.clinicSessionId
        ? await this.reserveClinicSession(tx, dto.clinicSessionId, dto.polyclinicId, dateObj, dto.practitionerId)
        : null;
      const practitionerId = session?.practitionerId ?? dto.practitionerId;
      await this.assertPractitioner(tx, practitionerId);
      const appointmentCode = await this.generateAppointmentCode(tx, dateObj, yyyymmdd);
      const created = await tx.regAppointment.create({
        data: {
          appointmentCode,
          patientId: dto.patientId,
          polyclinicId: dto.polyclinicId,
          practitionerId: practitionerId ?? null,
          clinicSessionId: session?.id,
          externalBookingCode: dto.externalBookingCode,
          scheduledDate: dateObj,
          scheduledTime: session?.startsAt ?? dto.scheduledTime ?? null,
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

  async listAppointments(actor: UnitActor, date?: string, polyclinicId?: string) {
    const where: Prisma.RegAppointmentWhereInput = { polyclinic: this.unitAccess.unitScope(actor) };
    if (this.unitAccess.enforced() && actor.role === 'DOCTOR') where.practitionerId = actor.sub;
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

  async cancelBookedAppointment(appointmentId: string, actorId: string, ip?: string) {
    return this.prisma.$transaction(async (tx) => {
      const actor = await this.assertWorkflowActor(tx, actorId, ['ADMIN', 'REGISTRATION']);
      const appointment = await tx.regAppointment.findUnique({ where: { id: appointmentId }, select: { polyclinicId: true } });
      if (!appointment) throw new NotFoundException('Booking tidak ditemukan.');
      await this.unitAccess.assertUnit(tx, actor, appointment.polyclinicId);
      const updated = await tx.regAppointment.updateMany({
        where: { id: appointmentId, status: 'BOOKED', registration: null },
        data: { status: 'CANCELLED', cancelReason: 'BOOKING_CANCELLED_AT_ADMISSION', updatedBy: actorId },
      });
      if (updated.count !== 1) throw new ConflictException('Hanya booking yang belum check-in dapat dibatalkan.');
      await this.auditService.record({
        actorId, moduleCode: 'REG', action: 'APPOINTMENT_CANCEL', entityType: 'RegAppointment', entityId: appointmentId,
        metadata: { reasonCode: 'BOOKING_CANCELLED_AT_ADMISSION' }, ipAddress: ip,
      }, tx);
      return { id: appointmentId, status: 'CANCELLED' as const };
    });
  }

  async checkInBooking(bookingCode: string, actorId: string, ip?: string, admissionTicketId?: string) {
    const code = bookingCode.trim();
    if (!code) throw new BadRequestException('Kode booking wajib diisi.');
    const matches = await this.prisma.regAppointment.findMany({
      where: { OR: [{ appointmentCode: code }, { externalBookingCode: code }] },
      select: { id: true, clinicSessionId: true },
      take: 2,
    });
    if (matches.length > 1) throw new ConflictException('Kode booking ambigu. Gunakan kode internal yang unik.');
    const [appointment] = matches;
    if (!appointment) throw new NotFoundException('Booking tidak ditemukan.');
    if (!appointment.clinicSessionId) throw new ConflictException('Booking belum terhubung ke sesi dokter.');
    return this.checkInAppointment(appointment.id, actorId, ip, true, admissionTicketId);
  }

  async checkInAppointment(appointmentId: string, actorId: string, ip?: string, confirmIdentity = false, admissionTicketId?: string) {
    const appt = await this.prisma.regAppointment.findUnique({
      where: { id: appointmentId },
      include: { registration: true },
    });

    if (!appt) {
      throw new NotFoundException('Data janji temu tidak ditemukan');
    }
    if (appt.status !== 'BOOKED' && !(appt.status === 'CHECKED_IN' && appt.registration && (appt.clinicSessionId || confirmIdentity))) {
      throw new ConflictException(`Janji temu berstatus ${appt.status} dan tidak dapat check-in`);
    }

    return this.createRegistration(
      {
        patientId: appt.patientId,
        polyclinicId: appt.polyclinicId,
        practitionerId: appt.practitionerId ?? undefined,
        appointmentId: appt.id,
        clinicSessionId: appt.clinicSessionId ?? undefined,
        identityVerified: confirmIdentity,
        admissionTicketId,
        registrationDate: appt.scheduledDate.toISOString().slice(0, 10),
        visitType: 'FOLLOW_UP',
        payerType: appt.payerType as 'SELF_PAY' | 'BPJS' | 'INSURANCE',
        chiefComplaint: appt.notes ?? undefined,
      },
      actorId,
      ip,
    );
  }

  private async linkAdmissionTicket(
    tx: Prisma.TransactionClient, ticketId: string, visit: { id: string; payerType: string; registrationDate: Date }, admitted: boolean,
  ) {
    const service = visit.payerType === 'BPJS' ? 'ADM_BPJS' : 'ADM_UMUM';
    const result = await tx.regServiceTicket.updateMany({
      where: {
        id: ticketId, service, ticketDate: visit.registrationDate, registrationId: null, status: 'IN_SERVICE',
      },
      data: { registrationId: visit.id, ...(admitted ? { status: 'DONE' } : {}) },
    });
    if (result.count !== 1 && !await tx.regServiceTicket.findFirst({
      where: { id: ticketId, service, registrationId: visit.id }, select: { id: true },
    })) {
      throw new ConflictException('Nomor loket tidak aktif atau tidak sesuai dengan penjamin.');
    }
  }

  async createRegistration(dto: CreateRegistrationDto, actorId: string, ip?: string) {
    return this.prisma.$transaction(async (tx) => {
      const actor = await this.assertWorkflowActor(tx, actorId, ['ADMIN', 'REGISTRATION']);
      await this.unitAccess.assertUnit(tx, actor, dto.polyclinicId);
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
      const appointment = dto.appointmentId ? await tx.regAppointment.findUnique({
        where: { id: dto.appointmentId },
        include: { registration: { include: {
          patient: { select: { id: true, mrn: true, fullName: true, allergiesNote: true } },
          polyclinic: { select: { id: true, code: true, name: true } },
          queue: true,
        } } },
      }) : null;
      if (appointment && (appointment.patientId !== dto.patientId || appointment.polyclinicId !== dto.polyclinicId ||
          (dto.payerType !== undefined && appointment.payerType !== dto.payerType) ||
          appointment.scheduledDate.getTime() !== dateObj.getTime())) {
        throw new ConflictException('Booking tidak cocok dengan pasien, poli, tanggal, atau penjamin.');
      }
      const clinicSessionId = appointment?.clinicSessionId ?? dto.clinicSessionId;
      if (appointment?.registration && (clinicSessionId || dto.identityVerified)) {
        const registered = appointment.registration;
        if (registered.status === 'CANCELLED') throw new ConflictException('Registrasi pada booking sudah dibatalkan.');
        if (dto.identityVerified && registered.payerType !== 'BPJS' && registered.queue?.stage && !registered.queue.admittedAt) {
          await lockClinicVisit(tx, registered.id);
          const now = new Date();
          const updated = await tx.regQueue.updateMany({
            where: { id: registered.queue.id, admittedAt: null, registration: { status: 'REGISTERED' } },
            data: { admittedAt: now, readyAt: now },
          });
          if (updated.count > 0) {
            await this.auditService.record({
              actorId, moduleCode: 'REG', action: 'ADMISSION_CONFIRM', entityType: 'RegQueue',
              entityId: registered.queue.id, ipAddress: ip,
            }, tx);
          }
          const queue = await tx.regQueue.findUniqueOrThrow({ where: { id: registered.queue.id } });
          if (dto.admissionTicketId) await this.linkAdmissionTicket(tx, dto.admissionTicketId, registered, Boolean(queue.admittedAt));
          return { ...registered, queue };
        }
        if (dto.admissionTicketId) {
          await lockClinicVisit(tx, registered.id);
          const latest = await tx.regRegistration.findUniqueOrThrow({
            where: { id: registered.id }, include: { queue: true },
          });
          if (['CANCELLED', 'COMPLETED'].includes(latest.status)) throw new ConflictException('Registrasi sudah ditutup.');
          await this.linkAdmissionTicket(tx, dto.admissionTicketId, latest, Boolean(latest.queue?.admittedAt));
        }
        return registered;
      }
      if (clinicSessionId && dateObj.getTime() !== clinicDate().getTime()) {
        throw new ConflictException('Check-in dan registrasi dilakukan pada tanggal sesi.');
      }
      if (dto.admissionTicketId && !clinicSessionId) throw new BadRequestException('Pilih sesi dokter untuk nomor loket.');
      const payerType = dto.payerType ?? 'SELF_PAY';
      if (clinicSessionId && !appointment) {
        const existingBooking = await tx.regAppointment.findFirst({
          where: {
            patientId: dto.patientId, polyclinicId: dto.polyclinicId, scheduledDate: dateObj,
            clinicSessionId: { not: null }, status: 'BOOKED',
          }, select: { id: true },
        });
        if (existingBooking) throw new ConflictException('Pasien sudah punya booking. Gunakan check-in dengan kode booking.');
      }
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

      const session = clinicSessionId ? await this.reserveClinicSession(
        tx, clinicSessionId, dto.polyclinicId, dateObj, dto.practitionerId, Boolean(appointment?.clinicSessionId),
      ) : null;
      const practitionerId = session?.practitionerId ?? dto.practitionerId ?? appointment?.practitionerId ?? null;
      const admittedAt = session && payerType !== 'BPJS' && dto.identityVerified ? new Date() : null;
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
          payerType,
          chiefComplaint: dto.chiefComplaint?.trim() ?? null,
          status: 'REGISTERED',
          isDummy: true,
          createdBy: actorId,
          updatedBy: actorId,
          queue: {
            create: {
              polyclinicId: dto.polyclinicId,
              clinicSessionId: session?.id,
              stage: session ? 'TRIAGE' : null,
              admittedAt,
              readyAt: admittedAt,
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

      if (dto.admissionTicketId) {
        await this.linkAdmissionTicket(tx, dto.admissionTicketId, created, Boolean(admittedAt));
      }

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

  async confirmAdmission(registrationId: string, actorId: string, ip?: string) {
    return this.prisma.$transaction(async (tx) => {
      await lockClinicVisit(tx, registrationId);
      const actor = await this.assertWorkflowActor(tx, actorId, ['ADMIN', 'REGISTRATION']);
      const visit = await tx.regRegistration.findUnique({ where: { id: registrationId }, include: { queue: true } });
      if (!visit?.queue?.stage) throw new NotFoundException('Antrean admisi tidak ditemukan.');
      await this.unitAccess.assertUnit(tx, actor, visit.polyclinicId);
      if (['CANCELLED', 'COMPLETED'].includes(visit.status) || visit.registrationDate.getTime() !== clinicDate().getTime()) {
        throw new ConflictException('Kunjungan tidak aktif pada hari ini.');
      }
      await assertAdmitted(tx, visit, { ...visit.queue, admittedAt: visit.queue.admittedAt ?? new Date() });
      if (visit.queue.admittedAt) return visit.queue;
      const now = new Date();
      const updated = await tx.regQueue.update({ where: { id: visit.queue.id }, data: { admittedAt: now, readyAt: now } });
      await tx.regServiceTicket.updateMany({
        where: { registrationId, service: { in: ['ADM_BPJS', 'ADM_UMUM'] }, status: 'IN_SERVICE' }, data: { status: 'DONE' },
      });
      await this.auditService.record({
        actorId, moduleCode: 'REG', action: 'ADMISSION_CONFIRM', entityType: 'RegQueue', entityId: updated.id, ipAddress: ip,
      }, tx);
      return updated;
    });
  }

  async listRegistrations(actor: UnitActor, date?: string, polyclinicId?: string) {
    const where: Prisma.RegRegistrationWhereInput = { polyclinic: this.unitAccess.unitScope(actor) };
    if (this.unitAccess.enforced() && ['DOCTOR', 'NURSE'].includes(actor.role)) {
      where.AND = [activeClinicalVisitScope(actor.sub, actor.role)];
    }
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
      const actor = await this.assertWorkflowActor(tx, actorId, ['ADMIN', 'REGISTRATION']);
      const reg = await tx.regRegistration.findUnique({
        where: { id },
        include: { queue: true, encounter: true },
      });

      if (!reg) {
        throw new NotFoundException('Data registrasi tidak ditemukan');
      }
      await this.unitAccess.assertUnit(tx, actor, reg.polyclinicId);
      if (reg.status === 'CANCELLED' || reg.status === 'COMPLETED' || (reg.encounter && reg.encounter.status !== 'IN_PROGRESS')) {
        throw new ConflictException(`Registrasi berstatus ${reg.status} dan tidak dapat dibatalkan`);
      }

      if (reg.queue && reg.queue.status !== 'DONE') {
        await tx.regQueue.update({
          where: { id: reg.queue.id },
          data: { status: 'SKIPPED' },
        });
      }

      await tx.regServiceTicket.updateMany({
        where: { registrationId: id, status: { in: ['WAITING', 'CALLED', 'IN_SERVICE', 'SKIPPED'] } },
        data: { status: 'CANCELLED' },
      });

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

  async listQueues(date: string | undefined, polyclinicId: string | undefined, actor: UnitActor) {
    const { dateObj } = this.normalizeDateOnly(date);
    const where: Prisma.RegQueueWhereInput = {
      queueDate: dateObj,
      polyclinic: this.unitAccess.unitScope(actor),
    };
    if (polyclinicId) where.polyclinicId = polyclinicId;
    if (actor.role === 'DOCTOR') {
      if (this.unitAccess.enforced()) where.registration = activeClinicalVisitScope(actor.sub, actor.role);
      else where.OR = [{ stage: null }, { registration: { practitionerId: actor.sub } }];
    } else if (actor.role === 'NURSE') {
      if (this.unitAccess.enforced()) where.registration = activeClinicalVisitScope(actor.sub, actor.role);
      where.OR = [{ stage: null }, { admittedAt: { not: null } }];
    }

    return this.prisma.regQueue.findMany({
      where,
      orderBy: [{ clinicSession: { startsAt: 'asc' } }, { readyAt: 'asc' }, { polyclinicId: 'asc' }, { queueNumber: 'asc' }],
      include: {
        clinicSession: { select: { startsAt: true, endsAt: true, practitioner: { select: { fullName: true } } } },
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
      const actor = await this.assertWorkflowActor(tx, actorId, ['ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE']);
      const queue = await tx.regQueue.findUnique({
        where: { id: queueId },
        include: { registration: { include: { encounter: { select: {
          signedAt: true,
          vitalSigns: { where: { OR: [
            { systolicBp: { not: null } }, { heartRate: { not: null } }, { temperatureC: { not: null } },
            { respiratory: { not: null } }, { spo2: { not: null } }, { weightKg: { not: null } },
            { heightCm: { not: null } }, { diastolicBp: { not: null } },
          ] }, select: { id: true }, take: 1 },
        } } } } },
      });

      if (!queue) {
        throw new NotFoundException('Data antrean tidak ditemukan');
      }
      await this.unitAccess.assertUnit(tx, actor, queue.polyclinicId);
      if (this.unitAccess.enforced() && actor.role === 'DOCTOR') {
        const assigned = await tx.regRegistration.findFirst({
          where: { id: queue.registrationId, AND: [activeClinicalVisitScope(actor.sub, actor.role)] }, select: { id: true },
        });
        if (!assigned) throw new ForbiddenException('Antrean belum ditugaskan kepada dokter ini.');
      }
      if (['CANCELLED', 'COMPLETED'].includes(queue.registration.status)) {
        throw new ConflictException('Registrasi sudah ditutup');
      }

      const now = new Date();
      const queueData: Prisma.RegQueueUpdateInput = {
        status: dto.status,
      };
      if (queue.stage) {
        if (queue.queueDate.getTime() !== clinicDate().getTime()) throw new ConflictException('Antrean sesi bukan untuk hari ini.');
        await assertAdmitted(tx, queue.registration, queue);
        if (queue.stage === 'TRIAGE') {
          await this.assertWorkflowActor(tx, actorId, ['NURSE']);
        } else {
          await this.assertWorkflowActor(tx, actorId, ['DOCTOR']);
          if (queue.registration.practitionerId !== actorId) throw new ForbiddenException('Antrean hanya dapat dilayani dokter sesi.');
        }
        if (dto.status === 'DONE') {
          if (queue.stage === 'TRIAGE' && !queue.registration.encounter?.vitalSigns.length) {
            throw new ConflictException('Simpan tanda vital sebelum meneruskan pasien ke dokter.');
          }
          if (queue.stage === 'DOCTOR' && !queue.registration.encounter?.signedAt) {
            throw new ConflictException('Tandatangani RME sebelum menyelesaikan antrean dokter.');
          }
        }
        if (dto.status === 'CALLED' && queue.status === 'WAITING') {
          await lockQueueKey(tx, `REG:POLI-CALL:${queue.clinicSessionId}:${queue.stage}`);
          const activeCall = await tx.regQueue.findFirst({
            where: { clinicSessionId: queue.clinicSessionId, stage: queue.stage, status: { in: ['CALLED', 'IN_SERVICE'] } },
            select: { id: true },
          });
          if (activeCall) throw new ConflictException('Selesaikan panggilan aktif pada tahap dan sesi ini terlebih dahulu.');
        }
      }
      const allowed: Record<string, string[]> = {
        WAITING: queue.stage ? ['CALLED', 'SKIPPED'] : ['CALLED', 'IN_SERVICE', 'SKIPPED'],
        CALLED: ['IN_SERVICE', 'SKIPPED'],
        IN_SERVICE: ['DONE', 'SKIPPED'],
        DONE: [],
        SKIPPED: queue.stage ? ['WAITING'] : [],
      };
      if (dto.status !== queue.status && !allowed[queue.status]?.includes(dto.status)) {
        throw new ConflictException('Transisi status antrean tidak valid');
      }
      if (dto.status === queue.status && queue.stage) return queue;
      if (dto.status === 'WAITING') Object.assign(queueData, { readyAt: now, calledAt: null, serviceStartAt: null });
      if (dto.status === 'CALLED') queueData.calledAt = queue.calledAt ?? now;
      if (dto.status === 'IN_SERVICE') queueData.serviceStartAt = queue.serviceStartAt ?? now;
      if (dto.status === 'DONE') queueData.serviceEndAt = queue.serviceEndAt ?? now;
      if (dto.status === 'DONE' && queue.stage === 'TRIAGE') {
        Object.assign(queueData, {
          stage: 'DOCTOR', status: 'WAITING', triagedAt: now, readyAt: now,
          calledAt: null, serviceStartAt: null, serviceEndAt: null,
        });
      }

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
          stage: updated.stage,
          registrationNumber: updated.registration.registrationNumber,
        } as Prisma.InputJsonValue,
        ipAddress: ip,
      }, tx);
      return updated;
    });
  }
}
