// HTTP front for the silhouette review queue. Run: SIL_DIR=/opt/poke-utilities/silhouettes ADMIN_TOKEN_FILE=... node server.mjs  (PORT, default 8781, 127.0.0.1; Caddy proxies /api/silhouettes here)
//   POST   /api/silhouettes/upload       raw zip body (the console's "Export new silhouettes" zip)  -> { id, silhouettes }   anyone, 12 per IP per hour
//   GET    /api/silhouettes/queue        list of waiting uploads                                     maintainer only (Authorization: Bearer <token>)
//   GET    /api/silhouettes/queue/:id    the zip                                                     maintainer only
//   DELETE /api/silhouettes/queue/:id    reviewed: moves it to done/                                  maintainer only
import http from 'node:http';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { Queue, UploadError, LIMITS } from './silhouettes.mjs';
import { pathToFileURL } from 'node:url';

export function makeServer(queue, token) {
  const send = (res, status, body, type = 'application/json') => { res.writeHead(status, { 'content-type': type, 'cache-control': 'no-store', 'access-control-allow-origin': '*' }); res.end(type === 'application/json' ? JSON.stringify(body) : body); };
  const isAdmin = (req) => {
    if (!token) return false;
    const got = Buffer.from(String(req.headers.authorization || '').replace(/^Bearer /, '')), want = Buffer.from(token);
    return got.length === want.length && crypto.timingSafeEqual(got, want);
  };
  const readBody = (req) => new Promise((ok, no) => {
    let n = 0; const parts = [];
    req.on('data', (c) => { n += c.length; if (n > LIMITS.zipBytes) { no(new UploadError(413, 'zip too big')); req.destroy(); } else parts.push(c); });
    req.on('end', () => ok(Buffer.concat(parts))); req.on('error', no);
  });
  return http.createServer(async (req, res) => {
    try {
      if (req.method === 'OPTIONS') { res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type' }); return res.end(); }
      const parts = new URL(req.url, 'http://x').pathname.split('/').filter(Boolean); // api silhouettes <what> [id]
      if (parts[0] !== 'api' || parts[1] !== 'silhouettes') return send(res, 404, { error: 'not found' });
      if (parts[2] === 'upload' && req.method === 'POST') {
        const ip = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
        if (!queue.rateOk(ip)) return send(res, 429, { error: 'slow down' });
        return send(res, 200, queue.add(await readBody(req), ip));
      }
      if (parts[2] === 'queue') {
        if (!isAdmin(req)) return send(res, 403, { error: 'maintainer only' });
        if (!parts[3] && req.method === 'GET') return send(res, 200, { queue: queue.list().map((f) => f.replace(/\.zip$/, '')) });
        if (parts[3] && req.method === 'GET') return send(res, 200, queue.take(parts[3]), 'application/zip');
        if (parts[3] && req.method === 'DELETE') { queue.finish(parts[3]); return send(res, 200, { ok: true }); }
      }
      send(res, 404, { error: 'not found' });
    } catch (e) { send(res, e instanceof UploadError ? e.status : 500, { error: e instanceof UploadError ? e.message : 'server error' }); }
  });
}

// run directly (node server.mjs): pathToFileURL gives file:///C:/... on Windows, where a plain file:// + path never matched
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 8781);
  const token = process.env.ADMIN_TOKEN_FILE ? fs.readFileSync(process.env.ADMIN_TOKEN_FILE, 'utf8').trim() : '';
  makeServer(new Queue(process.env.SIL_DIR || './queue'), token).listen(port, '127.0.0.1', () => console.log('silhouette queue listening on 127.0.0.1:' + port));
}
