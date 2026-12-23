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

// Dedicated fixture identity, not generic isDummy alone (which may default true).
export function isSyntheticPediatricUat(
  actor: { isDummy: boolean; username: string },
  patient: { isDummy: boolean },
  unitCode: string,
  visits: readonly { isDummy: boolean; registration: { isDummy: boolean } }[],
): boolean {
  return actor.isDummy === true && actor.username === 'pediatric-doctor@integrated-uat.example.invalid' &&
    patient.isDummy === true && unitCode === 'PEDIATRIC-UAT' && visits.length > 0 &&
    visits.every(v => v.isDummy === true && v.registration.isDummy === true);
}
