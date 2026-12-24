import { BpjsClient } from '../integration/bpjs-client';
import { IntegrationSettings } from '../integration/integration-settings';
import { ProviderError } from '../integration/provider-http';
import { lockClinicVisit } from '../../clinic-visit-lock';
import { doctorWorkspaceEnabled, lockDoctorWorkspace } from '../reg/doctor-workspace-guard';
import { clinicDate } from '../../clinic-date';
import {
  BadRequestException,
  BadGatewayException,
  ConflictException,
  Optional,
  Injectable,
  Logger,
  NotFoundException,
  NotImplementedException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../core/audit.service';
import { CreateSepDto, DeleteSepDto } from './dto/create-sep.dto';
import { UpdateAntreanTaskDto, IcareValidateDto } from './dto/antrean-icare.dto';

const TASK_LABELS: Record<number, string> = {
  1: 'Mulai Waktu Tunggu Admisi',
  2: 'Mulai Pelayanan Admisi',
  3: 'Akhir Admisi / Mulai Tunggu Poli',
  4: 'Mulai Pelayanan Poli',
  5: 'Akhir Pelayanan Poli',
  6: 'Mulai Pelayanan Farmasi',
  7: 'Akhir Pelayanan Farmasi',
};

type BridgeMode = 'SANDBOX_MOCK' | 'LIVE_BPJS';

@Injectable()
export class IntBpjsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly auditService: AuditService,
    @Optional() private readonly settings?: IntegrationSettings,
    @Optional() private readonly bpjs?: BpjsClient,
  ) {}

  private getBridgeMode(): BridgeMode {
    const mode = (this.configService.get<string>('BPJS_BRIDGE_MODE') || 'SANDBOX_MOCK').trim().toUpperCase();
    if (mode === 'SANDBOX_MOCK' || mode === 'LIVE_BPJS') return mode;
    throw new ServiceUnavailableException('BPJS_BRIDGE_MODE tidak dikenal; integrasi ditolak secara aman.');
  }

  private assertMockMode(): void {
    if (this.getBridgeMode() === 'LIVE_BPJS') {
      throw new NotImplementedException(
        'Operasi BPJS ini belum mendukung koneksi live.',
      );
    }
  }

  private maskIdentifier(value: string, visibleDigits = 4): string {
    const suffix = value.slice(-visibleDigits);
    return `${'*'.repeat(Math.max(4, value.length - suffix.length))}${suffix}`;
  }

  private redact(value: unknown, key = ''): unknown {
    if (value === null || value === undefined) return value;
    if (Array.isArray(value)) return value.map((item) => this.redact(item));
    if (typeof value === 'object') {
      return Object.fromEntries(
        Object.entries(value as Record<string, unknown>).map(([childKey, childValue]) => [childKey, this.redact(childValue, childKey)]),
      );
    }
    if (typeof value === 'string' && /(nik|no.?kartu|card.?number|identity.?number|sep.?number|no.?rujukan)/i.test(key)) {
      return value.length >= 4 ? this.maskIdentifier(value) : '[REDACTED]';
    }
    return value;
  }

  private readonly logger = new Logger(IntBpjsService.name);

  private async logBridge(params: {
    serviceType: 'VCLAIM' | 'ANTREAN_FKRTL' | 'ICARE';
    endpointPath: string;
    httpMethod: string;
    isSuccess: boolean;
    responseCode: string;
    responseMessage: string;
    durationMs: number;
    requestPayload?: unknown;
    responsePayload?: unknown;
    actorId?: string;
  }): Promise<void> {
    await this.prisma.bpjsBridgeLog.create({
      data: {
        serviceType: params.serviceType,
        endpointPath: params.endpointPath,
        httpMethod: params.httpMethod,
        bridgeMode: this.getBridgeMode(),
        isSuccess: params.isSuccess,
        responseCode: params.responseCode,
        responseMessage: params.responseMessage,
        durationMs: params.durationMs,
        requestPayload: (this.redact(params.requestPayload ?? null) ?? null) as Prisma.InputJsonValue,
        responsePayload: (this.redact(params.responsePayload ?? null) ?? null) as Prisma.InputJsonValue,
        actorId: params.actorId ?? null,
      },
    });
  }

  private async auditRead(action: string, actorId?: string, ip?: string): Promise<void> {
    await this.auditService.record({
      actorId,
      moduleCode: 'INT-BPJS',
      action,
      entityType: 'BPJS_BRIDGE',
      metadata: { bridgeMode: this.getBridgeMode(), resultType: 'MOCK_OR_UNSUPPORTED' },
      ipAddress: ip,
    });
  }

  private async liveVclaimRead(path: string, action: string, actorId?: string, ip?: string) {
    if (!this.bpjs) throw new ServiceUnavailableException('Adapter VClaim belum tersedia.');
    let result: Awaited<ReturnType<BpjsClient['request']>>;
    try {
      result = await this.bpjs.request('VCLAIM', path);
    } catch (error) {
      if (!(error instanceof ProviderError)) throw error;
      throw new BadGatewayException(`Permintaan VClaim gagal (${error.code}).`);
    }
    if (actorId) await this.auditService.record({
      actorId, moduleCode: 'INT-BPJS', action, entityType: 'BPJS_BRIDGE',
      metadata: { bridgeMode: 'LIVE_BPJS', resultType: 'CONFIRMED_RESPONSE' }, ipAddress: ip,
    });
    return { bridgeMode: 'LIVE_BPJS', ...result };
  }

  async lookupFingerprint(noKartu: string, tglPelayanan?: string, actorId?: string, ip?: string) {
    const serviceDate = tglPelayanan || clinicDate().toISOString().slice(0, 10);
    if (this.getBridgeMode() !== 'LIVE_BPJS') {
      return { bridgeMode: 'SANDBOX_MOCK', metaData: { code: 'MOCK_ONLY' }, response: null };
    }
    return this.liveVclaimRead(
      `SEP/FingerPrint/Peserta/${encodeURIComponent(noKartu)}/TglPelayanan/${encodeURIComponent(serviceDate)}`,
      'FINGERPRINT_STATUS_LOOKUP', actorId, ip,
    );
  }

  async lookupPesertaByKartu(noKartu: string, tglPelayanan?: string, actorId?: string, ip?: string) {
    const serviceDate = tglPelayanan || clinicDate().toISOString().slice(0, 10);
    if (this.getBridgeMode() === 'LIVE_BPJS') {
      return this.liveVclaimRead(`Peserta/nokartu/${encodeURIComponent(noKartu)}/tglSEP/${encodeURIComponent(serviceDate)}`,
        'PARTICIPANT_LOOKUP', actorId, ip);
    }
    const started = Date.now();
    const responsePayload = {
      bridgeMode: 'SANDBOX_MOCK',
      metaData: { code: 'MOCK_ONLY', message: 'Data simulasi lokal; status peserta tidak diverifikasi ke BPJS.' },
      response: { peserta: { noKartu: this.maskIdentifier(noKartu), statusPeserta: { keterangan: 'TIDAK DIVERIFIKASI (MOCK)' }, tglPelayanan: serviceDate } },
    };
    await this.logBridge({
      serviceType: 'VCLAIM', endpointPath: '/Peserta/nokartu/{masked}/tglSEP/{date}', httpMethod: 'GET',
      isSuccess: true, responseCode: 'MOCK_ONLY', responseMessage: 'Simulasi lokal; bukan respons BPJS.',
      durationMs: Date.now() - started, requestPayload: { noKartu, tglPelayanan: serviceDate }, responsePayload, actorId,
    });
    await this.auditRead('PARTICIPANT_LOOKUP', actorId, ip);
    return responsePayload;
  }

  async lookupPesertaByNik(nik: string, tglPelayanan?: string, actorId?: string, ip?: string) {
    const serviceDate = tglPelayanan || clinicDate().toISOString().slice(0, 10);
    if (this.getBridgeMode() === 'LIVE_BPJS') {
      return this.liveVclaimRead(`Peserta/nik/${encodeURIComponent(nik)}/tglSEP/${encodeURIComponent(serviceDate)}`,
        'PARTICIPANT_LOOKUP', actorId, ip);
    }
    const started = Date.now();
    const responsePayload = {
      bridgeMode: 'SANDBOX_MOCK',
      metaData: { code: 'MOCK_ONLY', message: 'Data simulasi lokal; status peserta tidak diverifikasi ke BPJS.' },
      response: { peserta: { nik: this.maskIdentifier(nik), statusPeserta: { keterangan: 'TIDAK DIVERIFIKASI (MOCK)' }, tglPelayanan: serviceDate } },
    };
    await this.logBridge({
      serviceType: 'VCLAIM', endpointPath: '/Peserta/nik/{masked}/tglSEP/{date}', httpMethod: 'GET',
      isSuccess: true, responseCode: 'MOCK_ONLY', responseMessage: 'Simulasi lokal; bukan respons BPJS.',
      durationMs: Date.now() - started, requestPayload: { nik, tglPelayanan: serviceDate }, responsePayload, actorId,
    });
    await this.auditRead('PARTICIPANT_LOOKUP', actorId, ip);
    return responsePayload;
  }

  async lookupRujukan(noRujukan: string, actorId?: string, ip?: string) {
    if (this.getBridgeMode() === 'LIVE_BPJS') {
      return this.liveVclaimRead(`Rujukan/${encodeURIComponent(noRujukan)}`, 'REFERRAL_LOOKUP', actorId, ip);
    }
    const started = Date.now();
    const responsePayload = {
      bridgeMode: 'SANDBOX_MOCK',
      metaData: { code: 'MOCK_ONLY', message: 'Rujukan tidak diverifikasi; bridge BPJS live belum tersedia.' },
      response: null,
    };
    await this.logBridge({
      serviceType: 'VCLAIM', endpointPath: '/Rujukan/{masked}', httpMethod: 'GET', isSuccess: true,
      responseCode: 'MOCK_ONLY', responseMessage: 'Simulasi lokal; bukan respons BPJS.', durationMs: Date.now() - started,
      requestPayload: { noRujukan }, responsePayload, actorId,
    });
    await this.auditRead('REFERRAL_LOOKUP', actorId, ip);
    return responsePayload;
  }



  async createSep(dto: CreateSepDto, actorId: string, ip?: string) {
    this.assertMockMode();
    const started = Date.now();
    const now = new Date();
    const sepNumber = `MOCK-SEP-${now.getTime()}-${Math.floor(Math.random() * 100000)}`;
    const sepDateOnly = clinicDate(now);

    const responsePayload = {
      bridgeMode: 'SANDBOX_MOCK',
      metaData: { code: 'MOCK_ONLY', message: 'SEP simulasi lokal; tidak diterbitkan atau diverifikasi oleh BPJS.' },
      response: { sep: { noSep: sepNumber, tglSep: sepDateOnly.toISOString().slice(0, 10), status: 'MOCK_ONLY' } },
    };

    const created = await this.prisma.$transaction(async (tx) => {
      await lockDoctorWorkspace(tx);
      await lockClinicVisit(tx, dto.registrationId);
      const registration = await tx.regRegistration.findUnique({
        where: { id: dto.registrationId }, include: { patient: { select: { fullName: true } } },
      });
      if (!registration) throw new NotFoundException('Registrasi kunjungan tidak ditemukan');
      if (registration.status === 'CANCELLED') throw new BadRequestException('Registrasi kunjungan sudah dibatalkan.');
      const outpatient = registration.payerType === 'BPJS' && (dto.jenisPelayanan ?? 'RJTL') === 'RJTL';
      if (outpatient && doctorWorkspaceEnabled()) {
        const queue = await tx.regQueue.findUnique({ where: { registrationId: registration.id }, include: { clinicSession: true } });
        if (queue?.stage && (!queue.clinicSession?.sessionStatus || ['CLOSED', 'CANCELLED'].includes(queue.clinicSession.sessionStatus))) {
          throw new BadRequestException('Sesi praktik tidak menerima admisi SEP.');
        }
      }
      if (outpatient && await tx.bpjsSepRecord.findFirst({
        where: { registrationId: registration.id, jenisPelayanan: 'RJTL', status: 'ACTIVE' },
        select: { id: true },
      })) {
        throw new BadRequestException('Kunjungan ini sudah memiliki SEP rawat jalan aktif.');
      }
      const created = await tx.bpjsSepRecord.create({
        data: {
          sepNumber,
          registrationId: registration.id,
          noKartu: dto.noKartu,
          nik: dto.nik ?? null,
          pesertaNama: dto.pesertaNama ?? registration.patient.fullName,
          hakKelas: dto.hakKelas ?? 'KELAS_2',
          jenisPelayanan: dto.jenisPelayanan ?? 'RJTL',
          poliTujuan: dto.poliTujuan,
          ppkRujukan: dto.ppkRujukan ?? null,
          noRujukan: dto.noRujukan ?? null,
          tglRujukan: dto.tglRujukan ? new Date(dto.tglRujukan) : null,
          diagAwal: dto.diagAwal ?? null,
          catatan: dto.catatan ?? null,
          sepDate: sepDateOnly,
          status: 'ACTIVE',
          bridgeMode: 'SANDBOX_MOCK',
          requestPayload: this.redact(dto) as Prisma.InputJsonValue,
          responsePayload: this.redact(responsePayload) as Prisma.InputJsonValue,
          createdBy: actorId,
          updatedBy: actorId,
        },
      });
      if (outpatient && registration.isDummy && registration.registrationDate.getTime() === sepDateOnly.getTime()) {
        const now = new Date();
        const admitted = await tx.regQueue.updateMany({
          where: { registrationId: registration.id, stage: { not: null }, admittedAt: null },
          data: { admittedAt: now, readyAt: now },
        });
        if (admitted.count > 0) await tx.regServiceTicket.updateMany({
          where: { registrationId: registration.id, service: 'ADM_BPJS', status: 'IN_SERVICE' }, data: { status: 'DONE' },
        });
      }
      await this.auditService.record({
        actorId,
        moduleCode: 'INT-BPJS',
        action: 'SEP_CREATE_MOCK',
        entityType: 'BpjsSepRecord',
        entityId: created.id,
        metadata: { bridgeMode: 'SANDBOX_MOCK', registrationNumber: registration.registrationNumber },
        ipAddress: ip,
      }, tx);
      return created;
    });

    await this.logBridge({
      serviceType: 'VCLAIM',
      endpointPath: '/SEP/2.0/insert',
      httpMethod: 'POST',
      isSuccess: true,
      responseCode: 'MOCK_ONLY',
      responseMessage: 'SEP simulasi lokal; bukan SEP resmi BPJS.',
      durationMs: Date.now() - started,
      requestPayload: dto,
      responsePayload,
      actorId,
    }).catch(() => this.logger.warn('Pencatatan diagnostik BPJS gagal'));

    return created;
  }

  async listSeps() {
    const rows = await this.prisma.bpjsSepRecord.findMany({
      take: 100,
      orderBy: { createdAt: 'desc' },
      include: {
        registration: {
          select: {
            registrationNumber: true,
            patient: { select: { mrn: true, fullName: true } },
            polyclinic: { select: { code: true, name: true } },
          },
        },
      },
    });
    return rows.map((row) => ({
      id: row.id, sepNumber: row.sepNumber, noKartu: this.maskIdentifier(row.noKartu),
      pesertaNama: row.pesertaNama, hakKelas: row.hakKelas, jenisPelayanan: row.jenisPelayanan,
      poliTujuan: row.poliTujuan, sepDate: row.sepDate, status: row.status, bridgeMode: row.bridgeMode,
      registration: row.registration,
    }));
  }

  async deleteSep(sepId: string, dto: DeleteSepDto, actorId: string, ip?: string) {
    this.assertMockMode();
    const started = Date.now();
    const sep = await this.prisma.bpjsSepRecord.findUnique({ where: { id: sepId, bridgeMode: 'SANDBOX_MOCK' } });
    if (!sep) {
      throw new NotFoundException('Data SEP tidak ditemukan');
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      await lockDoctorWorkspace(tx);
      await lockClinicVisit(tx, sep.registrationId);
      const active = await tx.bpjsSepRecord.findUniqueOrThrow({ where: { id: sepId }, select: { status: true } });
      if (active.status !== 'ACTIVE') throw new BadRequestException('Hanya SEP ACTIVE yang dapat dibatalkan.');
      if (doctorWorkspaceEnabled() && sep.jenisPelayanan === 'RJTL') {
        const queue = await tx.regQueue.findUnique({ where: { registrationId: sep.registrationId } });
        if (queue?.stage === 'DOCTOR' && ['CALLED', 'IN_SERVICE'].includes(queue.status)) {
          throw new BadRequestException('Selesaikan panggilan atau pemeriksaan aktif sebelum membatalkan SEP.');
        }
      }
      const updated = await tx.bpjsSepRecord.update({
        where: { id: sepId },
        data: {
          status: 'DELETED',
          deleteReason: dto.deleteReason.trim(),
          updatedBy: actorId,
        },
      });
      if (sep.jenisPelayanan === 'RJTL') {
        const cleared = await tx.regQueue.updateMany({
          where: {
            registrationId: sep.registrationId, stage: { not: null },
            registration: { payerType: 'BPJS', registrationDate: sep.sepDate, status: { in: ['REGISTERED', 'IN_PROGRESS'] } },
          },
          data: { admittedAt: null, readyAt: null },
        });
        if (cleared.count > 0) await tx.regServiceTicket.updateMany({
          where: { registrationId: sep.registrationId, service: 'PHARMACY', status: { in: ['CALLED', 'IN_SERVICE'] } },
          data: { status: 'WAITING', calledAt: null },
        });
      }
      await this.auditService.record({
        actorId,
        moduleCode: 'INT-BPJS',
        action: 'SEP_CANCEL_MOCK',
        entityType: 'BpjsSepRecord',
        entityId: sepId,
        metadata: { bridgeMode: 'SANDBOX_MOCK', reasonCode: 'SEP_CANCELLED' },
        ipAddress: ip,
      }, tx);
      return updated;
    });

    await this.logBridge({
      serviceType: 'VCLAIM',
      endpointPath: '/SEP/2.0/delete',
      httpMethod: 'DELETE',
      isSuccess: true,
      responseCode: 'MOCK_ONLY',
      responseMessage: 'Pembatalan lokal simulasi; bukan pembatalan di BPJS.',
      durationMs: Date.now() - started,
      requestPayload: { sepNumber: sep.sepNumber, reasonCode: 'SEP_CANCELLED' },
      responsePayload: { metaData: { code: 'MOCK_ONLY', message: 'Tidak ada request eksternal.' } },
      actorId,
    }).catch(() => this.logger.warn('Pencatatan diagnostik BPJS gagal'));

    return updated;
  }

  async updateAntreanTask(dto: UpdateAntreanTaskDto, actorId: string, ip?: string) {
    const live = this.getBridgeMode() === 'LIVE_BPJS';
    const configured = live ? this.settings?.bpjs('ANTREAN') : undefined;
    if (live && !configured) throw new ServiceUnavailableException('Adapter Antrean BPJS belum tersedia.');
    if (live && (dto.timestampMs === undefined || !Number.isSafeInteger(dto.timestampMs) || dto.timestampMs <= 0)) {
      throw new BadRequestException('Waktu kejadian asli dalam milidetik wajib diisi.');
    }
    const record = await this.prisma.$transaction(async (tx) => {
      await lockClinicVisit(tx, dto.registrationId);
      const visit = await tx.regRegistration.findUnique({
        where: { id: dto.registrationId },
        include: { appointment: { select: { externalBookingCode: true } } },
      });
      if (!visit) throw new NotFoundException('Registrasi kunjungan tidak ditemukan');
      if (configured && (visit.payerType !== 'BPJS' || visit.isDummy !== (configured.environment === 'DEV'))) {
        throw new ConflictException('Kunjungan tidak sesuai dengan profil Antrean BPJS.');
      }
      const recordedCode = visit.appointment?.externalBookingCode;
      const enteredCode = dto.kodeBooking?.trim();
      if (configured && recordedCode && enteredCode && recordedCode !== enteredCode) {
        throw new ConflictException('Kode booking tidak sesuai dengan registrasi.');
      }
      const yyyymmdd = visit.registrationDate.toISOString().slice(0, 10).replace(/-/g, '');
      const kodeBooking = (recordedCode || enteredCode) ||
        (live ? '' : `MOCK-BKG-${yyyymmdd}-${visit.registrationNumber.slice(-4)}`);
      if (!/^[A-Za-z0-9_-]{1,40}$/.test(kodeBooking) || (live && /^MOCK-/i.test(kodeBooking))) {
        throw new BadRequestException('Kode booking BPJS yang valid wajib diisi.');
      }
      const timestampMs = BigInt(dto.timestampMs ?? Date.now());
      const key = { kodeBooking, taskId: dto.taskId };
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${`BPJS:BOOKING:${kodeBooking}`}))::text`;
      const existing = await tx.bpjsQueueTask.findUnique({ where: { kodeBooking_taskId: key } });
      if (existing) {
        if (existing.registrationId !== visit.id || (dto.timestampMs !== undefined && existing.timestampMs !== timestampMs) ||
            (live && existing.syncStatus === 'MOCK_ONLY')) {
          throw new ConflictException('Task sudah tercatat untuk kode booking atau waktu yang berbeda.');
        }
        if (configured && !(await tx.intOutboxEvent.findFirst({
          where: {
            targetSystem: 'BPJS_ANTREAN', aggregateId: visit.id, eventType: `UPDATE_TASK_ID_${dto.taskId}`,
            AND: [
              { payload: { path: ['dispatchScope'], equals: configured.dispatchScope } },
              { payload: { path: ['taskRecordId'], equals: existing.id } },
            ],
          }, select: { id: true },
        }))) {
          throw new ConflictException('Task tercatat pada profil BPJS yang berbeda.');
        }
        return existing;
      }
      if (configured) {
        const previous = await tx.bpjsQueueTask.findFirst({
          where: { kodeBooking, syncStatus: { not: 'MOCK_ONLY' } }, orderBy: { taskId: 'desc' },
        });
        if ((previous && (previous.registrationId !== visit.id || dto.taskId !== previous.taskId + 1 || timestampMs < previous.timestampMs)) ||
            (!previous && ![1, 3].includes(dto.taskId))) {
          throw new ConflictException('Urutan atau waktu Task ID tidak sesuai dengan riwayat booking.');
        }
      }
      const task = await tx.bpjsQueueTask.create({
        data: {
          ...key, registrationId: visit.id, timestampMs, taskName: TASK_LABELS[dto.taskId],
          syncStatus: configured ? 'PENDING' : 'MOCK_ONLY', createdBy: actorId,
          responseCode: configured ? null : 'MOCK_ONLY',
          responseMessage: configured ? null : 'Tidak ada request eksternal.',
        },
      });
      await tx.intOutboxEvent.create({
        data: {
          targetSystem: 'BPJS_ANTREAN', eventType: `UPDATE_TASK_ID_${dto.taskId}`,
          aggregateType: 'REGISTRATION', aggregateId: visit.id,
          payload: configured
            ? { dispatchScope: configured.dispatchScope, taskRecordId: task.id, taskid: dto.taskId }
            : { kodebooking: kodeBooking, taskid: dto.taskId, waktu: timestampMs.toString() },
          status: 'PENDING',
        },
      });
      await this.auditService.record({
        actorId, moduleCode: 'INT-BPJS', action: configured ? 'ANTREAN_TASK_ENQUEUE' : 'ANTREAN_TASK_CREATE_MOCK',
        entityType: 'BpjsQueueTask', entityId: task.id, metadata: { bridgeMode: live ? 'LIVE_BPJS' : 'SANDBOX_MOCK', taskId: dto.taskId }, ipAddress: ip,
      }, tx);
      return task;
    });
    return { ...record, timestampMs: record.timestampMs.toString() };
  }

  async listAntreanTasks(registrationId?: string) {
    const rows = await this.prisma.bpjsQueueTask.findMany({
      where: registrationId ? { registrationId } : undefined,
      take: 100,
      orderBy: [{ createdAt: 'desc' }, { taskId: 'asc' }],
      include: {
        registration: {
          select: {
            registrationNumber: true,
            patient: { select: { mrn: true, fullName: true } },
          },
        },
      },
    });
    return rows.map((r) => ({
      ...r,
      timestampMs: r.timestampMs.toString(),
    }));
  }

  async validateIcare(dto: IcareValidateDto, actorId: string, ip?: string) {
    const started = Date.now();
    if (!/^[0-9]{13}$/.test(dto.noKartu)) throw new BadRequestException('Nomor kartu tidak valid untuk iCare');
    const unsupported = {
      bridgeMode: this.getBridgeMode(),
      metaData: { code: 'UNSUPPORTED', message: 'iCare belum diimplementasikan; riwayat pelayanan tidak diambil.' },
      response: null,
    };
    await this.logBridge({
      serviceType: 'ICARE', endpointPath: '/api/v1/validate', httpMethod: 'POST', isSuccess: false,
      responseCode: 'UNSUPPORTED', responseMessage: 'iCare belum diimplementasikan.', durationMs: Date.now() - started,
      requestPayload: dto, responsePayload: unsupported, actorId,
    });
    await this.auditRead('ICARE_READ_UNSUPPORTED', actorId, ip);
    if (this.getBridgeMode() === 'LIVE_BPJS') {
      throw new NotImplementedException('LIVE_BPJS_UNSUPPORTED: iCare live belum diimplementasikan; tidak ada request eksternal yang dikirim.');
    }
    return unsupported;
  }



  async listLogs() {
    const rows = await this.prisma.bpjsBridgeLog.findMany({ take: 50, orderBy: { createdAt: 'desc' } });
    return rows.map((row) => ({
      ...row,
      endpointPath: row.endpointPath.replace(/\d{8,}/g, '{masked}'),
      requestPayload: this.redact(row.requestPayload),
      responsePayload: this.redact(row.responsePayload),
    }));
  }

  async listOutbox() {
    return this.prisma.intOutboxEvent.findMany({
      where: { targetSystem: { in: ['BPJS_ANTREAN', 'BPJS_VCLAIM'] } },
      take: 200,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        targetSystem: true,
        eventType: true,
        aggregateType: true,
        aggregateId: true,
        status: true,
        retryCount: true,
        nextRetryAt: true,
        lastError: true,
        createdAt: true,
        processedAt: true,
      },
    });
  }

  async retryOutbox(id: string, actorId: string, ip?: string) {
    return this.prisma.$transaction(async (tx) => {
      const event = await tx.intOutboxEvent.findFirst({
        where: { id, targetSystem: { in: ['BPJS_ANTREAN', 'BPJS_VCLAIM'] } },
      });
      if (!event) throw new NotFoundException('Event outbox BPJS tidak ditemukan');
      if (!['PENDING', 'FAILED_RETRYABLE', 'DEAD_LETTER'].includes(event.status)) {
        throw new BadRequestException('Hanya event tertunda atau gagal yang dapat dicoba ulang');
      }
      const changed = await tx.intOutboxEvent.updateMany({
        where: { id, status: event.status, retryCount: event.retryCount, nextRetryAt: event.nextRetryAt },
        data: { status: 'PENDING', nextRetryAt: new Date(), lastError: null },
      });
      if (!changed.count) throw new BadRequestException('Status event berubah. Segarkan daftar terlebih dahulu.');
      const updated = await tx.intOutboxEvent.findUniqueOrThrow({ where: { id } });

      await tx.coreAuditLog.create({
        data: {
          actorId,
          moduleCode: 'INT-BPJS',
          action: 'OUTBOX_RETRY_ENQUEUE',
          entityType: 'IntOutboxEvent',
          entityId: id,
          metadata: { targetSystem: event.targetSystem, result: 'REQUEUED_ONLY', noExternalRequest: true },
          ipAddress: ip,
        },
      });
      return {
        id: updated.id,
        status: updated.status,
        retryCount: updated.retryCount,
        nextRetryAt: updated.nextRetryAt,
        dispatchMode: 'OUTBOX',
        message: 'Event dijadwalkan ulang di outbox. Status akhir dapat diperiksa di antrean.',
      };
    });
  }
}
