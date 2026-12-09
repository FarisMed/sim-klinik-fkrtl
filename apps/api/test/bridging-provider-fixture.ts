import * as assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createCipheriv, createHash, createHmac, randomUUID } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { type IncomingMessage, type ServerResponse } from 'node:http';
import { createServer } from 'node:https';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import * as tls from 'node:tls';
import { compressToEncodedURIComponent } from 'lz-string';

const credentials = {
  consId: 'SIM-TEST',
  secret: 'bpjs-fixture-' + randomUUID(),
  vclaim: 'vclaim-' + randomUUID(),
  antrean: 'antrean-' + randomUUID(),
  clientId: 'SIM-TEST',
  clientSecret: 'ss-fixture-' + randomUUID(),
};
export const fixtureCard = '0000000000123';
export const fixtureBooking = 'SIM-BRIDGING-TEST';
export const fixtureIhs = 'SIM-IHS-PATIENT';

function tlsCredentials() {
  const directory = mkdtempSync(join(tmpdir(), 'sim-klinik-bridging-'));
  const keyPath = join(directory, 'key.pem');
  const certPath = join(directory, 'cert.pem');
  try {
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-sha256',
      '-keyout', keyPath, '-out', certPath, '-days', '1', '-subj', '/CN=127.0.0.1',
      '-addext', 'subjectAltName=IP:127.0.0.1'], { stdio: 'pipe' });
    return { key: readFileSync(keyPath), cert: readFileSync(certPath, 'utf8') };
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

function json(res: ServerResponse, status: number, payload: object, type = 'application/json') {
  res.writeHead(status, { 'Content-Type': type });
  res.end(JSON.stringify(payload));
}

async function body(req: IncomingMessage) {
  let result = '';
  for await (const part of req) {
    result += String(part);
    assert.ok(result.length < 8192, 'payload fixture terlalu besar');
  }
  return result;
}

function authenticateBpjs(req: IncomingMessage, userKey: string) {
  const timestamp = req.headers['x-timestamp'];
  assert.equal(req.headers['x-cons-id'], credentials.consId);
  assert.equal(req.headers.user_key, userKey);
  assert.ok(typeof timestamp === 'string' && /^\d+$/.test(timestamp));
  assert.ok(Math.abs(Date.now() / 1000 - Number(timestamp)) < 60);
  const expected = createHmac('sha256', credentials.secret).update(credentials.consId + '&' + timestamp).digest('base64');
  assert.equal(req.headers['x-signature'], expected);
  return timestamp;
}

export async function startBridgingProvider(nik: string, eventTime: number) {
  const history = { vclaim: 0, rejectedVclaim: 0, tasks: [] as number[], tokens: 0, patientReads: 0 };
  const errors: string[] = [];

  async function route(req: IncomingMessage, res: ServerResponse) {
    const url = new URL(req.url ?? '/', 'https://127.0.0.1');
    if (req.method === 'GET' && url.pathname.startsWith('/vclaim/')) {
      const timestamp = authenticateBpjs(req, credentials.vclaim);
      if (url.pathname === '/vclaim/Rujukan/SIM-NOT-FOUND') {
        history.rejectedVclaim++;
        return json(res, 200, { metaData: { code: '404' }, response: null });
      }
      assert.match(url.pathname, new RegExp('^/vclaim/Peserta/nokartu/' + fixtureCard + '/tglSEP/\\d{4}-\\d{2}-\\d{2}$'));
      history.vclaim++;
      const key = createHash('sha256').update(credentials.consId + credentials.secret + timestamp).digest();
      const cipher = createCipheriv('aes-256-cbc', key, key.subarray(0, 16));
      const compressed = compressToEncodedURIComponent(JSON.stringify({
        peserta: { noKartu: fixtureCard, nama: 'PESERTA SINTETIS' },
      }));
      const encrypted = cipher.update(compressed, 'utf8', 'base64') + cipher.final('base64');
      return json(res, 200, { metaData: { code: '200' }, response: encrypted });
    }

    if (req.method === 'POST' && url.pathname === '/antrean/antrean/updatewaktu') {
      authenticateBpjs(req, credentials.antrean);
      assert.equal(req.headers['content-type'], 'application/json');
      const task = JSON.parse(await body(req));
      assert.ok(task.taskid === 1 || task.taskid === 2);
      assert.deepEqual(task, { kodebooking: fixtureBooking, taskid: task.taskid, waktu: eventTime + task.taskid });
      history.tasks.push(task.taskid);
      if (history.tasks.length === 1) return json(res, 429, { metadata: { code: 429 } });
      if (task.taskid === 2) return json(res, 503, { metadata: { code: 503 } });
      return json(res, 200, { metadata: { code: 200 }, response: null });
    }

    if (req.method === 'POST' && url.pathname === '/oauth2/v1/accesstoken') {
      assert.equal(url.searchParams.get('grant_type'), 'client_credentials');
      assert.equal(req.headers['content-type'], 'application/x-www-form-urlencoded');
      const form = new URLSearchParams(await body(req));
      assert.equal(form.get('client_id'), credentials.clientId);
      assert.equal(form.get('client_secret'), credentials.clientSecret);
      history.tokens++;
      return json(res, 200, { access_token: 'fixture-token-' + history.tokens, expires_in: 300, token_type: 'Bearer' });
    }

    if (req.method === 'GET' && url.pathname === '/fhir-r4/v1/Patient') {
      assert.equal(url.searchParams.get('identifier'), 'https://fhir.kemkes.go.id/id/nik|' + nik);
      assert.equal(req.headers.accept, 'application/fhir+json');
      assert.equal(req.headers.authorization, 'Bearer fixture-token-' + history.tokens);
      history.patientReads++;
      if (history.patientReads === 1) {
        return json(res, 401, { resourceType: 'OperationOutcome' }, 'application/fhir+json');
      }
      return json(res, 200, {
        resourceType: 'Bundle', type: 'searchset', total: 1,
        entry: [{ resource: { resourceType: 'Patient', id: fixtureIhs } }],
      }, 'application/fhir+json');
    }

    errors.push('Rute mock tidak terdaftar');
    json(res, 404, { fixture: 'unknown-route' });
  }

  const certs = tlsCredentials();
  // Node 22 LTS added these CA APIs in v22.19. The pinned Node in .nvmrc includes them.
  const { getCACertificates, setDefaultCACertificates } = tls as typeof tls & {
    getCACertificates(type: 'default'): string[];
    setDefaultCACertificates(certs: string[]): void;
  };
  const originalCas = getCACertificates('default');
  setDefaultCACertificates([...originalCas, certs.cert]);
  const server = createServer(certs, (req, res) => {
    void route(req, res).catch(() => {
      errors.push('Kontrak permintaan mock tidak cocok');
      json(res, 400, { fixture: 'invalid-contract' });
    });
  });
  try {
    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', resolve);
    });
  } catch (error) {
    setDefaultCACertificates(originalCas);
    throw error;
  }
  return {
    origin: 'https://127.0.0.1:' + (server.address() as AddressInfo).port,
    history,
    errors,
    credentials,
    async close() {
      try {
        await new Promise<void>((resolve, reject) => {
          server.close((error) => error ? reject(error) : resolve());
          server.closeAllConnections();
        });
      } finally {
        setDefaultCACertificates(originalCas);
      }
    },
  };
}
