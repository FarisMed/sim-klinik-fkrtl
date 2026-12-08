import { Prisma } from '@prisma/client';

// Visit writers acquire the registration lock before touching queue or encounter rows.
export async function lockClinicVisit(tx: Prisma.TransactionClient, registrationId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM reg_registrations WHERE id = ${registrationId} FOR UPDATE`;
}
