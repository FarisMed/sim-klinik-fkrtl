import { Prisma } from '@prisma/client';
import { clinicDate } from './clinic-date';

export function clinicalVisitScope(actorId: string, role: string): Prisma.RegRegistrationWhereInput {
  if (role === 'DOCTOR') {
    return { OR: [{ encounter: { practitionerId: actorId } }, {
      practitionerId: actorId,
      OR: [{ encounter: null }, { encounter: { practitionerId: null } }],
    }] };
  }
  return { registrationDate: clinicDate(), status: { in: ['REGISTERED', 'IN_PROGRESS'] } };
}

export function activeClinicalVisitScope(actorId: string, role: string): Prisma.RegRegistrationWhereInput {
  return { AND: [clinicalVisitScope(actorId, role), { registrationDate: { lte: clinicDate() }, status: { in: ['REGISTERED', 'IN_PROGRESS'] } }] };
}
