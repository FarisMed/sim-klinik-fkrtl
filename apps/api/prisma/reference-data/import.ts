import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Prisma, PrismaClient } from '@prisma/client';
import { decode, parseCsv } from './csv';

const groups = {
  wilayah: ['ref_provinces', 'ref_regencies', 'ref_districts', 'ref_villages'],
  pekerjaan: ['ref_occupations'],
  bahasa: ['ref_languages'],
  negara: ['ref_countries'],
} as const;

const province = /^\d{2}$/;
const regency = /^\d{4}$/;
const district = /^\d{6}$/;
const order = /^[1-9]\d{0,8}$/;

type Column = readonly [name: string, type: string, format: RegExp, optional?: boolean];
const columns: Record<string, readonly Column[]> = {
  ref_provinces: [['code', 'char(2)', province]],
  ref_regencies: [['code', 'char(4)', regency], ['province_code', 'char(2)', province],
    ['region_type', 'public."RegencyType"', /^(REGENCY|CITY)$/]],
  ref_districts: [['code', 'char(6)', district], ['regency_code', 'char(4)', regency]],
  ref_villages: [['code', 'char(10)', /^\d{10}$/], ['district_code', 'char(6)', district],
    ['region_type', 'public."VillageType"', /^(VILLAGE|URBAN_VILLAGE)$/],
    ['postal_code', 'text', /^\d{5}$/, true]],
  ref_occupations: [['code', 'text', /^DUK-[1-9]\d{0,2}$/],
    ['dukcapil_code', 'text', /^[1-9]\d{0,2}$/], ['sort_order', 'int', order]],
  ref_languages: [['code', 'text', /^[a-z]{2,3}$/], ['native_name', 'text', /^.{1,100}$/u, true],
    ['sort_order', 'int', order]],
  ref_countries: [['code', 'char(2)', /^[A-Z]{2}$/], ['name_en', 'text', /^.{1,100}$/u]],
};
const parents: Record<string, string> = {
  ref_regencies: 'ref_provinces', ref_districts: 'ref_regencies', ref_villages: 'ref_districts',
};

interface ManifestEntry { table: string; sourceRows: number; rows: number; sha256: string }
type Row = Record<string, string | null> & { code: string };
interface Dataset { table: string; columns: readonly Column[]; rows: Row[]; sourceRows: number }

async function load(tables: readonly string[]) {
  const { datasets: entries } = JSON.parse(await readFile(join(__dirname, 'manifest.json'), 'utf8')) as {
    datasets: ManifestEntry[];
  };
  const datasets = new Map<string, Dataset>();
  for (const table of tables) {
    const entry = entries.find(candidate => candidate.table === table);
    if (!entry) throw new Error('Dataset belum disiapkan: ' + table);
    const bytes = await readFile(join(__dirname, 'generated', table + '.csv'));
    if (createHash('sha256').update(bytes).digest('hex') !== entry.sha256) {
      throw new Error('SHA256 CSV tidak sesuai manifest: ' + table);
    }
    const [header, ...records] = parseCsv(decode(bytes));
    const nameLimit = table === 'ref_occupations' ? 150 : 100;
    const fields: Column[] = [...columns[table], ['name', 'text', new RegExp('^.{1,' + nameLimit + '}$', 'u')]];
    if (!records.length || records.length !== entry.rows || header.length !== fields.length ||
      fields.some(([name]) => !header.includes(name))) {
      throw new Error('Header atau jumlah baris tidak cocok: ' + table);
    }
    const seen = new Set<string>();
    const parentDataset = datasets.get(parents[table]);
    const parentCodes = new Set(parentDataset?.rows.map(row => row.code));
    const rows = records.map((record, index) => {
      const row = Object.fromEntries(fields.map(([name, , format, optional]) => {
        const value = record[header.indexOf(name)];
        if ((!value && !optional) || (value && (!format.test(value) || !value.trim() || value.includes('\0')))) {
          throw new Error(table + ':' + (index + 2) + ' kolom tidak sah: ' + name);
        }
        return [name, value || null];
      })) as Row;
      if (record.length !== header.length || seen.has(row.code)) {
        throw new Error(table + ':' + (index + 2) + ' jumlah kolom salah atau kode duplikat: ' + row.code);
      }
      seen.add(row.code);
      if (parentDataset) {
        const parent = row[fields[1][0]];
        if (!parent || !row.code.startsWith(parent) || !parentCodes.has(parent)) {
          throw new Error(table + ':' + (index + 2) + ' induk tidak sah: ' + row.code);
        }
      }
      if (table === 'ref_occupations' && row.code !== 'DUK-' + row.dukcapil_code) {
        throw new Error('Kode internal dan kode Dukcapil tidak cocok: ' + row.code);
      }
      return row;
    });
    if (table === 'ref_countries' && !seen.has('ID')) throw new Error('Kode negara ID wajib ada');
    datasets.set(table, { table, columns: fields, rows, sourceRows: entry.sourceRows });
  }
  return [...datasets.values()];
}

function targetUrl() {
  const configured = process.env.REFERENCE_DATABASE_URL;
  if (!configured) throw new Error('Tetapkan REFERENCE_DATABASE_URL secara eksplisit');
  const url = new URL(configured);
  const schemas = url.searchParams.getAll('schema');
  if (!['postgres:', 'postgresql:'].includes(url.protocol) ||
    decodeURIComponent(url.pathname) !== '/sim_klinik_development' ||
    schemas.length > 1 || schemas.some(schema => schema !== 'public')) {
    throw new Error('URL wajib menunjuk sim_klinik_development/public');
  }
  return url.href;
}

async function verifyTarget(tx: Prisma.TransactionClient) {
  const [target] = await tx.$queryRaw<{ database: string; schema: string; version: string }[]>`
    SELECT current_database() AS database, current_schema() AS schema,
      current_setting('server_version') AS version`;
  if (target.database !== 'sim_klinik_development' || target.schema !== 'public') {
    throw new Error('Database/schema aktual tidak sesuai');
  }
  const [migration] = await tx.$queryRaw<{ applied: boolean }[]>`
    SELECT EXISTS (
      SELECT 1 FROM public._prisma_migrations
      WHERE migration_name = '20261211120000_patient_master_data'
        AND finished_at IS NOT NULL AND rolled_back_at IS NULL
    ) AS applied`;
  if (!migration.applied) throw new Error('Migration Master Data Pasien belum diterapkan');
  return target;
}

interface Counts { total: number; active: number; inactive: number }

async function counts(tx: Prisma.TransactionClient, table: Prisma.Sql) {
  const [result] = await tx.$queryRaw<Counts[]>`
    SELECT count(*)::int AS total, count(*) FILTER (WHERE is_active)::int AS active,
      count(*) FILTER (WHERE NOT is_active)::int AS inactive FROM ${table}`;
  return result;
}

async function importDataset(tx: Prisma.TransactionClient, dataset: Dataset, dryRun: boolean) {
  // SQL identifiers and types come exclusively from the allowlist above.
  const table = Prisma.raw('public.' + dataset.table);
  const names = dataset.columns.map(([name]) => name);
  const definitions = Prisma.raw(dataset.columns.map(([name, type]) => name + ' ' + type).join(', '));
  const mutable = names.filter(name => name !== 'code');
  const effective = (name: string) => name === 'postal_code'
    ? 'COALESCE(incoming.postal_code, existing.postal_code)' : 'incoming.' + name;
  const different = Prisma.raw(mutable.map(name =>
    'existing.' + name + ' IS DISTINCT FROM ' + effective(name)).join(' OR '));
  const fields = Prisma.raw(names.join(', '));
  const values = Prisma.raw(names.map(effective).join(', '));
  const updates = Prisma.raw(mutable.map(name => name + ' = EXCLUDED.' + name).join(', '));
  const before = await counts(tx, table);
  let inserted = 0;
  let updated = 0;
  const batchSize = 1000;
  for (let offset = 0; offset < dataset.rows.length; offset += batchSize) {
    const batch = dataset.rows.slice(offset, offset + batchSize);
    const incoming = Prisma.sql`jsonb_to_recordset(${JSON.stringify(batch)}::jsonb) AS incoming(${definitions})`;
    if (dataset.table === 'ref_occupations') {
      const [collision] = await tx.$queryRaw<{ code: string }[]>`
        SELECT existing.code FROM ${incoming}
        JOIN ${table} existing ON existing.dukcapil_code = incoming.dukcapil_code
        WHERE existing.code <> incoming.code LIMIT 1`;
      if (collision) throw new Error('Kode Dukcapil sudah terikat pada kode internal ' + collision.code);
    }
    const [delta] = await tx.$queryRaw<{ inserted: number; updated: number }[]>`
      SELECT count(*) FILTER (WHERE existing.code IS NULL)::int AS inserted,
        count(*) FILTER (WHERE existing.code IS NOT NULL AND (${different}))::int AS updated
      FROM ${incoming} LEFT JOIN ${table} existing ON existing.code = incoming.code`;
    if (!dryRun && delta.inserted + delta.updated > 0) {
      const affected = await tx.$executeRaw`
        INSERT INTO ${table} (${fields}, updated_at)
        SELECT ${values}, CURRENT_TIMESTAMP
        FROM ${incoming} LEFT JOIN ${table} existing ON existing.code = incoming.code
        WHERE existing.code IS NULL OR (${different})
        ON CONFLICT (code) DO UPDATE SET ${updates}, updated_at = EXCLUDED.updated_at`;
      if (affected !== delta.inserted + delta.updated) throw new Error('Jumlah upsert tidak sesuai: ' + dataset.table);
    }
    inserted += delta.inserted;
    updated += delta.updated;
  }
  const after = await counts(tx, table);
  if (!dryRun && (after.total !== before.total + inserted || after.active !== before.active + inserted ||
    after.inactive !== before.inactive)) throw new Error('Jumlah akhir tidak sesuai: ' + dataset.table);
  return {
    table: dataset.table, source: dataset.sourceRows, valid: dataset.rows.length,
    before: before.total, inserted, updated, unchanged: dataset.rows.length - inserted - updated,
    rejected: 0, after: after.total, active: after.active, inactive: after.inactive,
  };
}

async function main() {
  const args = process.argv.slice(2);
  const [scope = 'all', ...rest] = args.filter(arg => !arg.startsWith('--'));
  const flags = args.filter(arg => arg.startsWith('--'));
  if (rest.length || flags.length > 1 || flags.some(flag => !['--validate', '--dry-run'].includes(flag)) ||
    (scope !== 'all' && !Object.hasOwn(groups, scope))) {
    throw new Error('import.ts [all|wilayah|pekerjaan|bahasa|negara] [--validate|--dry-run]');
  }
  const datasets = await load(scope === 'all' ? Object.values(groups).flat() : groups[scope as keyof typeof groups]);
  if (flags.includes('--validate')) {
    console.table(datasets.map(data => ({ table: data.table, source: data.sourceRows, valid: data.rows.length })));
    return;
  }
  const dryRun = flags.includes('--dry-run');
  const prisma = new PrismaClient({ datasourceUrl: targetUrl() });
  try {
    const result = await prisma.$transaction(async tx => {
      const target = await verifyTarget(tx);
      if (!dryRun) {
        const tables = Prisma.raw(datasets.map(dataset => 'public.' + dataset.table).join(', '));
        await tx.$executeRaw`LOCK TABLE ${tables} IN SHARE ROW EXCLUSIVE MODE`;
      }
      const results = [];
      for (const dataset of datasets) results.push(await importDataset(tx, dataset, dryRun));
      return { target, mode: dryRun ? 'dry-run' : 'import', results };
    }, { isolationLevel: dryRun ? 'RepeatableRead' : 'ReadCommitted', timeout: 120_000 });
    console.log(JSON.stringify(result, null, 2));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(error => { console.error(error instanceof Error ? error.message : error); process.exitCode = 1; });
