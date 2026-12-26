import assert from 'node:assert/strict';
import { mkdtempSync, rmdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { spawnSync } from 'node:child_process';
import { requireUatDatabase, runtimeEnvironment, assertNoEnvFiles } from '../../../web/test/browser/environment.mjs';
import { expectedMigrationExecutables, verifyDatabase, verifyFixtures, verifyIdentity } from './database-safety.mjs';
import { requireIntegratedUrl } from './integrated-target.mjs';

const directory = fileURLToPath(new URL('../../', import.meta.url));
const url = 'postgresql://simklinik_uat:simklinik_uat_only@127.0.0.1:55432/simklinik_browser_uat?schema=public';
const identity = { name: 'simklinik_browser_uat', owner: 'simklinik_uat', version: 160011, marker: 'simklinik-browser-uat' };

test('Integrated mode requires its own marked target and refuses cross-mode identities', () => {
  const integrated = { name: 'sim_klinik_integrated_uat', owner: 'integrated_uat', databaseOwner: 'integrated_uat',
    marker: 'simklinik-integrated-uat', version: 160016, schema: 'public', port: 5432 };
  assert.doesNotThrow(() => verifyIdentity(integrated, 'integrated'));
  assert.throws(() => verifyIdentity(integrated));
  assert.throws(() => verifyIdentity(identity, 'integrated'));
  for (const override of [{ marker: null }, { port: 55432 }, { databaseOwner: 'other' }, { schema: 'other' }]) {
    assert.throws(() => verifyIdentity({ ...integrated, ...override }, 'integrated'));
  }
  const integratedUrl = 'postgresql://integrated_uat:synthetic@127.0.0.1:55432/sim_klinik_integrated_uat?schema=public';
  assert.equal(requireIntegratedUrl({ UAT_INTEGRATED_DATABASE_URL: integratedUrl }), integratedUrl);
  for (const invalid of [url, integratedUrl.replace('127.0.0.1', '192.0.2.1'), integratedUrl.replace('integrated_uat:', 'other:'), integratedUrl.replace('55432', '5432')]) {
    assert.throws(() => requireIntegratedUrl({ UAT_INTEGRATED_DATABASE_URL: invalid }));
  }
  assert.throws(() => requireIntegratedUrl({ UAT_INTEGRATED_DATABASE_URL: integratedUrl, DATABASE_URL: url }));
});

test('Schema verification includes EMR and patient master executable objects', () => {
  const { routines, triggers } = expectedMigrationExecutables(directory);
  assert.equal(routines.length, 23);
  assert.equal(triggers.length, 88);
  assert.deepEqual(triggers.filter(t => t.routine === 'cln_guard_usg_image').map(t => t.name).sort(),
    ['usg_document_identity', 'usg_document_scope', 'usg_image_scope', 'usg_private_retention']);
  assert.deepEqual(routines.find(r => r.name === 'e02_check_scope').config, ['search_path=pg_catalog, public']);
  assert.deepEqual(triggers.find(t => t.name === 'pat_check_jkn_member_number').columns, ['payer_id', 'member_number']);
  assert.deepEqual(triggers.find(t => t.name === 'e02_scope' && t.table === 'cln_pregnancy_datings').args,
    ['pregnancy_episode_id', 'source_encounter_id', 'supersedes_id']);
});

for (const [id, value] of [
  ['01', 'invalid'], ['02', url.replace('127.0.0.1', '192.0.2.1')],
  ['03', url.replace('/simklinik_browser_uat', '/other')], ['04', url.replace('//simklinik_uat:', '//other:')],
]) test(`DB-SAFE-${id} rejects an unexpected URL`, () => assert.throws(() => requireUatDatabase({ UAT_DATABASE_URL: value })));

test('DB-SAFE-05/06 rejects invalid server identity', () => {
  for (const override of [{ name: 'other' }, { owner: 'other' }, { marker: null }, { version: 150000 }, { version: 170000 }]) {
    assert.throws(() => verifyIdentity({ ...identity, ...override }));
  }
});

function database(queries, occupiedTable) {
  return {
    $transaction: async (check) => check({
      $executeRaw: async ([sql]) => assert.match(sql, /^SET (TRANSACTION READ ONLY|LOCAL search_path = pg_catalog)$/),
      $queryRaw: async ([sql]) => {
        assert.match(sql.trim(), /^SELECT /);
        assert.ok(queries.length);
        return queries.shift();
      },
      $queryRawUnsafe: async (sql) => {
        const table = /^SELECT EXISTS \(SELECT 1 FROM public\."([a-z_]+)"\) AS found$/.exec(sql);
        assert.ok(table, 'fixture verification must use an existence query');
        return [{ found: table[1] === occupiedTable }];
      },
    }),
  };
}

test('DB-SAFE-07 rejects data in a non-fixture table with read-only operations', async () => {
  for (const table of ['core_auth_sessions', 'core_unit_assignments']) {
    await assert.rejects(verifyFixtures(database([], table), null, directory), /could not be verified/);
  }
});

test('DB-SAFE-08 recognizes a fresh marked database', async () => {
  assert.equal(await verifyDatabase(database([[identity], [{ found: false }], []]), directory), true);
});

test('DB-SAFE-10 rejects an unknown table or executable object with read-only operations', async () => {
  await assert.rejects(verifyDatabase(database([[identity], [{ found: false }], [
    { name: 'unexpected', kind: 'r', persistence: 'p' },
  ]]), directory), /could not be verified/);
  await assert.rejects(verifyDatabase(database([[identity], [{ found: true }]]), directory), /could not be verified/);
});

test('ENV-01 through ENV-05 isolate synthetic sentinel values', () => {
  const sentinels = {
    DATABASE_URL: 'synthetic-production-url', BPJS_CLIENT_SECRET: 'sentinel',
    SATUSEHAT_CLIENT_SECRET: 'sentinel', OPENAI_API_KEY: 'sentinel',
    BPJS_BRIDGE_MODE: 'LIVE_BPJS', SATUSEHAT_BASE_URL: 'https://example.invalid', HTTPS_PROXY: 'sentinel',
    NODE_OPTIONS: 'sentinel', NEXT_PUBLIC_API_URL: 'https://example.invalid',
  };
  assert.throws(() => requireUatDatabase({ UAT_DATABASE_URL: url, ...sentinels }));
  assert.deepEqual(runtimeEnvironment({ Path: 'synthetic-path', TEMP: 'synthetic-temp', ...sentinels }),
    { Path: 'synthetic-path', TEMP: 'synthetic-temp' });
});

test('ENV-06 rejects local files without loading their contents', () => {
  const temporary = mkdtempSync(join(tmpdir(), 'browser-uat-env-'));
  try {
    assertNoEnvFiles(temporary);
    writeFileSync(join(temporary, '.env.production.local'), 'OPENAI_API_KEY=synthetic-sentinel');
    assert.throws(() => assertNoEnvFiles(temporary), /refuses environment file/);
  } finally {
    rmSync(join(temporary, '.env.production.local'), { force: true });
    rmdirSync(temporary);
  }
});

test('NET-03 through NET-06 reject HTTP and fetch to synthetic destinations', () => {
  const network = new URL('./network.mjs', import.meta.url).href;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', `
    import assert from 'node:assert/strict';
    import http from 'node:http';
    import { restrictNodeSockets } from ${JSON.stringify(network)};
    restrictNodeSockets();
    for (const host of ['service', 'bpjs', 'satusehat', 'ai']) {
      const url = 'http://' + host + '.example.invalid:8123';
      assert.throws(() => http.get(url), { code: 'UAT_EGRESS_BLOCKED' });
      await assert.rejects(fetch(url), (error) => error.cause?.code === 'UAT_EGRESS_BLOCKED');
    }
  `], { encoding: 'utf8', env: runtimeEnvironment() });
  assert.equal(result.status, 0, result.stderr);
});
