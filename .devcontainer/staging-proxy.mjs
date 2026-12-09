import { createServer, request } from 'node:http';

const apiPort = 4400;
const webPort = 3300;

createServer((incoming, outgoing) => {
  const path = incoming.url ?? '/';
  if (!path.startsWith('/') || path.startsWith('//')) {
    outgoing.writeHead(400).end();
    return;
  }
  const route = path.split('?', 1)[0];
  const port = route === '/api/v1' || route.startsWith('/api/v1/') ? apiPort : webPort;
  const upstream = request({
    host: '127.0.0.1', port, path, method: incoming.method, headers: incoming.headers,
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
