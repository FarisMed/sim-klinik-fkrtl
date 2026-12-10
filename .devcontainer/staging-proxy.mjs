import { createServer, request } from 'node:http';

const apiPort = 4400;
const webPort = 3300;
const stagingOrigin = new URL(process.env.CORS_ALLOWED_ORIGINS);

createServer((incoming, outgoing) => {
  const path = incoming.url ?? '/';
  if (!path.startsWith('/') || path.startsWith('//')) {
    outgoing.writeHead(400).end();
    return;
  }
  const route = path.split('?', 1)[0];
  const port = route === '/api/v1' || route.startsWith('/api/v1/') ? apiPort : webPort;
  const headers = { ...incoming.headers };
  // Codespaces rewrites the browser origin to its loopback target on same-origin requests.
  if ((headers.origin === 'https://localhost:3000' || headers.origin === 'http://localhost:3000') &&
      headers.host === 'localhost:3000' &&
      headers['x-forwarded-host'] === stagingOrigin.host &&
      headers['x-forwarded-proto'] === 'https' &&
      headers['sec-fetch-site'] === 'same-origin') {
    headers.origin = stagingOrigin.origin;
  }
  const upstream = request({
    host: '127.0.0.1', port, path, method: incoming.method, headers,
  }, (reply) => {
    outgoing.writeHead(reply.statusCode ?? 502, reply.headers);
    reply.pipe(outgoing);
  });
  upstream.on('error', () => {
    if (!outgoing.headersSent) outgoing.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
    outgoing.end('SIM Klinik sedang memulai layanan.');
  });
  outgoing.once('close', () => upstream.destroy());
  incoming.pipe(upstream);
}).listen(3000, '0.0.0.0');
