export const CLINIC_TIME_ZONE = 'Asia/Jakarta';
const clinicDateFormatter = new Intl.DateTimeFormat('sv-SE', { timeZone: CLINIC_TIME_ZONE });

export function clinicDateString(instant = new Date()): string {
  return clinicDateFormatter.format(instant);
}
