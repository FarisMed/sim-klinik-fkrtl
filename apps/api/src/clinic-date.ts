// Calendar dates use UTC midnight as their Prisma DATE representation.
// Timestamp filters use midnight in WIB, which falls at 17:00 UTC the previous day.
export const DAY_MS = 86_400_000;
const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

export function clinicDate(instant = new Date()): Date {
  const local = new Date(instant.getTime() + WIB_OFFSET_MS);
  return new Date(`${local.toISOString().slice(0, 10)}T00:00:00.000Z`);
}

export function clinicDayStart(calendarDate: Date): Date {
  return new Date(calendarDate.getTime() - WIB_OFFSET_MS);
}
