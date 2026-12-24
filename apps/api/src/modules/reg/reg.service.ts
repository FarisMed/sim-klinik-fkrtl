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
import { ACTIVE_OUTPATIENT_SEP, assertAdmitted, lockQueueKey } from './queue-flow';
import { assertDoctorQueueContext, requireWorkspaceDoctorProfile, assertWorkspaceSession, doctorWorkspaceEnabled, lockDoctorWorkspace, requireDoctorWorkspace } from './doctor-workspace-guard';
import { classifyQueue, transitionAllowed, validDoctorReadyTimes, type SessionAction } from './doctor-workspace-policy';
import { DoctorSessionCommandDto } from './dto/doctor-session-command.dto';
import { createHash } from 'node:crypto';
import type { RegClinicSession } from '@prisma/client';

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
      await lockDoctorWorkspace(tx);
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
      await lockDoctorWorkspace(tx);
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
      const session = await tx.regClinicSession.create({ data: { ...dto, sessionDate: dateObj, ...(doctorWorkspaceEnabled() ? { sessionStatus: 'PLANNED' as const } : {}) } });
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
    if (doctorWorkspaceEnabled() && (!session.sessionStatus || ['CLOSED', 'CANCELLED'].includes(session.sessionStatus))) {
      throw new ConflictException('Sesi praktik tidak menerima registrasi atau booking.');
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
      await lockDoctorWorkspace(tx);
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
      if (doctorWorkspaceEnabled() && !dto.clinicSessionId) throw new BadRequestException('Pilih sesi praktik aktual untuk booking.');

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
      await lockDoctorWorkspace(tx);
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
      await lockDoctorWorkspace(tx);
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
      if (doctorWorkspaceEnabled() && !clinicSessionId) throw new BadRequestException('Pilih sesi praktik aktual untuk registrasi.');
      if (appointment?.registration && (clinicSessionId || dto.identityVerified)) {
        const registered = appointment.registration;
        if (doctorWorkspaceEnabled() && registered.queue?.stage) {
          const actual = registered.queue.clinicSessionId && await tx.regClinicSession.findUnique({ where: { id: registered.queue.clinicSessionId } });
          if (!actual || !actual.sessionStatus || ['CLOSED', 'CANCELLED'].includes(actual.sessionStatus)) throw new ConflictException('Sesi praktik tidak menerima check-in.');
        }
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
      await lockDoctorWorkspace(tx);
      await lockClinicVisit(tx, registrationId);
      const actor = await this.assertWorkflowActor(tx, actorId, ['ADMIN', 'REGISTRATION']);
      const visit = await tx.regRegistration.findUnique({ where: { id: registrationId }, include: { queue: true } });
      if (!visit?.queue?.stage) throw new NotFoundException('Antrean admisi tidak ditemukan.');
      if (doctorWorkspaceEnabled()) {
        const actual = visit.queue.clinicSessionId && await tx.regClinicSession.findUnique({ where: { id: visit.queue.clinicSessionId } });
        if (!actual || !actual.sessionStatus || ['CLOSED', 'CANCELLED'].includes(actual.sessionStatus)) throw new ConflictException('Sesi praktik tidak menerima admisi.');
      }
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
      await lockDoctorWorkspace(tx);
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

      if (doctorWorkspaceEnabled() && reg.queue?.stage === 'DOCTOR' && ['CALLED', 'IN_SERVICE'].includes(reg.queue.status)) {
        throw new ConflictException('Selesaikan panggilan atau pemeriksaan aktif sebelum membatalkan registrasi.');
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

  /** Minimal, appointment-session scoped read model; never expose mismatched patient records. */
  private async readPracticeState(tx: Prisma.TransactionClient, session: RegClinicSession, actorId: string) {
    const rows = await tx.regQueue.findMany({
      where: { clinicSessionId: session.id },
      orderBy: [{ readyAt: 'asc' }, { queueNumber: 'asc' }, { id: 'asc' }],
      include: { registration: { select: {
        id: true, patientId: true, practitionerId: true, polyclinicId: true, registrationDate: true,
        status: true, payerType: true, careType: true,
        patient: { select: { fullName: true } },
        encounter: { select: { id: true, practitionerId: true, signedAt: true, status: true } },
        bpjsSepRecords: { where: { ...ACTIVE_OUTPATIENT_SEP, sepDate: session.sessionDate }, select: { id: true }, take: 1 },
      } } },
    });
    const counts = { total: 0, ready: 0, preliminary: 0, called: 0, examining: 0, finished: 0, skipped: 0, reconcile: 0 };
    const queue = rows.flatMap((row) => {
      const r = row.registration;
      const contextValid = r.careType === 'OUTPATIENT' && r.practitionerId === actorId &&
        (!r.encounter?.practitionerId || r.encounter.practitionerId === actorId) &&
        (!r.encounter?.signedAt || r.encounter.practitionerId === actorId) &&
        (row.stage !== 'DOCTOR' || row.status !== 'CALLED' || !!row.calledAt) &&
        (row.stage !== 'DOCTOR' || row.status !== 'IN_SERVICE' || (!!row.calledAt && !!row.serviceStartAt)) &&
        row.polyclinicId === session.polyclinicId && r.polyclinicId === session.polyclinicId &&
        row.queueDate.getTime() === session.sessionDate.getTime() && r.registrationDate.getTime() === session.sessionDate.getTime();
      const category = classifyQueue({
        registrationStatus: r.status, stage: row.stage, status: row.status, contextValid,
        admitted: !!row.admittedAt, ready: validDoctorReadyTimes(row), triaged: !!row.triagedAt,
        validSep: r.payerType !== 'BPJS' || r.bpjsSepRecords.length > 0,
        signed: !!r.encounter?.signedAt, encounterStatus: r.encounter?.status ?? null,
      });
      if (category === 'excluded') return [];
      counts.total++;
      counts[category]++;
      if (category === 'reconcile') return [];
      return [{ queueId: row.id, registrationId: r.id, patientId: r.patientId, patientName: r.patient.fullName,
        encounterId: r.encounter?.id ?? null, displayNumber: row.displayNumber, status: row.status,
        category, readyAt: row.readyAt, calledAt: row.calledAt, serviceStartAt: row.serviceStartAt }];
    });
    const bookings = await tx.regAppointment.count({ where: { clinicSessionId: session.id, status: 'BOOKED' } });
    const pauses = await tx.regClinicSessionPause.findMany({ where: { sessionId: session.id }, orderBy: [{ pausedAt: 'asc' }, { id: 'asc' }] });
    const ongoingPauses = pauses.filter(p => p.resumedAt === null);
    const inconsistentPause = ongoingPauses.length !== (session.sessionStatus === 'PAUSED' ? 1 : 0) ||
      (['OPEN', 'PAUSED'].includes(session.sessionStatus ?? '') && (!session.openedAt || session.openedById !== actorId || !!session.closedAt)) ||
      (session.sessionStatus === 'PLANNED' && (!!session.openedAt || !!session.closedAt || pauses.length > 0));
    const otherSession = !!await tx.regClinicSession.findFirst({
      where: { practitionerId: actorId, id: { not: session.id }, sessionStatus: { in: ['OPEN', 'PAUSED'] } },
      select: { id: true },
    });
    // Raw active states (including inconsistent/ineligible records) must block a second call.
    const activeElsewhere = !!await tx.regQueue.findFirst({
      where: { status: { in: ['CALLED', 'IN_SERVICE'] }, registration: { status: { not: 'CANCELLED' } },
        OR: [
          { stage: 'DOCTOR', clinicSession: { practitionerId: actorId, id: { not: session.id } } },
          { AND: [{ OR: [{ stage: 'DOCTOR' }, { stage: null }] },
            { OR: [{ clinicSessionId: null }, { clinicSessionId: { not: session.id } }] },
            { registration: { OR: [{ practitionerId: actorId }, { encounter: { practitionerId: actorId } }] } }] },
        ],
      }, select: { id: true },
    });
    const rawActive = rows.filter(row => (row.stage === 'DOCTOR' || row.stage === null) && ['CALLED', 'IN_SERVICE'].includes(row.status) && row.registration.status !== 'CANCELLED');
    const active = activeElsewhere || rawActive.length > 0;
    const unfinished = counts.total !== counts.finished || bookings > 0;
    const blockers = { active, unfinished, otherSession, inconsistentPause };
    const next = queue.find(row => row.category === 'ready') ?? null;
    const activeRows = queue.filter(row => row.category === 'called' || row.category === 'examining');
    const allowedActions = (['OPEN', 'PAUSE', 'RESUME', 'CLOSE', 'CALL_NEXT'] as const).filter(action =>
      transitionAllowed(session.sessionStatus, action, blockers) && (action !== 'CALL_NEXT' || !!next));
    const now = Date.now();
    const stop = session.closedAt?.getTime() ?? now;
    const elapsedMs = session.openedAt ? Math.max(0, stop - session.openedAt.getTime()) : 0;
    const pausedMs = pauses.reduce((total, p) => total + Math.max(0, (p.resumedAt?.getTime() ?? stop) - p.pausedAt.getTime()), 0);
    const activeVisit = activeRows.length === 1 && rawActive.length === 1 && !activeElsewhere ? activeRows[0] : null;
    const allowedQueueActions: string[] = [];
    if (session.sessionStatus === 'OPEN' && !otherSession && !inconsistentPause) {
      if (activeVisit?.category === 'called') allowedQueueActions.push('START_EXAM', 'SKIP');
      if (activeVisit?.category === 'examining') allowedQueueActions.push('CONTINUE_EXAM');
      if (!active && counts.skipped > 0) allowedQueueActions.push('REQUEUE');
    }
    return { counts, bookings, queue, next, activeVisit, blockers, allowedActions, allowedQueueActions,
      pauseCount: pauses.length, elapsedMs, pausedMs, practiceMs: Math.max(0, elapsedMs - pausedMs) };
  }

  async doctorWorkspace(actorId: string, sessionId?: string) {
    requireDoctorWorkspace(this.unitAccess);
    return this.prisma.$transaction(async tx => {
      await lockDoctorWorkspace(tx);
      const doctor = await requireWorkspaceDoctorProfile(tx, this.unitAccess, actorId);
      const today = clinicDate();
      const sessions = await tx.regClinicSession.findMany({
        where: { practitionerId: actorId, sessionDate: today,
          polyclinic: this.unitAccess.unitScope({ sub: actorId, role: 'DOCTOR' }) },
        include: {
          polyclinic: { select: { id: true, name: true, organizationId: true } },
          schedule: { select: { locationId: true, isActive: true, dayOfWeek: true,
            effectiveFrom: true, effectiveUntil: true, startTime: true, endTime: true } },
        },
        orderBy: [{ startsAt: 'asc' }, { id: 'asc' }],
      });
      // The runtime grant is rechecked under its shared row lock, not only the read predicate.
      for (const session of sessions) await assertWorkspaceSession(tx, this.unitAccess, actorId, session, today);
      const session = sessionId ? sessions.find(item => item.id === sessionId) : sessions.length === 1 ? sessions[0] : undefined;
      if (sessionId && !session) throw new NotFoundException('Sesi dokter tidak tersedia.');
      // Explicit session location takes precedence. Only a linked applicable schedule may supply a fallback.
      const candidates = sessions.map(s => {
        const schedule = s.schedule;
        const weekday = today.getUTCDay() || 7;
        const applies = schedule?.isActive && schedule.dayOfWeek === weekday &&
          schedule.effectiveFrom <= today && (!schedule.effectiveUntil || schedule.effectiveUntil >= today) &&
          schedule.startTime.toISOString().slice(11, 16) === s.startsAt &&
          schedule.endTime.toISOString().slice(11, 16) === s.endsAt;
        return s.locationId ?? (applies ? schedule.locationId : null);
      });
      const locationIds = [...new Set(candidates.filter((id): id is string => id !== null))];
      const mappings = locationIds.length ? await tx.coreUnitLocation.findMany({
        where: { locationId: { in: locationIds }, unitId: { in: sessions.map(s => s.polyclinicId) },
          isActive: true, startDate: { lte: today }, OR: [{ endDate: null }, { endDate: { gte: today } }],
          location: { isActive: true } },
        select: { unitId: true, location: { select: { id: true, code: true, name: true, organizationId: true } } },
      }) : [];
      const metadata = sessions.map((s, index) => {
        const match = mappings.find(m => m.unitId === s.polyclinicId && m.location.id === candidates[index] &&
          m.location.organizationId === s.polyclinic.organizationId);
        const location = match ? { id: match.location.id, code: match.location.code, name: match.location.name } : null;
        return { id: s.id, polyclinic: { id: s.polyclinic.id, name: s.polyclinic.name }, sessionDate: s.sessionDate,
        startsAt: s.startsAt, endsAt: s.endsAt, status: s.sessionStatus, capacity: s.capacity,
        openedAt: s.openedAt, closedAt: s.closedAt, location };
      });
      const selected = session ? await this.readPracticeState(tx, session, actorId) : null;
      const specialty = doctor.specialty?.isActive ? { id: doctor.specialty.id, code: doctor.specialty.code, name: doctor.specialty.name } : null;
      return { specialty, clinicDate: today, serverTime: new Date(), sessions: metadata, selectedSessionId: session?.id ?? null, selected };
    });
  }

  async doctorSessionCommand(sessionId: string, action: SessionAction, dto: DoctorSessionCommandDto, actorId: string, ip?: string) {
    requireDoctorWorkspace(this.unitAccess);
    if (!['OPEN', 'PAUSE', 'RESUME', 'CLOSE', 'CALL_NEXT'].includes(action)) throw new BadRequestException('Aksi sesi tidak valid.');
    if ((action === 'CALL_NEXT') !== !!dto.expectedQueueId || (action !== 'PAUSE' && dto.reason)) {
      throw new BadRequestException('Parameter aksi sesi tidak sesuai.');
    }
    const requestId = dto.requestId.toLowerCase();
    const payloadHash = createHash('sha256').update(JSON.stringify([action, dto.expectedQueueId ?? null, dto.reason ?? null])).digest('hex');
    return this.prisma.$transaction(async tx => {
      await lockDoctorWorkspace(tx);
      const session = await tx.regClinicSession.findFirst({ where: { id: sessionId, practitionerId: actorId } });
      if (!session) throw new NotFoundException('Sesi dokter tidak tersedia.');
      await assertWorkspaceSession(tx, this.unitAccess, actorId, session);
      const receipt = await tx.regDoctorSessionCommand.findUnique({ where: { requestId } });
      if (receipt) {
        if (receipt.actorId !== actorId || receipt.sessionId !== session.id || receipt.action !== action || receipt.payloadHash !== payloadHash) {
          throw new ConflictException('Request ID telah digunakan untuk aksi berbeda.');
        }
        return { requestId, sessionId, action, queueId: receipt.queueId, replayed: true };
      }
      const state = await this.readPracticeState(tx, session, actorId);
      if (!state.allowedActions.includes(action)) throw new ConflictException('Aksi tidak tersedia pada kondisi sesi saat ini. Muat ulang.');
      const now = new Date();
      let queueId: string | null = null;
      if (action === 'CALL_NEXT') {
        if (!state.next || dto.expectedQueueId !== state.next.queueId) throw new ConflictException('Pasien berikutnya telah berubah. Muat ulang.');
        queueId = state.next.queueId;
        await this.updateQueueStatusTx(tx, queueId, { status: 'CALLED' }, actorId, ip, true);
      } else {
        const data: Prisma.RegClinicSessionUpdateInput = {};
        if (action === 'OPEN') {
          data.sessionStatus = 'OPEN';
          data.openedAt = now;
          data.openedBy = { connect: { id: actorId } };
        } else if (action === 'PAUSE') {
          data.sessionStatus = 'PAUSED';
          await tx.regClinicSessionPause.create({ data: { sessionId, actorId, pausedAt: now, reason: dto.reason } });
        } else if (action === 'RESUME') {
          data.sessionStatus = 'OPEN';
          const changed = await tx.regClinicSessionPause.updateMany({ where: { sessionId, resumedAt: null }, data: { resumedAt: now } });
          if (changed.count !== 1) throw new ConflictException('Riwayat jeda tidak konsisten.');
        } else {
          data.sessionStatus = 'CLOSED';
          data.closedAt = now;
          data.closedBy = { connect: { id: actorId } };
        }
        await tx.regClinicSession.update({ where: { id: sessionId }, data });
        await this.auditService.record({
          actorId, moduleCode: 'REG', action: 'CLINIC_SESSION_' + action,
          entityType: 'RegClinicSession', entityId: sessionId, ipAddress: ip,
          metadata: { previousStatus: session.sessionStatus, newStatus: data.sessionStatus, reason: dto.reason ?? null } as Prisma.InputJsonValue,
        }, tx);
      }
      await tx.regDoctorSessionCommand.create({ data: { requestId, sessionId, actorId, action, payloadHash, queueId } });
      return { requestId, sessionId, action, queueId, replayed: false };
    });
  }

  async updateQueueStatus(queueId: string, dto: UpdateQueueStatusDto, actorId: string, ip?: string) {
    return this.prisma.$transaction(async (tx) => {
      await lockDoctorWorkspace(tx);
      return this.updateQueueStatusTx(tx, queueId, dto, actorId, ip);
    });
  }

  private async updateQueueStatusTx(tx: Prisma.TransactionClient, queueId: string, dto: UpdateQueueStatusDto, actorId: string, ip?: string, viaCallNext = false) {
      const locator = await tx.regQueue.findUnique({ where: { id: queueId }, select: { registrationId: true } });
      if (!locator) throw new NotFoundException('Data antrean tidak ditemukan');
      await lockClinicVisit(tx, locator.registrationId);
      const actor = await this.assertWorkflowActor(tx, actorId, ['ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE']);
      const queue = await tx.regQueue.findUnique({
        where: { id: queueId },
        include: { registration: { include: { encounter: { select: {
          signedAt: true, practitionerId: true, status: true,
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

      if (doctorWorkspaceEnabled()) {
        if (!queue.stage) throw new ConflictException('Antrean legacy perlu rekonsiliasi ke sesi praktik.');
        if (actor.role === 'DOCTOR') {
          await assertDoctorQueueContext(tx, this.unitAccess, actorId, queue, queue.registration);
          if (dto.status === 'CALLED' && queue.status === 'WAITING' && !viaCallNext) {
            throw new ConflictException('Panggil pasien melalui aksi Panggil Pasien Berikutnya.');
          }
          if (dto.status === 'SKIPPED' && queue.status !== 'CALLED' && queue.status !== 'SKIPPED') {
            throw new ConflictException('Pasien hanya dapat ditandai terlewat setelah dipanggil dan sebelum pemeriksaan.');
          }
          if (dto.status === 'IN_SERVICE' && !queue.calledAt) throw new ConflictException('Panggilan pasien belum terverifikasi.');
          if (dto.status === 'CALLED' || dto.status === 'IN_SERVICE') {
            if (!validDoctorReadyTimes(queue) || queue.registration.encounter?.signedAt || (queue.registration.encounter && queue.registration.encounter.status !== 'IN_PROGRESS')) throw new ConflictException('Antrean dokter belum siap.');
          }
        }
        if (queue.stage) {
          const actual = queue.clinicSessionId && await tx.regClinicSession.findUnique({ where: { id: queue.clinicSessionId } });
          if (!actual || !actual.sessionStatus || ['CLOSED', 'CANCELLED'].includes(actual.sessionStatus)) {
            throw new ConflictException('Sesi praktik belum valid atau telah ditutup.');
          }
        }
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
  }
}
