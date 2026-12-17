// HTTP + server-sent events front for rooms.mjs. Run: node server.mjs  (PORT, default 8780, bound to 127.0.0.1; Caddy proxies /api/rooms here)
//   POST /api/rooms                      -> { code, key }                  start a room; `code` is what viewers use (read only), `key` lets a console write
//   (both writes below need `key` in the body, else 403)
//   GET  /api/rooms/:code                -> snapshot
//   GET  /api/rooms/:code/events         -> SSE: a full snapshot now and after every change
//   POST /api/rooms/:code/shared         { src, t, patch: {key: value} }   shared facts (map, bosses, results, hearts, ...)
//   POST /api/rooms/:code/player/:slot   { t, value, id }                  one player's own slice (only from the console holding the slot)
//   POST /api/rooms/:code/claim          { slot, id }                      a console takes or keeps a player slot (409: another console has it)
//   POST /api/rooms/:code/leave          { id }                            a console leaves: its slot and that player's data are dropped
//   GET  /api/rooms/:code/seat?slot=&viewer=   -> { ok } or 409             may this viewer be that player on the site?
//   the events stream takes ?slot=&viewer= too: the viewer then holds that slot while the stream is open
import http from 'node:http';
import { Rooms, RoomError, GuessLimit, LIMITS } from './rooms.mjs';
import { pathToFileURL } from 'node:url';

export function makeServer(rooms = new Rooms(), guesses = new GuessLimit()) {
  const send = (res, status, body) => { res.writeHead(status, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' }); res.end(JSON.stringify(body)); };
  const readJson = (req) => new Promise((ok, no) => {
    let n = 0; const parts = [];
    req.on('data', (c) => { n += c.length; if (n > LIMITS.bodyBytes) { no(new RoomError(413, 'too big')); req.destroy(); } else parts.push(c); });
    req.on('end', () => { try { ok(JSON.parse(Buffer.concat(parts).toString() || '{}')); } catch { no(new RoomError(400, 'bad json')); } });
    req.on('error', no);
  });
  const server = http.createServer(async (req, res) => {
    try {
      if (req.method === 'OPTIONS') { res.writeHead(204, { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET,POST', 'access-control-allow-headers': 'content-type' }); return res.end(); }
      const parts = new URL(req.url, 'http://x').pathname.split('/').filter(Boolean); // api rooms [code] [what] [slot]
      if (parts[0] !== 'api' || parts[1] !== 'rooms') return send(res, 404, { error: 'not found' });
      if (parts.length === 2 && req.method === 'POST') { const r = rooms.create(); return send(res, 200, { code: r.code, key: r.key }); }
      const room = rooms.get(parts[2]);
      if (!room) return send(res, 404, { error: 'no such room (it may have expired)' });
      if (parts.length === 3 && req.method === 'GET') return send(res, 200, room.snapshot());
      const q = new URL(req.url, 'http://x').searchParams;
      const vslot = q.get('slot') != null && q.get('slot') !== '' ? Number(q.get('slot')) : null, vid = q.get('viewer') || '';
      if (parts[3] === 'seat' && req.method === 'GET') {
        if (vslot == null || !room.canView(vslot, vid)) return send(res, 409, { error: `someone else in this room is already viewing as player ${(vslot ?? 0) + 1}` });
        return send(res, 200, { ok: true });
      }
      if (parts[3] === 'events' && req.method === 'GET') {
        const release = vslot != null ? room.view(vslot, vid) : null;   // throws 409 before the stream starts when the slot is taken
        res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'access-control-allow-origin': '*', 'x-accel-buffering': 'no' });
        const push = (m) => res.write('data: ' + m + '\n\n');
        push(JSON.stringify(room.snapshot()));
        room.listeners.add(push);
        const beat = setInterval(() => res.write(': ping\n\n'), 20000);
        req.on('close', () => { clearInterval(beat); room.listeners.delete(push); release?.(); });
        return;
      }
      if (req.method === 'POST' && ['shared', 'player', 'claim', 'leave'].includes(parts[3])) {
        const who = String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
        if (guesses.blocked(who)) return send(res, 429, { error: 'too many wrong keys' });
        const b = await readJson(req);
        if (!room.keyOk(b.key)) { guesses.fail(who); throw new RoomError(403, 'only a console with this room\'s key can send data'); }
        if (!room.rateOk(Date.now())) return send(res, 429, { error: 'slow down' });
        if (parts[3] === 'shared') {
          if (!b.patch || typeof b.patch !== 'object' || Array.isArray(b.patch)) throw new RoomError(400, 'patch must be an object');
          return send(res, 200, { changed: room.patchShared(b.patch, String(b.src || '').slice(0, 40), Number(b.t)) });
        }
        if (parts[3] === 'claim') return send(res, 200, { ok: room.claim(Number(b.slot), b.id) });
        if (parts[3] === 'leave') return send(res, 200, { left: room.leave(b.id) });
        return send(res, 200, { applied: room.setPlayer(Number(parts[4]), b.value, Number(b.t), Date.now(), b.id ? String(b.id).slice(0, 40) : null) });
      }
      send(res, 404, { error: 'not found' });
    } catch (e) { send(res, e instanceof RoomError ? e.status : 500, { error: e instanceof RoomError ? e.message : 'server error' }); }
  });
  const sweeper = setInterval(() => { rooms.sweep(); guesses.sweep(); }, 10 * 60 * 1000); sweeper.unref();
  // a console that stopped without leaving (closed, crashed, offline) frees its slot after LIMITS.consoleMs: the site sees it go
  const seats = setInterval(() => { for (const r of rooms.map.values()) r.sweepSeats(); }, 5000); seats.unref();
  return server;
}

// run directly (node server.mjs): pathToFileURL gives file:///C:/... on Windows, where a plain file:// + path never matched
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const port = Number(process.env.PORT || 8780);
  makeServer().listen(port, '127.0.0.1', () => console.log('rooms listening on 127.0.0.1:' + port));
}
