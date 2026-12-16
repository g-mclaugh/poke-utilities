import test from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { Queue, checkZip } from './silhouettes.mjs';
import { makeServer } from './server.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'sil-'));
function zip(files) {
  const d = fs.mkdtempSync(path.join(tmp, 'z-')); const z = path.join(d, 'a.zip');
  for (const [n, c] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(d, n)), { recursive: true }); fs.writeFileSync(path.join(d, n), c); }
  execFileSync('zip', ['-qr', z, ...Object.keys(files)], { cwd: d });
  return fs.readFileSync(z);
}
const good = () => zip({ 'silhouettes/Pikachu/01.png': 'x', 'silhouettes/types.json': '{}', 'info.json': '{}' });

test('accepts an exporter-shaped zip, rejects others', () => {
  assert.equal(checkZip(good()), 1);
  assert.throws(() => checkZip(zip({ 'evil.sh': 'x' })));
  assert.throws(() => checkZip(zip({ 'silhouettes/Pikachu/a.txt': 'x' })));
  assert.throws(() => checkZip(Buffer.from('hello world this is not a zip file')));
});

test('queue: add, dedupe, rate limit, finish', async () => {
  const q = new Queue(path.join(tmp, 'q'));
  const a = q.add(good(), '1.1.1.1'); assert.equal(a.silhouettes, 1);
  assert.ok(q.add(good(), '1.1.1.1').duplicate);
  assert.equal(q.list().length >= 1, true);
  q.finish(a.id); assert.equal(q.list().includes(a.id + '.zip'), false);
  for (let i = 0; i < 12; i++) q.rateOk('9.9.9.9');
  assert.equal(q.rateOk('9.9.9.9'), false);
});

test('http: upload works for anyone, queue only for the maintainer', async () => {
  const q = new Queue(path.join(tmp, 'q2')); const s = makeServer(q, 'tok'); await new Promise((r) => s.listen(0, r));
  const base = 'http://127.0.0.1:' + s.address().port + '/api/silhouettes';
  const up = await fetch(base + '/upload', { method: 'POST', body: good() }); assert.equal(up.status, 200);
  const { id } = await up.json();
  assert.equal((await fetch(base + '/queue')).status, 403);
  const h = { authorization: 'Bearer tok' };
  assert.deepEqual((await (await fetch(base + '/queue', { headers: h })).json()).queue, [id]);
  assert.equal((await fetch(base + '/queue/' + id, { headers: h })).status, 200);
  assert.equal((await fetch(base + '/upload', { method: 'POST', body: 'junk' })).status, 400);
  assert.equal((await fetch(base + '/queue/' + id, { method: 'DELETE', headers: h })).status, 200);
  s.close();
});
