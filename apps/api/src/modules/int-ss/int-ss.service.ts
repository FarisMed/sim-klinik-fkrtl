import { IntegrationSettings } from '../integration/integration-settings';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { ResolveIhsDto } from './dto/resolve-ihs.dto';
import { SyncEncounterDto } from './dto/sync-resource.dto';

@Injectable()
export class IntSsService {
  constructor(private readonly prisma: PrismaService, @Optional() private readonly settings?: IntegrationSettings) {}

  private lookupScope(patient: { isDummy: boolean }) {
    if (!this.settings || this.settings.satusehatEnvironment() === 'OFF') return undefined;
    const config = this.settings.satusehat();
    if (patient.isDummy !== (config.environment === 'STAGING')) {
      throw new ConflictException('Data pasien tidak sesuai dengan profil SATUSEHAT.');
    }
    return config.dispatchScope;
  }

  private async audit(tx: Prisma.TransactionClient, actorId: string, action: string, entityType: string, entityId: string, metadata: Prisma.InputJsonValue, ip?: string) {
    await tx.coreAuditLog.create({
      data: { actorId, moduleCode: 'INT-SS', action, entityType, entityId, metadata, ipAddress: ip },
    });
  }

  private async enqueue(
    tx: Prisma.TransactionClient,
    input: { eventType: string; aggregateType: string; aggregateId: string; payload: Prisma.InputJsonValue; dispatchScope?: string },
  ) {
    const lockKey = `INT-SS:${input.eventType}:${input.aggregateId}`;
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))::text AS lock_status`;
    const existing = await tx.intOutboxEvent.findFirst({
      where: {
        targetSystem: 'SATUSEHAT',
        eventType: input.eventType,
        aggregateId: input.aggregateId,
        status: { in: ['PENDING', 'PROCESSING', 'FAILED_RETRYABLE', 'NEEDS_REVIEW'] },
        ...(input.dispatchScope ? { payload: { path: ['dispatchScope'], equals: input.dispatchScope } } : {
          OR: [
            { payload: { path: ['dispatchScope'], equals: Prisma.AnyNull } },
            { payload: { path: ['dispatchScope'], equals: '' } },
          ],
        }),
      },
      orderBy: { createdAt: 'desc' },
    });
    if (existing) return existing;
    return tx.intOutboxEvent.create({
      data: {
        targetSystem: 'SATUSEHAT',
        eventType: input.eventType,
        aggregateType: input.aggregateType,
        aggregateId: input.aggregateId,
        payload: input.payload,
        status: 'PENDING',
        nextRetryAt: new Date(),
        lastError: input.dispatchScope ? null : 'Hanya antrean lokal; belum ada request eksternal.',
      },
    });
  }

  private syncRecord(input: {
    eventId?: string;
    resourceType: string;
    localEntityId: string;
    localRefCode: string | null;
    ihsNumber?: string | null;
    resourceId?: string;
    syncStatus: string;
    syncedAt?: Date;
  }) {
    return {
      id: input.eventId ?? input.localEntityId,
      resourceType: input.resourceType,
      localEntityId: input.localEntityId,
      localRefCode: input.localRefCode,
      fhirResourceId: input.resourceId ?? 'PENDING',
      ihsNumber: input.ihsNumber ?? null,
      syncStatus: input.syncStatus,
      ...(input.syncedAt ? { syncedAt: input.syncedAt.toISOString() } : {}),
    };
  }

  private maskNik(nik: string): string {
    return `${'*'.repeat(Math.max(0, nik.length - 4))}${nik.slice(-4)}`;
  }

  async resolveIhs(dto: ResolveIhsDto, actorId: string, ip?: string) {
    const patient = dto.patientId
      ? await this.prisma.patPatient.findUnique({ where: { id: dto.patientId }, include: { identities: true } })
      : await this.prisma.patPatient.findFirst({
          where: { identities: { some: { identityType: 'NIK', identityNumber: dto.nik } } },
          include: { identities: true },
        });
    if (!patient) throw new NotFoundException('Pasien dengan identitas NIK tersebut tidak ditemukan');
    const nikIdentity = patient.identities.find((identity) => identity.identityType === 'NIK' && identity.identityNumber === dto.nik);
    if (!nikIdentity) throw new BadRequestException('NIK tidak cocok dengan identitas pasien yang dipilih');

    const dispatchScope = this.lookupScope(patient);
    const existingIhs = patient.identities.find((identity) => identity.identityType === 'SATUSEHAT_IHS');
    const existingMapping = await this.prisma.intSsMapping.findUnique({
      where: { localResourceType_localResourceId: { localResourceType: 'PATIENT', localResourceId: patient.id } },
    });
    const record = existingMapping
      ? this.syncRecord({
          resourceType: 'Patient', localEntityId: patient.id, localRefCode: patient.mrn,
          ihsNumber: existingMapping.satusehatResourceId, resourceId: existingMapping.satusehatResourceId,
          syncStatus: 'MAPPED', syncedAt: existingMapping.syncedAt,
        })
      : await this.prisma.$transaction(async (tx) => {
          const event = await this.enqueue(tx, {
            eventType: 'RESOLVE_IHS', aggregateType: 'PATIENT', aggregateId: patient.id,
            payload: { patientId: patient.id, ...(dispatchScope ? { dispatchScope } : {}) },
            dispatchScope,
          });
          await this.audit(tx, actorId, 'IHS_LOOKUP_ENQUEUE', 'PatPatient', patient.id, {
            mode: dispatchScope ? 'CONFIGURED' : 'LOCAL_ONLY', result: 'PENDING_NO_EXTERNAL_LOOKUP',
          }, ip);
          return this.syncRecord({
            eventId: event.id, resourceType: 'Patient', localEntityId: patient.id, localRefCode: patient.mrn,
            ihsNumber: existingIhs?.identityNumber ?? null, syncStatus: dispatchScope ? event.status : existingIhs ? 'LOCAL_IDENTITY_ONLY' : 'PENDING_CONFIGURATION',
          });
        });

    return {
      ihsNumber: existingMapping?.satusehatResourceId ?? existingIhs?.identityNumber ?? '',
      nik: this.maskNik(dto.nik),
      fhirResource: {
        resourceType: 'Patient',
        id: existingMapping?.satusehatResourceId ?? undefined,
        identifier: [{ system: 'urn:sim-klinik:patient', value: patient.id }],
        name: [{ text: patient.fullName }],
        meta: { tag: [{ system: 'urn:sim-klinik:sync-mode', code: 'MOCK_ONLY' }] },
      },
      syncRecord: record,
      metaData: {
        code: existingMapping ? 'MAPPED' : dispatchScope ? 'QUEUED' : 'PENDING_CONFIGURATION',
        message: existingMapping
          ? 'Pemetaan IHS tersimpan; permintaan ini tidak mengulang pencarian.'
          : dispatchScope ? 'Pencarian IHS dijadwalkan di outbox.' : 'Pencarian IHS dicatat lokal; dispatcher belum aktif.',
      },
    };
  }

  async syncPatient(patientId: string, actorId: string, ip?: string) {
    const patient = await this.prisma.patPatient.findUnique({ where: { id: patientId }, include: { identities: true } });
    if (!patient) throw new NotFoundException('Pasien tidak ditemukan');
    const ihs = patient.identities.find((identity) => identity.identityType === 'SATUSEHAT_IHS');
    const dispatchScope = this.lookupScope(patient);
    const event = await this.prisma.$transaction(async (tx) => {
      const queued = await this.enqueue(tx, {
        eventType: 'SYNC_PATIENT', aggregateType: 'PATIENT', aggregateId: patient.id,
        payload: { patientId: patient.id, hasIhsMapping: Boolean(ihs), ...(dispatchScope ? { dispatchScope } : {}) },
        dispatchScope,
      });
      await this.audit(tx, actorId, 'PATIENT_SYNC_ENQUEUE', 'PatPatient', patient.id, {
        mode: dispatchScope ? 'CONFIGURED' : 'LOCAL_ONLY', hasLocalIhsIdentity: Boolean(ihs), status: 'PENDING',
      }, ip);
      return queued;
    });
    return {
      syncRecord: this.syncRecord({
        eventId: event.id, resourceType: 'Patient', localEntityId: patient.id, localRefCode: patient.mrn,
        ihsNumber: ihs?.identityNumber ?? null, syncStatus: dispatchScope ? event.status : 'PENDING_CONFIGURATION',
      }),
      metaData: {
        code: dispatchScope ? 'QUEUED' : 'PENDING_CONFIGURATION',
        message: 'Pencarian IHS pasien dijadwalkan; tidak membuat data Patient baru di SATUSEHAT.',
      },
    };
  }

  async syncEncounter(dto: SyncEncounterDto, actorId: string, ip?: string) {
    const encounter = await this.prisma.clnEncounter.findUnique({
      where: { id: dto.encounterId },
      include: {
        registration: { include: { patient: { include: { identities: true } }, polyclinic: true } },
        diagnoses: true,
        vitalSigns: true,
        procedures: true,
      },
    });
    if (!encounter) throw new NotFoundException('Encounter tidak ditemukan');
    const patient = encounter.registration.patient;
    const identity = patient.identities.find((entry) => entry.identityType === 'SATUSEHAT_IHS');
    const linked = await this.prisma.intSsMapping.findUnique({
      where: { localResourceType_localResourceId: { localResourceType: 'PATIENT', localResourceId: patient.id } },
    });
    const ihsId = linked?.satusehatResourceId || dto.ihsPatientId?.trim() || identity?.identityNumber;
    if (!ihsId) throw new ConflictException('IHS pasien belum tersedia. Resolve IHS atau masukkan IHS yang sudah terverifikasi sebelum antrekan encounter.');

    const entries: Array<{ resource: Record<string, unknown>; request: { method: 'POST'; url: string } }> = [];
    const encounterResource: Record<string, unknown> = {
      resourceType: 'Encounter',
      status: encounter.status === 'COMPLETED' || encounter.signedAt ? 'finished' : 'in-progress',
      class: { system: 'http://terminology.hl7.org/CodeSystem/v3-ActCode', code: 'AMB', display: 'ambulatory' },
      subject: { reference: `Patient/${ihsId}` },
      identifier: [{ system: 'urn:sim-klinik:encounter', value: encounter.encounterNumber }],
      period: { start: encounter.createdAt.toISOString() },
      serviceProvider: { display: encounter.registration.polyclinic.name },
    };
    entries.push({ resource: encounterResource, request: { method: 'POST', url: 'Encounter' } });
    for (const diagnosis of encounter.diagnoses) {
      entries.push({
        resource: {
          resourceType: 'Condition',
          clinicalStatus: { coding: [{ system: 'http://terminology.hl7.org/CodeSystem/condition-clinical', code: 'active' }] },
          subject: { reference: `Patient/${ihsId}` },
          encounter: { reference: `Encounter/${encounter.encounterNumber}` },
          code: { coding: [{ system: 'http://hl7.org/fhir/sid/icd-10', code: diagnosis.icd10Code, display: diagnosis.icd10Name }] },
          recordedDate: diagnosis.createdAt.toISOString(),
        },
        request: { method: 'POST', url: 'Condition' },
      });
    }
    for (const vital of encounter.vitalSigns) {
      const observations: Array<{ code: string; display: string; value: number; unit: string; unitCode: string }> = [];
      if (vital.systolicBp !== null && vital.systolicBp !== undefined) observations.push({ code: '8480-6', display: 'Systolic blood pressure', value: vital.systolicBp, unit: 'mm[Hg]', unitCode: 'mm[Hg]' });
      if (vital.diastolicBp !== null && vital.diastolicBp !== undefined) observations.push({ code: '8462-4', display: 'Diastolic blood pressure', value: vital.diastolicBp, unit: 'mm[Hg]', unitCode: 'mm[Hg]' });
      if (vital.heartRate !== null && vital.heartRate !== undefined) observations.push({ code: '8867-4', display: 'Heart rate', value: vital.heartRate, unit: '/min', unitCode: '/min' });
      if (vital.temperatureC !== null && vital.temperatureC !== undefined) observations.push({ code: '8310-5', display: 'Body temperature', value: Number(vital.temperatureC), unit: 'Cel', unitCode: 'Cel' });
      if (vital.spo2 !== null && vital.spo2 !== undefined) observations.push({ code: '59408-5', display: 'Oxygen saturation', value: vital.spo2, unit: '%', unitCode: '%' });
      for (const observation of observations) {
        entries.push({
          resource: {
            resourceType: 'Observation', status: 'final', subject: { reference: `Patient/${ihsId}` },
            encounter: { reference: `Encounter/${encounter.encounterNumber}` },
            code: { coding: [{ system: 'http://loinc.org', code: observation.code, display: observation.display }] },
            valueQuantity: { value: observation.value, unit: observation.unit, system: 'http://unitsofmeasure.org', code: observation.unitCode },
            effectiveDateTime: vital.recordedAt.toISOString(),
          },
          request: { method: 'POST', url: 'Observation' },
        });
      }
    }
    for (const procedure of encounter.procedures) {
      entries.push({
        resource: {
          resourceType: 'Procedure', status: 'completed', subject: { reference: `Patient/${ihsId}` },
          encounter: { reference: `Encounter/${encounter.encounterNumber}` },
          code: { text: procedure.procedureName, ...(procedure.icd9cmCode ? { coding: [{ system: 'http://hl7.org/fhir/sid/icd-9-cm', code: procedure.icd9cmCode, display: procedure.procedureName }] } : {}) },
          performedDateTime: procedure.createdAt.toISOString(),
        },
        request: { method: 'POST', url: 'Procedure' },
      });
    }
    const bundle = { resourceType: 'Bundle', type: 'transaction', entry: entries, meta: { tag: [{ system: 'urn:sim-klinik:sync-mode', code: 'MOCK_ONLY' }] } };
    const event = await this.prisma.$transaction(async (tx) => {
      const queued = await this.enqueue(tx, {
        eventType: 'SYNC_ENCOUNTER_BUNDLE', aggregateType: 'ENCOUNTER', aggregateId: encounter.id,
        payload: bundle as unknown as Prisma.InputJsonValue,
      });
      await this.audit(tx, actorId, 'ENCOUNTER_SYNC_ENQUEUE', 'ClnEncounter', encounter.id, {
        mode: 'SANDBOX_MOCK', resourceCount: entries.length, status: 'PENDING',
      }, ip);
      return queued;
    });
    const syncRecord = this.syncRecord({
      eventId: event.id, resourceType: 'Bundle', localEntityId: encounter.id, localRefCode: encounter.encounterNumber,
      ihsNumber: ihsId, syncStatus: 'PENDING_CONFIGURATION',
    });
    return { syncRecord, fhirBundle: bundle, metaData: { code: 'PENDING_CONFIGURATION', message: 'Bundle FHIR dibentuk dan masuk outbox lokal; belum dikirim atau disinkronkan.' } };
  }

  async syncMedication(prescriptionId: string, actorId: string, ip?: string) {
    const prescription = await this.prisma.phaPrescription.findUnique({
      where: { id: prescriptionId },
      include: {
        items: { include: { medicine: true } },
        encounter: { include: { registration: { include: { patient: { include: { identities: true } } } } } },
      },
    });
    if (!prescription) throw new NotFoundException('Resep tidak ditemukan');
    if (prescription.status !== 'DISPENSED') throw new ConflictException('Sinkronisasi MedicationRequest/Dispense hanya tersedia setelah resep diserahkan');
    const patient = prescription.encounter.registration.patient;
    const linked = await this.prisma.intSsMapping.findUnique({
      where: { localResourceType_localResourceId: { localResourceType: 'PATIENT', localResourceId: patient.id } },
    });
    const ihs = linked?.satusehatResourceId ?? patient.identities.find((entry) => entry.identityType === 'SATUSEHAT_IHS')?.identityNumber;
    if (!ihs) throw new ConflictException('IHS pasien belum tersedia; medication tidak dimasukkan ke outbox');

    const entries: Array<{ resource: Record<string, unknown>; request: { method: 'POST'; url: string } }> = [];
    for (const item of prescription.items) {
      const medicationCoding = item.medicine.kfaCode
        ? [{ system: 'http://sys-ids.kemkes.go.id/kfa', code: item.medicine.kfaCode, display: item.medicine.name }]
        : undefined;
      entries.push({
        resource: {
          resourceType: 'MedicationRequest', status: 'active', intent: 'order',
          subject: { reference: `Patient/${ihs}` },
          identifier: [{ system: 'urn:sim-klinik:prescription-item', value: item.id }],
          medicationCodeableConcept: { ...(medicationCoding ? { coding: medicationCoding } : {}), text: item.medicine.name },
          dosageInstruction: [{ text: item.dosageSigna, route: { text: item.route } }],
          dispenseRequest: { quantity: { value: item.quantity, unit: item.medicine.unit } },
        },
        request: { method: 'POST', url: 'MedicationRequest' },
      });
      entries.push({
        resource: {
          resourceType: 'MedicationDispense', status: 'completed', subject: { reference: `Patient/${ihs}` },
          identifier: [{ system: 'urn:sim-klinik:prescription-item', value: item.id }],
          medicationCodeableConcept: { ...(medicationCoding ? { coding: medicationCoding } : {}), text: item.medicine.name },
          quantity: { value: item.dispensedQty, unit: item.medicine.unit },
          whenHandedOver: prescription.dispensedAt?.toISOString(),
        },
        request: { method: 'POST', url: 'MedicationDispense' },
      });
    }
    const bundle = { resourceType: 'Bundle', type: 'transaction', entry: entries, meta: { tag: [{ system: 'urn:sim-klinik:sync-mode', code: 'MOCK_ONLY' }] } };
    const event = await this.prisma.$transaction(async (tx) => {
      const queued = await this.enqueue(tx, {
        eventType: 'SYNC_MEDICATION_BUNDLE', aggregateType: 'DISPENSING', aggregateId: prescription.id,
        payload: bundle as unknown as Prisma.InputJsonValue,
      });
      await this.audit(tx, actorId, 'MEDICATION_SYNC_ENQUEUE', 'PhaPrescription', prescription.id, {
        mode: 'SANDBOX_MOCK', resourceCount: entries.length, status: 'PENDING',
      }, ip);
      return queued;
    });
    return {
      syncRecord: this.syncRecord({
        eventId: event.id, resourceType: 'Bundle', localEntityId: prescription.id,
        localRefCode: prescription.prescriptionNumber, ihsNumber: ihs, syncStatus: 'PENDING_CONFIGURATION',
      }),
      fhirBundle: bundle,
      metaData: { code: 'PENDING_CONFIGURATION', message: 'Bundle medication masuk outbox lokal; belum dikirim ke SATUSEHAT.' },
    };
  }

  async listMappings(resourceType?: string) {
    if (resourceType && !/^[A-Z_]{1,40}$/.test(resourceType)) throw new BadRequestException('resourceType tidak valid');
    return this.prisma.intSsMapping.findMany({
      where: resourceType ? { localResourceType: resourceType } : undefined,
      take: 200,
      orderBy: { syncedAt: 'desc' },
    });
  }

  async listOutbox(status?: string) {
    const allowed = ['PENDING', 'PROCESSING', 'SUCCEEDED', 'FAILED_RETRYABLE', 'DEAD_LETTER', 'NEEDS_REVIEW'];
    if (status && !allowed.includes(status)) throw new BadRequestException('Filter status outbox tidak valid');
    const events = await this.prisma.intOutboxEvent.findMany({
      where: { targetSystem: 'SATUSEHAT', ...(status ? { status } : {}) },
      take: 200,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true, targetSystem: true, eventType: true, aggregateType: true, aggregateId: true,
        status: true, retryCount: true, nextRetryAt: true, lastError: true, createdAt: true, processedAt: true,
      },
    });
    return events;
  }

  async listSyncs() {
    const [mappings, events] = await Promise.all([
      this.prisma.intSsMapping.findMany({ take: 100, orderBy: { syncedAt: 'desc' } }),
      this.prisma.intOutboxEvent.findMany({
        where: { targetSystem: 'SATUSEHAT' }, take: 100, orderBy: { createdAt: 'desc' },
        select: { id: true, eventType: true, aggregateId: true, status: true, createdAt: true },
      }),
    ]);
    const mapped = mappings.map((row) => ({
      id: row.id, resourceType: row.fhirResourceType, localEntityId: row.localResourceId,
      localRefCode: null, fhirResourceId: row.satusehatResourceId, ihsNumber: null,
      syncStatus: 'SUCCEEDED', syncedAt: row.syncedAt.toISOString(),
    }));
    const queued = events.map((event) => ({
      id: event.id, resourceType: event.eventType.replace(/^SYNC_/, '').replace(/_BUNDLE$/, ''),
      localEntityId: event.aggregateId, localRefCode: null, fhirResourceId: 'PENDING',
      ihsNumber: null, syncStatus: event.status === 'PENDING' ? 'PENDING_CONFIGURATION' : event.status,
      syncedAt: event.createdAt.toISOString(),
    }));
    return [...mapped, ...queued].sort((a, b) => (b.syncedAt ?? '').localeCompare(a.syncedAt ?? '')).slice(0, 150);
  }

  async retryOutbox(id: string, actorId: string, ip?: string) {
    return this.prisma.$transaction(async (tx) => {
      const event = await tx.intOutboxEvent.findFirst({ where: { id, targetSystem: 'SATUSEHAT' } });
      if (!event) throw new NotFoundException('Event outbox SATUSEHAT tidak ditemukan');
      if (!['PENDING', 'FAILED_RETRYABLE', 'DEAD_LETTER'].includes(event.status)) {
        throw new ConflictException('Hanya event yang menunggu atau gagal yang dapat dicoba ulang');
      }
      const changed = await tx.intOutboxEvent.updateMany({
        where: { id, status: event.status, retryCount: event.retryCount, nextRetryAt: event.nextRetryAt },
        data: { status: 'PENDING', nextRetryAt: new Date(), lastError: null },
      });
      if (!changed.count) throw new ConflictException('Status event berubah. Segarkan daftar terlebih dahulu.');
      const updated = await tx.intOutboxEvent.findUniqueOrThrow({ where: { id } });

      await this.audit(tx, actorId, 'OUTBOX_RETRY_ENQUEUE', 'IntOutboxEvent', id, {
        targetSystem: 'SATUSEHAT', result: 'REQUEUED_ONLY', noExternalRequest: true,
      }, ip);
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
