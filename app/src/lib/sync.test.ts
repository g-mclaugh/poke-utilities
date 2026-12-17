import { describe, it, expect } from 'vitest';
import { get } from 'svelte/store';
import { Sync, normCode, formatCode, canonical, hash, SYNC_KEY } from './sync';
import type { StorageLike } from './backup';

class Mem implements StorageLike {
  m = new Map<string, string>();
  get length() { return this.m.size; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
  removeItem(k: string) { this.m.delete(k); }
}

/** The server's rules (server/sync/store.mjs) in memory. */
function fakeServer() {
  const db = new Map<string, { rev: number; saved: string; data: Record<string, string> }>();
  let n = 0;
  const json = (status: number, body?: unknown) => new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  const f = async (url: string | URL | Request, init: RequestInit = {}) => {
    const u = new URL(String(url), 'http://x'), m = init.method ?? 'GET';
    const code = String((init.headers as Record<string, string>)?.authorization ?? '').replace('Sync ', '');
    if (m === 'POST') { const c = 'ABCDEFGHJKLMNP' + String.fromCharCode(65 + Math.floor(n / 26)) + String.fromCharCode(65 + (n++ % 26)); db.set(c, { rev: 0, saved: '', data: {} }); return json(200, { code: c }); }
    const cur = db.get(code); if (!cur) return json(404, { error: 'no saved copy' });
    if (m === 'GET') return u.searchParams.get('since') !== null && Number(u.searchParams.get('since')) === cur.rev ? new Response(null, { status: 204 }) : json(200, cur);
    if (m === 'DELETE') { db.delete(code); return json(200, { deleted: true }); }
    const b = JSON.parse(String(init.body));
    if (!b.force && b.rev !== cur.rev) return json(409, { error: 'changed', rev: cur.rev });
    const rec = { rev: cur.rev + 1, saved: new Date().toISOString(), data: b.data }; db.set(code, rec);
    return json(200, { rev: rec.rev, saved: rec.saved });
  };
  return { db, fetch: f as typeof fetch };
}

function device(srv: ReturnType<typeof fakeServer>) {
  const storage = new Mem(); let reloads = 0;
  const sync = new Sync({ storage, fetch: srv.fetch, reload: () => { reloads++; } });
  return { storage, sync, reloads: () => reloads };
}
const status = (d: ReturnType<typeof device>) => get(d.sync.status);

describe('sync helpers', () => {
  it('codes: typing is forgiving, display has dashes', () => {
    expect(normCode('abcd-efgh jkLM npqr')).toBe('ABCDEFGHJKLMNPQR');
    expect(normCode('ABCD')).toBe('');
    expect(formatCode('ABCDEFGHJKLMNPQR')).toBe('ABCD-EFGH-JKLM-NPQR');
  });
  it('the hash ignores key order', () => {
    expect(hash(canonical({ a: '1', b: '2' }))).toBe(hash(canonical({ b: '2', a: '1' })));
    expect(hash(canonical({ a: '1' }))).not.toBe(hash(canonical({ a: '2' })));
  });
});

describe('sync between two devices', () => {
  it('a new code saves this device; another device with no data loads it', async () => {
    const srv = fakeServer(), a = device(srv), b = device(srv);
    a.storage.setItem('sv_collection', '[{"id":"x"}]');
    a.storage.setItem('dmax.viewer', 'not synced');
    const code = (await a.sync.create())!;
    expect(srv.db.get(code)!.data).toEqual({ sv_collection: '[{"id":"x"}]' });
    b.storage.setItem('sv_usedex', '0'); // default settings only: no question asked
    await b.sync.link(formatCode(code).toLowerCase());
    expect(b.storage.getItem('sv_collection')).toBe('[{"id":"x"}]');
    expect(b.reloads()).toBe(1);
  });

  it('changes go up on tick and come down on check', async () => {
    const srv = fakeServer(), a = device(srv), b = device(srv);
    a.storage.setItem('sv_hunts', '[]');
    const code = (await a.sync.create())!;
    await b.sync.link(code);
    a.storage.setItem('sv_hunts', '[{"n":1}]');
    await a.sync.tick();
    expect(srv.db.get(code)!.rev).toBe(2);
    await a.sync.tick(); // nothing changed: no save
    expect(srv.db.get(code)!.rev).toBe(2);
    await b.sync.check();
    expect(b.storage.getItem('sv_hunts')).toBe('[{"n":1}]');
    expect(b.reloads()).toBe(2);
  });

  it('both changed: nothing is overwritten until the person picks', async () => {
    const srv = fakeServer(), a = device(srv), b = device(srv);
    a.storage.setItem('sv_notes', '{}');
    const code = (await a.sync.create())!;
    await b.sync.link(code);
    a.storage.setItem('sv_notes', '{"a":"from A"}'); await a.sync.tick();
    b.storage.setItem('sv_notes', '{"b":"from B"}'); await b.sync.tick(); // 409 -> conflict
    expect(status(b).kind).toBe('conflict');
    expect(b.storage.getItem('sv_notes')).toBe('{"b":"from B"}');
    expect(srv.db.get(code)!.data.sv_notes).toBe('{"a":"from A"}');
    await b.sync.tick(); // the loop waits for the answer
    expect(srv.db.get(code)!.data.sv_notes).toBe('{"a":"from A"}');
    await b.sync.resolve('device');
    expect(srv.db.get(code)!.data.sv_notes).toBe('{"b":"from B"}');
    expect(status(b).kind).toBe('ok');
  });

  it('linking a device that has its own data asks first; "saved" loads it', async () => {
    const srv = fakeServer(), a = device(srv), b = device(srv);
    a.storage.setItem('sv_collection', '[{"id":"a"}]');
    const code = (await a.sync.create())!;
    b.storage.setItem('sv_collection', '[{"id":"b"}]');
    await b.sync.link(code);
    expect(status(b).kind).toBe('conflict');
    await b.sync.resolve('saved');
    expect(b.storage.getItem('sv_collection')).toBe('[{"id":"a"}]');
  });

  it('a bad code is refused; erasing removes the saved copy; the other device sees it is gone', async () => {
    const srv = fakeServer(), a = device(srv), b = device(srv);
    await b.sync.link('ZZZZ-ZZZZ-ZZZZ-ZZZZ');
    expect(status(b)).toMatchObject({ kind: 'error' });
    expect(b.storage.getItem(SYNC_KEY)).toBeNull();
    a.storage.setItem('sv_hunts', '[]');
    const code = (await a.sync.create())!;
    await b.sync.link(code);
    await a.sync.unlink(true);
    expect(srv.db.size).toBe(0);
    expect(a.sync.state()).toBeNull();
    await b.sync.check();
    expect(status(b).kind).toBe('gone');
  });

  it('another tab loading a newer copy reloads this one', () => {
    const srv = fakeServer(), a = device(srv);
    a.sync.onStorage({ key: SYNC_KEY, oldValue: '{"code":"X","applied":1}', newValue: '{"code":"X","applied":2}' });
    expect(a.reloads()).toBe(1);
    a.sync.onStorage({ key: SYNC_KEY, oldValue: '{"code":"X","rev":1}', newValue: '{"code":"X","rev":2}' });
    expect(a.reloads()).toBe(1);
  });
});
