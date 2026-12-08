import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { fixturePassword, patientName, queueNumber, roles, usernameFor } from '../../../web/test/browser/environment.mjs';

const reject = () => { throw new Error('Browser UAT database identity, schema or contents could not be verified.'); };

export function verifyIdentity(db) {
  if (db?.name !== 'simklinik_browser_uat' || db.owner !== 'simklinik_uat' ||
      !Number.isInteger(db.version) || db.version < 160000 || db.version >= 170000 ||
      db.marker !== 'simklinik-browser-uat') reject();
}

function expectedTables(directory) {
  const schema = readFileSync(join(directory, 'prisma', 'schema.prisma'), 'utf8');
  return [...new Set([...schema.matchAll(/@@map\("([a-z_]+)"\)/g)].map((match) => match[1]))];
}

async function readOnly(prisma, check) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SET TRANSACTION READ ONLY`;
    await tx.$executeRaw`SET LOCAL search_path = pg_catalog`;
    return check(tx);
  }, { isolationLevel: 'RepeatableRead', timeout: 15000 });
}

export async function verifyDatabase(prisma, directory) {
  return readOnly(prisma, async (tx) => {
    const [identity] = await tx.$queryRaw`
      SELECT current_database() AS name, current_user AS owner,
             current_setting('server_version_num')::int AS version,
             shobj_description(oid, 'pg_database') AS marker
      FROM pg_database WHERE datname = current_database()
    `;
    verifyIdentity(identity);
    const extra = await tx.$queryRaw`
      SELECT EXISTS (
        SELECT 1 FROM pg_namespace WHERE nspname NOT IN ('public', 'information_schema')
          AND nspname !~ '^pg_'
        UNION ALL SELECT 1 FROM pg_proc WHERE pronamespace = 'public'::regnamespace
        UNION ALL SELECT 1 FROM pg_type WHERE typnamespace = 'public'::regnamespace AND typrelid = 0 AND typelem = 0
        UNION ALL SELECT 1 FROM pg_extension WHERE extname <> 'plpgsql'
        UNION ALL SELECT 1 FROM pg_event_trigger
        UNION ALL SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
          WHERE NOT t.tgisinternal AND c.relnamespace = 'public'::regnamespace
      ) AS found
    `;
    if (extra[0]?.found !== false) reject();
    const objects = await tx.$queryRaw`
      SELECT relname AS name, relkind::text AS kind, relrowsecurity AS rls,
             relispartition AS partition, relpersistence::text AS persistence
      FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind <> 'i'
    `;
    if (objects.length === 0) return true;
    if (objects.some(({ kind, rls, partition, persistence }) => kind !== 'r' || rls || partition || persistence !== 'p')) reject();
    const expected = [...expectedTables(directory), '_prisma_migrations'].sort();
    if (!isDeepStrictEqual(objects.map(({ name }) => name).sort(), expected)) reject();
    const migrations = await tx.$queryRaw`
      SELECT id, migration_name, checksum, started_at, finished_at, rolled_back_at, logs, applied_steps_count
      FROM public._prisma_migrations
    `;
    const root = join(directory, 'prisma', 'migrations');
    const names = readdirSync(root, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map(({ name }) => name).sort();
    if (!isDeepStrictEqual(migrations.map((row) => row.migration_name).sort(), names)) reject();
    for (const row of migrations) {
      const sql = readFileSync(join(root, row.migration_name, 'migration.sql'), 'utf8').replaceAll('\r\n', '\n');
      const checksums = [sql, sql.replaceAll('\n', '\r\n')].map((value) => createHash('sha256').update(value).digest('hex'));
      if (!uuid.test(row.id) || !checksums.includes(row.checksum) || !row.started_at || !row.finished_at ||
          row.finished_at < row.started_at || row.rolled_back_at || row.logs || row.applied_steps_count !== 1) reject();
    }
    return false;
  });
}

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
function matches(row, expected) {
  const { id, created_at, updated_at, ...fields } = row;
  return uuid.test(id) && Number.isFinite(Date.parse(created_at)) && Number.isFinite(Date.parse(updated_at)) &&
    isDeepStrictEqual(fields, expected);
}

export async function verifyFixtures(prisma, bcrypt, directory) {
  return readOnly(prisma, async (tx) => {
    const fixtureTables = ['core_roles', 'core_users', 'core_clinic_units', 'pat_patients', 'reg_registrations', 'reg_queues'];
    for (const table of expectedTables(directory).filter((name) => !fixtureTables.includes(name))) {
      // Identifiers come only from the checked-in Prisma model mappings.
      const [result] = await tx.$queryRawUnsafe(`SELECT EXISTS (SELECT 1 FROM public."${table}") AS found`);
      if (result?.found !== false) reject();
    }
    const [roleRows, users, units, patients, registrations, queues] = await Promise.all(fixtureTables.map(async (table) => {
      const rows = await tx.$queryRawUnsafe(`SELECT to_jsonb(t) AS value FROM public."${table}" t LIMIT 401`);
      if (rows.length === 401) reject();
      return rows.map(({ value }) => value);
    }));
    if (roleRows.length !== roles.length || users.length !== roles.length || units.length !== 1 ||
        patients.length !== 1 || registrations.length === 0 || queues.length !== registrations.length) reject();
    for (const code of roles) {
      const role = roleRows.find((row) => row.code === code);
      if (!role || !matches(role, { code, name: code, description: null, permissions: [] })) reject();
      const user = users.find((row) => row.username === usernameFor(code));
      if (!user) reject();
      const { password_hash: hash, ...fields } = user;
      if (!matches(fields, {
        username: usernameFor(code), email: null, full_name: `Synthetic Browser ${code}`, role_id: role.id,
        sip_number: null, ihs_practitioner_id: null, bpjs_doctor_code: null, is_active: true, is_dummy: true, last_login_at: null,
      }) || typeof hash !== 'string' || !/^\$2[aby]\$10\$[./A-Za-z0-9]{53}$/.test(hash) || !await bcrypt.compare(fixturePassword, hash)) reject();
    }
    const [unit] = units;
    const [patient] = patients;
    if (!matches(unit, { code: 'BROWSER-UAT', name: 'Synthetic UAT Clinic', unit_type: 'POLYCLINIC', bpjs_code: null, is_active: true }) ||
        !matches(patient, {
          mrn: 'UAT-000001', full_name: patientName, gender: 'FEMALE', birth_date: '1990-01-01',
          phone: null, email: null, address_line: null, city: null, blood_type: null, rhesus: null,
          allergies_note: null, is_active: true, deactivated_reason: null, is_dummy: true, created_by: null, updated_by: null,
        })) reject();
    for (const registration of registrations) {
      const date = registration.registration_date;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !matches(registration, {
        registration_number: `BROWSER-UAT-${date}`, appointment_id: null, patient_id: patient.id,
        polyclinic_id: unit.id, practitioner_id: null, registration_date: date, visit_type: 'NEW_VISIT',
        care_type: 'OUTPATIENT', payer_type: 'SELF_PAY', bpjs_sep_number: null, chief_complaint: null,
        status: 'REGISTERED', cancel_reason: null, is_dummy: true, created_by: null, updated_by: null,
      })) reject();
      const queue = queues.find((row) => row.registration_id === registration.id);
      if (!queue || !matches(queue, {
        registration_id: registration.id, polyclinic_id: unit.id, queue_date: date, queue_number: 1,
        display_number: queueNumber, status: 'WAITING', called_at: null, service_start_at: null, service_end_at: null,
      })) reject();
    }
  });
}
