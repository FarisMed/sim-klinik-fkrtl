import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { IntOutboxEvent, Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { BpjsClient } from './bpjs-client';
import { IntegrationSettings } from './integration-settings';
import { asObject, ProviderError } from './provider-http';
import { SatusehatClient } from './satusehat-client';

const workerLeaseMs = 120_000;
const claimable = ['PENDING', 'FAILED_RETRYABLE'];
const maxAttempts = 6;
type WorkerTarget = 'BPJS_ANTREAN' | 'SATUSEHAT';

@Injectable()
export class IntegrationWorker implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private busy = false;
  private readonly logger = new Logger(IntegrationWorker.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly settings: IntegrationSettings,
    private readonly bpjs: BpjsClient,
    private readonly ss: SatusehatClient,
  ) {}

  onModuleInit() {
    if (this.settings.workerEnabled()) {
      this.timer = setInterval(() => void this.tick(), 5000);
      this.timer.unref();
    }
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  private async tick() {
    if (this.busy) return;
    this.busy = true;
    try {
      const targets: [WorkerTarget, () => string][] = [
        ['BPJS_ANTREAN', () => this.settings.bpjs('ANTREAN').dispatchScope],
        ['SATUSEHAT', () => this.settings.satusehat().dispatchScope],
      ];
      for (const [target, getScope] of targets) {
        let scope: string;
        try { scope = getScope(); } catch { continue; }
        try {
          await this.dispatch(target, scope);
        } catch {
          this.logger.warn(`Operasi outbox tidak dapat diselesaikan: ${target}`);
        }
      }
    } finally {
      this.busy = false;
    }
  }

  private async dispatch(targetSystem: WorkerTarget, scope: string) {
    const now = new Date();
    const base = {
      targetSystem, payload: { path: ['dispatchScope'], equals: scope },
      ...(targetSystem === 'SATUSEHAT' ? { eventType: { in: ['RESOLVE_IHS', 'SYNC_PATIENT'] } } : {}),
    } satisfies Prisma.IntOutboxEventWhereInput;
    await this.prisma.intOutboxEvent.updateMany({
      where: { ...base, status: 'PROCESSING', nextRetryAt: { lte: now } },
      data: { status: 'NEEDS_REVIEW', lastError: 'WORKER_LEASE_EXPIRED' },
    });
    const candidates = await this.prisma.intOutboxEvent.findMany({
      where: { ...base, status: { in: claimable }, nextRetryAt: { lte: now } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: 25,
    });
    for (const event of candidates) {
      if (targetSystem === 'BPJS_ANTREAN' && await this.waitsForEarlierTask(event, scope)) continue;
      const lease = new Date(Date.now() + workerLeaseMs);
      const claimed = await this.prisma.intOutboxEvent.updateMany({
        where: { id: event.id, status: { in: claimable }, nextRetryAt: event.nextRetryAt, retryCount: event.retryCount },
        data: { status: 'PROCESSING', retryCount: { increment: 1 }, nextRetryAt: lease, lastError: null },
      });
      if (!claimed.count) continue;
      let applyResult: (tx: Prisma.TransactionClient) => Promise<void>;
      try {
        applyResult = targetSystem === 'BPJS_ANTREAN' ? await this.sendBpjsTask(event) : await this.resolvePatient(event);
      } catch (error) {
        const safe = error instanceof ProviderError ? error : new ProviderError('LOCAL_PREPARATION_FAILED', false, true);
        const retry = safe.retryable && !safe.outcomeUnknown && event.retryCount + 1 < maxAttempts;
        const status = safe.outcomeUnknown ? 'NEEDS_REVIEW' : retry ? 'FAILED_RETRYABLE' : 'DEAD_LETTER';
        await this.prisma.$transaction(async (tx) => {
          const updated = await tx.intOutboxEvent.updateMany({
            where: { id: event.id, status: 'PROCESSING', nextRetryAt: lease },
            data: {
              status, lastError: safe.code,
              ...(retry ? { nextRetryAt: new Date(Date.now() + Math.min(15_000 * 2 ** event.retryCount, 900_000)) } : {}),
            },
          });
          const taskId = asObject(event.payload)?.taskRecordId;
          if (updated.count && targetSystem === 'BPJS_ANTREAN' && typeof taskId === 'string') {
            await tx.bpjsQueueTask.updateMany({
              where: { id: taskId, registrationId: event.aggregateId },
              data: { syncStatus: status, responseCode: safe.code },
            });
          }
        });
        return;
      }
      await this.prisma.$transaction(async (tx) => {
        const finished = await tx.intOutboxEvent.updateMany({
          where: { id: event.id, status: 'PROCESSING', nextRetryAt: lease },
          data: { status: 'SUCCEEDED', processedAt: new Date(), lastError: null },
        });
        if (finished.count) await applyResult(tx);
      });
      return;
    }
  }

  private async waitsForEarlierTask(event: IntOutboxEvent, scope: string) {
    const taskId = Number(asObject(event.payload)?.taskid);
    if (!Number.isInteger(taskId) || taskId < 2 || taskId > 7) return false;
    const pendingEarlier = await this.prisma.intOutboxEvent.findFirst({
      where: {
        targetSystem: 'BPJS_ANTREAN', aggregateId: event.aggregateId,
        eventType: { in: Array.from({ length: taskId - 1 }, (_, i) => `UPDATE_TASK_ID_${i + 1}`) },
        payload: { path: ['dispatchScope'], equals: scope },
        status: { not: 'SUCCEEDED' },
      },
      select: { id: true },
    });
    return Boolean(pendingEarlier);
  }

  private async sendBpjsTask(event: IntOutboxEvent) {
    const data = asObject(event.payload);
    const id = data?.taskRecordId;
    const scope = data?.dispatchScope;
    if (typeof id !== 'string' || scope !== this.settings.bpjs('ANTREAN').dispatchScope) {
      throw new ProviderError('BPJS_TASK_REFERENCE_INVALID');
    }
    const row = await this.prisma.bpjsQueueTask.findUnique({
      where: { id },
      select: { registrationId: true, kodeBooking: true, taskId: true, timestampMs: true, registration: { select: {
        payerType: true, isDummy: true,
      } } },
    });
    const configured = this.settings.bpjs('ANTREAN').environment;
    if (!row || row.registrationId !== event.aggregateId || row.registration.payerType !== 'BPJS' ||
        row.registration.isDummy !== (configured === 'DEV') || !Number.isSafeInteger(Number(row.timestampMs))) {
      throw new ProviderError('BPJS_TASK_DATA_INVALID');
    }
    await this.bpjs.request('ANTREAN', 'antrean/updatewaktu', 'POST', {
      kodebooking: row.kodeBooking, taskid: row.taskId, waktu: Number(row.timestampMs),
    }, true);
    return async (tx: Prisma.TransactionClient) => {
      await tx.bpjsQueueTask.update({
        where: { id }, data: { syncStatus: 'SYNCED', responseCode: '200', responseMessage: 'Status dikonfirmasi BPJS.' },
      });
    };
  }

  private async resolvePatient(event: IntOutboxEvent) {
    const config = this.settings.satusehat();
    if (asObject(event.payload)?.dispatchScope !== config.dispatchScope) throw new ProviderError('SATUSEHAT_PROFILE_MISMATCH');
    const patient = await this.prisma.patPatient.findFirst({
      where: { id: event.aggregateId, isActive: true, isDummy: config.environment === 'STAGING' },
      select: { identities: { where: { identityType: { in: ['NIK', 'SATUSEHAT_IHS'] } } } },
    });
    const niks = patient?.identities.filter(({ identityType }) => identityType === 'NIK') ?? [];
    if (niks.length !== 1) throw new ProviderError('SATUSEHAT_PATIENT_NIK_AMBIGUOUS');
    const ihs = await this.ss.lookupByNik('Patient', niks[0].identityNumber);
    const localKey = { localResourceType: 'PATIENT', localResourceId: event.aggregateId };
    const known = await this.prisma.intSsMapping.findUnique({ where: { localResourceType_localResourceId: localKey } });
    if ((known && known.satusehatResourceId !== ihs) ||
        patient?.identities.some((item) => item.identityType === 'SATUSEHAT_IHS' && item.identityNumber !== ihs)) {
      throw new ProviderError('SATUSEHAT_IHS_CONFLICT', false, true);
    }
    return async (tx: Prisma.TransactionClient) => {
      const currentNik = await tx.patPatientIdentity.findFirst({
        where: { patientId: event.aggregateId, identityType: 'NIK', identityNumber: niks[0].identityNumber },
        select: { id: true },
      });
      if (!currentNik) throw new Error('NIK changed during lookup');
      const current = await tx.intSsMapping.upsert({
        where: { localResourceType_localResourceId: localKey },
        create: { ...localKey, fhirResourceType: 'Patient', satusehatResourceId: ihs },
        update: {},
      });
      if (current.satusehatResourceId !== ihs) throw new Error('IHS mapping changed concurrently');
    };
  }
}
