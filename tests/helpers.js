import { IncomingMessage, ServerResponse } from 'node:http';
import { Duplex } from 'node:stream';
import { createDatabase } from '../server/db.js';
import { createApp } from '../server/app.js';

// Exercise the real Express middleware, JSON parser and cookie authentication
// using Node HTTP streams, without opening a network port.
export async function startTestServer(options = {}) {
  const db = createDatabase(':memory:');
  const { app, eventBus } = createApp(db, options);
  return { db, app, eventBus, baseUrl: app, async close() { eventBus.closeAll(); db.close(); } };
}

export function createClient(app) {
  let cookie = '';
  return (path, options = {}) => new Promise((resolve, reject) => {
    const chunks = [];
    const socket = new Duplex({ read() {}, write(chunk, encoding, done) { chunks.push(Buffer.from(chunk)); done(); } });
    const req = new IncomingMessage(socket);
    req.method = options.method || 'GET';
    req.url = path;
    req.headers = { host: 'localhost', ...Object.fromEntries(Object.entries(options.headers || {}).map(([k,v]) => [k.toLowerCase(), v])) };
    if (cookie) req.headers.cookie = cookie;
    const body = options.body === undefined ? null : JSON.stringify(options.body);
    if (body !== null) {
      req.headers['content-type'] = 'application/json';
      req.headers['content-length'] = String(Buffer.byteLength(body));
    }
    const res = new ServerResponse(req);
    res.assignSocket(socket);
    res.on('error', reject);
    res.on('finish', () => {
      const setCookie = res.getHeader('set-cookie');
      if (setCookie) cookie = (Array.isArray(setCookie) ? setCookie[0] : setCookie).split(';')[0];
      const raw = Buffer.concat(chunks).toString();
      const text = raw.slice(raw.indexOf('\r\n\r\n') + 4);
      try { resolve({ status: res.statusCode, data: text ? JSON.parse(text) : {}, headers: res.getHeaders() }); }
      catch (err) { reject(err); }
      socket.destroy();
    });
    if (body !== null) req.push(body);
    req.push(null);
    app(req, res);
  });
}
