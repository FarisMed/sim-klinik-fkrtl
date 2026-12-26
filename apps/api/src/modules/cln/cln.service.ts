import { changeImage, checksum, imageBytes, imageLimit, ImageUpload, validateImage } from './ultrasound-images';
import { createHash } from 'node:crypto';
import { UnitAccessService } from '../core/unit-access.service';
import { assertAdmitted, issueServiceTicket } from '../reg/queue-flow';
import { assertDoctorQueueContext, lockDoctorWorkspace } from '../reg/doctor-workspace-guard';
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
import { PEDIATRIC_SPECIALTY_CODES, pediatricVisitScope, pediatricHistoryScope, isSyntheticPediatricUat } from './pediatric-context';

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
    const mask = (value: string | null | undefined) => value ? 'â€¢â€¢â€¢â€¢' + (value.length > 4 ? value.slice(-4) : '') : null;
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

  private async hasSpecialtyAssignment(tx: Prisma.TransactionClient, actorId: string, unitId: string, codes: string[]) {
    const today = clinicDate();
    const assignment = await tx.coreDoctorUnit.findFirst({
      where: {
        unitId, isActive: true, startDate: { lte: today },
        OR: [{ endDate: null }, { endDate: { gte: today } }],
        unit: { isActive: true },
        doctor: {
          isActive: true, practiceStatus: 'ACTIVE',
          doctorType: { in: ['SPECIALIST', 'SUBSPECIALIST'] },
          staffProfile: { userId: actorId, isActive: true },
          specialty: { isActive: true, code: { in: codes, mode: 'insensitive' } },
        },
      },
      select: { id: true },
    });
    return Boolean(assignment);
  }

  private hasObstetricAssignment(tx: Prisma.TransactionClient, actorId: string, unitId: string) {
    return this.hasSpecialtyAssignment(tx, actorId, unitId, ['OBGYN', 'OB-GYN', 'SPOG', 'SP-OG', 'OBSTETRICS_GYNECOLOGY']);
  }

  private async getPediatricProjection(tx: Prisma.TransactionClient, patientId: string, unitId: string, actorId: string, encounterId: string) {
    const select = {
      id: true, status: true, isDummy: true,
      registration: { select: { registrationDate: true, isDummy: true } },
      vitalSigns: {
        orderBy: [{ recordedAt: 'desc' }, { id: 'asc' }], take: 1,
        select: { id: true, measuredAt: true, recordedAt: true, weightKg: true, heightCm: true,
          headCircumferenceCm: true, midUpperArmCircumferenceCm: true,
          heightMeasurementMethod: true, weightMeasurementMethod: true },
      },
      e02ClnPediatricAssessmentEncounterId: { select: { assessmentType: true, historySource: true,
        neonatalFeeding: true, neonatalJaundice: true, elimination: true, sleepHistory: true,
        activity: true, schoolHistory: true, neonatalScreening: true, notes: true } },
    } satisfies Prisma.ClnEncounterSelect;
    // Include the active/selected encounter independently of the history limit.
    const current = await tx.clnEncounter.findFirst({
      where: { ...pediatricVisitScope(patientId, unitId, actorId), id: encounterId }, select,
    });
    if (!current) return null;
    const history = await tx.clnEncounter.findMany({
      where: pediatricHistoryScope(patientId, unitId, actorId, encounterId),
      orderBy: [{ registration: { registrationDate: 'desc' } }, { id: 'asc' }], take: 51, select,
    });
    return { currentEncounterId: encounterId, visits: [current, ...history.slice(0, 50)], truncated: history.length > 50 };
  }

  // EMR-05B: specialty and episode are independently resolved.
  // or a specialty assignment. Never infer ANC from sex or unit name.
  async getSpecialtyContext(patientId: string, registrationId: string, actorId: string, role: string) {
    return this.prisma.$transaction(async tx => {
      const result = await this.specialtyContext(tx, patientId, registrationId, actorId, role);
      if (result.pregnancy?.reports.length) {
        await this.auditService.record({ actorId, moduleCode: 'CLN', action: 'USG_HISTORY_READ',
          entityType: 'ClnPregnancyEpisode', entityId: result.pregnancy.id,
          metadata: { registrationId, reportCount: result.pregnancy.reports.length } }, tx);
      }
      return result;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  }

  private async specialtyContext(tx: Prisma.TransactionClient, patientId: string, registrationId: string, actorId: string,
    role: string, requestedReportId?: string) {
      if (role !== 'DOCTOR') throw new ForbiddenException('Otoritas dokter diperlukan');
      const unit = this.unitAccess.unitScope({ sub: actorId, role });
      const actor = await tx.coreUser.findFirst({
        where: { id: actorId, isActive: true, role: { code: role } }, select: { id: true, isDummy: true, username: true },
      });
      if (!actor) throw new ForbiddenException('Otoritas dokter diperlukan');
      const registration = await tx.regRegistration.findFirst({
        where: { id: registrationId, patientId, status: { not: 'CANCELLED' }, AND: [clinicalVisitScope(actorId, role),
          { polyclinic: { AND: [unit, { isActive: true }] } }] },
        select: { patient: { select: { birthDate: true, gender: true, isDummy: true } }, polyclinicId: true, polyclinic: { select: { code: true } }, encounter: { select: { id: true, practitionerId: true,
          pregnancyEpisodeId: true, updatedAt: true } } },
      });
      if (!registration) throw new NotFoundException('Konteks klinis tidak ditemukan atau akses dibatasi.');
      const encounter = registration.encounter;
      const context = { patientId, registrationId, encounterId: encounter?.id ?? null,
        encounterVersion: encounter?.updatedAt ?? null };
      // Preserve existing obstetric priority. Pediatric access requires an explicit active
      // specialist assignment and ownership of the selected encounter.
      const specialty = await this.hasObstetricAssignment(tx, actorId, registration.polyclinicId) ? 'OBGYN'
        : encounter?.practitionerId === actorId && await this.hasSpecialtyAssignment(tx, actorId, registration.polyclinicId, PEDIATRIC_SPECIALTY_CODES)
          ? 'PEDIATRIC' : 'GENERAL';
      if (specialty === 'PEDIATRIC' && encounter?.practitionerId === actorId) {
        const pediatric = await this.getPediatricProjection(tx, patientId, registration.polyclinicId, actorId, encounter.id);
        if (!pediatric) throw new NotFoundException('Konteks klinis tidak ditemukan atau akses dibatasi.');
        return { context, specialty, episodes: [], mode: 'PEDIATRIC_LINKED' as const, pregnancy: null, pediatric: { ...pediatric, demographics: registration.patient,
          uatSynthetic: isSyntheticPediatricUat(actor, registration.patient, registration.polyclinic.code, pediatric.visits) } };
      }
      const episodes = specialty === 'OBGYN' && encounter?.practitionerId === actorId
        ? await tx.clnPregnancyEpisode.findMany({
          where: { patientId, status: 'ACTIVE', e02ClnEncounterPregnancyEpisodeId: { some: {
            practitionerId: actorId, registration: { polyclinicId: registration.polyclinicId, status: { not: 'CANCELLED' } },
          } } }, select: { id: true, estimatedStartDate: true, createdAt: true }, orderBy: { createdAt: 'desc' }, take: 50,
        }) : [];
      const shared = { context, specialty, episodes, mode: 'SHARED_SOAP' as const, pregnancy: null };
      if (specialty !== 'OBGYN' || !encounter?.pregnancyEpisodeId || encounter.practitionerId !== actorId) return shared;

      // Conservative first slice: only explicitly linked episode, same doctor/unit,
      // current encounter or finalized historical encounters. No cross-unit history.
      const visitScope: Prisma.ClnEncounterWhereInput = {
        pregnancyEpisodeId: encounter.pregnancyEpisodeId, practitionerId: actorId,
        registration: { patientId, polyclinicId: registration.polyclinicId, status: { not: 'CANCELLED' } },
        OR: [{ id: encounter.id }, { status: { in: ['SIGNED', 'AMENDED'] }, signedAt: { not: null } }],
      };
      const episode = await tx.clnPregnancyEpisode.findFirst({
        where: { id: encounter.pregnancyEpisodeId, patientId },
        select: { id: true, status: true, verificationStatus: true, estimatedStartDate: true, endDate: true,
          e02ClnPregnancyDatingPregnancyEpisodeId: {
            where: { isCurrent: true, status: 'APPROVED', verifiedAt: { not: null },
              verifiedById: { not: null }, sourceEncounter: visitScope },
            take: 2, select: { id: true, method: true, referenceDate: true, gestationalAgeDays: true,
              estimatedDueDate: true, hpht: true },
          },
          e02ClnFetusPregnancyEpisodeId: {
            orderBy: { fetusNumber: 'asc' }, take: 31,
            select: { id: true, fetusNumber: true, label: true, status: true },
          },
        },
      });
      if (!episode) return shared;
      const visits = await tx.clnEncounter.findMany({
        where: visitScope, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], take: 51,
        select: { id: true, status: true, registration: { select: { registrationDate: true } },
          vitalSigns: { orderBy: [{ recordedAt: 'desc' }, { id: 'asc' }], take: 1, select: { id: true, recordedAt: true, measuredAt: true,
            systolicBp: true, diastolicBp: true, heartRate: true, respiratory: true, temperatureC: true, spo2: true, weightKg: true } },
          e02ClnFetalAssessmentEncounterId: { where: { fetus: { pregnancyEpisodeId: episode.id } },
            orderBy: [{ assessedAt: 'desc' }, { id: 'asc' }],
            select: { id: true, fetusId: true, assessedAt: true, heartRateBpm: true, presentation: true, movement: true, notes: true } },
          obstetricAssessment: { select: { gravida: true, para: true, abortus: true, hpht: true,
            gestationalAgeWeeks: true, gestationalAgeDays: true, fundalHeightCm: true,
            fetalHeartRateBpm: true, fetalMovement: true, maternalSymptoms: true,
            leopoldFindings: true, edema: true, obstetricExam: true, dangerSigns: true, counseling: true } } },
      });
      const reports = await tx.clnUltrasoundReport.findMany({
        where: { diagnosticReport: { id: requestedReportId, reportType: 'OBSTETRIC_ULTRASOUND', encounter: visitScope,
          OR: [{ encounterId: encounter.id, status: { in: ['DRAFT', 'PRELIMINARY', 'FINAL', 'CORRECTED'] } },
            { status: { in: ['FINAL', 'CORRECTED'] }, verifiedAt: { not: null } }] } },
        orderBy: [{ examAt: 'desc' }, { id: 'asc' }], take: 51,
        select: { id: true, examType: true, examAt: true, indication: true, approach: true,
          uterusFindings: true, adnexaFindings: true, cervixLengthMm: true, fetalCount: true,
          chorionicity: true, amnionicity: true,
          diagnosticReport: { select: {
            verifiedBy: { select: { fullName: true, sipNumber: true } },
            encounter: { select: { encounterNumber: true, practitioner: { select: { fullName: true, sipNumber: true } },
              registration: { select: { patient: { select: { fullName: true, mrn: true, birthDate: true } } } } } },
            id: true, encounterId: true, title: true, status: true, conclusion: true, supersedesId: true, verifiedAt: true,
            // Check approved successors in the same authorized scope, independently
            // of the limited history page. A pending correction does not replace a final report.
            e02ClnDiagnosticReportSupersedesId: { where: { encounter: visitScope,
              reportType: 'OBSTETRIC_ULTRASOUND', status: 'CORRECTED', verifiedAt: { not: null } },
              take: 1, select: { id: true } },
          } },
          e02ClnFetalBiometryUltrasoundReportId: {
            where: { fetus: { pregnancyEpisodeId: episode.id } },
            orderBy: [{ measuredAt: 'desc' }, { id: 'asc' }], take: 31,
            select: { id: true, fetusId: true, measuredAt: true, gestationalAgeDays: true,
              bpdMm: true, hcMm: true, acMm: true, flMm: true, crlMm: true,
              efwGrams: true, efwFormula: true, efwFormulaVersion: true, presentation: true,
              placentaLocation: true, amnioticFluidMethod: true, amnioticFluidCm: true, heartRateBpm: true },
          },
        },
      });
      const images = await tx.clnUltrasoundImage.findMany({
        where: { removed: false, document: { patientId, documentType: 'USG_IMAGE', status: { in: ['DRAFT', 'FINAL'] },
          reportId: { in: reports.map(r => r.diagnosticReport.id) }, encounter: visitScope } },
        select: { documentId: true, fetusId: true, examType: true, sortOrder: true, includeInPrint: true,
          document: { select: { reportId: true, encounterId: true, title: true } } },
        orderBy: [{ sortOrder: 'asc' }, { documentId: 'asc' }],
      });
      return { context, specialty, episodes, mode: 'PREGNANCY_LINKED' as const, pregnancy: {
        imageLimit, imageBytes, id: episode.id, status: episode.status, verificationStatus: episode.verificationStatus,
        estimatedStartDate: episode.estimatedStartDate, endDate: episode.endDate,
        dating: episode.e02ClnPregnancyDatingPregnancyEpisodeId.length === 1
          ? episode.e02ClnPregnancyDatingPregnancyEpisodeId[0] : null,
        fetuses: episode.e02ClnFetusPregnancyEpisodeId.slice(0, 30),
        visits: visits.slice(0, 50),
        reports: reports.slice(0, 50).map(({ e02ClnFetalBiometryUltrasoundReportId: measurements, diagnosticReport, ...report }) => {
          const { e02ClnDiagnosticReportSupersedesId: successors, ...diagnostic } = diagnosticReport;
          const attached = images.filter(i => i.document.reportId === diagnostic.id && i.document.encounterId === diagnostic.encounterId &&
            (!i.fetusId || measurements.some(m => m.fetusId === i.fetusId)));
          return { ...report, images: attached.map(({ documentId, document, ...image }) =>
            ({ ...image, id: documentId, caption: document.title })), diagnosticReport: { ...diagnostic, superseded: successors.length > 0 },
            measurements: measurements.slice(0, 30), measurementsTruncated: measurements.length > 30 };
        }),
        truncated: episode.e02ClnFetusPregnancyEpisodeId.length > 30 || visits.length > 50 || reports.length > 50,
      } };
  }

  async ultrasoundAccess(patientId: string, registrationId: string, actorId: string, role: string,
    reportId: string, documentId?: string, official = false, ip?: string) {
    return this.prisma.$transaction(async tx => {
      const { pregnancy } = await this.specialtyContext(tx, patientId, registrationId, actorId, role, reportId);
      const report = pregnancy?.reports.find(item => item.diagnosticReport.id === reportId);
      if (!pregnancy || !report) throw new NotFoundException('Laporan tidak tersedia.');
      const diagnostic = report.diagnosticReport;
      const authorized = ['FINAL', 'CORRECTED'].includes(diagnostic.status) && diagnostic.verifiedAt &&
        diagnostic.verifiedBy && !diagnostic.superseded && !report.measurementsTruncated;
      if (official && !authorized) throw new ForbiddenException('Cetak memerlukan laporan final aktif.');
      const object = documentId ? report.images.find(image => image.id === documentId) : undefined;
      if (documentId && !object) throw new NotFoundException('Citra tidak tersedia.');
      await this.auditService.record({ actorId, moduleCode: 'CLN',
        action: documentId ? 'USG_IMAGE_READ' : official ? 'USG_PRINT_REQUEST' : 'USG_PREVIEW',
        entityType: 'ClnDiagnosticReport', entityId: reportId, metadata: { documentId: documentId ?? null }, ipAddress: ip }, tx);
      if (object) {
        const doc = await tx.clnClinicalDocument.findUniqueOrThrow({ where: { id: object.id } });
        if (!doc.objectKey || !/^[a-f0-9-]{36}$/.test(doc.objectKey) || !['image/jpeg','image/png'].includes(doc.mimeType ?? ''))
          throw new NotFoundException('Citra tidak tersedia.');
        const bytes = await tx.clnPrivateObject.findUnique({ where: { key: doc.objectKey } });
        if (!bytes || checksum(bytes.content) !== doc.contentSha256) throw new ConflictException('Integritas citra tidak sesuai.');
        return { content: bytes.content, mimeType: doc.mimeType! };
      }
      const profile = await tx.coreMasterRecord.findUnique({ where: { catalog_code: { catalog: 'profile', code: 'PROFILE' } } });
      if (official && (!profile?.isActive || !profile.name.trim())) throw new ConflictException('Profil klinik aktif diperlukan.');
      const details = profile?.details as Prisma.JsonObject | null;
      return { report, dating: pregnancy.dating, clinic: profile?.isActive ? {
        name: profile.name, address: typeof details?.address === 'string' ? details.address : null } : null, official };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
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

  async upsertEncounter(dto: UpsertEncounterDto, actorId: string, roleCode: string, ip?: string, expectedVersion?: string, idempotencyKey?: string, file?: ImageUpload) {
    if (dto.ultrasoundImage) {
      if (roleCode !== 'DOCTOR' || !expectedVersion || !idempotencyKey ||
          Object.entries(dto).some(([name, value]) => value !== undefined && !['registrationId', 'ultrasoundImage'].includes(name)))
        throw new BadRequestException('Simpan perubahan citra secara terpisah dengan versi kunjungan.');
      if ((dto.ultrasoundImage.action === 'ADD') !== !!file) throw new BadRequestException('Berkas dan tindakan tidak sesuai.');
      if (file) await validateImage(file);
    }
    if (idempotencyKey !== undefined && !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(idempotencyKey)) throw new BadRequestException('Idempotency-Key harus UUID');
    const key = idempotencyKey?.toLowerCase();
    const canonical = (value: unknown): unknown => Array.isArray(value) ? value.map(canonical) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).filter(([,v])=>v!==undefined).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,canonical(v)])) : value;
    const requestHash = createHash('sha256').update(JSON.stringify(canonical(file ? { ...dto, sha256: checksum(file.buffer), mime: file.mimetype } : dto))).digest('hex');
    return this.prisma.$transaction(async (tx) => {
      await lockDoctorWorkspace(tx);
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
        dto.obstetricAssessment != null || dto.pregnancyLink != null || dto.pregnancyDating != null || dto.fetalAssessment != null || dto.fetusCount !== undefined || dto.ultrasoundImage != null || dto.ultrasoundDraft != null || dto.finalizeUltrasoundId !== undefined;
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
      if (roleCode === 'DOCTOR') await assertDoctorQueueContext(tx, this.unitAccess, actorId, registration.queue, registration);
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

      if (dto.ultrasoundImage || dto.ultrasoundDraft || dto.finalizeUltrasoundId || dto.pregnancyLink || dto.pregnancyDating || dto.fetalAssessment || dto.fetusCount !== undefined || (registration.encounter?.pregnancyEpisodeId && dto.obstetricAssessment)) {
        if (!await this.hasObstetricAssignment(tx, actorId, registration.polyclinicId) || registration.encounter?.practitionerId !== actorId || registration.registrationDate > clinicDate()) throw new ForbiddenException('Penugasan dokter obstetri aktif diperlukan');
        await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${'pregnancy:'+registration.patientId}))::text`;
        let episodeId = registration.encounter?.pregnancyEpisodeId;
        if (dto.pregnancyLink) {
          if (episodeId) throw new ConflictException('Encounter sudah terhubung dengan episode');
          const link = dto.pregnancyLink;
          const episode = link.action === 'CREATE'
            ? await tx.clnPregnancyEpisode.create({ data: { patientId: registration.patientId,
                status: 'ACTIVE', verificationStatus: 'VERIFIED', createdById: actorId } })
            : await tx.clnPregnancyEpisode.findFirst({ where: { id: link.episodeId ?? '', patientId: registration.patientId,
                status: 'ACTIVE', e02ClnEncounterPregnancyEpisodeId: { some: { practitionerId: actorId,
                  registration: { polyclinicId: registration.polyclinicId, status: { not: 'CANCELLED' } } } } } });
          if (!episode) throw new NotFoundException('Episode tidak tersedia');
          episodeId = episode.id;
          await tx.clnEncounter.update({ where: { id: encounterId }, data: { pregnancyEpisodeId: episodeId, updatedAt: new Date(Math.max(Date.now(), (registration.encounter?.updatedAt.getTime() ?? 0) + 1)) } });
        }
        if (dto.pregnancyDating) {
          if (!episodeId) throw new ConflictException('Hubungkan episode terlebih dahulu');
          const dating = dto.pregnancyDating;
          const current = await tx.clnPregnancyDating.findMany({ where: { pregnancyEpisodeId: episodeId, isCurrent: true } });
          if (current.length > 1 || current[0]?.id !== dating.supersedesId)
            throw new ConflictException('Penetapan usia kehamilan berubah');
          const referenceDate = new Date(dating.referenceDate);
          const estimatedDueDate = new Date(referenceDate.getTime() + (280 - dating.gestationalAgeDays) * 86400000);
          if (current[0]) await tx.clnPregnancyDating.update({ where: { id: current[0].id },
            data: { isCurrent: false, updatedById: actorId } });
          await tx.clnPregnancyDating.create({ data: { pregnancyEpisodeId: episodeId, sourceEncounterId: encounterId,
            method: dating.method, referenceDate, gestationalAgeDays: dating.gestationalAgeDays, estimatedDueDate,
            hpht: dating.method === 'HPHT' ? new Date(referenceDate.getTime() - dating.gestationalAgeDays * 86400000) : undefined,
            notes: dating.notes, supersedesId: dating.supersedesId, status: 'APPROVED', isCurrent: true,
            verifiedById: actorId, verifiedAt: new Date(), createdById: actorId } });
        }
        if (dto.fetusCount !== undefined || dto.fetalAssessment) {
          if (!episodeId) throw new ConflictException('Hubungkan episode terlebih dahulu');
          const fetuses = await tx.clnFetus.findMany({ where: { pregnancyEpisodeId: episodeId }, orderBy: { fetusNumber: 'asc' } });
          if (dto.fetusCount !== undefined) {
            if (dto.fetusCount < fetuses.length) throw new ConflictException('Identitas janin yang tercatat harus dipertahankan');
            for (let number = (fetuses.at(-1)?.fetusNumber ?? 0) + 1; number <= dto.fetusCount; number++) {
              await tx.clnFetus.create({ data: { pregnancyEpisodeId: episodeId, fetusNumber: number,
                status: 'ACTIVE', createdById: actorId } });
            }
          }
          if (dto.fetalAssessment) {
            const { fetusId, ...assessment } = dto.fetalAssessment;
            if (!fetuses.some(fetus => fetus.id === fetusId)) throw new NotFoundException('Janin tidak tersedia');
            const existing = await tx.clnFetalAssessment.findFirst({ where: { encounterId, fetusId }, orderBy: { assessedAt: 'desc' } });
            if (existing) await tx.clnFetalAssessment.update({ where: { id: existing.id }, data: { ...assessment, updatedById: actorId } });
            else await tx.clnFetalAssessment.create({ data: { encounterId, fetusId, ...assessment, assessedAt: new Date(), createdById: actorId } });
          }
        }
        if (dto.ultrasoundImage) {
          if (!episodeId || dto.ultrasoundImage.patientId !== registration.patientId) throw new ConflictException('Episode tidak tersedia');
          await changeImage(tx, this.auditService, actorId, registration.patientId, encounterId, episodeId, dto.ultrasoundImage, file, ip);
        }
        if (dto.ultrasoundDraft || dto.finalizeUltrasoundId) {
          if (!episodeId) throw new ConflictException('Hubungkan episode terlebih dahulu');
          if (dto.ultrasoundDraft && dto.finalizeUltrasoundId) throw new BadRequestException('Simpan draft sebelum finalisasi');
          if (dto.ultrasoundDraft) {
            const { reportId, supersedesId, correctionReason, measurements, conclusion, ...exam } = dto.ultrasoundDraft;
            const fetusIds = measurements.map(m => m.fetusId);
            if (new Set(fetusIds).size !== fetusIds.length || await tx.clnFetus.count({
              where: { id: { in: fetusIds }, pregnancyEpisodeId: episodeId, status: 'ACTIVE' },
            }) !== fetusIds.length) throw new BadRequestException('Identitas janin pada biometrik tidak valid');
            if (reportId && supersedesId) throw new BadRequestException('Pilih draft atau koreksi');
            let report;
            if (reportId) {
              report = await tx.clnDiagnosticReport.findFirst({ where: { id: reportId, encounterId, reportType: 'OBSTETRIC_ULTRASOUND', status: 'DRAFT', verifiedAt: null } });
              if (!report) throw new ConflictException('Draft USG tidak tersedia');
              await tx.clnDiagnosticReport.update({ where: { id: report.id }, data: { conclusion, updatedById: actorId } });
            } else {
              if (supersedesId) {
                const previous = await tx.clnDiagnosticReport.findFirst({ where: { id: supersedesId, encounterId,
                  reportType: 'OBSTETRIC_ULTRASOUND', status: { in: ['FINAL', 'CORRECTED'] }, verifiedAt: { not: null } } });
                if (!previous || !correctionReason?.trim() || await tx.clnDiagnosticReport.count({ where: { supersedesId } }))
                  throw new ConflictException('Laporan atau alasan koreksi tidak valid');
              }
              report = await tx.clnDiagnosticReport.create({ data: { encounterId, reportType: 'OBSTETRIC_ULTRASOUND',
                title: 'USG Obstetri', status: 'DRAFT', conclusion, supersedesId, source: correctionReason, createdById: actorId } });
            }
            const ultrasound = await tx.clnUltrasoundReport.upsert({
              where: { diagnosticReportId: report.id },
              create: { diagnosticReportId: report.id, ...exam, examAt: new Date(), fetalCount: await tx.clnFetus.count({ where: { pregnancyEpisodeId: episodeId, status: 'ACTIVE' } }), createdById: actorId },
              update: { ...exam, updatedById: actorId },
            });
            const existing = await tx.clnFetalBiometry.findMany({ where: { ultrasoundReportId: ultrasound.id } });
            if (existing.some(m => !fetusIds.includes(m.fetusId))) throw new ConflictException('Biometrik tercatat harus dipertahankan');
            for (const measurement of measurements) {
              const saved = existing.find(m => m.fetusId === measurement.fetusId);
              if (saved) await tx.clnFetalBiometry.update({ where: { id: saved.id }, data: { ...measurement, updatedById: actorId } });
              else await tx.clnFetalBiometry.create({ data: { ...measurement, ultrasoundReportId: ultrasound.id, measuredAt: new Date(), createdById: actorId } });
            }
            await this.auditService.record({ actorId, moduleCode: 'CLN', action: supersedesId ? 'ULTRASOUND_CORRECTION_DRAFT' : 'ULTRASOUND_DRAFT_SAVE',
              entityType: 'ClnDiagnosticReport', entityId: report.id, metadata: { supersedesId: supersedesId ?? null }, ipAddress: ip }, tx);
          } else {
            const report = await tx.clnDiagnosticReport.findFirst({ where: { id: dto.finalizeUltrasoundId, encounterId,
              reportType: 'OBSTETRIC_ULTRASOUND', status: 'DRAFT', verifiedAt: null }, include: { e02ClnUltrasoundReportDiagnosticReportId: true } });
            if (!report?.e02ClnUltrasoundReportDiagnosticReportId || !report.conclusion?.trim()) throw new ConflictException('Lengkapi kesimpulan draft sebelum finalisasi');
            await tx.clnClinicalDocument.updateMany({ where: { reportId: report.id, documentType: 'USG_IMAGE', status: 'DRAFT',
              ultrasoundImage: { removed: false } }, data: { status: 'FINAL', issuedAt: new Date(), updatedById: actorId } });
            await tx.clnDiagnosticReport.update({ where: { id: report.id }, data: { status: report.supersedesId ? 'CORRECTED' : 'FINAL',
              verifiedAt: new Date(), verifiedById: actorId, issuedAt: new Date(), updatedById: actorId } });
            await this.auditService.record({ actorId, moduleCode: 'CLN', action: 'ULTRASOUND_FINALIZE', entityType: 'ClnDiagnosticReport',
              entityId: report.id, metadata: { supersedesId: report.supersedesId }, ipAddress: ip }, tx);
          }
        }
        await this.auditService.record({ actorId, moduleCode: 'CLN', action: dto.pregnancyDating ? 'PREGNANCY_DATING_APPROVE' : dto.pregnancyLink ? 'PREGNANCY_LINK' : 'PREGNANCY_ASSESSMENT_UPDATE',
          entityType: 'ClnPregnancyEpisode', entityId: episodeId!, metadata: { encounterId }, ipAddress: ip }, tx);
      }

      if (dto.obstetricAssessment) {
        const { hpht, ultrasoundFindings, ...measurements } = dto.obstetricAssessment;
        const linkedEncounter = await tx.clnEncounter.findUniqueOrThrow({ where: { id: encounterId }, select: { pregnancyEpisodeId: true } });
        const dating = linkedEncounter.pregnancyEpisodeId ? await tx.clnPregnancyDating.findFirst({
          where: { pregnancyEpisodeId: linkedEncounter.pregnancyEpisodeId, isCurrent: true, status: 'APPROVED' },
          select: { id: true },
        }) : null;
        const assessment = {
          ...(dating ? { pregnancyDatingId: dating.id } : {}),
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
        if (vs.measuredAt !== undefined || vs.heightMeasurementMethod !== undefined) {
          if (roleCode !== 'DOCTOR' || !await this.hasSpecialtyAssignment(tx, actorId, registration.polyclinicId, PEDIATRIC_SPECIALTY_CODES))
            throw new ForbiddenException('Metadata pengukuran anak memerlukan penugasan dokter spesialis anak.');
          if (vs.heightMeasurementMethod !== undefined && vs.heightCm === undefined)
            throw new BadRequestException('Metode panjang/tinggi memerlukan nilai panjang/tinggi.');
          if (vs.measuredAt !== undefined && (vs.weightKg === undefined && vs.heightCm === undefined &&
              vs.headCircumferenceCm === undefined && vs.midUpperArmCircumferenceCm === undefined))
            throw new BadRequestException('Waktu ukur memerlukan pengukuran antropometri.');
          if (vs.measuredAt !== undefined && (!Number.isFinite(Date.parse(vs.measuredAt)) || Date.parse(vs.measuredAt) > Date.now()))
            throw new BadRequestException('Waktu ukur tidak valid atau berada di masa depan.');
        }
        const hasAnyVital =
          vs.systolicBp !== undefined ||
          vs.diastolicBp !== undefined ||
          vs.heartRate !== undefined ||
          vs.respiratory !== undefined ||
          vs.temperatureC !== undefined ||
          vs.spo2 !== undefined ||
          vs.weightKg !== undefined ||
          vs.heightCm !== undefined ||
          vs.headCircumferenceCm !== undefined ||
          vs.midUpperArmCircumferenceCm !== undefined ||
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
              headCircumferenceCm: vs.headCircumferenceCm !== undefined ? new Prisma.Decimal(vs.headCircumferenceCm) : null,
              midUpperArmCircumferenceCm: vs.midUpperArmCircumferenceCm !== undefined ? new Prisma.Decimal(vs.midUpperArmCircumferenceCm) : null,
              painScale: vs.painScale ?? null,
              notes: vs.notes?.trim() ?? null,
              measuredAt: vs.measuredAt ? new Date(vs.measuredAt) : null,
              heightMeasurementMethod: vs.heightMeasurementMethod ?? null,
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
      await lockDoctorWorkspace(tx);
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
      await assertDoctorQueueContext(tx, this.unitAccess, actorId, registration.queue, { ...registration, encounter });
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
      if (await tx.clnDiagnosticReport.count({ where: { encounterId, reportType: 'OBSTETRIC_ULTRASOUND', status: 'DRAFT' } })) {
        throw new ConflictException('Finalisasi seluruh draft USG sebelum menandatangani encounter.');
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
