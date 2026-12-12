import { createHash } from 'node:crypto';
import { UnitAccessService } from '../core/unit-access.service';
import { assertAdmitted, issueServiceTicket } from '../reg/queue-flow';
import { activeClinicalVisitScope, clinicalVisitScope } from '../../clinic-care-scope';
import { lockClinicVisit } from '../../clinic-visit-lock';
import { clinicDate } from '../../clinic-date';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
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
    private readonly unitAccess: UnitAccessService,
  ) {}

  private async generateEncounterNumber(tx: Prisma.TransactionClient, yyyymmdd: string): Promise<string> {
    const prefix = `ENC-${yyyymmdd}-`;
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${prefix}))::text AS lock_status`;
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

  private encounterReadScope(actorId: string, role: string): Prisma.RegRegistrationWhereInput {
    const assigned = clinicalVisitScope(actorId, role);
    if (this.unitAccess.enforced()) return {
      AND: [activeClinicalVisitScope(actorId, role), { polyclinic: this.unitAccess.unitScope({ sub: actorId, role }) }],
    };
    if (role !== 'DOCTOR') return assigned;
    return { OR: [assigned, {
      practitionerId: null,
      registrationDate: clinicDate(),
      status: { in: ['REGISTERED', 'IN_PROGRESS'] },
      encounter: { practitionerId: null, status: 'IN_PROGRESS', signedAt: null },
    }] };
  }

  private presentEncounter(row: Prisma.ClnEncounterGetPayload<{ include: typeof ENCOUNTER_INCLUDE }>, role: string) {
    const triageView = this.unitAccess.enforced() && role === 'NURSE';
    if (!triageView && (row.practitionerId || row.registration.practitionerId || row.status !== 'IN_PROGRESS')) return row;
    // Shared intake only exposes preliminary observations until a doctor takes ownership.
    return {
      ...row,
      subjective: null, objective: null, assessment: null, plan: null,
      clinicalInstruction: null, followUpPlan: null, obstetricAssessment: null,
      diagnoses: [], procedures: [], addendums: [],
    };
  }

  async listEncounters(actorId: string, role: string, date?: string, polyclinicId?: string) {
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

    const rows = await this.prisma.clnEncounter.findMany({
      where: { AND: [where, { registration: this.encounterReadScope(actorId, role) }] },
      take: 100,
      orderBy: { createdAt: 'desc' },
      include: ENCOUNTER_INCLUDE,
    });
    return rows.map((row) => this.presentEncounter(row, role));
  }

  async getByRegistrationId(registrationId: string, actorId: string, role: string) {
    const encounter = await this.prisma.clnEncounter.findFirst({
      where: { registrationId, registration: { AND: [this.encounterReadScope(actorId, role), { status: { not: 'CANCELLED' } }] } },
      include: ENCOUNTER_INCLUDE,
    });
    if (!encounter) {
      throw new NotFoundException('Catatan klinis untuk registrasi ini belum dibuat');
    }
    return this.presentEncounter(encounter, role);
  }

  async getClinicalSummary(patientId: string, registrationId: string, actorId: string, role: string) {
    if (!['DOCTOR', 'NURSE'].includes(role) || !await this.prisma.coreUser.findFirst({
      where: { id: actorId, isActive: true, role: { code: role } }, select: { id: true },
    })) throw new ForbiddenException('Otoritas klinis diperlukan');
    // Same care relationship policy as clinical encounter reads. In legacy OFF mode,
    // allow today's unassigned intake, including registration before encounter creation.
    const scope: Prisma.RegRegistrationWhereInput = !this.unitAccess.enforced() && role === 'DOCTOR'
      ? { OR: [clinicalVisitScope(actorId, role), { practitionerId: null, registrationDate: clinicDate(),
          status: { in: ['REGISTERED', 'IN_PROGRESS'] }, OR: [{ encounter: null },
            { encounter: { practitionerId: null, status: 'IN_PROGRESS', signedAt: null } }] }] }
      : this.encounterReadScope(actorId, role);
    const row = await this.prisma.regRegistration.findFirst({
      where: { id: registrationId, patientId, status: { not: 'CANCELLED' }, AND: [scope] },
      select: {
        id: true, registrationNumber: true, registrationDate: true, payerType: true, status: true,
        polyclinic: { select: { id: true, code: true, name: true } },
        practitioner: { select: { id: true, fullName: true } },
        encounter: { select: { id: true, encounterNumber: true, status: true, signedAt: true,
          practitioner: { select: { id: true, fullName: true } } } },
        patient: { select: { id: true, mrn: true, fullName: true, gender: true, birthDate: true,
          bloodType: true, rhesus: true, allergiesNote: true,
          ...(role === 'DOCTOR' ? { ihsPatientId: true, identities: {
            where: { identityType: 'NIK' }, orderBy: [{ isPrimary: 'desc' as const }, { id: 'asc' as const }],
            take: 2, select: { identityNumber: true },
          } } : {}),
          e02ClnAllergyPatientId: { orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }], take: 51,
            select: { substanceName: true, clinicalStatus: true, verificationStatus: true, criticality: true } },
          e02ClnAllergyReviewPatientId: { orderBy: [{ reviewedAt: 'desc' }, { id: 'asc' }], take: 1,
            select: { status: true, reviewedAt: true } },
        } },
      },
    });
    if (!row) throw new NotFoundException('Konteks klinis tidak ditemukan atau akses dibatasi.');
    const p = row.patient;
    const mask = (value: string | null | undefined) => value ? '••••' + (value.length > 4 ? value.slice(-4) : '') : null;
    // Never return raw identity numbers; no reveal permission is introduced here.
    const identity = p as typeof p & { identities?: { identityNumber: string }[]; ihsPatientId?: string | null };
    return {
      patient: { id: p.id, mrn: p.mrn, fullName: p.fullName, gender: p.gender, birthDate: p.birthDate,
        bloodType: p.bloodType, rhesus: p.rhesus, allergiesNote: p.allergiesNote,
        maskedNik: role === 'DOCTOR' && identity.identities?.length === 1 ? mask(identity.identities[0].identityNumber) : null,
        maskedIhs: role === 'DOCTOR' ? mask(identity.ihsPatientId) : null },
      registration: { id: row.id, number: row.registrationNumber, date: row.registrationDate,
        payerType: row.payerType, status: row.status, polyclinic: row.polyclinic,
        practitioner: row.encounter?.practitioner ?? row.practitioner },
      encounter: row.encounter ? { id: row.encounter.id, number: row.encounter.encounterNumber,
        status: row.encounter.status, signedAt: row.encounter.signedAt } : null,
      allergies: { records: p.e02ClnAllergyPatientId.slice(0, 50),
        truncated: p.e02ClnAllergyPatientId.length > 50, latestReview: p.e02ClnAllergyReviewPatientId[0] ?? null },
    };
  }

  async getPatientClinicalHistory(patientId: string, actorId: string) {
    const unit = this.unitAccess.unitScope({ sub: actorId, role: 'DOCTOR' });
    const relationship: Prisma.RegRegistrationWhereInput = {
      AND: [activeClinicalVisitScope(actorId, 'DOCTOR'), { polyclinic: unit }],
    };
    const patient = await this.prisma.patPatient.findFirst({
      where: { id: patientId, registrations: { some: relationship } },
      select: { id: true },
    });
    if (!patient) {
      throw new NotFoundException('Pasien tidak ditemukan');
    }

    return this.prisma.clnEncounter.findMany({
      where: {
        ...(this.unitAccess.enforced() && { status: { in: ['SIGNED', 'AMENDED'] } }),
        registration: {
          patientId,
          status: { not: 'CANCELLED' },
          polyclinic: unit,
          patient: { registrations: { some: relationship } },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: ENCOUNTER_INCLUDE,
    });
  }

  async upsertEncounter(dto: UpsertEncounterDto, actorId: string, roleCode: string, ip?: string, expectedVersion?: string, idempotencyKey?: string) {
    if (idempotencyKey !== undefined && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyKey)) throw new BadRequestException('Idempotency-Key harus UUID');
    const key = idempotencyKey?.toLowerCase();
    const canonical = (value: unknown): unknown => Array.isArray(value) ? value.map(canonical) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).filter(([,v])=>v!==undefined).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,canonical(v)])) : value;
    const requestHash = createHash('sha256').update(JSON.stringify(canonical(dto))).digest('hex');
    return this.prisma.$transaction(async (tx) => {
      if (key) await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'cln-save:'+key}))::text`;
      const snapshot = await tx.clnEncounter.findUnique({
        where: { registrationId: dto.registrationId }, select: { updatedAt: true },
      });
      await lockClinicVisit(tx, dto.registrationId);
      if (!['DOCTOR', 'NURSE'].includes(roleCode) || !await tx.coreUser.findFirst({
        where: { id: actorId, isActive: true, role: { code: roleCode } }, select: { id: true },
      })) throw new ForbiddenException('Otoritas klinis diperlukan');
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

      const registration = await tx.regRegistration.findUnique({
        where: { id: dto.registrationId },
        include: { queue: true, encounter: true },
      });

      if (!registration) {
        throw new NotFoundException('Data registrasi kunjungan tidak ditemukan');
      }
      await this.unitAccess.assertUnit(tx, { sub: actorId, role: roleCode }, registration.polyclinicId);
      if (key) {
        const receipt = await tx.clnSaveReceipt.findUnique({where:{key},include:{encounter:{select:{registrationId:true}}}});
        if (receipt) {
          if (receipt.actorId !== actorId || receipt.roleCode !== roleCode || receipt.encounter.registrationId !== dto.registrationId)
            throw new ConflictException('Idempotency-Key sudah digunakan untuk konteks berbeda');
          if(receipt.requestHash!==requestHash)throw new UnprocessableEntityException({code:'IDEMPOTENCY_PAYLOAD_MISMATCH',message:'Payload berbeda untuk Idempotency-Key yang sama'});
          const replay = await tx.clnEncounter.findFirst({where:{id:receipt.encounterId, registration:{AND:[this.encounterReadScope(actorId,roleCode),{status:{not:'CANCELLED'}}]}},include:ENCOUNTER_INCLUDE});
          if (!replay) throw new ForbiddenException('Akses konteks klinis tidak tersedia');
          // Return current authorized projection, not a stored PHI response.
          return this.presentEncounter(replay,roleCode);
        }
      }
      if (!['REGISTERED', 'IN_PROGRESS'].includes(registration.status)) {
        throw new ConflictException('Kunjungan sudah ditutup dan rekam medis tidak dapat diubah');
      }

      if (registration.queue?.stage) {
        await assertAdmitted(tx, registration, registration.queue);
        const stage = roleCode === 'NURSE' ? 'TRIAGE' : 'DOCTOR';
        if (registration.queue.stage !== stage || registration.queue.status !== 'IN_SERVICE') {
          throw new ConflictException('Mulai pelayanan pada tahap antrean yang sesuai sebelum menyimpan RME.');
        }
      }
      const currentPractitionerId = registration.encounter?.practitionerId ?? null;
      const assignedPractitionerId = currentPractitionerId ?? registration.practitionerId;
      if (this.unitAccess.enforced() && roleCode === 'DOCTOR' && !assignedPractitionerId) {
        throw new ForbiddenException('Kunjungan belum ditugaskan kepada dokter.');
      }
      const writesDoctorFields = roleCode === 'DOCTOR' && includesDoctorOwnedFields;
      if (roleCode === 'DOCTOR' && assignedPractitionerId && assignedPractitionerId !== actorId) {
        throw new ForbiddenException('Dokter hanya dapat mengubah catatan klinis pada encounter miliknya');
      }

      if (registration.encounter && registration.encounter.status !== 'IN_PROGRESS') {
        throw new ConflictException(
          `Rekam medis berstatus ${registration.encounter.status} (terkunci). Gunakan fitur Addendum untuk koreksi pasca-sign.`,
        );
      }

      if ((roleCode === 'NURSE' || !assignedPractitionerId) &&
          registration.registrationDate.getTime() !== clinicDate().getTime()) {
        throw new ForbiddenException('Asesmen tanpa penugasan hanya untuk kunjungan aktif hari ini');
      }
      if ((registration.encounter?.practitionerId && writesDoctorFields && !expectedVersion) ||
          (expectedVersion !== undefined && registration.encounter?.updatedAt.toISOString() !== expectedVersion) ||
          snapshot?.updatedAt.getTime() !== registration.encounter?.updatedAt.getTime()) {
        throw new ConflictException('Catatan berubah. Muat ulang sebelum menyimpan.');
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
            updatedAt: new Date(Math.max(Date.now(), registration.encounter!.updatedAt.getTime() + 1)),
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

      // Legacy arrays are non-destructive: match complete existing rows, otherwise append.
      // Explicit ID updates/removals need the separately reviewed lifecycle contract.
      if (dto.diagnoses !== undefined) {
        const existing = await tx.clnDiagnosis.findMany({where:{encounterId}});
        const matched = new Set<string>();
        for (const [idx,d] of dto.diagnoses.entries()) {
          const data = {icd10Code:d.icd10Code.trim().toUpperCase(),icd10Name:d.icd10Name.trim(),
            diagnosisType:d.diagnosisType ?? (idx===0?'PRIMARY':'SECONDARY'),clinicalNote:d.clinicalNote?.trim()??null};
          const same=existing.find(x=>!matched.has(x.id)&&x.icd10Code===data.icd10Code&&x.icd10Name===data.icd10Name&&x.diagnosisType===data.diagnosisType&&x.clinicalNote===data.clinicalNote);
          if(same){matched.add(same.id);continue;}
          if(existing.some(x=>x.icd10Code===data.icd10Code)|| (data.diagnosisType==='PRIMARY'&&existing.some(x=>x.diagnosisType==='PRIMARY')))
            throw new ConflictException('Perubahan diagnosis existing memerlukan koreksi eksplisit berdasarkan ID');
          const created=await tx.clnDiagnosis.create({data:{encounterId,...data,recordedById:actorId}});
          existing.push(created);matched.add(created.id);
        }
      }
      if (dto.procedures !== undefined) {
        const existing=await tx.clnProcedure.findMany({where:{encounterId}});
        const matched=new Set<string>();
        for(const p of dto.procedures){
          const data={icd9cmCode:p.icd9cmCode?.trim().toUpperCase()??null,procedureName:p.procedureName.trim(),
            quantity:p.quantity??1,unitPrice:new Prisma.Decimal(p.unitPrice??0),clinicalNote:p.clinicalNote?.trim()??null};
          const same=existing.find(x=>!matched.has(x.id)&&x.icd9cmCode===data.icd9cmCode&&x.procedureName===data.procedureName&&x.quantity===data.quantity&&x.unitPrice.equals(data.unitPrice)&&x.clinicalNote===data.clinicalNote);
          if(same){matched.add(same.id);continue;}
          if(existing.some(x=>x.icd9cmCode===data.icd9cmCode&&x.procedureName===data.procedureName))
            throw new ConflictException('Perubahan tindakan existing memerlukan koreksi eksplisit berdasarkan ID');
          const created=await tx.clnProcedure.create({data:{encounterId,...data,performedById:actorId}});
          existing.push(created);matched.add(created.id);
        }
      }

      if (registration.status === 'REGISTERED') {
        await tx.regRegistration.update({
          where: { id: registration.id },
          data: { status: 'IN_PROGRESS', updatedBy: actorId },
        });
      }
      const saved = await tx.clnEncounter.findUniqueOrThrow({
        where: { id: encounterId },
        include: ENCOUNTER_INCLUDE,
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
      }, tx);
      if (key) await tx.clnSaveReceipt.create({data:{key,encounterId:saved.id,actorId,roleCode,requestHash,resultVersion:saved.updatedAt}});
      return this.presentEncounter(saved, roleCode);
    });
  }

  async getPharmacyTickets(encounterId: string, actorId: string) {
    const encounter = await this.prisma.clnEncounter.findFirst({
      where: {
        id: encounterId, practitionerId: actorId, status: { in: ['SIGNED', 'AMENDED'] },
        registration: {
          status: { not: 'CANCELLED' }, polyclinic: this.unitAccess.unitScope({ sub: actorId, role: 'DOCTOR' }),
        },
      },
      select: { prescriptions: {
        where: { status: { in: ['ORDERED', 'VERIFIED'] } },
        select: { id: true, prescriptionNumber: true,
          serviceTicket: { select: { displayNumber: true, status: true, lane: true } } },
      } },
    });
    if (!encounter) throw new NotFoundException('Kunjungan dokter tidak ditemukan atau belum ditandatangani.');
    return encounter.prescriptions.filter(({ serviceTicket }) =>
      serviceTicket && !['DONE', 'CANCELLED'].includes(serviceTicket.status));
  }

  async signEncounter(encounterId: string, actorId: string, roleCode: string, ip?: string, expectedVersion?: string) {
    return this.prisma.$transaction(async (tx) => {
      const locator = await tx.clnEncounter.findUnique({ where: { id: encounterId }, select: { registrationId: true, updatedAt: true } });
      if (!locator) throw new NotFoundException('Encounter klinis tidak ditemukan');
      await lockClinicVisit(tx, locator.registrationId);
      if (roleCode !== 'DOCTOR' || !await tx.coreUser.findFirst({
        where: { id: actorId, isActive: true, role: { code: 'DOCTOR' } }, select: { id: true },
      })) {
        throw new ForbiddenException('Hanya dokter (DOCTOR) yang dapat menandatangani (Sign) RME');
      }

      const encounter = await tx.clnEncounter.findUnique({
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
      const { registration } = encounter;
      await this.unitAccess.assertUnit(tx, { sub: actorId, role: roleCode }, registration.polyclinicId);
      if (registration.queue?.stage) {
        await assertAdmitted(tx, registration, registration.queue);
        if (registration.queue.stage !== 'DOCTOR' || registration.queue.status !== 'IN_SERVICE') {
          throw new ConflictException('Mulai pelayanan dokter di antrean sebelum final sign.');
        }
      }
      if (!encounter.diagnoses.some((diagnosis) => diagnosis.diagnosisType === 'PRIMARY')) {
        throw new BadRequestException('Diagnosis ICD-10 bertipe PRIMARY wajib diisi sebelum Final Sign RME');
      }

      const now = new Date();

      if (encounter.registration.status !== 'IN_PROGRESS' || encounter.updatedAt.getTime() !== locator.updatedAt.getTime() ||
          expectedVersion !== encounter.updatedAt.toISOString()) {
        throw new ConflictException('Kunjungan atau catatan berubah. Muat ulang sebelum final sign.');
      }
      const signed = await tx.clnEncounter.update({
        where: { id: encounterId, status: 'IN_PROGRESS', practitionerId: actorId },
        data: {
          status: 'SIGNED',
          practitionerId: encounter.practitionerId ?? actorId,
          signedAt: now,
          signedBy: actorId,
          updatedBy: actorId,
        },
        include: ENCOUNTER_INCLUDE,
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
      }, tx);
      if (registration.queue?.stage) {
        const updatedQueue = await tx.regQueue.update({
          where: { id: registration.queue.id }, data: { status: 'DONE', serviceEndAt: now },
        });
        await this.auditService.record({
          actorId, moduleCode: 'REG', action: 'QUEUE_STATUS_UPDATE', entityType: 'RegQueue', entityId: updatedQueue.id,
          metadata: { stage: 'DOCTOR', newStatus: 'DONE', displayNumber: updatedQueue.displayNumber }, ipAddress: ip,
        }, tx);
        if (registration.payerType === 'SELF_PAY') {
          await issueServiceTicket(tx, 'CASHIER', registration.registrationDate, `CASHIER:${registration.id}`, { registrationId: registration.id });
        }
        const prescriptions = await tx.phaPrescription.findMany({
          where: { encounterId, status: { in: ['ORDERED', 'VERIFIED'] } }, select: { id: true },
        });
        for (const { id } of prescriptions) {
          await issueServiceTicket(tx, 'PHARMACY', registration.registrationDate, `PHARMACY:${id}`, {
            registrationId: registration.id, prescriptionId: id,
          });
        }
      }
      return signed;
    });
  }

  async createAddendum(encounterId: string, dto: CreateAddendumDto, actorId: string, ip?: string) {
    return this.prisma.$transaction(async (tx) => {
      const locator = await tx.clnEncounter.findUnique({ where: { id: encounterId }, select: { registrationId: true } });
      if (!locator) throw new NotFoundException('Encounter klinis tidak ditemukan');
      await lockClinicVisit(tx, locator.registrationId);
      const encounter = await tx.clnEncounter.findUnique({
        where: { id: encounterId },
        include: { registration: { select: { polyclinicId: true } } },
      });

      if (!encounter) {
        throw new NotFoundException('Encounter klinis tidak ditemukan');
      }
      if (encounter.practitionerId !== actorId || !await tx.coreUser.findFirst({
        where: { id: actorId, isActive: true, role: { code: 'DOCTOR' } }, select: { id: true },
      })) {
        throw new ForbiddenException('Hanya dokter penanggung jawab encounter yang dapat membuat addendum');
      }
      await this.unitAccess.assertUnit(tx, { sub: actorId, role: 'DOCTOR' }, encounter.registration.polyclinicId);
      if (!encounter.signedAt || !['SIGNED', 'AMENDED'].includes(encounter.status)) {
        throw new BadRequestException('Encounter masih IN_PROGRESS; edit langsung pada catatan SOAP sebelum di-Sign');
      }

      await tx.clnAddendum.create({
        data: {
          encounterId,
          reason: dto.reason.trim(),
          addendumNote: dto.addendumNote.trim(),
          createdBy: actorId,
        },
      });

      const updated = await tx.clnEncounter.update({
        where: { id: encounterId, practitionerId: actorId },
        data: {
          status: 'AMENDED',
          updatedBy: actorId,
        },
        include: ENCOUNTER_INCLUDE,
      });

      await this.auditService.record({
        actorId,
        moduleCode: 'CLN',
        action: 'ENCOUNTER_ADDENDUM',
        entityType: 'ClnEncounter',
        entityId: updated.id,
        metadata: {
          encounterNumber: updated.encounterNumber,
          reasonCode: 'CLINICAL_ADDENDUM',
        } as Prisma.InputJsonValue,
        ipAddress: ip,
      }, tx);
      return updated;
    });
  }
}
