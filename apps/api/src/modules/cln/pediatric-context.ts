import type { Prisma } from '@prisma/client';

// Explicit master specialty codes only. Never infer from patient age or unit label.
export const PEDIATRIC_SPECIALTY_CODES = ['PEDIATRICS', 'PEDIATRIC', 'SP-A', 'SP.A', 'SPA', 'ANAK', 'ILMU_KESEHATAN_ANAK'];

export function pediatricVisitScope(patientId: string, unitId: string, practitionerId: string): Prisma.ClnEncounterWhereInput {
  return {
    practitionerId,
    registration: { patientId, polyclinicId: unitId, status: { not: 'CANCELLED' } },
  };
}

export function pediatricHistoryScope(patientId: string, unitId: string, practitionerId: string, currentEncounterId: string): Prisma.ClnEncounterWhereInput {
  return {
    ...pediatricVisitScope(patientId, unitId, practitionerId),
    id: { not: currentEncounterId },
    status: { in: ['SIGNED', 'AMENDED'] },
    signedAt: { not: null },
  };
}
