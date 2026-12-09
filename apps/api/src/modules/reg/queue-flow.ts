import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

export const ACTIVE_OUTPATIENT_SEP = {
  status: 'ACTIVE',
  jenisPelayanan: 'RJTL',
  OR: [
    { bridgeMode: 'LIVE_BPJS' },
    { bridgeMode: 'SANDBOX_MOCK', registration: { isDummy: true } },
  ],
} satisfies Prisma.BpjsSepRecordWhereInput;

export const queueServices = ['ADM_BPJS', 'ADM_UMUM', 'CASHIER', 'PHARMACY'] as const;
export type QueueService = (typeof queueServices)[number];

const servicePrefixes: Record<QueueService, string> = {
  ADM_BPJS: 'B', ADM_UMUM: 'U', CASHIER: 'K', PHARMACY: 'F',
};

export async function lockQueueKey(tx: Prisma.TransactionClient, key: string) {
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))::text AS lock_status`;
}

export async function assertAdmitted(
  tx: Prisma.TransactionClient,
  registration: { id: string; payerType: string; registrationDate: Date },
  queue: { stage: string | null; admittedAt: Date | null },
) {
  if (!queue.stage) return;
  if (!queue.admittedAt) throw new ConflictException('Admisi kunjungan belum selesai.');
  if (registration.payerType === 'BPJS' && !await tx.bpjsSepRecord.findFirst({
    where: { ...ACTIVE_OUTPATIENT_SEP, registrationId: registration.id, sepDate: registration.registrationDate }, select: { id: true },
  })) {
    throw new ConflictException('SEP rawat jalan aktif diperlukan untuk melanjutkan antrean.');
  }
}

export async function issueServiceTicket(
  tx: Prisma.TransactionClient,
  service: QueueService,
  date: Date,
  ticketKey: string,
  references: { registrationId?: string; prescriptionId?: string } = {},
) {
  await lockQueueKey(tx, `REG:TICKET:${service}:${date.toISOString().slice(0, 10)}`);
  const existing = await tx.regServiceTicket.findUnique({ where: { ticketKey } });
  if (existing) return existing;
  const { _max } = await tx.regServiceTicket.aggregate({
    where: { service, ticketDate: date }, _max: { queueNumber: true },
  });
  const queueNumber = (_max.queueNumber ?? 0) + 1;
  return tx.regServiceTicket.create({
    data: {
      ticketKey, service, ticketDate: date, queueNumber, ...references,
      displayNumber: `${servicePrefixes[service]}-${String(queueNumber).padStart(3, '0')}`,
    },
  });
}


export async function hasPaidPrescription(tx: Prisma.TransactionClient, registrationId: string, itemIds: string[]) {
  const invoice = await tx.bilInvoice.findFirst({
    where: { registrationId, status: 'PAID', remainingAmount: 0 },
    select: { items: { where: { referenceType: 'PHA_PRESCRIPTION_ITEM' }, select: { referenceId: true } } },
  });
  const paidItems = new Set(invoice?.items.map((item) => item.referenceId));
  return Boolean(invoice && itemIds.length && itemIds.every((id) => paidItems.has(id)));
}
