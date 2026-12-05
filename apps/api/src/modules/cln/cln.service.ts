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
import { UpsertEncounterDto } from './dto/upsert-encounter.dto';
import { CreateAddendumDto } from './dto/create-addendum.dto';

const ENCOUNTER_INCLUDE = {
  registration: {
    include: {
      patient: {
        select: {
          id: true,
          mrn: true,
          fullName: true,
          gender: true,
          birthDate: true,
          bloodType: true,
          rhesus: true,
          allergiesNote: true,
        },
      },
      polyclinic: { select: { id: true, code: true, name: true } },
      queue: true,
    },
  },
  practitioner: {
    select: { id: true, fullName: true, sipNumber: true },
  },
  obstetricAssessment: true,
  vitalSigns: { orderBy: { recordedAt: 'desc' as const } },
  diagnoses: { orderBy: { createdAt: 'asc' as const } },
  procedures: { orderBy: { createdAt: 'asc' as const } },
  addendums: { orderBy: { createdAt: 'asc' as const } },
};

@Injectable()
export class ClnService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private async generateEncounterNumber(tx: Prisma.TransactionClient, yyyymmdd: string): Promise<string> {
    const prefix = `ENC-${yyyymmdd}-`;
    const count = await tx.clnEncounter.count({
      where: { encounterNumber: { startsWith: prefix } },
    });
    let seq = count + 1;
    while (true) {
      const candidate = `${prefix}${String(seq).padStart(4, '0')}`;
      const exists = await tx.clnEncounter.findUnique({
        where: { encounterNumber: candidate },
        select: { id: true },
      });
      if (!exists) return candidate;
      seq += 1;
    }
  }

  async listEncounters(date?: string, polyclinicId?: string) {
    const where: Prisma.ClnEncounterWhereInput = {};
    if (date || polyclinicId) {
      where.registration = {};
      if (date) {
        const parsed = new Date(date);
        if (Number.isNaN(parsed.getTime())) {
          throw new BadRequestException('Format tanggal tidak valid');
        }
        where.registration.registrationDate = clinicDate(parsed);
      }
      if (polyclinicId) {
        where.registration.polyclinicId = polyclinicId;
      }
    }

    return this.prisma.clnEncounter.findMany({
      where,
      take: 100,
      orderBy: { createdAt: 'desc' },
      include: ENCOUNTER_INCLUDE,
    });
  }

  async getByRegistrationId(registrationId: string) {
    const encounter = await this.prisma.clnEncounter.findUnique({
      where: { registrationId },
      include: ENCOUNTER_INCLUDE,
    });
    if (!encounter) {
      throw new NotFoundException('Catatan klinis untuk registrasi ini belum dibuat');
    }
    return encounter;
  }

  async getPatientClinicalHistory(patientId: string) {
    const patient = await this.prisma.patPatient.findUnique({ where: { id: patientId } });
    if (!patient) {
      throw new NotFoundException('Pasien tidak ditemukan');
    }

    return this.prisma.clnEncounter.findMany({
      where: {
        registration: { patientId },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: ENCOUNTER_INCLUDE,
    });
  }

  async upsertEncounter(dto: UpsertEncounterDto, actorId: string, roleCode: string, ip?: string) {
    const includesDoctorOwnedFields =
      dto.subjective !== undefined ||
      dto.objective !== undefined ||
      dto.assessment !== undefined ||
      dto.plan !== undefined ||
      dto.clinicalInstruction !== undefined ||
      dto.followUpPlan !== undefined ||
      dto.diagnoses !== undefined ||
      dto.procedures !== undefined ||
      dto.obstetricAssessment != null;
    if (roleCode === 'NURSE' && includesDoctorOwnedFields) {
      throw new ForbiddenException('Perawat hanya dapat mencatat TTV. SOAP, asesmen obstetri, diagnosis, dan tindakan merupakan kewenangan dokter');
    }

    const registration = await this.prisma.regRegistration.findUnique({
      where: { id: dto.registrationId },
      include: { queue: true, encounter: true },
    });

    if (!registration) {
      throw new NotFoundException('Data registrasi kunjungan tidak ditemukan');
    }
    if (registration.status === 'CANCELLED') {
      throw new ConflictException('Kunjungan berstatus CANCELLED tidak dapat diisi rekam medis');
    }

    const currentPractitionerId = registration.encounter?.practitionerId ?? null;
    const assignedPractitionerId = currentPractitionerId ?? registration.practitionerId;
    const writesDoctorFields = roleCode === 'DOCTOR' && includesDoctorOwnedFields;
    if (writesDoctorFields && assignedPractitionerId && assignedPractitionerId !== actorId) {
      throw new ForbiddenException('Dokter hanya dapat mengubah catatan klinis pada encounter miliknya');
    }

    if (registration.encounter && registration.encounter.status !== 'IN_PROGRESS') {
      throw new ConflictException(
        `Rekam medis berstatus ${registration.encounter.status} (terkunci). Gunakan fitur Addendum untuk koreksi pasca-sign.`,
      );
    }

    const yyyymmdd = registration.registrationDate.toISOString().slice(0, 10).replace(/-/g, '');
    const practitionerId = assignedPractitionerId ?? (writesDoctorFields ? actorId : null);
    const notes = {
      subjective: dto.subjective?.trim(),
      objective: dto.objective?.trim(),
      assessment: dto.assessment?.trim(),
      plan: dto.plan?.trim(),
      clinicalInstruction: dto.clinicalInstruction?.trim(),
      followUpPlan: dto.followUpPlan?.trim(),
    };

    const saved = await this.prisma.$transaction(async (tx) => {
      let encounterId = registration.encounter?.id;

      if (!encounterId) {
        const encounterNumber = await this.generateEncounterNumber(tx, yyyymmdd);
        const created = await tx.clnEncounter.create({
          data: {
            encounterNumber,
            registrationId: registration.id,
            practitionerId,
            status: 'IN_PROGRESS',
            ...notes,
            isDummy: true,
            createdBy: actorId,
            updatedBy: actorId,
          },
        });
        encounterId = created.id;
      } else {
        const updated = await tx.clnEncounter.updateMany({
          where: { id: encounterId, status: 'IN_PROGRESS', practitionerId: currentPractitionerId },
          data: {
            ...(practitionerId !== currentPractitionerId ? { practitionerId } : {}),
            ...notes,
            updatedBy: actorId,
          },
        });
        if (updated.count !== 1) {
          throw new ConflictException('Status atau dokter penanggung jawab encounter berubah. Muat ulang sebelum menyimpan.');
        }
      }

      if (dto.obstetricAssessment) {
        const { hpht, ultrasoundFindings, ...measurements } = dto.obstetricAssessment;
        const assessment = {
          ...measurements,
          hpht: hpht ? new Date(`${hpht}T00:00:00.000Z`) : hpht,
          ultrasoundFindings: ultrasoundFindings === undefined ? undefined : ultrasoundFindings?.trim() || null,
        };
        if (Object.values(assessment).some((value) => value !== undefined)) {
          await tx.clnObstetricAssessment.upsert({
            where: { encounterId },
            create: { encounterId, ...assessment },
            update: assessment,
          });
        }
      }

      if (dto.vitalSign) {
        const vs = dto.vitalSign;
        const hasAnyVital =
          vs.systolicBp !== undefined ||
          vs.diastolicBp !== undefined ||
          vs.heartRate !== undefined ||
          vs.respiratory !== undefined ||
          vs.temperatureC !== undefined ||
          vs.spo2 !== undefined ||
          vs.weightKg !== undefined ||
          vs.heightCm !== undefined ||
          vs.painScale !== undefined ||
          Boolean(vs.notes?.trim());

        if (hasAnyVital) {
          await tx.clnVitalSign.create({
            data: {
              encounterId,
              systolicBp: vs.systolicBp ?? null,
              diastolicBp: vs.diastolicBp ?? null,
              heartRate: vs.heartRate ?? null,
              respiratory: vs.respiratory ?? null,
              temperatureC: vs.temperatureC !== undefined ? new Prisma.Decimal(vs.temperatureC) : null,
              spo2: vs.spo2 ?? null,
              weightKg: vs.weightKg !== undefined ? new Prisma.Decimal(vs.weightKg) : null,
              heightCm: vs.heightCm !== undefined ? new Prisma.Decimal(vs.heightCm) : null,
              painScale: vs.painScale ?? null,
              notes: vs.notes?.trim() ?? null,
              recordedBy: actorId,
            },
          });
        }
      }

      if (dto.diagnoses !== undefined) {
        await tx.clnDiagnosis.deleteMany({ where: { encounterId } });
        if (dto.diagnoses.length > 0) {
          await tx.clnDiagnosis.createMany({
            data: dto.diagnoses.map((d, idx) => ({
              encounterId: encounterId!,
              icd10Code: d.icd10Code.trim().toUpperCase(),
              icd10Name: d.icd10Name.trim(),
              diagnosisType: d.diagnosisType ?? (idx === 0 ? 'PRIMARY' : 'SECONDARY'),
              clinicalNote: d.clinicalNote?.trim() ?? null,
            })),
          });
        }
      }

      if (dto.procedures !== undefined) {
        await tx.clnProcedure.deleteMany({ where: { encounterId } });
        if (dto.procedures.length > 0) {
          await tx.clnProcedure.createMany({
            data: dto.procedures.map((p) => ({
              encounterId: encounterId!,
              icd9cmCode: p.icd9cmCode?.trim().toUpperCase() ?? null,
              procedureName: p.procedureName.trim(),
              quantity: p.quantity ?? 1,
              unitPrice: new Prisma.Decimal(p.unitPrice ?? 0),
              clinicalNote: p.clinicalNote?.trim() ?? null,
            })),
          });
        }
      }

      if (registration.status === 'REGISTERED') {
        await tx.regRegistration.update({
          where: { id: registration.id },
          data: { status: 'IN_PROGRESS', updatedBy: actorId },
        });
      }
      if (registration.queue && (registration.queue.status === 'WAITING' || registration.queue.status === 'CALLED')) {
        await tx.regQueue.update({
          where: { id: registration.queue.id },
          data: {
            status: 'IN_SERVICE',
            serviceStartAt: registration.queue.serviceStartAt ?? new Date(),
          },
        });
      }

      return tx.clnEncounter.findUniqueOrThrow({
        where: { id: encounterId },
        include: ENCOUNTER_INCLUDE,
      });
    });

    await this.auditService.record({
      actorId,
      moduleCode: 'CLN',
      action: registration.encounter ? 'ENCOUNTER_UPDATE' : 'ENCOUNTER_CREATE',
      entityType: 'ClnEncounter',
      entityId: saved.id,
      metadata: {
        encounterNumber: saved.encounterNumber,
        registrationNumber: saved.registration.registrationNumber,
        diagnosisCount: saved.diagnoses.length,
        procedureCount: saved.procedures.length,
      } as Prisma.InputJsonValue,
      ipAddress: ip,
    });

    return saved;
  }

  async signEncounter(encounterId: string, actorId: string, roleCode: string, ip?: string) {
    if (roleCode !== 'DOCTOR') {
      throw new ForbiddenException('Hanya dokter (DOCTOR) yang dapat menandatangani (Sign) RME');
    }

    const encounter = await this.prisma.clnEncounter.findUnique({
      where: { id: encounterId },
      include: {
        diagnoses: true,
        registration: { include: { queue: true } },
      },
    });

    if (!encounter) {
      throw new NotFoundException('Encounter klinis tidak ditemukan');
    }
    if (roleCode === 'DOCTOR' && encounter.practitionerId !== actorId) {
      throw new ForbiddenException('Dokter hanya dapat menandatangani encounter miliknya');
    }
    if (encounter.status !== 'IN_PROGRESS') {
      throw new ConflictException(`Encounter sudah berstatus ${encounter.status}`);
    }
    if (!encounter.diagnoses.some((diagnosis) => diagnosis.diagnosisType === 'PRIMARY')) {
      throw new BadRequestException('Diagnosis ICD-10 bertipe PRIMARY wajib diisi sebelum Final Sign RME');
    }

    const now = new Date();
    const signed = await this.prisma.$transaction(async (tx) => {
      await tx.regRegistration.update({
        where: { id: encounter.registrationId },
        data: { status: 'COMPLETED', updatedBy: actorId },
      });

      if (encounter.registration.queue && encounter.registration.queue.status !== 'DONE') {
        await tx.regQueue.update({
          where: { id: encounter.registration.queue.id },
          data: {
            status: 'DONE',
            serviceEndAt: now,
          },
        });
      }

      return tx.clnEncounter.update({
        where: { id: encounterId },
        data: {
          status: 'SIGNED',
          practitionerId: encounter.practitionerId ?? actorId,
          signedAt: now,
          signedBy: actorId,
          updatedBy: actorId,
        },
        include: ENCOUNTER_INCLUDE,
      });
    });

    await this.auditService.record({
      actorId,
      moduleCode: 'CLN',
      action: 'ENCOUNTER_SIGN',
      entityType: 'ClnEncounter',
      entityId: signed.id,
      metadata: {
        encounterNumber: signed.encounterNumber,
        registrationNumber: signed.registration.registrationNumber,
        signedAt: now.toISOString(),
      } as Prisma.InputJsonValue,
      ipAddress: ip,
    });

    return signed;
  }

  async createAddendum(encounterId: string, dto: CreateAddendumDto, actorId: string, ip?: string) {
    const encounter = await this.prisma.clnEncounter.findUnique({
      where: { id: encounterId },
    });

    if (!encounter) {
      throw new NotFoundException('Encounter klinis tidak ditemukan');
    }
    if (encounter.practitionerId !== actorId) {
      throw new ForbiddenException('Hanya dokter penanggung jawab encounter yang dapat membuat addendum');
    }
    if (encounter.status === 'IN_PROGRESS') {
      throw new BadRequestException('Encounter masih IN_PROGRESS; edit langsung pada catatan SOAP sebelum di-Sign');
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.clnAddendum.create({
        data: {
          encounterId,
          reason: dto.reason.trim(),
          addendumNote: dto.addendumNote.trim(),
          createdBy: actorId,
        },
      });

      return tx.clnEncounter.update({
        where: { id: encounterId, practitionerId: actorId },
        data: {
          status: 'AMENDED',
          updatedBy: actorId,
        },
        include: ENCOUNTER_INCLUDE,
      });
    });

    await this.auditService.record({
      actorId,
      moduleCode: 'CLN',
      action: 'ENCOUNTER_ADDENDUM',
      entityType: 'ClnEncounter',
      entityId: updated.id,
      metadata: {
        encounterNumber: updated.encounterNumber,
        reason: dto.reason.trim(),
      } as Prisma.InputJsonValue,
      ipAddress: ip,
    });

    return updated;
  }
}
