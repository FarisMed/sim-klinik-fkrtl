import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../core/audit.service';
import { CreatePatientDto } from './dto/create-patient.dto';
import { UpdatePatientDto } from './dto/update-patient.dto';

type PatientWithIdentities = Prisma.PatPatientGetPayload<{ include: { identities: true } }>;

@Injectable()
export class PatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
  ) {}

  private maskIdentityNumber(value: string): string {
    if (value.length <= 4) return '•'.repeat(Math.max(value.length, 4));
    return `${'•'.repeat(value.length - 4)}${value.slice(-4)}`;
  }

  private presentPatient(patient: PatientWithIdentities, roleCode: string): PatientWithIdentities {
    if (roleCode === 'ADMIN' || roleCode === 'REGISTRATION') return patient;
    return {
      ...patient,
      identities: patient.identities.map((identity) => ({
        ...identity,
        identityNumber: this.maskIdentityNumber(identity.identityNumber),
      })),
    };
  }

  private async findPatientById(id: string): Promise<PatientWithIdentities> {
    const patient = await this.prisma.patPatient.findUnique({ where: { id }, include: { identities: true } });
    if (!patient) throw new NotFoundException('Data pasien tidak ditemukan');
    return patient;
  }

  private async generateNextMrn(tx: Prisma.TransactionClient): Promise<string> {
    const count = await tx.patPatient.count();
    let nextNumber = count + 1;

    while (true) {
      const candidate = `RM-${String(nextNumber).padStart(6, '0')}`;
      const exists = await tx.patPatient.findUnique({
        where: { mrn: candidate },
        select: { id: true },
      });
      if (!exists) {
        return candidate;
      }
      nextNumber += 1;
    }
  }

  private async assertIdentitiesAvailable(
    tx: Prisma.TransactionClient,
    normalizedIdentities: Pick<Prisma.PatPatientIdentityCreateWithoutPatientInput, 'identityType' | 'identityNumber'>[],
  ) {
    const nikIdentity = normalizedIdentities.find((i) => i.identityType === 'NIK');
    if (nikIdentity) {
      const existingNik = await tx.patPatientIdentity.findUnique({
        where: {
          identityType_identityNumber: {
            identityType: 'NIK',
            identityNumber: nikIdentity.identityNumber,
          },
        },
        include: {
          patient: { select: { id: true, mrn: true, fullName: true } },
        },
      });

      if (existingNik) {
        throw new ConflictException(
          `NIK sudah terdaftar atas pasien ${existingNik.patient.fullName} (${existingNik.patient.mrn})`,
        );
      }
    }

    const seen = new Set<string>();
    for (const ident of normalizedIdentities) {
      const key = JSON.stringify([ident.identityType, ident.identityNumber]);
      if (seen.has(key)) throw new ConflictException(`Identitas ${ident.identityType} tercantum lebih dari sekali`);
      seen.add(key);
      const dup = await tx.patPatientIdentity.findUnique({
        where: {
          identityType_identityNumber: {
            identityType: ident.identityType,
            identityNumber: ident.identityNumber,
          },
        },
      });
      if (dup) {
        throw new ConflictException(
          `Identitas ${ident.identityType} (${ident.identityNumber}) sudah terdaftar`,
        );
      }
    }
  }

  async createPatient(dto: CreatePatientDto, actorId: string, ip?: string) {
    const normalizedIdentities = (dto.identities ?? []).map((item, idx) => ({
      identityType: item.identityType,
      identityNumber: item.identityNumber.trim(),
      isPrimary: item.isPrimary ?? idx === 0,
      notes: item.notes?.trim() ?? null,
    }));

    const birthDateObj = new Date(dto.birthDate);
    if (Number.isNaN(birthDateObj.getTime())) {
      throw new BadRequestException('Format tanggal lahir tidak valid');
    }

    const created = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext('PAT:MRN'))::text AS lock_status`;
      await this.assertIdentitiesAvailable(tx, normalizedIdentities);
      const mrn = await this.generateNextMrn(tx);
      return tx.patPatient.create({
        data: {
          mrn,
          fullName: dto.fullName.trim(),
          gender: dto.gender,
          birthDate: birthDateObj,
          phone: dto.phone?.trim() ?? null,
          email: dto.email?.trim() ?? null,
          addressLine: dto.addressLine?.trim() ?? null,
          city: dto.city?.trim() ?? null,
          bloodType: dto.bloodType ?? 'UNKNOWN',
          rhesus: dto.rhesus ?? 'UNKNOWN',
          allergiesNote: dto.allergiesNote?.trim() ?? null,
          isActive: true,
          isDummy: dto.isDummy ?? true,
          createdBy: actorId,
          updatedBy: actorId,
          identities: {
            create: normalizedIdentities,
          },
        },
        include: {
          identities: true,
        },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted });

    await this.auditService.record({
      actorId,
      moduleCode: 'PAT',
      action: 'CREATE',
      entityType: 'PatPatient',
      entityId: created.id,
      metadata: {
        mrn: created.mrn,
        fullName: created.fullName,
        identityCount: created.identities.length,
      } as Prisma.InputJsonValue,
      ipAddress: ip,
    });

    return created;
  }

  async searchPatients(query: string | undefined, actorId: string, roleCode: string, ip?: string) {
    const trimmed = query?.trim();
    const canSearchByIdentity = roleCode === 'ADMIN' || roleCode === 'REGISTRATION';
    const patients = await this.prisma.patPatient.findMany({
      take: 30,
      orderBy: { createdAt: 'desc' },
      ...(trimmed
        ? {
            where: {
              OR: [
                { mrn: { contains: trimmed, mode: 'insensitive' as const } },
                { fullName: { contains: trimmed, mode: 'insensitive' as const } },
                { phone: { contains: trimmed, mode: 'insensitive' as const } },
                ...(canSearchByIdentity
                  ? [
                      {
                        identities: {
                          some: {
                            identityNumber: { contains: trimmed, mode: 'insensitive' as const },
                          },
                        },
                      },
                    ]
                  : []),
              ],
            },
          }
        : {}),
      include: { identities: true },
    });

    await this.auditService.record({
      actorId,
      moduleCode: 'PAT',
      action: 'READ_SEARCH',
      entityType: 'PatPatientSearch',
      metadata: {
        queryProvided: Boolean(trimmed),
        resultCount: patients.length,
        patientIds: patients.map((patient) => patient.id),
        identitySearchAllowed: canSearchByIdentity,
      } as Prisma.InputJsonValue,
      ipAddress: ip,
    });

    return patients.map((patient) => this.presentPatient(patient, roleCode));
  }

  async getPatientById(id: string, actorId: string, roleCode: string, ip?: string) {
    const patient = await this.findPatientById(id);
    await this.auditService.record({
      actorId,
      moduleCode: 'PAT',
      action: 'READ',
      entityType: 'PatPatient',
      entityId: patient.id,
      metadata: {
        identityCount: patient.identities.length,
        fullIdentityReturned: roleCode === 'ADMIN' || roleCode === 'REGISTRATION',
      } as Prisma.InputJsonValue,
      ipAddress: ip,
    });
    return this.presentPatient(patient, roleCode);
  }

  async updatePatient(id: string, dto: UpdatePatientDto, actorId: string, roleCode: string, ip?: string) {
    const existing = await this.findPatientById(id);

    if (dto.isActive === false && !dto.deactivatedReason?.trim()) {
      throw new BadRequestException('Alasan penonaktifan pasien wajib diisi');
    }

    const updated = await this.prisma.patPatient.update({
      where: { id },
      data: {
        fullName: dto.fullName !== undefined ? dto.fullName.trim() : existing.fullName,
        gender: dto.gender ?? existing.gender,
        phone: dto.phone !== undefined ? (dto.phone ? dto.phone.trim() : null) : existing.phone,
        email: dto.email !== undefined ? (dto.email ? dto.email.trim() : null) : existing.email,
        addressLine:
          dto.addressLine !== undefined
            ? dto.addressLine
              ? dto.addressLine.trim()
              : null
            : existing.addressLine,
        city: dto.city !== undefined ? (dto.city ? dto.city.trim() : null) : existing.city,
        bloodType: dto.bloodType !== undefined ? dto.bloodType : existing.bloodType,
        rhesus: dto.rhesus !== undefined ? dto.rhesus : existing.rhesus,
        allergiesNote:
          dto.allergiesNote !== undefined
            ? dto.allergiesNote
              ? dto.allergiesNote.trim()
              : null
            : existing.allergiesNote,
        isActive: dto.isActive !== undefined ? dto.isActive : existing.isActive,
        deactivatedReason:
          dto.isActive === false
            ? dto.deactivatedReason?.trim() ?? existing.deactivatedReason
            : existing.deactivatedReason,
        updatedBy: actorId,
      },
      include: { identities: true },
    });

    await this.auditService.record({
      actorId,
      moduleCode: 'PAT',
      action: dto.isActive === false ? 'DEACTIVATE' : 'UPDATE',
      entityType: 'PatPatient',
      entityId: updated.id,
      metadata: {
        mrn: updated.mrn,
        isActive: updated.isActive,
        allergiesUpdated: dto.allergiesNote !== undefined,
      } as Prisma.InputJsonValue,
      ipAddress: ip,
    });

    return this.presentPatient(updated, roleCode);
  }
}
