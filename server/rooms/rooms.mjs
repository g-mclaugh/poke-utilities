// Dynamax rooms: the state of one raid party, shared by the people in it. No accounts: the room code is the only key.
// Shared facts (map, bosses, results, ...) are patched by any capturer; each key keeps its newest write (by the
// capturer's timestamp, ties go to the later arrival). Each player's own slice (moves, HP, PP, party) is written by that slot only.
import { randomInt, timingSafeEqual } from 'node:crypto';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I
export const LIMITS = { rooms: 200, slots: 4, idleMs: 4 * 3600 * 1000, bodyBytes: 64 * 1024, keys: 64, writesPerMin: 240 };

export function newCode(existing) {
  for (;;) {
    let c = '';
    for (let i = 0; i < 5; i++) c += ALPHABET[randomInt(ALPHABET.length)];
    if (!existing.has(c)) return c;
  }
}

const newKey = () => Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

/** Wrong-key guesses per sender: a separate budget, so guessing at a room's code can never use up the real console's writes. */
export class GuessLimit {
  constructor(max = 12, windowMs = 10 * 60 * 1000) { this.max = max; this.windowMs = windowMs; this.m = new Map(); }
  blocked(who, now = Date.now()) { const l = (this.m.get(who) ?? []).filter((t) => now - t < this.windowMs); this.m.set(who, l); return l.length >= this.max; }
  fail(who, now = Date.now()) { const l = this.m.get(who) ?? []; l.push(now); this.m.set(who, l); }
  sweep(now = Date.now()) { for (const [w, l] of this.m) if (!l.some((t) => now - t < this.windowMs)) this.m.delete(w); }
}

export class Room {
  constructor(code, now = Date.now()) {
    // the code lets anyone read; only a console that has the key can write
    this.code = code; this.key = newKey();
    this.created = now; this.touched = now;
    this.shared = {};      // key -> { v, t, src }
    this.players = {};     // slot -> { v, t }
    this.rev = 0;
    this.listeners = new Set();
    this.hits = []; // recent write times, for the rate limit
  }
  snapshot() {
    const shared = {}; for (const [k, e] of Object.entries(this.shared)) shared[k] = e.v;
    const players = {}; for (const [s, e] of Object.entries(this.players)) players[s] = e.v;
    return { code: this.code, rev: this.rev, shared, players, sources: Object.fromEntries(Object.entries(this.shared).map(([k, e]) => [k, e.src])) };
  }
  keyOk(k) {
    const a = Buffer.from(String(k || '').toUpperCase()), b = Buffer.from(this.key);
    return a.length === b.length && timingSafeEqual(a, b);
  }
  rateOk(now) {
    this.hits = this.hits.filter((t) => now - t < 60000);
    if (this.hits.length >= LIMITS.writesPerMin) return false;
    this.hits.push(now); return true;
  }
  /** patch: { key: value }, src: who sent it, t: the capturer's clock in ms. Returns the keys that changed. */
  patchShared(patch, src, t, now = Date.now()) {
    const keys = Object.keys(patch);
    if (keys.length > LIMITS.keys) throw new RoomError(413, 'too many keys');
    const changed = [];
    for (const k of keys) {
      if (!/^[a-z][A-Za-z0-9_]{0,31}$/.test(k)) throw new RoomError(400, 'bad key ' + k);
      const cur = this.shared[k], tt = Number.isFinite(t) ? Math.min(t, now + 60000) : now; // a wrong clock cannot pin a key forever
      if (cur && tt < cur.t) continue; // an older read loses
      if (cur && JSON.stringify(cur.v) === JSON.stringify(patch[k])) { cur.t = tt; continue; }
      this.shared[k] = { v: patch[k], t: tt, src }; changed.push(k);
    }
    this.touch(now, changed.length > 0); return changed;
  }
  setPlayer(slot, value, t, now = Date.now()) {
    if (!Number.isInteger(slot) || slot < 0 || slot >= LIMITS.slots) throw new RoomError(400, 'slot must be 0-3');
    const tt = Number.isFinite(t) ? Math.min(t, now + 60000) : now, cur = this.players[slot];
    if (cur && tt < cur.t) return false;
    this.players[slot] = { v: value, t: tt }; this.touch(now, true); return true;
  }
  touch(now, changed) {
    this.touched = now;
    if (changed) { this.rev++; const msg = JSON.stringify(this.snapshot()); for (const l of this.listeners) l(msg); }
  }
  expired(now = Date.now()) { return now - this.touched > LIMITS.idleMs; }
}

export class RoomError extends Error { constructor(status, msg) { super(msg); this.status = status; } }

export class Rooms {
  constructor() { this.map = new Map(); }
  create(now = Date.now()) {
    this.sweep(now);
    if (this.map.size >= LIMITS.rooms) throw new RoomError(503, 'too many rooms right now');
    const r = new Room(newCode(this.map), now); this.map.set(r.code, r); return r;
  }
  get(code) { const r = this.map.get(String(code || '').toUpperCase()); return r && !r.expired() ? r : null; }
  sweep(now = Date.now()) { for (const [c, r] of this.map) if (r.expired(now) && r.listeners.size === 0) this.map.delete(c); }
}
