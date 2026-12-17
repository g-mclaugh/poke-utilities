// node --test server/sync/sync.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Store, SyncError, Counter, normCode, checkData, LIMITS, CODE_LEN } from './store.mjs';
import { makeServer } from './server.mjs';

const tmpStore = () => new Store(fs.mkdtempSync(path.join(os.tmpdir(), 'sync-test-')));

test('codes: 16 characters from the alphabet; typing is forgiving', () => {
  const s = tmpStore(); const c = s.create();
  assert.equal(c.length, CODE_LEN);
  assert.equal(normCode(c.toLowerCase().replace(/(.{4})/g, '$1-')), c);
  assert.equal(normCode('ABCD'), '');
  assert.equal(normCode('0000000000000000'), ''); // 0 is not in the alphabet
});
test('only the hash of a code is on disk', () => {
  const s = tmpStore(); const c = s.create();
  const files = fs.readdirSync(s.dir);
  assert.equal(files.length, 1); assert.ok(!files[0].includes(c));
  assert.ok(!fs.readFileSync(path.join(s.dir, files[0]), 'utf8').includes(c));
});
test('saves need the current rev; force overrides', () => {
  const s = tmpStore(); const c = s.create();
  assert.deepEqual(s.put(c, 0, { a: '1' }).rev, 1);
  assert.throws(() => s.put(c, 0, { a: '2' }), (e) => e instanceof SyncError && e.status === 409);
  assert.equal(s.get(c).data.a, '1');
  assert.equal(s.put(c, 0, { a: '3' }, true).rev, 2);
  assert.equal(s.get(c).data.a, '3');
});
test('data shape and size are checked', () => {
  assert.throws(() => checkData([]), SyncError);
  assert.throws(() => checkData({ a: 1 }), SyncError);
  assert.throws(() => checkData({ a: 'x'.repeat(LIMITS.dataBytes + 1) }), SyncError);
  assert.throws(() => checkData(Object.fromEntries(Array.from({ length: LIMITS.keys + 1 }, (_, i) => ['k' + i, '']))), SyncError);
  checkData({ sv_collection: '[]' });
});
test('write rate per code is limited', () => {
  const s = tmpStore(); const c = s.create();
  let rev = 0;
  for (let i = 0; i < LIMITS.writesPerMin; i++) rev = s.put(c, rev, { i: String(i) }, false, 1000).rev;
  assert.throws(() => s.put(c, rev, {}, false, 1000), (e) => e.status === 429);
  assert.equal(s.put(c, rev, {}, false, 1000 + 61_000).rev, rev + 1);
});
test('remove and the record count', () => {
  const s = tmpStore(); const c = s.create(); s.create();
  assert.equal(s.count, 2); assert.equal(s.remove(c), true); assert.equal(s.remove(c), false);
  assert.equal(s.count, 1); assert.equal(new Store(s.dir).count, 1);
});
test('counter window', () => {
  const k = new Counter(2, 100);
  k.hit('a', 0); k.hit('a', 10); assert.ok(k.over('a', 50)); assert.ok(!k.over('a', 111));
});

async function withServer(fn, opts) {
  const srv = makeServer(tmpStore(), opts);
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}/api/sync`;
  try { await fn(base); } finally { srv.close(); }
}
const auth = (c) => ({ authorization: 'Sync ' + c, 'content-type': 'application/json' });

test('http: create, save, read, since, conflict, delete', () => withServer(async (base) => {
  const { code } = await (await fetch(base, { method: 'POST' })).json();
  let r = await fetch(base, { method: 'PUT', headers: auth(code), body: JSON.stringify({ rev: 0, data: { sv_x: '1' } }) });
  assert.equal(r.status, 200); assert.equal((await r.json()).rev, 1);
  r = await fetch(base + '?since=1', { headers: auth(code) }); assert.equal(r.status, 204);
  r = await fetch(base + '?since=0', { headers: auth(code) }); assert.deepEqual((await r.json()).data, { sv_x: '1' });
  r = await fetch(base, { method: 'PUT', headers: auth(code), body: JSON.stringify({ rev: 0, data: {} }) });
  assert.equal(r.status, 409); assert.equal((await r.json()).rev, 1);
  r = await fetch(base, { method: 'DELETE', headers: auth(code) }); assert.deepEqual(await r.json(), { deleted: true });
  r = await fetch(base, { headers: auth(code) }); assert.equal(r.status, 404);
}));
test('http: wrong codes are rate limited, other paths 404', () => withServer(async (base) => {
  for (let i = 0; i < 3; i++) assert.equal((await fetch(base, { headers: auth('ABCDABCDABCDABCD') })).status, 404);
  assert.equal((await fetch(base, { headers: auth('ABCDABCDABCDABCD') })).status, 429);
  assert.equal((await fetch(base.replace('/sync', '/other'))).status, 404);
}, { wrong: new Counter(3, 60_000) }));
test('http: creating codes is rate limited', () => withServer(async (base) => {
  assert.equal((await fetch(base, { method: 'POST' })).status, 200);
  assert.equal((await fetch(base, { method: 'POST' })).status, 429);
}, { creates: new Counter(1, 60_000) }));
test('http: an upload over the limit gets a 413 with a message, not a dropped connection', () => withServer(async (base) => {
  const { code } = await (await fetch(base, { method: 'POST' })).json();
  const r = await fetch(base, { method: 'PUT', headers: auth(code), body: JSON.stringify({ rev: 0, data: { a: 'x'.repeat(LIMITS.bodyBytes + 10) } }) });
  assert.equal(r.status, 413); assert.match((await r.json()).error, /too large/);
}));
