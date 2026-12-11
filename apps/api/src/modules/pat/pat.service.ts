import { UnitAccessService } from '../core/unit-access.service';
import { activeClinicalVisitScope } from '../../clinic-care-scope';
import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../core/audit.service';
import { CreatePatientDto } from './dto/create-patient.dto';
import { UpdatePatientDto } from './dto/update-patient.dto';
import { PatientCoverageInputDto, PatientProfileDto, PatientRelatedPersonInputDto } from './dto/patient-profile.dto';

const profileFields = [
  'aliasName', 'familyCardNumber', 'motherNik', 'ihsPatientId', 'isUnidentified', 'birthPlace', 'birthDate', 'maritalStatus', 'religion', 'educationLevel', 'occupationId', 'ethnicity', 'languageCode', 'citizenship', 'countryCode', 'rt', 'rw', 'provinceCode', 'regencyCode', 'districtCode', 'villageCode', 'postalCode', 'domicileAddress', 'patientStatus', 'deceasedAt'
] as const;
const patientDetailRelations = {
  coverages: { orderBy: { createdAt: 'asc' }, include: { payer: { select: { name: true, payerType: true } } } },
  relatedPersons: { orderBy: { createdAt: 'asc' } },
} satisfies Prisma.PatPatientInclude;

function patientProfile(dto: PatientProfileDto) {
  const { birthDate, deceasedAt } = dto;
  return {
    aliasName: dto.aliasName,
    familyCardNumber: dto.familyCardNumber,
    motherNik: dto.motherNik,
    ihsPatientId: dto.ihsPatientId,
    isUnidentified: dto.isUnidentified,
    birthPlace: dto.birthPlace,
    maritalStatus: dto.maritalStatus,
    religion: dto.religion,
    educationLevel: dto.educationLevel,
    occupationId: dto.occupationId,
    ethnicity: dto.ethnicity,
    languageCode: dto.languageCode,
    citizenship: dto.citizenship,
    countryCode: dto.countryCode,
    rt: dto.rt,
    rw: dto.rw,
    provinceCode: dto.provinceCode,
    regencyCode: dto.regencyCode,
    districtCode: dto.districtCode,
    villageCode: dto.villageCode,
    postalCode: dto.postalCode,
    domicileAddress: dto.domicileAddress,
    patientStatus: dto.patientStatus,
    birthDate: birthDate === undefined ? undefined : birthDate === null ? null : new Date(birthDate),
    deceasedAt: deceasedAt === undefined ? undefined : deceasedAt === null ? null : new Date(deceasedAt),
  };
}

type PatientWithIdentities = Prisma.PatPatientGetPayload<{ include: { identities: true } }>;

@Injectable()
export class PatService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly auditService: AuditService,
    private readonly unitAccess: UnitAccessService,
  ) {}

  async references(kind: string, parent?: string) {
    const named = { select: { code: true, name: true }, orderBy: { name: 'asc' as const } };
    switch (kind) {
      case 'provinces':
        return this.prisma.refProvince.findMany({ ...named, where: { isActive: true } });
      case 'regencies':
        return parent ? this.prisma.refRegency.findMany({ ...named, where: { isActive: true, provinceCode: parent } }) : [];
      case 'districts':
        return parent ? this.prisma.refDistrict.findMany({ ...named, where: { isActive: true, regencyCode: parent } }) : [];
      case 'villages':
        return parent ? this.prisma.refVillage.findMany({
          ...named,
          select: { ...named.select, postalCode: true },
          where: { isActive: true, districtCode: parent },
        }) : [];
      case 'languages':
        return this.prisma.refLanguage.findMany({ ...named, where: { isActive: true } });
      case 'countries':
        return this.prisma.refCountry.findMany({ ...named, where: { isActive: true } });
      case 'occupations':
        return this.prisma.refOccupation.findMany({ select: { id: true, name: true }, where: { isActive: true }, orderBy: { name: 'asc' } });
      case 'payers':
        return this.prisma.corePayer.findMany({ select: { id: true, name: true, payerType: true }, where: { isActive: true }, orderBy: { name: 'asc' } });
      default:
        throw new BadRequestException('Jenis referensi pasien tidak dikenal');
    }
  }

  private assertDeceasedStatus(status: string, deceasedAt?: Date | null) {
    if ((status === 'DECEASED') !== Boolean(deceasedAt)) {
      throw new BadRequestException('Tanggal meninggal hanya diisi dan wajib untuk status meninggal');
    }
  }

  private async coverageWrite(tx: Prisma.TransactionClient, dto: PatientCoverageInputDto, patientId: string, actorId: string): Promise<Prisma.PatPatientCoverageUncheckedUpdateManyWithoutPatientNestedInput> {
    const { id, validFrom, validUntil, ...fields } = dto;
    const memberNumber = fields.memberNumber.trim();
    if (!memberNumber) throw new BadRequestException('Nomor peserta wajib diisi');
    if (validFrom && validUntil && validFrom > validUntil) {
      throw new BadRequestException('Akhir kepesertaan tidak boleh sebelum tanggal mulai');
    }
    const existing = id ? await tx.patPatientCoverage.findFirst({
      where: { id, patientId },
      select: { payerId: true, memberNumber: true },
    }) : null;
    if (id && !existing) throw new NotFoundException('Kepesertaan tidak ditemukan pada pasien ini');
    const payer = await tx.corePayer.findUnique({
      where: { id: fields.payerId },
      select: { payerType: true, isActive: true },
    });
    if (!payer || (!payer.isActive && existing?.payerId !== fields.payerId)) {
      throw new BadRequestException('Pilih penjamin yang aktif');
    }
    if (payer.payerType === 'JKN' && !/^\d{13}$/.test(memberNumber)) {
      throw new BadRequestException('Nomor peserta JKN harus terdiri dari 13 digit');
    }
    const changed = existing && (existing.payerId !== fields.payerId || existing.memberNumber !== memberNumber);
    const data = {
      ...fields, memberNumber,
      validFrom: validFrom ? new Date(validFrom) : validFrom,
      validUntil: validUntil ? new Date(validUntil) : validUntil,
      ...(changed ? { verificationStatus: 'UNVERIFIED' as const, lastVerifiedAt: null } : {}),
      updatedBy: actorId,
    };
    return id ? { update: { where: { id }, data } } : { create: { ...data, createdBy: actorId } };
  }

  private relatedPersonWrite(dto: PatientRelatedPersonInputDto, patientId: string, actorId: string): Prisma.PatPatientRelatedPersonUncheckedUpdateManyWithoutPatientNestedInput {
    const { id, ...fields } = dto;
    const fullName = fields.fullName.trim();
    const phone = fields.phone === undefined ? undefined : fields.phone?.trim() || null;
    if (!fullName) throw new BadRequestException('Nama penanggung jawab wajib diisi');
    if (fields.relatedPatientId === patientId) throw new BadRequestException('Pasien tidak dapat menjadi penanggung jawab dirinya sendiri');
    const data = { ...fields, fullName, phone, updatedBy: actorId };
    return id ? { update: { where: { id }, data } } : { create: { ...data, createdBy: actorId } };
  }

  private async translatePatientWrite<T>(write: () => Promise<T>): Promise<T> {
    const invalid = () => new BadRequestException('Periksa format identitas, negara, status pasien, nomor JKN, dan telepon kontak darurat');
    try {
      return await write();
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === 'P2002') {
          throw new ConflictException('Identitas, IHS, penjamin default, atau penanggung jawab utama sudah tercatat');
        }
        if (error.code === 'P2003') throw new BadRequestException('Referensi tidak ditemukan atau hierarki wilayah tidak cocok');
        if (error.code === 'P2004') throw invalid();
        if (error.code === 'P2025') throw new NotFoundException('Data terkait tidak ditemukan pada pasien ini');
      }
      if (error instanceof Prisma.PrismaClientUnknownRequestError && error.message.includes('code: "23514"')) {
        throw invalid();
      }
      throw error;
    }
  }

  private patientScope(actorId: string, role: string): Prisma.PatPatientWhereInput {
    if (role === 'DOCTOR' || role === 'NURSE') {
      return { registrations: { some: {
        AND: [activeClinicalVisitScope(actorId, role), { polyclinic: this.unitAccess.unitScope({ sub: actorId, role }) }],
      } } };
    }
    if (role === 'PHARMACY' || role === 'CASHIER') {
      return { registrations: { some: role === 'PHARMACY'
        ? { status: { not: 'CANCELLED' }, encounter: { prescriptions: { some: { status: { in: ['ORDERED', 'VERIFIED'] } } } } }
        : { OR: [{ status: { in: ['REGISTERED', 'IN_PROGRESS'] } }, { invoices: { some: { status: { in: ['DRAFT', 'ISSUED', 'PARTIAL'] } } } }] },
      } };
    }
    return {};
  }

  private presentPatient(patient: PatientWithIdentities, role: string) {
    const { id, mrn, fullName, gender, birthDate, isActive, isDummy } = patient;
    const base = { id, mrn, fullName, gender, birthDate, isActive, isDummy };
    const intake = role === 'ADMIN' || role === 'REGISTRATION';
    const clinical = role === 'DOCTOR' || role === 'NURSE';
    return {
      ...base,
      phone: intake ? patient.phone : null,
      email: intake ? patient.email : null,
      addressLine: intake ? patient.addressLine : null,
      city: intake ? patient.city : null,
      bloodType: intake || clinical ? patient.bloodType : null,
      rhesus: intake || clinical ? patient.rhesus : null,
      allergiesNote: intake || clinical || role === 'PHARMACY' ? patient.allergiesNote : null,
      identities: intake ? patient.identities.map(({ id, identityType, identityNumber, isPrimary, notes }) =>
        ({ id, identityType, identityNumber, isPrimary, notes })) : [],
    };
  }

  private async findPatientById(id: string, db: Prisma.TransactionClient = this.prisma): Promise<PatientWithIdentities> {
    const patient = await db.patPatient.findUnique({ where: { id }, include: { identities: true } });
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
    if (normalizedIdentities.some(({ identityType, identityNumber }) => identityType === 'NIK' && !/^\d{16}$/.test(identityNumber))) {
      throw new BadRequestException('NIK harus terdiri dari 16 digit');
    }

    const profile = patientProfile(dto);
    if (!profile.birthDate && !profile.isUnidentified) {
      throw new BadRequestException('Tanggal lahir wajib untuk pasien yang sudah teridentifikasi');
    }
    const patientStatus = profile.patientStatus ?? 'ACTIVE';
    this.assertDeceasedStatus(patientStatus, profile.deceasedAt);

    return this.translatePatientWrite(() => this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext('PAT:MRN'))::text AS lock_status`;
      await this.assertIdentitiesAvailable(tx, normalizedIdentities);
      const mrn = await this.generateNextMrn(tx);
      const created = await tx.patPatient.create({
        data: {
          ...profile,
          mrn,
          fullName: dto.fullName.trim(),
          gender: dto.gender,
          phone: dto.phone?.trim() ?? null,
          email: dto.email?.trim() ?? null,
          addressLine: dto.addressLine?.trim() ?? null,
          city: dto.city?.trim() ?? null,
          bloodType: dto.bloodType ?? 'UNKNOWN',
          rhesus: dto.rhesus ?? 'UNKNOWN',
          allergiesNote: dto.allergiesNote?.trim() ?? null,
          isActive: patientStatus === 'ACTIVE',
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

      await this.auditService.record({
        actorId,
        moduleCode: 'PAT',
        action: 'CREATE',
        entityType: 'PatPatient',
        entityId: created.id,
        metadata: {
            identityCount: created.identities.length,
        } as Prisma.InputJsonValue,
        ipAddress: ip,
      }, tx);
      return this.presentPatient(created, 'REGISTRATION');
    }, { isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted }));
  }

  async searchPatients(query: string | undefined, actorId: string, roleCode: string, ip?: string) {
    const trimmed = query?.trim();
    const canSearchByIdentity = roleCode === 'ADMIN' || roleCode === 'REGISTRATION';
    const patients = await this.prisma.patPatient.findMany({
      take: 30,
      orderBy: { createdAt: 'desc' },
      where: {
        ...this.patientScope(actorId, roleCode),
        ...(trimmed
          ? {
              OR: [
                { mrn: { contains: trimmed, mode: 'insensitive' as const } },
                { fullName: { contains: trimmed, mode: 'insensitive' as const } },
                ...(canSearchByIdentity
                  ? [
                      { phone: { contains: trimmed, mode: 'insensitive' as const } },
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
          }
          : {}),
      },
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
        identitySearchAllowed: canSearchByIdentity,
      } as Prisma.InputJsonValue,
      ipAddress: ip,
    });

    return patients.map((patient) => this.presentPatient(patient, roleCode));
  }

  async getPatientById(id: string, actorId: string, roleCode: string, ip?: string) {
    const intake = roleCode === 'ADMIN' || roleCode === 'REGISTRATION';
    const patient = await this.prisma.patPatient.findFirst({
      where: { id, ...this.patientScope(actorId, roleCode) },
      include: { identities: true, ...(intake ? patientDetailRelations : {}) },
    });
    if (!patient) throw new NotFoundException('Data pasien tidak ditemukan');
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
    const summary = this.presentPatient(patient, roleCode);
    if (!intake) return summary;
    return {
      ...summary,
      ...Object.fromEntries(profileFields.map((field) => [field, patient[field]])),
      deactivatedReason: patient.deactivatedReason,
      createdAt: patient.createdAt,
      updatedAt: patient.updatedAt,
      coverages: patient.coverages,
      relatedPersons: patient.relatedPersons,
    };
  }

  async updatePatient(id: string, dto: UpdatePatientDto, actorId: string, roleCode: string, ip?: string) {
    return this.translatePatientWrite(() => this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM pat_patients WHERE id = ${id} FOR UPDATE`;
      const existing = await this.findPatientById(id, tx);
      const profile = patientProfile(dto);
      const nextStatus = dto.patientStatus ?? (dto.isActive === undefined
        ? existing.patientStatus : dto.isActive ? 'ACTIVE' : existing.patientStatus === 'DECEASED' ? 'DECEASED' : 'INACTIVE');
      if (dto.isActive !== undefined && dto.isActive !== (nextStatus === 'ACTIVE')) {
        throw new BadRequestException('Status pasien dan penanda aktif tidak konsisten');
      }
      const deceasedAt = profile.deceasedAt !== undefined ? profile.deceasedAt : existing.deceasedAt;
      this.assertDeceasedStatus(nextStatus, deceasedAt);
      const birthDate = profile.birthDate !== undefined ? profile.birthDate : existing.birthDate;
      if ((profile.birthDate !== undefined || profile.isUnidentified !== undefined) &&
          !birthDate && !(profile.isUnidentified ?? existing.isUnidentified)) {
        throw new BadRequestException('Tanggal lahir wajib untuk pasien yang sudah teridentifikasi');
      }

      const isDeactivation = existing.isActive && nextStatus !== 'ACTIVE';
      if ((dto.isActive === false || isDeactivation) && !dto.deactivatedReason?.trim()) {
        throw new BadRequestException('Alasan penonaktifan pasien wajib diisi');
      }

      const coverage = dto.coverage && await this.coverageWrite(tx, dto.coverage, id, actorId);
      const relatedPerson = dto.relatedPerson && this.relatedPersonWrite(dto.relatedPerson, id, actorId);
      const updated = await tx.patPatient.update({
        where: { id },
        data: {
          ...profile,
          patientStatus: nextStatus,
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
          isActive: dto.isActive !== undefined || dto.patientStatus !== undefined ? nextStatus === 'ACTIVE' : undefined,
          deactivatedReason: nextStatus !== 'ACTIVE' ? dto.deactivatedReason?.trim() || undefined : undefined,
          coverages: coverage,
          relatedPersons: relatedPerson,
          updatedBy: actorId,
        },
        include: { identities: true },
      });

      await this.auditService.record({
        actorId,
        moduleCode: 'PAT',
        action: isDeactivation || dto.isActive === false ? 'DEACTIVATE' : 'UPDATE',
        entityType: 'PatPatient',
        entityId: updated.id,
        metadata: {
          isActive: updated.isActive,
          allergiesUpdated: dto.allergiesNote !== undefined,
          coverageUpdated: Boolean(coverage),
          relatedPersonUpdated: Boolean(relatedPerson),
          ...(dto.isActive === false ? { reasonCode: 'PATIENT_DEACTIVATED' } : {}),
        } as Prisma.InputJsonValue,
        ipAddress: ip,
      }, tx);

      return this.presentPatient(updated, roleCode);
    }));
  }
}
