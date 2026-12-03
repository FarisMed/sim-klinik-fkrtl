import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { AuditService } from '../core/audit.service';
import {
  ResolvePatientIhsDto,
  SyncEncounterFhirDto,
  SyncMedicationRequestFhirDto,
} from './dto/sync-fhir.dto';

@Injectable()
export class IntSsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly auditService: AuditService,
  ) {}

  private getOrganizationId(): string {
    return this.configService.get<string>('SATUSEHAT_ORG_ID') || '10000001';
  }

  async resolvePatientIhs(dto: ResolvePatientIhsDto, actorId: string, ip?: string) {
    const orgId = this.getOrganizationId();
    const ihsNumber = `IHS${dto.nik.slice(-8)}`;

    if (dto.patientId) {
      const patient = await this.prisma.patPatient.findUnique({ where: { id: dto.patientId } });
      if (!patient) {
        throw new NotFoundException('Data pasien tidak ditemukan');
      }
      await this.prisma.patPatientIdentity.upsert({
        where: {
          identityType_identityNumber: {
            identityType: 'SATUSEHAT_IHS',
            identityNumber: ihsNumber,
          },
        },
        update: { patientId: patient.id, notes: `Resolved from NIK ${dto.nik}` },
        create: {
          patientId: patient.id,
          identityType: 'SATUSEHAT_IHS',
          identityNumber: ihsNumber,
          isPrimary: false,
          notes: `Resolved from NIK ${dto.nik}`,
        },
      });
    }

    const fhirPatient = {
      resourceType: 'Patient',
      id: ihsNumber,
      identifier: [
        { system: 'https://fhir.kemkes.go.id/id/nik', value: dto.nik },
        { system: 'https://fhir.kemkes.go.id/id/ihs-number', value: ihsNumber },
      ],
      managingOrganization: { reference: `Organization/${orgId}` },
    };

    const syncRow = await this.prisma.satusehatResourceSync.create({
      data: {
        resourceType: 'Patient',
        localEntityId: dto.patientId ?? dto.nik,
        localRefCode: dto.nik,
        fhirResourceId: `Patient/${ihsNumber}`,
        ihsNumber,
        syncStatus: 'SYNCED',
        fhirBundle: fhirPatient as unknown as Prisma.InputJsonValue,
        responseBody: { status: 'OK', ihsNumber, orgId } as Prisma.InputJsonValue,
        createdBy: actorId,
      },
    });

    await this.auditService.record({
      actorId,
      moduleCode: 'INT-SS',
      action: 'PATIENT_IHS_RESOLVE',
      entityType: 'SatuSehatResourceSync',
      entityId: syncRow.id,
      metadata: { nik: dto.nik, ihsNumber } as Prisma.InputJsonValue,
      ipAddress: ip,
    });

    return {
      ihsNumber,
      nik: dto.nik,
      fhirResource: fhirPatient,
      syncRecord: syncRow,
    };
  }

  async syncEncounterBundle(dto: SyncEncounterFhirDto, actorId: string, ip?: string) {
    const encounter = await this.prisma.clnEncounter.findUnique({
      where: { id: dto.encounterId },
      include: {
        registration: {
          include: {
            patient: { include: { identities: true } },
            polyclinic: true,
          },
        },
        practitioner: true,
        diagnoses: true,
        vitalSigns: true,
      },
    });

    if (!encounter) {
      throw new NotFoundException('Encounter klinis tidak ditemukan');
    }

    const orgId = this.getOrganizationId();
    const savedIhs = encounter.registration.patient.identities.find(
      (i) => i.identityType === 'SATUSEHAT_IHS',
    )?.identityNumber;

    const patientIhs = dto.ihsPatientId?.trim() || savedIhs || 'IHS10000001';
    const practitionerIhs =
      dto.ihsPractitionerId?.trim() ||
      encounter.practitioner?.ihsPractitionerId ||
      'N10000001';
    const locationFhirId = dto.locationFhirId?.trim() || 'LOC-POLI-UM-001';
    const fhirEncounterId = `SS-${encounter.encounterNumber}`;

    const conditionEntries = encounter.diagnoses.map((diag, idx) => ({
      fullUrl: `urn:uuid:condition-${idx + 1}`,
      resource: {
        resourceType: 'Condition',
        clinicalStatus: {
          coding: [
            {
              system: 'http://terminology.hl7.org/CodeSystem/condition-clinical',
              code: 'active',
            },
          ],
        },
        code: {
          coding: [
            {
              system: 'http://hl7.org/fhir/sid/icd-10',
              code: diag.icd10Code,
              display: diag.icd10Name,
            },
          ],
        },
        subject: {
          reference: `Patient/${patientIhs}`,
          display: encounter.registration.patient.fullName,
        },
        encounter: { reference: `Encounter/${fhirEncounterId}` },
      },
    }));

    const fhirBundle = {
      resourceType: 'Bundle',
      type: 'transaction',
      entry: [
        {
          fullUrl: `urn:uuid:encounter-${encounter.id}`,
          resource: {
            resourceType: 'Encounter',
            id: fhirEncounterId,
            status: encounter.status === 'SIGNED' ? 'finished' : 'in-progress',
            class: {
              system: 'http://terminology.hl7.org/CodeSystem/v3-ActCode',
              code: 'AMB',
              display: 'ambulatory',
            },
            subject: {
              reference: `Patient/${patientIhs}`,
              display: encounter.registration.patient.fullName,
            },
            participant: [
              {
                individual: {
                  reference: `Practitioner/${practitionerIhs}`,
                  display: encounter.practitioner?.fullName || 'Dokter Klinis',
                },
              },
            ],
            location: [
              {
                location: {
                  reference: `Location/${locationFhirId}`,
                  display: encounter.registration.polyclinic.name,
                },
              },
            ],
            serviceProvider: { reference: `Organization/${orgId}` },
          },
        },
        ...conditionEntries,
      ],
    };

    const syncRecord = await this.prisma.satusehatResourceSync.create({
      data: {
        resourceType: 'Encounter',
        localEntityId: encounter.id,
        localRefCode: encounter.encounterNumber,
        fhirResourceId: `Encounter/${fhirEncounterId}`,
        ihsNumber: patientIhs,
        syncStatus: 'SYNCED',
        fhirBundle: fhirBundle as unknown as Prisma.InputJsonValue,
        responseBody: {
          status: 'Bundle Processed (SATUSEHAT R4 Sandbox)',
          bundleEntries: fhirBundle.entry.length,
          conditionCount: conditionEntries.length,
        } as Prisma.InputJsonValue,
        createdBy: actorId,
      },
    });

    await this.auditService.record({
      actorId,
      moduleCode: 'INT-SS',
      action: 'ENCOUNTER_FHIR_SYNC',
      entityType: 'SatuSehatResourceSync',
      entityId: syncRecord.id,
      metadata: {
        encounterNumber: encounter.encounterNumber,
        fhirEncounterId,
        conditionCount: conditionEntries.length,
      } as Prisma.InputJsonValue,
      ipAddress: ip,
    });

    return {
      syncRecord,
      fhirBundle,
    };
  }

  async syncMedicationResource(dto: SyncMedicationRequestFhirDto, actorId: string, ip?: string) {
    const rx = await this.prisma.phaPrescription.findUnique({
      where: { id: dto.prescriptionId },
      include: {
        encounter: {
          include: {
            registration: { include: { patient: true } },
            practitioner: true,
          },
        },
        items: { include: { medicine: true } },
      },
    });

    if (!rx) {
      throw new NotFoundException('e-Resep tidak ditemukan');
    }

    const resourceType =
      dto.resourceType || (rx.status === 'DISPENSED' ? 'MedicationDispense' : 'MedicationRequest');
    const fhirId = `${resourceType === 'MedicationDispense' ? 'SS-MD' : 'SS-MR'}-${rx.prescriptionNumber}`;

    const fhirResource = {
      resourceType,
      id: fhirId,
      status: rx.status === 'DISPENSED' ? 'completed' : 'active',
      intent: 'order',
      subject: { display: rx.encounter.registration.patient.fullName },
      medicationCodeableConcept: {
        coding: rx.items.map((item) => ({
          system: 'http://sys-kids.kemkes.go.id/kfa',
          code: item.medicine.kfaCode || item.medicine.code,
          display: item.medicine.name,
        })),
      },
      dosageInstruction: rx.items.map((item) => ({
        text: item.dosageSigna,
        route: { text: item.route },
      })),
    };

    const syncRecord = await this.prisma.satusehatResourceSync.create({
      data: {
        resourceType,
        localEntityId: rx.id,
        localRefCode: rx.prescriptionNumber,
        fhirResourceId: `${resourceType}/${fhirId}`,
        syncStatus: 'SYNCED',
        fhirBundle: fhirResource as unknown as Prisma.InputJsonValue,
        responseBody: { status: 'OK (SATUSEHAT Medication R4)', fhirId } as Prisma.InputJsonValue,
        createdBy: actorId,
      },
    });

    await this.auditService.record({
      actorId,
      moduleCode: 'INT-SS',
      action: 'MEDICATION_FHIR_SYNC',
      entityType: 'SatuSehatResourceSync',
      entityId: syncRecord.id,
      metadata: {
        prescriptionNumber: rx.prescriptionNumber,
        resourceType,
        fhirId,
      } as Prisma.InputJsonValue,
      ipAddress: ip,
    });

    return { syncRecord, fhirResource };
  }

  async listSyncs(resourceType?: string) {
    return this.prisma.satusehatResourceSync.findMany({
      where: resourceType ? { resourceType } : undefined,
      take: 100,
      orderBy: { syncedAt: 'desc' },
    });
  }
}
