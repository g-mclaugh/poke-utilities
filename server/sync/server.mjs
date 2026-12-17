// HTTP front for store.mjs. Run: node server.mjs  (PORT, default 8782, bound to 127.0.0.1; SYNC_DIR, default ./data; Caddy proxies /api/sync here)
// The sync code travels in a header, never in the URL, so it stays out of access logs:  Authorization: Sync <code>
//   POST   /api/sync                            -> { code }                    a new, empty saved copy (no header needed)
//   GET    /api/sync?since=<rev>                -> { rev, saved, data } or 204 when the saved copy is still at <rev>
//   PUT    /api/sync   { rev, data, force? }    -> { rev, saved }             409 { error, rev } when the copy moved past `rev`
//   DELETE /api/sync                            -> { deleted }
// Same origin only (the site and the API share pokeutilities.com), so no CORS headers.
import http from 'node:http';
import { pathToFileURL } from 'node:url';
import { Store, SyncError, Counter, LIMITS, normCode } from './store.mjs';

export function makeServer(store, { creates = new Counter(LIMITS.createsPerHour, 3600_000), wrong = new Counter(LIMITS.wrongCodes, 600_000) } = {}) {
  const send = (res, status, body) => {
    res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' });
    res.end(body === undefined ? '' : JSON.stringify(body));
  };
  const readJson = (req) => new Promise((ok, no) => {
    let n = 0; const parts = [];
    // too big: keep reading but drop it, and answer at the end (cutting the connection would make Caddy reply 502 instead of our message).
    // Caddy's own request_body cap (8 MB) stops anything far larger.
    req.on('data', (c) => { n += c.length; if (n <= LIMITS.bodyBytes) parts.push(c); });
    req.on('end', () => { if (n > LIMITS.bodyBytes) return no(new SyncError(413, 'your data is too large to sync (over 4 MB)')); try { ok(JSON.parse(Buffer.concat(parts).toString() || '{}')); } catch { no(new SyncError(400, 'bad json')); } });
    req.on('error', no);
  });
  const server = http.createServer(async (req, res) => {
    try {
      const u = new URL(req.url, 'http://x');
      if (u.pathname.replace(/\/$/, '') !== '/api/sync') return send(res, 404, { error: 'not found' });
      const who = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
      if (req.method === 'POST') {
        if (creates.over(who)) return send(res, 429, { error: 'too many new sync codes from here; try again in an hour' });
        creates.hit(who);
        return send(res, 200, { code: store.create() });
      }
      if (!['GET', 'PUT', 'DELETE'].includes(req.method)) return send(res, 405, { error: 'method not allowed' });
      if (wrong.over(who)) return send(res, 429, { error: 'too many wrong sync codes; wait 10 minutes' });
      const code = normCode(String(req.headers.authorization || '').replace(/^Sync\s+/i, ''));
      const cur = store.get(code);
      if (!cur) { wrong.hit(who); return send(res, 404, { error: 'no saved copy for that sync code' }); }
      if (req.method === 'GET') {
        const since = u.searchParams.get('since');
        if (since !== null && Number(since) === cur.rev) return send(res, 204);
        return send(res, 200, cur);
      }
      if (req.method === 'DELETE') return send(res, 200, { deleted: store.remove(code) });
      const b = await readJson(req);
      try { return send(res, 200, store.put(code, Number(b.rev), b.data, b.force === true)); }
      catch (e) { if (e instanceof SyncError && e.status === 409) return send(res, 409, { error: e.message, rev: store.get(code)?.rev }); throw e; }
    } catch (e) {
      if (!(e instanceof SyncError)) console.error(e);
      send(res, e instanceof SyncError ? e.status : 500, { error: e instanceof SyncError ? e.message : 'server error' });
    }
  });
  const sweeper = setInterval(() => { creates.sweep(); wrong.sweep(); store.writes.sweep(); }, 10 * 60 * 1000); sweeper.unref();
  return server;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 8782), dir = process.env.SYNC_DIR || new URL('./data', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
  makeServer(new Store(dir)).listen(port, '127.0.0.1', () => console.log(`sync listening on 127.0.0.1:${port}, data in ${dir}`));
}
