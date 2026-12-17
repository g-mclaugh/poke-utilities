// Progress sync: one saved copy of a person's site data (the same key/value set as the Backup page's file), found by a sync code.
// No accounts: the code is the only key, so it is long (16 characters, 80 bits) and only its SHA-256 is kept on disk.
// Each save bumps `rev`; a save must name the rev it was based on, so a device that is behind gets a 409 instead of overwriting newer data.
import { createHash, randomInt } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I
export const CODE_LEN = 16;
export const LIMITS = {
  dataBytes: 4 * 1024 * 1024, // one person's saved copy
  bodyBytes: 4 * 1024 * 1024 + 64 * 1024,
  keys: 500, keyLen: 200,
  records: 50_000,            // all saved copies together
  writesPerMin: 20,           // per code
  createsPerHour: 10,         // per sender
  wrongCodes: 20,             // per sender per 10 minutes, then 429
};

export class SyncError extends Error { constructor(status, msg) { super(msg); this.status = status; } }

export function newCode() { let c = ''; for (let i = 0; i < CODE_LEN; i++) c += ALPHABET[randomInt(ALPHABET.length)]; return c; }
/** What people type: any case, with or without dashes and spaces. Anything that can't be a code gives ''. */
export function normCode(s) {
  const c = String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return c.length === CODE_LEN && [...c].every((ch) => ALPHABET.includes(ch)) ? c : '';
}

/** The saved data must be a flat object of strings, like the Backup page's `keys`. */
export function checkData(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw new SyncError(400, 'data must be an object');
  const e = Object.entries(d);
  if (e.length > LIMITS.keys) throw new SyncError(413, 'too many entries');
  let n = 0;
  for (const [k, v] of e) {
    if (typeof v !== 'string') throw new SyncError(400, 'every value must be a string');
    if (k.length > LIMITS.keyLen) throw new SyncError(400, 'key too long');
    n += k.length + v.length;
  }
  if (n > LIMITS.dataBytes) throw new SyncError(413, 'your data is too large to sync (over 4 MB)');
}

/** Sliding-window counter per name (sender or code). */
export class Counter {
  constructor(max, windowMs) { this.max = max; this.windowMs = windowMs; this.m = new Map(); }
  over(who, now = Date.now()) { const l = (this.m.get(who) ?? []).filter((t) => now - t < this.windowMs); this.m.set(who, l); return l.length >= this.max; }
  hit(who, now = Date.now()) { const l = this.m.get(who) ?? []; l.push(now); this.m.set(who, l); }
  sweep(now = Date.now()) { for (const [w, l] of this.m) if (!l.some((t) => now - t < this.windowMs)) this.m.delete(w); }
}

export class Store {
  constructor(dir) {
    this.dir = dir;
    fs.mkdirSync(dir, { recursive: true });
    this.count = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).length;
    this.writes = new Counter(LIMITS.writesPerMin, 60_000);
  }
  file(code) { return path.join(this.dir, createHash('sha256').update(code).digest('hex') + '.json'); }
  read(code) {
    try { return JSON.parse(fs.readFileSync(this.file(code), 'utf8')); } catch (e) { if (e.code === 'ENOENT') return null; throw e; }
  }
  write(code, rec) {
    const f = this.file(code), tmp = f + '.' + process.pid + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(rec));
    fs.renameSync(tmp, f); // atomic: a crash leaves the old copy or the new one, never half of one
  }
  create(now = Date.now()) {
    if (this.count >= LIMITS.records) throw new SyncError(503, 'sync is full right now');
    let code;
    do code = newCode(); while (fs.existsSync(this.file(code)));
    this.write(code, { rev: 0, saved: new Date(now).toISOString(), data: {} });
    this.count++;
    return code;
  }
  get(code) { return code ? this.read(code) : null; }
  /** Save `data` over rev `base`. Wrong base: 409 with the current rev, unless `force`. */
  put(code, base, data, force = false, now = Date.now()) {
    const cur = this.get(code);
    if (!cur) throw new SyncError(404, 'no saved copy for that sync code');
    if (!force && base !== cur.rev) throw new SyncError(409, 'the saved copy changed on another device');
    checkData(data);
    if (this.writes.over(code, now)) throw new SyncError(429, 'slow down');
    this.writes.hit(code, now);
    const rec = { rev: cur.rev + 1, saved: new Date(now).toISOString(), data };
    this.write(code, rec);
    return { rev: rec.rev, saved: rec.saved };
  }
  remove(code) {
    try { fs.unlinkSync(this.file(code)); this.count--; return true; } catch (e) { if (e.code === 'ENOENT') return false; throw e; }
  }
}
