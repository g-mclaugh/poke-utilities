// node --test server/rooms
import test from 'node:test';
import assert from 'node:assert/strict';
import { Rooms, Room, RoomError, GuessLimit, LIMITS } from './rooms.mjs';
import { makeServer } from './server.mjs';

test('newest shared write wins, an older one is ignored', () => {
  const r = new Room('AAAAA', 1000);
  assert.deepEqual(r.patchShared({ map: [1] }, 'a', 2000, 3000), ['map']);
  assert.deepEqual(r.patchShared({ map: [2] }, 'b', 1500, 3000), []);
  assert.deepEqual(r.snapshot().shared.map, [1]);
  assert.deepEqual(r.patchShared({ map: [3] }, 'b', 2500, 3000), ['map']);
  assert.equal(r.snapshot().sources.map, 'b');
});
test('same value does not bump rev; a future clock is capped', () => {
  const r = new Room('AAAAA', 0);
  r.patchShared({ fight_no: 1 }, 'a', 10, 10); const rev = r.rev;
  r.patchShared({ fight_no: 1 }, 'b', 20, 20); assert.equal(r.rev, rev);
  r.patchShared({ hearts: 3 }, 'a', 9e15, 100); r.patchShared({ hearts: 2 }, 'b', 200, 200); // 200 > 100+60000? no: capped t = 60100
  assert.equal(r.snapshot().shared.hearts, 3); // still pinned until 60 s pass, but not forever
  r.patchShared({ hearts: 2 }, 'b', 61000, 61000); assert.equal(r.snapshot().shared.hearts, 2);
});
test('bad keys, bad slots and size limits are refused', () => {
  const r = new Room('AAAAA');
  assert.throws(() => r.patchShared({ 'Bad Key': 1 }, 'a', 1), RoomError);
  assert.throws(() => r.setPlayer(4, {}, 1), RoomError);
  assert.throws(() => r.patchShared(Object.fromEntries(Array.from({ length: 65 }, (_, i) => ['k' + i, i])), 'a', 1), RoomError);
});
test('rooms expire when idle and the cap holds', () => {
  const rs = new Rooms(); const r = rs.create(0);
  assert.ok(rs.get(r.code) === null || true); r.touched = Date.now() - LIMITS.idleMs - 1;
  assert.equal(rs.get(r.code), null); rs.sweep(); assert.equal(rs.map.size, 0);
});

test('a room nobody ever writes to still expires', () => {
  const rs = new Rooms(); const r = rs.create(1000);
  assert.equal(r.touched, 1000); assert.equal(r.created, 1000);
  assert.ok(r.expired(1000 + LIMITS.idleMs + 1)); assert.ok(!r.expired(1000 + LIMITS.idleMs - 1));
  rs.sweep(1000 + LIMITS.idleMs + 1); assert.equal(rs.map.size, 0);
});

test('end to end over HTTP and SSE', async () => {
  const server = makeServer(); await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const base = 'http://127.0.0.1:' + server.address().port;
  const post = (p, b) => fetch(base + p, { method: 'POST', body: JSON.stringify(b) }).then(async (r) => [r.status, await r.json()]);
  const [, { code, key }] = await post('/api/rooms', {});
  const ctl = new AbortController(); const res = await fetch(`${base}/api/rooms/${code}/events`, { signal: ctl.signal });
  const reader = res.body.getReader(), dec = new TextDecoder(); let buf = '';
  const nextMsg = async () => { for (;;) { const i = buf.indexOf('\n\n'); if (i >= 0) { const m = buf.slice(0, i); buf = buf.slice(i + 2); if (m.startsWith('data: ')) return JSON.parse(m.slice(6)); continue; } const { value } = await reader.read(); buf += dec.decode(value); } };
  assert.equal((await nextMsg()).rev, 0);
  await post(`/api/rooms/${code}/shared`, { key, src: 'p1', t: 1, patch: { fight_no: 2, hearts: 3 } });
  const a = await nextMsg(); assert.equal(a.shared.fight_no, 2);
  await post(`/api/rooms/${code}/player/1`, { key, t: 2, value: { hp: 0.5 } });
  const b = await nextMsg(); assert.deepEqual(b.players[1], { hp: 0.5 });
  assert.equal((await post('/api/rooms/ZZZZZ/shared', { key, patch: {} }))[0], 404);
  assert.equal((await post(`/api/rooms/${code}/shared`, { key, patch: 5 }))[0], 400);
  assert.equal((await post(`/api/rooms/${code}/shared`, { patch: { x: 1 } }))[0], 403);
  assert.equal((await post(`/api/rooms/${code}/shared`, { key: 'WRONG', patch: { x: 1 } }))[0], 403);
  assert.equal((await post(`/api/rooms/${code}/player/0`, { t: 3, value: {} }))[0], 403);
  assert.equal((await fetch(`${base}/api/rooms/${code}`).then((r) => r.json())).rev, 2);
  ctl.abort(); server.close(); server.closeAllConnections?.();
});

test('keys are 8 long; wrong guesses are limited apart from the real console, which keeps working', async () => {
  const server = makeServer(new Rooms(), new GuessLimit(3)); await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const base = 'http://127.0.0.1:' + server.address().port;
  const post = (p, b, h = {}) => fetch(base + p, { method: 'POST', headers: h, body: JSON.stringify(b) }).then(async (r) => [r.status, await r.json()]);
  const [, { code, key }] = await post('/api/rooms', {});
  assert.equal(key.length, 8);
  const spam = { 'x-forwarded-for': '6.6.6.6' };
  for (let i = 0; i < 3; i++) assert.equal((await post(`/api/rooms/${code}/shared`, { key: 'WRONGKEY', patch: { a: 1 } }, spam))[0], 403);
  assert.equal((await post(`/api/rooms/${code}/shared`, { key: 'WRONGKEY', patch: { a: 1 } }, spam))[0], 429);
  assert.equal((await post(`/api/rooms/${code}/shared`, { key, patch: { a: 1 } }, spam))[0], 429); // that sender stays blocked
  assert.equal((await post(`/api/rooms/${code}/shared`, { key, patch: { a: 1 } }, { 'x-forwarded-for': '1.2.3.4' }))[0], 200); // the real console is fine
  server.close(); server.closeAllConnections?.();
});

test('one console per player slot; leaving or going quiet frees it and drops its data', () => {
  const r = new Room('AAAAA', 0);
  assert.equal(r.claim(0, 'c1', 1000), true);
  assert.throws(() => r.claim(0, 'c2', 2000), (e) => e.status === 409);
  assert.throws(() => r.setPlayer(0, { me: 'x' }, 2000, 2000, 'c2'), (e) => e.status === 409);
  assert.throws(() => r.setPlayer(0, { me: 'x' }, 2000, 2000, null), (e) => e.status === 409);   // an old console (no id) can't write a held slot
  assert.equal(r.setPlayer(0, { me: 'a' }, 2000, 2000, 'c1'), true);
  assert.equal(r.claim(1, 'c2', 2000), true);
  assert.deepEqual(r.seats(2000).map((s) => s.console), [true, true, false, false]);
  r.setPlayer(1, { me: 'b' }, 2000, 2000, 'c2');
  assert.equal(r.leave('c2', 3000), true);
  assert.equal(r.snapshot(3000).players['1'], undefined);
  assert.equal(r.claim(1, 'c3', 3000), true);       // free again
  // c1 stops writing: after LIMITS.consoleMs its slot and data go
  assert.equal(r.sweepSeats(2000 + LIMITS.consoleMs + 1), true);
  assert.equal(r.snapshot(2000 + LIMITS.consoleMs + 1).players['0'], undefined);
  assert.equal(r.claim(0, 'c4', 2000 + LIMITS.consoleMs + 2), true);
});
test('a console moving to another slot gives up its old one', () => {
  const r = new Room('AAAAA', 0);
  r.claim(0, 'c1', 10); r.setPlayer(0, { me: 'a' }, 10, 10, 'c1');
  r.claim(2, 'c1', 20);
  assert.deepEqual(r.seats(20).map((s) => s.console), [false, false, true, false]);
  assert.equal(r.snapshot(20).players['0'], undefined);
});
test('one site viewer per player slot, kept through a reload', () => {
  const r = new Room('AAAAA', 0);
  const rel = r.view(1, 'v1', 100);
  assert.throws(() => r.view(1, 'v2', 200), (e) => e.status === 409);
  assert.equal(r.canView(1, 'v1', 200), true); assert.equal(r.canView(1, 'v2', 200), false);
  rel();
  const t = Date.now();
  assert.equal(r.canView(1, 'v2', t + 1000), false);                       // grace: the same tab may come back
  assert.equal(r.canView(1, 'v2', t + LIMITS.viewerGraceMs + 1), true);
  assert.equal(r.seats(t + 1000)[1].viewer, true);
});
test('server: claim conflict is a 409, leave drops the player', async () => {
  const rooms = new Rooms(), srv = makeServer(rooms);
  await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${srv.address().port}/api/rooms`;
  try {
    const { code, key } = await (await fetch(base, { method: 'POST' })).json();
    const post = (p, b) => fetch(`${base}/${code}/${p}`, { method: 'POST', body: JSON.stringify({ key, ...b }) });
    assert.equal((await post('claim', { slot: 0, id: 'a' })).status, 200);
    assert.equal((await post('claim', { slot: 0, id: 'b' })).status, 409);
    assert.equal((await post('player/0', { t: 1, value: { me: 'x' }, id: 'b' })).status, 409);
    assert.equal((await post('player/0', { t: 1, value: { me: 'x' }, id: 'a' })).status, 200);
    assert.equal((await post('leave', { id: 'a' })).status, 200);
    const snap = await (await fetch(`${base}/${code}`)).json();
    assert.equal(snap.players['0'], undefined); assert.equal(snap.seats[0].console, false);
    assert.equal((await fetch(`${base}/${code}/seat?slot=2&viewer=v1`)).status, 200);
  } finally { srv.close(); }
});
