// A local teaching fixture, not a production CRM or warehouse service.
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

export function createDemoServer() {
  let crmCalls = 0;
  const deliveries = [];
  return createServer(async (request, response) => {
    const reply = (status, body) => {
      response.writeHead(status, { 'Content-Type': 'application/json' });
      response.end(JSON.stringify(body));
    };
    if (request.method === 'GET' && request.url === '/deliveries') return reply(200, deliveries);
    if (request.method === 'GET' && request.url === '/stats') return reply(200, { crmCalls, deliveries: deliveries.length });
    if (request.method !== 'POST' || !['/crm/orders', '/deliveries'].includes(request.url))
      return reply(404, { error: 'Use POST /crm/orders, POST /deliveries or GET /deliveries.' });
    try {
      const chunks = [];
      let bytes = 0;
      for await (const chunk of request) {
        bytes += chunk.length;
        if (bytes > 65536) return reply(413, { error: 'This demo accepts at most 64 KiB.' });
        chunks.push(chunk);
      }
      const body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if (request.url === '/crm/orders') {
        if (!body?.externalId || !body?.email) return reply(400, { error: 'externalId and email are required.' });
        crmCalls++;
        return reply(201, { id: `crm-${body.externalId}` });
      }
      if (deliveries.length >= 100) return reply(409, { error: 'Restart the demo to clear its 100-delivery limit.' });
      deliveries.push(body);
      return reply(202, { accepted: true });
    } catch (error) {
      if (!response.headersSent) reply(400, { error: error instanceof SyntaxError ? 'Invalid JSON.' : 'Request could not be read.' });
    }
  });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createDemoServer();
  server.on('error', error => { console.error(error.message); process.exitCode = 1; });
  server.listen(4010, '127.0.0.1', () => {
    console.log('Demo CRM and warehouse: http://127.0.0.1:4010');
    console.log('Inspect received orders: http://127.0.0.1:4010/deliveries');
    console.log('Synthetic data only. Ctrl+C stops the server and clears its memory.');
  });
}
