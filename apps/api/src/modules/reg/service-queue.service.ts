import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { clinicDate, clinicDayStart } from '../../clinic-date';
import { lockClinicVisit } from '../../clinic-visit-lock';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../core/audit.service';
import { IssueAdmissionTicketDto, PharmacyLaneDto, UpdateServiceTicketDto } from './dto/queue-flow.dto';
import { ACTIVE_OUTPATIENT_SEP, hasPaidPrescription, issueServiceTicket, lockQueueKey, QueueService } from './queue-flow';

const stationRoles: Record<QueueService, string[]> = {
  ADM_BPJS: ['ADMIN', 'REGISTRATION'],
  ADM_UMUM: ['ADMIN', 'REGISTRATION'],
  CASHIER: ['ADMIN', 'CASHIER'],
  PHARMACY: ['ADMIN', 'PHARMACY'],
};

const stationLabels: Record<string, string> = {
  ADM_BPJS: 'Loket BPJS', ADM_UMUM: 'Loket umum', CASHIER: 'Kasir', PHARMACY: 'Farmasi',
};

const stationTransitions: Record<string, string[]> = {
  WAITING: ['CALLED', 'SKIPPED'],
  CALLED: ['IN_SERVICE', 'SKIPPED'],
  IN_SERVICE: ['SKIPPED'],
  SKIPPED: ['WAITING'],
};

const ticketSelect = {
  id: true, service: true, displayNumber: true, status: true, lane: true, ticketDate: true,
  queueNumber: true, registrationId: true, prescriptionId: true,
} satisfies Prisma.RegServiceTicketSelect;

@Injectable()
export class ServiceQueueService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  private assertStation(service: string, role: string) {
    if (!stationRoles[service as QueueService]?.includes(role)) {
      throw new ForbiddenException('Akses antrean layanan tidak tersedia.');
    }
  }

  async list(service: QueueService, role: string) {
    this.assertStation(service, role);
    return this.prisma.regServiceTicket.findMany({
      where: {
        service, ticketDate: service.startsWith('ADM_') ? clinicDate() : { lte: clinicDate() },
        status: { notIn: ['DONE', 'CANCELLED'] },
      },
      select: { ...ticketSelect, prescription: { select: { prescriptionNumber: true } },
        registration: { select: { registrationNumber: true } } },
      orderBy: [{ status: 'asc' }, { updatedAt: 'asc' }, { queueNumber: 'asc' }],
      take: 250,
    });
  }

  async issueAdmission(dto: IssueAdmissionTicketDto, actorId: string, ip?: string) {
    return this.prisma.$transaction(async (tx) => {
      const day = clinicDate();
      const key = `ADMISSION:${dto.service}:${day.toISOString().slice(0, 10)}:${dto.requestId}`;
      await lockQueueKey(tx, key);
      const existing = await tx.regServiceTicket.findUnique({ where: { ticketKey: key }, select: ticketSelect });
      if (existing) return existing;
      const issued = await issueServiceTicket(tx, dto.service, day, key);
      await this.audit.record({
        actorId, moduleCode: 'REG', action: 'ADMISSION_TICKET_ISSUE', entityType: 'RegServiceTicket',
        entityId: issued.id, metadata: { service: issued.service, displayNumber: issued.displayNumber }, ipAddress: ip,
      }, tx);
      return tx.regServiceTicket.findUniqueOrThrow({ where: { id: issued.id }, select: ticketSelect });
    });
  }

  private async assertPrescriptionReady(tx: Prisma.TransactionClient, prescriptionId: string | null) {
    if (!prescriptionId) throw new ConflictException('Tiket farmasi tidak memiliki resep.');
    const rx = await tx.phaPrescription.findUniqueOrThrow({
      where: { id: prescriptionId },
      select: { status: true, items: { select: { id: true } }, encounter: {
        select: { signedAt: true, registration: { select: { id: true, payerType: true, registrationDate: true } } },
      } },
    });
    if (rx.status !== 'VERIFIED' || !rx.encounter.signedAt) {
      throw new ConflictException('Verifikasi resep dan pastikan RME sudah ditandatangani.');
    }

    const registration = rx.encounter.registration;
    if (registration.payerType === 'BPJS' && !await tx.bpjsSepRecord.findFirst({
      where: { ...ACTIVE_OUTPATIENT_SEP, registrationId: registration.id, sepDate: registration.registrationDate }, select: { id: true },
    })) {
      throw new ConflictException('SEP rawat jalan aktif diperlukan.');
    }
    if (registration.payerType === 'SELF_PAY' && !await hasPaidPrescription(tx, registration.id, rx.items.map((item) => item.id))) {
      throw new ConflictException('Tagihan yang mencakup resep belum lunas.');
    }
  }

  async update(id: string, dto: UpdateServiceTicketDto, actor: { id: string; role: string }, ip?: string) {
    return this.prisma.$transaction(async (tx) => {
      const locator = await tx.regServiceTicket.findUnique({ where: { id }, select: { registrationId: true, service: true } });
      if (!locator) throw new NotFoundException('Tiket antrean tidak ditemukan.');
      this.assertStation(locator.service, actor.role);
      if (locator.registrationId) await lockClinicVisit(tx, locator.registrationId);
      await tx.$queryRaw`SELECT id FROM reg_service_tickets WHERE id = ${id} FOR UPDATE`;
      const ticket = await tx.regServiceTicket.findUniqueOrThrow({ where: { id }, select: ticketSelect });
      if (ticket.service.startsWith('ADM_') && ticket.ticketDate.getTime() !== clinicDate().getTime()) throw new ConflictException('Tiket admisi bukan untuk hari ini.');
      if (ticket.registrationId !== locator.registrationId) throw new ConflictException('Tiket berubah. Segarkan antrean.');
      if (ticket.status === dto.status) return ticket;
      if (ticket.registrationId && ticket.service.startsWith('ADM_')) {
        throw new ConflictException('Selesaikan admisi dari registrasi pasien yang sudah terhubung.');
      }
      if (!stationTransitions[ticket.status]?.includes(dto.status)) throw new ConflictException('Transisi antrean layanan tidak valid.');
      if (ticket.service === 'PHARMACY' && ['CALLED', 'IN_SERVICE'].includes(dto.status)) {
        if (!ticket.lane) throw new ConflictException('Tentukan jalur racikan atau non-racikan terlebih dahulu.');
        await this.assertPrescriptionReady(tx, ticket.prescriptionId);
      }
      const isCalling = dto.status === 'CALLED' || (dto.status === 'IN_SERVICE' && ticket.ticketDate < clinicDate());
      if (isCalling) {
        await lockQueueKey(tx, `REG:STATION-CALL:${ticket.service}:${ticket.lane ?? 'ALL'}:${clinicDate().toISOString()}`);
        const active = await tx.regServiceTicket.findFirst({
          where: {
            id: { not: id }, service: ticket.service, lane: ticket.lane,
            calledAt: { gte: clinicDayStart(clinicDate()) }, status: { in: ['CALLED', 'IN_SERVICE'] },
          },
          select: { id: true },
        });
        if (active) throw new ConflictException('Selesaikan panggilan yang masih aktif pada jalur layanan ini.');
      }
      const updated = await tx.regServiceTicket.update({
        where: { id }, data: { status: dto.status, calledAt: isCalling ? new Date() :
          dto.status === 'WAITING' ? null : undefined },
        select: ticketSelect,
      });
      await this.audit.record({
        actorId: actor.id, moduleCode: 'REG', action: 'SERVICE_TICKET_UPDATE', entityType: 'RegServiceTicket',
        entityId: id, metadata: { service: ticket.service, status: dto.status }, ipAddress: ip,
      }, tx);
      return updated;
    });
  }

  async classifyPharmacy(id: string, dto: PharmacyLaneDto, actorId: string, ip?: string) {
    return this.prisma.$transaction(async (tx) => {
      const owner = await tx.regServiceTicket.findUnique({ where: { id }, select: { registrationId: true, service: true } });
      if (!owner?.registrationId || owner.service !== 'PHARMACY') throw new NotFoundException('Tiket farmasi tidak ditemukan.');
      await lockClinicVisit(tx, owner.registrationId);
      const ticket = await tx.regServiceTicket.findUniqueOrThrow({
        where: { id }, select: { status: true, prescription: { select: { status: true } } },
      });
      if (!['WAITING', 'SKIPPED'].includes(ticket.status) || ticket.prescription?.status !== 'VERIFIED') {
        throw new ConflictException('Jalur farmasi ditentukan setelah resep diverifikasi dan sebelum pasien dipanggil.');
      }
      const updated = await tx.regServiceTicket.update({ where: { id }, data: { lane: dto.lane }, select: ticketSelect });
      await this.audit.record({
        actorId, moduleCode: 'REG', action: 'PHARMACY_LANE_SET', entityType: 'RegServiceTicket',
        entityId: id, metadata: { lane: dto.lane }, ipAddress: ip,
      }, tx);
      return updated;
    });
  }

  async callDisplay() {
    const date = clinicDate();
    const [stations, poli] = await Promise.all([
      this.prisma.regServiceTicket.findMany({
        where: { calledAt: { gte: clinicDayStart(date) }, status: { in: ['CALLED', 'IN_SERVICE'] } },
        select: { service: true, lane: true, displayNumber: true, calledAt: true, ticketDate: true },
        orderBy: { calledAt: 'desc' }, take: 24,
      }),
      this.prisma.regQueue.findMany({
        where: {
          queueDate: date, stage: { not: null }, admittedAt: { not: null },
          status: { in: ['CALLED', 'IN_SERVICE'] },
          registration: { status: { in: ['REGISTERED', 'IN_PROGRESS'] } },
        },
        select: { displayNumber: true, calledAt: true, stage: true, polyclinic: { select: { name: true } } },
        orderBy: { calledAt: 'desc' }, take: 24,
      }),
    ]);
    const calls = [
      ...stations.map((ticket) => ({
        number: ticket.ticketDate < date ? `${ticket.displayNumber} (${ticket.ticketDate.toISOString().slice(0, 10)})` : ticket.displayNumber,
        destination: ticket.service === 'PHARMACY' && ticket.lane
          ? `Farmasi · ${ticket.lane === 'COMPOUND' ? 'Racikan' : 'Non-racikan'}`
          : stationLabels[ticket.service],
        calledAt: ticket.calledAt,
      })),
      ...poli.map((item) => ({
        number: item.displayNumber,
        destination: `${item.polyclinic.name} · ${item.stage === 'TRIAGE' ? 'Perawat' : 'Dokter'}`,
        calledAt: item.calledAt,
      })),
    ];
    return calls.sort((a, b) => (b.calledAt?.getTime() ?? 0) - (a.calledAt?.getTime() ?? 0))
      .map(({ number, destination }) => ({ number, destination }));
  }
}
