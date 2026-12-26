import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { fixturePassword, patientName, queueNumber, roles, usernameFor } from '../../../web/test/browser/environment.mjs';

const reject = () => { throw new Error('Browser UAT database identity, schema or contents could not be verified.'); };

export const integratedTarget = Object.freeze({
  name: 'sim_klinik_integrated_uat', owner: 'integrated_uat', marker: 'simklinik-integrated-uat',
  host: '127.0.0.1', externalPort: 55432, internalPort: 5432,
  container: 'sim-klinik-integrated-uat', volume: 'sim-klinik-integrated-uat-data',
});

export function verifyIdentity(db, mode = 'pristine') {
  if (mode !== 'pristine' && mode !== 'integrated') reject();
  const target = mode === 'integrated' ? integratedTarget : {
    name: 'simklinik_browser_uat', owner: 'simklinik_uat', marker: 'simklinik-browser-uat',
  };
  if (db?.name !== target.name || db.owner !== target.owner ||
      !Number.isInteger(db.version) || db.version < 160000 || db.version >= 170000 ||
      db.marker !== target.marker) reject();
  if (mode === 'integrated' && (db.databaseOwner !== target.owner || db.schema !== 'public' || db.port !== target.internalPort)) reject();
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

export function expectedMigrationExecutables(directory) {
  const root = join(directory, 'prisma', 'migrations');
  const migration = readdirSync(root, { withFileTypes: true }).filter(entry => entry.isDirectory())
    .map(entry => readFileSync(join(root, entry.name, 'migration.sql'), 'utf8').replaceAll('\r\n', '\n')).join('\n');
  const routines = [...migration.matchAll(
    /^CREATE FUNCTION (?:public\.)?"?(\w+)"?\(([\s\S]*?)\) RETURNS (\w+)\s+LANGUAGE (\w+)( STABLE)?(?: SET search_path = ([\w, ]+))? AS \$\$([\s\S]*?)\$\$;/gm,
  )].map(([, name, params, returns, language, stable, searchPath, source]) => ({
    name, returns, language: language.toLowerCase(), source: source.trim(), volatility: stable ? 's' : 'v',
    config: searchPath ? ['search_path=' + searchPath] : null,
    arguments: params.trim() ? params.split(',').map((parameter) => {
      const type = parameter.trim().split(/\s+/)[1];
      if (type.startsWith('bil_') || type.startsWith('pha_')) return `public.${type}`;
      return type === 'timestamp' ? 'timestamp without time zone' : type;
    }).join(', ') : '',
  })).sort((a, b) => a.name.localeCompare(b.name));
  const triggers = [...migration.matchAll(
    /^CREATE TRIGGER "?(\w+)"?\s+(BEFORE|AFTER) ([A-Z ]+?)(?: OF ("\w+"(?:, "\w+")*))?\s+ON (?:public\.)?"?(\w+)"?\s+FOR EACH ROW EXECUTE FUNCTION (?:public\.)?"?(\w+)"?\(([^)]*)\);/gm,
  )].map(([, name, timing, events, columns, table, routine, args]) => {
    const eventBits = { INSERT: 4, UPDATE: 16, DELETE: 8 };
    return { name, table, routine, type: 1 + (timing === 'BEFORE' ? 2 : 0) + events.split(' OR ').reduce((bits, event) => bits + eventBits[event], 0),
      columns: columns ? columns.replaceAll('"', '').split(', ') : [],
      args: args ? args.split(',').map(arg => arg.trim().slice(1, -1)) : [] };
  }).sort(compareTrigger);
  // The document guards use WHEN. Keep the generic parser limited to
  // unconditional triggers and pin both conditional definitions separately.
  for (const [name, events, type, condition] of [
    ['usg_document_identity', 'UPDATE', 19, "OLD.document_type='USG_IMAGE' AND NEW.document_type IS DISTINCT FROM OLD.document_type"],
    ['usg_document_scope', 'INSERT OR UPDATE', 23, "NEW.document_type='USG_IMAGE'"],
  ]) {
    const declaration = `CREATE TRIGGER ${name} BEFORE ${events} ON cln_clinical_documents FOR EACH ROW WHEN (${condition}) EXECUTE FUNCTION cln_guard_usg_image();`;
    if (!migration.replace(/\s+/g, ' ').includes(declaration)) reject();
    triggers.push({ name, type, table: 'cln_clinical_documents', routine: 'cln_guard_usg_image', columns: [], args: [] });
  }
  triggers.sort(compareTrigger);
  if (routines.length !== 23 || triggers.length !== 88) reject();
  return { routines, triggers };
}

async function verifyMigrationExecutables(tx, directory) {
  const { routines, triggers } = expectedMigrationExecutables(directory);

  const existingRoutines = await tx.$queryRaw`
    SELECT p.proname AS name, pg_catalog.oidvectortypes(p.proargtypes) AS arguments,
           pg_catalog.format_type(p.prorettype, NULL) AS returns, l.lanname AS language,
           p.provolatile::text AS volatility, p.prosrc AS source,
           p.proconfig AS config, p.prosecdef OR p.prokind <> 'f' OR p.proisstrict
             OR p.proretset OR p.proleakproof OR p.proargdefaults IS NOT NULL
             OR p.proargmodes IS NOT NULL OR p.proparallel <> 'u' AS unexpected
    FROM pg_proc p JOIN pg_language l ON l.oid = p.prolang
    WHERE p.pronamespace = 'public'::regnamespace
  `;
  if (existingRoutines.some(({ unexpected }) => unexpected)) reject();
  const exactRoutines = existingRoutines.map(({ unexpected, ...routine }) => ({
    ...routine, source: routine.source.replaceAll('\r\n', '\n').trim(),
  })).sort((a, b) => a.name.localeCompare(b.name));
  if (!isDeepStrictEqual(exactRoutines, routines)) reject();

  const existingTriggers = await tx.$queryRaw`
    SELECT t.tgname AS name, c.relname AS table, p.proname AS routine, t.tgtype::int AS type,
           ARRAY(SELECT a.attname::text FROM unnest(t.tgattr) WITH ORDINALITY AS attr(n, ord)
             JOIN pg_attribute a ON a.attrelid = t.tgrelid AND a.attnum = attr.n ORDER BY attr.ord) AS columns,
           encode(t.tgargs, 'escape') AS args,
           t.tgenabled <> 'O' OR t.tgconstraint <> 0
             OR CASE t.tgname
               WHEN 'usg_document_identity' THEN pg_get_triggerdef(t.oid, true) <>
                 'CREATE TRIGGER usg_document_identity BEFORE UPDATE ON public.cln_clinical_documents FOR EACH ROW WHEN (old.document_type = ''USG_IMAGE''::text AND new.document_type IS DISTINCT FROM old.document_type) EXECUTE FUNCTION public.cln_guard_usg_image()'
               WHEN 'usg_document_scope' THEN pg_get_triggerdef(t.oid, true) <>
                 'CREATE TRIGGER usg_document_scope BEFORE INSERT OR UPDATE ON public.cln_clinical_documents FOR EACH ROW WHEN (new.document_type = ''USG_IMAGE''::text) EXECUTE FUNCTION public.cln_guard_usg_image()'
               ELSE t.tgqual IS NOT NULL
             END
             OR p.pronamespace <> 'public'::regnamespace AS unexpected
    FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_proc p ON p.oid = t.tgfoid
    WHERE NOT t.tgisinternal AND c.relnamespace = 'public'::regnamespace
  `;
  if (existingTriggers.some(({ unexpected }) => unexpected)) reject();
  const exactTriggers = existingTriggers.map(({ unexpected, args, ...trigger }) => ({
    ...trigger, args: args ? args.split('\\000').slice(0, -1) : [],
  })).sort(compareTrigger);
  if (!isDeepStrictEqual(exactTriggers, triggers)) reject();
}

function compareTrigger(a, b) {
  return a.table.localeCompare(b.table) || a.name.localeCompare(b.name);
}

export async function verifyDatabase(prisma, directory, mode = 'pristine') {
  return readOnly(prisma, async (tx) => {
    const [identity] = await tx.$queryRaw`
      SELECT current_database() AS name, current_user AS owner,
             current_setting('server_version_num')::int AS version,
             shobj_description(oid, 'pg_database') AS marker,
             pg_get_userbyid(datdba) AS "databaseOwner", 'public' AS schema,
             current_setting('port')::int AS port
      FROM pg_database WHERE datname = current_database()
    `;
    verifyIdentity(identity, mode);
    const extra = await tx.$queryRaw`
      SELECT EXISTS (
        SELECT 1 FROM pg_namespace WHERE nspname NOT IN ('public', 'information_schema')
          AND nspname !~ '^pg_'
        UNION ALL SELECT 1 FROM pg_type WHERE typnamespace = 'public'::regnamespace AND typrelid = 0 AND typelem = 0 AND typtype <> 'e'
        UNION ALL SELECT 1 FROM pg_extension WHERE extname <> 'plpgsql'
        UNION ALL SELECT 1 FROM pg_event_trigger
      ) AS found, EXISTS (
        SELECT 1 FROM pg_proc WHERE pronamespace = 'public'::regnamespace
        UNION ALL SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
          WHERE NOT t.tgisinternal AND c.relnamespace = 'public'::regnamespace
      ) AS executable
    `;
    if (extra[0]?.found !== false) reject();
    const objects = await tx.$queryRaw`
      SELECT relname AS name, relkind::text AS kind, relrowsecurity AS rls,
             relispartition AS partition, relpersistence::text AS persistence
      FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind <> 'i'
    `;
    if (objects.length === 0) {
      if (extra[0]?.executable || mode === 'integrated') reject();
      return true;
    }
    if (objects.some(({ name, kind, rls, partition, persistence }) =>
      (kind !== 'r' && !(kind === 'S' && name === 'ref_occupations_id_seq')) || rls || partition || persistence !== 'p')) reject();
    const expected = [...expectedTables(directory), '_prisma_migrations', 'ref_occupations_id_seq'].sort();
    if (!isDeepStrictEqual(objects.map(({ name }) => name).sort(), expected)) reject();
    const [sequence] = await tx.$queryRaw`
      SELECT pg_get_serial_sequence('public.ref_occupations', 'id') = 'public.ref_occupations_id_seq' AS verified`;
    if (sequence?.verified !== true) reject();
    const schema = readFileSync(join(directory, 'prisma', 'schema.prisma'), 'utf8');
    const expectedEnums = [...schema.matchAll(/^enum (\w+) \{([\s\S]*?)^\}/gm)].map(([, name, body]) => ({
      name: /@@map\("([^"]+)"\)/.exec(body)?.[1] ?? name,
      values: body.split('\n').map(line => line.trim()).filter(line => /^\w+/.test(line))
        .map(line => /@map\("([^"]+)"\)/.exec(line)?.[1] ?? line.split(/\s+/)[0]),
    })).sort((a, b) => a.name.localeCompare(b.name));
    const actualEnums = await tx.$queryRaw`
      SELECT t.typname AS name, array_agg(e.enumlabel::text ORDER BY e.enumsortorder) AS values
      FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid
      WHERE t.typnamespace = 'public'::regnamespace GROUP BY t.typname`;
    if (!isDeepStrictEqual(actualEnums.sort((a, b) => a.name.localeCompare(b.name)), expectedEnums)) reject();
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
    await verifyMigrationExecutables(tx, directory);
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
      if (!role || !matches(role, { code, name: code, description: null, permissions: [], is_active: true, is_system: false })) reject();
      const user = users.find((row) => row.username === usernameFor(code));
      if (!user) reject();
      const { password_hash: hash, ...fields } = user;
      if (!matches(fields, {
        username: usernameFor(code), email: null, full_name: `Synthetic Browser ${code}`, role_id: role.id,
        sip_number: null, ihs_practitioner_id: null, bpjs_doctor_code: null, is_active: true, is_dummy: true, last_login_at: null,
        account_type: null, locked_until: null, password_changed_at: null, must_change_password: false, failed_login_attempts: 0,
      }) || typeof hash !== 'string' || !/^\$2[aby]\$10\$[./A-Za-z0-9]{53}$/.test(hash) || !await bcrypt.compare(fixturePassword, hash)) reject();
    }
    const [unit] = units;
    const [patient] = patients;
    if (!matches(unit, {
      code: 'BROWSER-UAT', name: 'Synthetic UAT Clinic', unit_type: 'POLYCLINIC', bpjs_code: null,
      location_ihs_id: null, physical_location: null, is_active: true, pcare_code: null, description: null,
      queue_prefix: null, display_order: 0, queue_enabled: null, parent_unit_id: null, organization_id: null,
      accepts_registration: null,
    }) ||
        !matches(patient, {
          mrn: 'UAT-000001', full_name: patientName, gender: 'FEMALE', birth_date: '1990-01-01',
          phone: null, email: null, address_line: null, city: null, blood_type: null, rhesus: null,
          allergies_note: null, is_active: true, deactivated_reason: null, is_dummy: true, created_by: null, updated_by: null,
          rt: null, rw: null, religion: null, ethnicity: null, alias_name: null, mother_nik: null,
          birth_place: null, citizenship: 'WNI', deceased_at: null, postal_code: null, country_code: null,
          regency_code: null, village_code: null, district_code: null, language_code: null, occupation_id: null,
          province_code: null, ihs_patient_id: null, marital_status: null, patient_status: 'ACTIVE',
          education_level: null, is_unidentified: false, domicile_address: null, family_card_number: null,
        })) reject();
    for (const registration of registrations) {
      const date = registration.registration_date;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !matches(registration, {
        registration_number: `BROWSER-UAT-${date}`, appointment_id: null, patient_id: patient.id,
        polyclinic_id: unit.id, practitioner_id: null, registration_date: date, visit_type: 'NEW_VISIT',
        care_type: 'OUTPATIENT', payer_type: 'SELF_PAY', bpjs_sep_number: null, chief_complaint: null,
        status: 'REGISTERED', cancel_reason: null, is_dummy: true, created_by: null, updated_by: null,
        payer_snapshot: null, payer_snapshot_at: null, patient_coverage_id: null,
      })) reject();
      const queue = queues.find((row) => row.registration_id === registration.id);
      if (!queue || !matches(queue, {
        registration_id: registration.id, polyclinic_id: unit.id, queue_date: date, queue_number: 1,
        display_number: queueNumber, status: 'WAITING', called_at: null, service_start_at: null, service_end_at: null,
        clinic_session_id: null, stage: null, admitted_at: null, ready_at: null, triaged_at: null,
      })) reject();
    }
  });
}
