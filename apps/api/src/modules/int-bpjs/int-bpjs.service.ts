import * as crypto from 'crypto';
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../core/audit.service';
import { CreateSepDto, DeleteSepDto } from './dto/create-sep.dto';
import { UpdateAntreanTaskDto, IcareValidateDto } from './dto/antrean-icare.dto';

const TASK_LABELS: Record<number, string> = {
  1: 'Mulai Waktu Tunggu Admisi',
  2: 'Akhir Waktu Tunggu Admisi',
  3: 'Mulai Waktu Layan Admisi',
  4: 'Akhir Waktu Layan Admisi / Mulai Tunggu Poli',
  5: 'Mulai Waktu Layan Poli',
  6: 'Akhir Waktu Layan Poli / Mulai Farmasi',
  7: 'Akhir Waktu Pelayanan Farmasi',
};

@Injectable()
export class IntBpjsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly auditService: AuditService,
  ) {}

  private getBridgeMode(): 'SANDBOX_MOCK' | 'LIVE_BPJS' {
    const mode = (this.configService.get<string>('BPJS_BRIDGE_MODE') || 'SANDBOX_MOCK').toUpperCase();
    return mode === 'LIVE_BPJS' ? 'LIVE_BPJS' : 'SANDBOX_MOCK';
  }

  /**
   * Menghasilkan signature standar TrustMark / VClaim BPJS (HMAC-SHA256 Base64)
   * untuk kesiapan mode LIVE_BPJS.
   */
  buildVclaimHeaders(): Record<string, string> {
    const consId = this.configService.get<string>('BPJS_CONS_ID') || 'CONS_DUMMY';
    const secretKey = this.configService.get<string>('BPJS_SECRET_KEY') || 'SECRET_DUMMY';
    const userKey = this.configService.get<string>('BPJS_USER_KEY') || 'USER_KEY_DUMMY';
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const message = `${consId}&${timestamp}`;
    const signature = crypto.createHmac('sha256', secretKey).update(message).digest('base64');

    return {
      'X-cons-id': consId,
      'X-timestamp': timestamp,
      'X-signature': signature,
      user_key: userKey,
    };
  }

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
  }) {
    const mode = this.getBridgeMode();
    await this.prisma.bpjsBridgeLog.create({
      data: {
        serviceType: params.serviceType,
        endpointPath: params.endpointPath,
        httpMethod: params.httpMethod,
        bridgeMode: mode,
        isSuccess: params.isSuccess,
        responseCode: params.responseCode,
        responseMessage: params.responseMessage,
        durationMs: params.durationMs,
        requestPayload: (params.requestPayload ?? null) as Prisma.InputJsonValue,
        responsePayload: (params.responsePayload ?? null) as Prisma.InputJsonValue,
        actorId: params.actorId ?? null,
      },
    });
  }

  async lookupPesertaByKartu(noKartu: string, tglPelayanan?: string, actorId?: string) {
    const started = Date.now();
    const serviceDate = tglPelayanan || new Date().toISOString().slice(0, 10);

    const existingIdentity = await this.prisma.patPatientIdentity.findFirst({
      where: { identityType: 'BPJS_CARD', identityNumber: noKartu },
      include: { patient: true },
    });

    const responsePayload = {
      metaData: { code: '200', message: 'Sukses (Bridging VClaim Sandbox)' },
      response: {
        peserta: {
          noKartu,
          nik: existingIdentity ? '3273000000000001' : '3273000000000099',
          nama: existingIdentity ? existingIdentity.patient.fullName : `Peserta JKN ${noKartu.slice(-4)}`,
          statusPeserta: { keterangan: 'AKTIF' },
          hakKelas: { kode: '2', keterangan: 'Kelas 2' },
          tglPelayanan: serviceDate,
          ppkTk1: { kode: '00010001', nama: 'FKTP Dummy Tangerang' },
        },
      },
    };

    await this.logBridge({
      serviceType: 'VCLAIM',
      endpointPath: `/Peserta/nokartu/${noKartu}/tglSEP/${serviceDate}`,
      httpMethod: 'GET',
      isSuccess: true,
      responseCode: '200',
      responseMessage: 'Sukses',
      durationMs: Date.now() - started,
      requestPayload: { noKartu, tglPelayanan: serviceDate },
      responsePayload,
      actorId,
    });

    return responsePayload;
  }

  async lookupPesertaByNik(nik: string, tglPelayanan?: string, actorId?: string) {
    const started = Date.now();
    const serviceDate = tglPelayanan || new Date().toISOString().slice(0, 10);

    const existingIdentity = await this.prisma.patPatientIdentity.findFirst({
      where: { identityType: 'NIK', identityNumber: nik },
      include: { patient: true },
    });

    const responsePayload = {
      metaData: { code: '200', message: 'Sukses (Bridging VClaim NIK Sandbox)' },
      response: {
        peserta: {
          nik,
          noKartu: existingIdentity ? '0001000000001' : `0001${nik.slice(-9)}`,
          nama: existingIdentity ? existingIdentity.patient.fullName : `Peserta NIK ${nik.slice(-4)}`,
          statusPeserta: { keterangan: 'AKTIF' },
          hakKelas: { kode: '2', keterangan: 'Kelas 2' },
          tglPelayanan: serviceDate,
        },
      },
    };

    await this.logBridge({
      serviceType: 'VCLAIM',
      endpointPath: `/Peserta/nik/${nik}/tglSEP/${serviceDate}`,
      httpMethod: 'GET',
      isSuccess: true,
      responseCode: '200',
      responseMessage: 'Sukses',
      durationMs: Date.now() - started,
      requestPayload: { nik, tglPelayanan: serviceDate },
      responsePayload,
      actorId,
    });

    return responsePayload;
  }

  async lookupRujukan(noRujukan: string, actorId?: string) {
    const started = Date.now();
    const responsePayload = {
      metaData: { code: '200', message: 'Sukses (Rujukan FKTP Sandbox)' },
      response: {
        rujukan: {
          noKunjungan: noRujukan,
          tglKunjungan: new Date().toISOString().slice(0, 10),
          provPerujuk: { kode: '00010001', nama: 'Puskesmas / Klinik Pratama Perujuk' },
          diagnosa: { kode: 'J06.9', nama: 'Acute upper respiratory infection, unspecified' },
          poliRujukan: { kode: '001', nama: 'Poli Umum / Penyakit Dalam' },
          peserta: { noKartu: '0001000000001', nama: 'Siti Dummy Rahayu' },
        },
      },
    };

    await this.logBridge({
      serviceType: 'VCLAIM',
      endpointPath: `/Rujukan/${noRujukan}`,
      httpMethod: 'GET',
      isSuccess: true,
      responseCode: '200',
      responseMessage: 'Sukses',
      durationMs: Date.now() - started,
      requestPayload: { noRujukan },
      responsePayload,
      actorId,
    });

    return responsePayload;
  }

  async createSep(dto: CreateSepDto, actorId: string, ip?: string) {
    const started = Date.now();
    const registration = await this.prisma.regRegistration.findUnique({
      where: { id: dto.registrationId },
      include: { patient: true, polyclinic: true },
    });
    if (!registration) {
      throw new NotFoundException('Registrasi kunjungan tidak ditemukan');
    }

    const now = new Date();
    const yymm = now.toISOString().slice(2, 4) + now.toISOString().slice(5, 7);
    const randomSuffix = String(Math.floor(Math.random() * 900000) + 100000);
    const sepNumber = `0001R001${yymm}V${randomSuffix}`;
    const sepDateOnly = new Date(`${now.toISOString().slice(0, 10)}T00:00:00.000Z`);

    const responsePayload = {
      metaData: { code: '200', message: 'Sukses terbit SEP (Sandbox Bridge)' },
      response: {
        sep: {
          noSep: sepNumber,
          tglSep: sepDateOnly.toISOString().slice(0, 10),
          jnsPelayanan: dto.jenisPelayanan ?? 'RJTL',
          poli: dto.poliTujuan,
          noKartu: dto.noKartu,
          peserta: {
            nama: dto.pesertaNama || registration.patient.fullName,
            noKartu: dto.noKartu,
            hakKelas: dto.hakKelas ?? 'KELAS_2',
          },
        },
      },
    };

    const created = await this.prisma.$transaction(async (tx) => {
      const sepRecord = await tx.bpjsSepRecord.create({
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
          bridgeMode: this.getBridgeMode(),
          requestPayload: dto as unknown as Prisma.InputJsonValue,
          responsePayload: responsePayload as unknown as Prisma.InputJsonValue,
          createdBy: actorId,
          updatedBy: actorId,
        },
      });

      await tx.regRegistration.update({
        where: { id: registration.id },
        data: {
          payerType: 'BPJS',
          bpjsSepNumber: sepNumber,
          updatedBy: actorId,
        },
      });

      return sepRecord;
    });

    await this.logBridge({
      serviceType: 'VCLAIM',
      endpointPath: '/SEP/2.0/insert',
      httpMethod: 'POST',
      isSuccess: true,
      responseCode: '200',
      responseMessage: 'SEP Terbit',
      durationMs: Date.now() - started,
      requestPayload: dto,
      responsePayload,
      actorId,
    });

    await this.auditService.record({
      actorId,
      moduleCode: 'INT-BPJS',
      action: 'SEP_CREATE',
      entityType: 'BpjsSepRecord',
      entityId: created.id,
      metadata: {
        sepNumber,
        registrationNumber: registration.registrationNumber,
        noKartu: dto.noKartu,
      } as Prisma.InputJsonValue,
      ipAddress: ip,
    });

    return created;
  }

  async listSeps() {
    return this.prisma.bpjsSepRecord.findMany({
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
  }

  async deleteSep(sepId: string, dto: DeleteSepDto, actorId: string, ip?: string) {
    const started = Date.now();
    const sep = await this.prisma.bpjsSepRecord.findUnique({ where: { id: sepId } });
    if (!sep) {
      throw new NotFoundException('Data SEP tidak ditemukan');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const res = await tx.bpjsSepRecord.update({
        where: { id: sepId },
        data: {
          status: 'DELETED',
          deleteReason: dto.deleteReason.trim(),
          updatedBy: actorId,
        },
      });

      await tx.regRegistration.update({
        where: { id: sep.registrationId },
        data: { bpjsSepNumber: null, updatedBy: actorId },
      });

      return res;
    });

    await this.logBridge({
      serviceType: 'VCLAIM',
      endpointPath: '/SEP/2.0/delete',
      httpMethod: 'DELETE',
      isSuccess: true,
      responseCode: '200',
      responseMessage: 'SEP Dihapus',
      durationMs: Date.now() - started,
      requestPayload: { sepNumber: sep.sepNumber, deleteReason: dto.deleteReason },
      responsePayload: { metaData: { code: '200', message: 'Ok' } },
      actorId,
    });

    await this.auditService.record({
      actorId,
      moduleCode: 'INT-BPJS',
      action: 'SEP_DELETE',
      entityType: 'BpjsSepRecord',
      entityId: sepId,
      metadata: { sepNumber: sep.sepNumber, deleteReason: dto.deleteReason } as Prisma.InputJsonValue,
      ipAddress: ip,
    });

    return updated;
  }

  async updateAntreanTask(dto: UpdateAntreanTaskDto, actorId: string, ip?: string) {
    const started = Date.now();
    const registration = await this.prisma.regRegistration.findUnique({
      where: { id: dto.registrationId },
    });
    if (!registration) {
      throw new NotFoundException('Registrasi kunjungan tidak ditemukan');
    }

    const yyyymmdd = registration.registrationDate.toISOString().slice(0, 10).replace(/-/g, '');
    const kodeBooking = dto.kodeBooking?.trim() || `BKG-${yyyymmdd}-${registration.registrationNumber.slice(-4)}`;
    const timestampMs = BigInt(dto.timestampMs ?? Date.now());
    const taskName = TASK_LABELS[dto.taskId] ?? `Task ${dto.taskId}`;

    const responsePayload = {
      metadata: { code: 200, message: 'Ok (Antrean FKRTL Task Synced)' },
    };

    const taskRecord = await this.prisma.bpjsQueueTask.create({
      data: {
        kodeBooking,
        registrationId: registration.id,
        taskId: dto.taskId,
        taskName,
        timestampMs,
        syncStatus: 'SYNCED',
        responseCode: '200',
        responseMessage: 'Ok',
        requestPayload: {
          kodebooking: kodeBooking,
          taskid: dto.taskId,
          waktu: Number(timestampMs),
        } as Prisma.InputJsonValue,
        responsePayload: responsePayload as unknown as Prisma.InputJsonValue,
        createdBy: actorId,
      },
    });

    await this.logBridge({
      serviceType: 'ANTREAN_FKRTL',
      endpointPath: '/antrean/updatewaktu',
      httpMethod: 'POST',
      isSuccess: true,
      responseCode: '200',
      responseMessage: 'Ok',
      durationMs: Date.now() - started,
      requestPayload: { kodebooking: kodeBooking, taskid: dto.taskId },
      responsePayload,
      actorId,
    });

    await this.auditService.record({
      actorId,
      moduleCode: 'INT-BPJS',
      action: 'ANTREAN_TASK_UPDATE',
      entityType: 'BpjsQueueTask',
      entityId: taskRecord.id,
      metadata: {
        kodeBooking,
        taskId: dto.taskId,
        registrationNumber: registration.registrationNumber,
      } as Prisma.InputJsonValue,
      ipAddress: ip,
    });

    return {
      ...taskRecord,
      timestampMs: taskRecord.timestampMs.toString(),
    };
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

  async validateIcare(dto: IcareValidateDto, actorId: string) {
    const started = Date.now();
    if (!/^[0-9]{13}$/.test(dto.noKartu)) {
      throw new BadRequestException('Nomor kartu tidak valid untuk iCare');
    }

    const responsePayload = {
      metaData: { code: 200, message: 'Sukses (iCare FKTRL Token Generated)' },
      response: {
        url: `https://icare-sandbox.bpjs-kesehatan.go.id/icare-rest/api/v1/validate?token=DUMMY_${dto.noKartu}_${Date.now()}`,
        noKartu: dto.noKartu,
        kodeDokter: dto.kodeDokterBpjs || 'DOC-DUMMY-001',
      },
    };

    await this.logBridge({
      serviceType: 'ICARE',
      endpointPath: '/api/v1/validate',
      httpMethod: 'POST',
      isSuccess: true,
      responseCode: '200',
      responseMessage: 'Sukses',
      durationMs: Date.now() - started,
      requestPayload: dto,
      responsePayload,
      actorId,
    });

    return responsePayload;
  }

  async listLogs() {
    return this.prisma.bpjsBridgeLog.findMany({
      take: 50,
      orderBy: { createdAt: 'desc' },
    });
  }
}
