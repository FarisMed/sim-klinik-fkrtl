const patientRoles = ['ADMIN', 'REGISTRATION', 'DOCTOR', 'NURSE', 'PHARMACY', 'CASHIER'];
const clinicalRoles = ['DOCTOR', 'NURSE'];
const dispensaryRoles = ['ADMIN', ...clinicalRoles, 'PHARMACY', 'CASHIER'];
const registrationRoles = ['ADMIN', 'REGISTRATION'];
const analyticsRoles = ['ADMIN', 'MANAGEMENT'];
const bpjsTaskRoles = [...registrationRoles, 'DOCTOR', 'NURSE', 'PHARMACY'];
const satusehatRoles = [...analyticsRoles, 'DOCTOR', 'PHARMACY'];

const access = {
  overview: [...patientRoles, 'MANAGEMENT'],
  patients: patientRoles,
  registration: ['ADMIN', ...clinicalRoles, 'REGISTRATION'],
  clinical: clinicalRoles,
  pharmacy: dispensaryRoles,
  inventory: ['ADMIN', 'PHARMACY'],
  billing: [...analyticsRoles, 'CASHIER'],
  bpjs: bpjsTaskRoles,
  satusehat: [...satusehatRoles, 'REGISTRATION'],
  bi: analyticsRoles,
  audit: analyticsRoles,
  master: ['ADMIN'],
  dispense: ['ADMIN', 'PHARMACY'],
  bill: ['ADMIN', 'CASHIER'],
  bpjsSep: registrationRoles,
  bpjsTask: bpjsTaskRoles,
  bpjsLog: ['ADMIN'],
  bpjsIcare: ['ADMIN', 'DOCTOR'],
  ssRead: satusehatRoles,
  ssResolve: [...registrationRoles, 'DOCTOR'],
  ssEncounter: ['ADMIN', 'DOCTOR'],
  ssMedication: ['ADMIN', 'DOCTOR', 'PHARMACY'],
};

export function canAccess(role: string | undefined, capability: keyof typeof access): boolean {
  return role !== undefined && access[capability].includes(role);
}
