import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { requireIntegratedUrl, verifyIntegratedTarget, verifyIntegratedFixtures } from './integrated-target.mjs';

const require = createRequire(import.meta.url);
const USERNAME = 'pediatric-doctor@integrated-uat.example.invalid';
const NAME = 'Synthetic Pediatric UAT Doctor';
const UNIT = 'PEDIATRIC-UAT';
const UNIT_NAME = 'Synthetic Pediatric UAT';
const MARKER = 'EMR-06B.01 synthetic pediatric fixture only';
const STAFF = 'UAT-PED-STAFF-01';
const DOCTOR = 'UAT-PED-DOCTOR-01';
const MRN = 'UAT-PED-000001';
const PATIENT = 'Synthetic Pediatric UAT Child';
const BIRTH = new Date('2022-12-01T00:00:00Z');

class FixtureError extends Error {}
function check(condition, reason) {
  if (!condition) throw new FixtureError(reason);
}

function matches(row, fields) {
  return row && Object.entries(fields).every(([key, value]) =>
    value instanceof Date ? row[key] instanceof Date && row[key].getTime() === value.getTime() : row[key] === value);
}

// Existing rows are checked, never updated. Missing rows are inserted only
// during an explicitly authorized apply. All inserts share one transaction.
async function ensure(model, where, fields, label, create = fields) {
  const row = await model.findUnique({ where });
  if (row) {
    check(matches(row, fields), label + ': existing fixture does not match; no changes applied');
    return { row, created: false };
  }
  return { row: await model.create({ data: create }), created: true };
}

async function assignment(model, where, fields, active, label, create) {
  const rows = await model.findMany({ where, take: 2 });
  if (rows.length) {
    check(rows.length === 1 && matches(rows[0], fields) && active(rows[0]),
      label + ': conflicting, inactive or duplicate assignment; no changes applied');
    return false;
  }
  await model.create({ data: create });
  return true;
}

async function references(tx) {
  const role = await tx.coreRole.findUnique({ where: { code: 'DOCTOR' } });
  check(role?.isActive, 'Active DOCTOR role is required');
  const obgyn = await tx.coreSpecialty.findUnique({
    where: { code: 'OBGYN' }, include: { profession: true },
  });
  check(obgyn?.profession?.isActive && obgyn.profession.category === 'MEDICAL',
    'Existing medical profession reference could not be verified');
  // Reuse a verified synthetic administrator for provenance, not for clinical access.
  const admins = await tx.coreUser.findMany({
    where: { isDummy: true, isActive: true, role: { code: 'ADMIN', isActive: true } },
    select: { id: true }, take: 2,
  });
  check(admins.length === 1, 'Exactly one active synthetic ADMIN is required for fixture provenance');
  return { roleId: role.id, professionId: obgyn.professionId, adminId: admins[0].id, professionName: obgyn.profession.name };
}

async function prepare(tx, bcrypt, password) {
  // Serialize repeated invocations of this fixture. Never modify obstetric rows.
  await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext('EMR-06B.01-pediatric-uat'))::text AS lock_status`;
  await verifyIntegratedFixtures(tx);
  const { roleId, professionId, adminId, professionName } = await references(tx);
  const now = new Date();
  const date = new Date(new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Jakarta' }).format(now) + 'T00:00:00Z');
  const changes = [];
  const track = (name, result) => {
    if (result.created) changes.push(name);
    return result.row;
  };

  const specialty = track('specialty', await ensure(tx.coreSpecialty, { code: 'PEDIATRICS' },
    { code: 'PEDIATRICS', name: 'Ilmu Kesehatan Anak', title: 'Sp.A', professionId, isActive: true,
      bpjsCode: null, pcareCode: null, satusehatCode: null, satusehatCodeSystem: null }, 'Specialty'));
  const unit = track('clinic unit', await ensure(tx.coreClinicUnit, { code: UNIT },
    { code: UNIT, name: UNIT_NAME, unitType: 'POLYCLINIC', description: MARKER,
      isActive: true, queueEnabled: true, acceptsRegistration: true, queuePrefix: 'PED',
      bpjsCode: null, pcareCode: null, locationIhsId: null }, 'Clinic unit'));

  const userFields = { username: USERNAME, fullName: NAME, roleId, isDummy: true, isActive: true,
    accountType: 'EMPLOYEE', mustChangePassword: false, bpjsDoctorCode: null, ihsPractitionerId: null };
  let actor = await tx.coreUser.findUnique({ where: { username: USERNAME } });
  if (actor) {
    check(matches(actor, userFields), 'Doctor account collision or inactive account');
    check(!actor.lockedUntil || actor.lockedUntil <= now, 'Synthetic pediatric doctor account is locked');
    check(await bcrypt.compare(password, actor.passwordHash), 'Existing pediatric doctor password does not match; no password reset performed');
  } else {
    actor = await tx.coreUser.create({ data: { ...userFields, passwordHash: await bcrypt.hash(password, 12) } });
    changes.push('doctor account');
  }

  // Detect unrelated ownership or a different profile before any assignment.
  const staff = track('staff profile', await ensure(tx.coreStaffProfile, { employeeNumber: STAFF },
    { employeeNumber: STAFF, userId: actor.id, fullName: NAME, profession: professionName,
      professionId, specialty: 'Ilmu Kesehatan Anak', isActive: true, ihsPractitionerId: null }, 'Staff profile'));
  const doctor = track('doctor profile', await ensure(tx.coreDoctor, { code: DOCTOR },
    { code: DOCTOR, staffProfileId: staff.id, specialtyId: specialty.id, doctorType: 'SPECIALIST',
      practiceStatus: 'ACTIVE', isActive: true, bpjsDoctorCode: null, pcareDoctorCode: null }, 'Doctor profile'));

  const activeTime = row => row.startsAt <= now && row.endsAt === null && row.revokedAt === null;
  const activeDate = row => row.isActive && row.startDate <= date && row.endDate === null;
  const roleFields = { userId: actor.id, roleId, isActive: true, revokedAt: null, endsAt: null };
  if (await assignment(tx.coreUserRole, { userId: actor.id }, roleFields, activeTime,
      'Doctor role', { ...roleFields, assignedById: adminId, startsAt: now })) changes.push('doctor role');
  const access = { userId: actor.id, unitId: unit.id, roleCode: 'DOCTOR', endsAt: null, revokedAt: null };
  if (await assignment(tx.coreUnitAssignment, { userId: actor.id }, access, activeTime,
      'Unit access', { ...access, startsAt: now })) changes.push('unit access');
  const practice = { doctorId: doctor.id, unitId: unit.id, isActive: true, isPrimaryUnit: true,
    acceptsJkn: false, acceptsNonJkn: true, practiceLicenseId: null, endDate: null, notes: MARKER };
  if (await assignment(tx.coreDoctorUnit, { doctorId: doctor.id }, practice, activeDate,
      'Specialty practice assignment', { ...practice, startDate: date, createdById: adminId })) changes.push('specialty practice assignment');
  const staffAssignment = { staffProfileId: staff.id, unitId: unit.id, isActive: true,
    isPrimaryUnit: true, assignmentType: 'PERMANENT', endDate: null, notes: MARKER };
  if (await assignment(tx.coreStaffUnitAssignment, { staffProfileId: staff.id }, staffAssignment, activeDate,
      'Staff unit assignment', { ...staffAssignment, startDate: date, assignedById: adminId, createdById: adminId })) changes.push('staff unit assignment');

  // No patient visit or clinical measurements are created in this phase.
  track('synthetic child', await ensure(tx.patPatient, { mrn: MRN },
    { mrn: MRN, fullName: PATIENT, birthDate: BIRTH, gender: 'MALE',
      isDummy: true, isActive: true, patientStatus: 'ACTIVE', ihsPatientId: null }, 'Synthetic child'));

  // Re-evaluate the same conditions used by the pediatric specialty resolver.
  const valid = await tx.coreDoctorUnit.count({ where: {
    unitId: unit.id, isActive: true, startDate: { lte: date }, endDate: null,
    unit: { isActive: true },
    doctor: { isActive: true, practiceStatus: 'ACTIVE', doctorType: 'SPECIALIST',
      staffProfile: { userId: actor.id, isActive: true },
      specialty: { isActive: true, code: 'PEDIATRICS' } },
  } });
  check(valid === 1, 'Pediatric specialty assignment could not be verified');
  await verifyIntegratedFixtures(tx);
  if (changes.length) {
    await tx.coreAuditLog.create({ data: {
      actorId: adminId, moduleCode: 'CORE', action: 'UAT_PEDIATRIC_FIXTURE_CREATED',
      entityType: 'CoreDoctor', entityId: doctor.id,
      metadata: { synthetic: true, phase: 'EMR-06B.01', created: changes },
    } });
  }
  return changes;
}

async function main() {
  const args = process.argv.slice(2);
  check(args.length === 0 || (args.length === 1 && args[0] === '--apply'),
    'Usage: node prepare-pediatric-uat.mjs [--apply]');
  const prisma = new (require('@prisma/client').PrismaClient)({ datasourceUrl: requireIntegratedUrl() });
  try {
    await verifyIntegratedTarget(prisma);
    if (!args.length) {
      await references(prisma);
      console.log('Integrated target and prerequisite master references verified. Read-only; use --apply to provision.');
      return;
    }
    const password = process.env.UAT_INTEGRATED_PEDIATRIC_DOCTOR_PASSWORD;
    check(password && password.length >= 12 && Buffer.byteLength(password, 'utf8') <= 72,
      'Dedicated pediatric password required (at least 12 characters; at most 72 UTF-8 bytes)');
    check(!process.env.UAT_INTEGRATED_DOCTOR_PASSWORD || password !== process.env.UAT_INTEGRATED_DOCTOR_PASSWORD,
      'Use a different password from the obstetric doctor');
    const bcrypt = require('bcryptjs');
    // Reject reuse even if the obstetric password is absent from this session.
    const obstetric = await prisma.coreUser.findUnique({
      where: { username: 'doctor@integrated-uat.example.invalid' },
      select: { isDummy: true, passwordHash: true },
    });
    check(obstetric?.isDummy && !await bcrypt.compare(password, obstetric.passwordHash),
      'Existing synthetic obstetric account not verified or password is reused');
    const changes = await prisma.$transaction(tx => prepare(tx, bcrypt, password),
      { isolationLevel: 'Serializable', timeout: 30000 });
    await verifyIntegratedTarget(prisma);
    console.log('Pediatric synthetic fixture verified');
    console.log('Created: ' + (changes.join(', ') || 'none (idempotent reuse)'));
    console.log('Doctor: ' + USERNAME + ' | Unit: ' + UNIT + ' | Patient MRN: ' + MRN);
  } finally {
    await prisma.$disconnect();
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch(error => {
    // Raw ORM/URL exceptions can include connection information.
    console.error(error instanceof FixtureError ? error.message : 'EMR-06B.01 failed; inspect locally without exposing credentials.');
    process.exitCode = 1;
  });
}
