// Review queue for silhouettes that Dynamax consoles upload by themselves. Nothing here goes into the repo: uploads wait on disk
// until the maintainer fetches, reviews and imports them (dynamax-console tools/fetch_silhouettes.py, review_silhouettes.py, import_silhouettes.py).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

export const LIMITS = { zipBytes: 8 * 1024 * 1024, entries: 400, perIpHour: 12, queueBytes: 400 * 1024 * 1024, queueFiles: 600 };

export class UploadError extends Error { constructor(status, message) { super(message); this.status = status; } }

// Reads only the zip's central directory (no unpacking, so no zip bombs) and returns the entry names + sizes.
export function zipEntries(buf) {
  if (buf.length < 22) throw new UploadError(400, 'not a zip');
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65535); i--) if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  if (eocd < 0) throw new UploadError(400, 'not a zip');
  const n = buf.readUInt16LE(eocd + 10);
  if (n > LIMITS.entries) throw new UploadError(413, 'too many files');
  let p = buf.readUInt32LE(eocd + 16);
  const out = [];
  for (let i = 0; i < n; i++) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== 0x02014b50) throw new UploadError(400, 'broken zip');
    const size = buf.readUInt32LE(p + 24), nl = buf.readUInt16LE(p + 28), xl = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32);
    out.push({ name: buf.toString('utf8', p + 46, p + 46 + nl), size });
    p += 46 + nl + xl + cl;
  }
  return out;
}

const PNG = /^silhouettes\/[A-Za-z0-9 .'\-é♀♂:]+\/(_views\/)?[A-Za-z0-9_.\-]+\.png$/;
export function checkZip(buf) {
  if (buf.length > LIMITS.zipBytes) throw new UploadError(413, 'zip too big');
  const entries = zipEntries(buf);
  let pngs = 0, raw = 0;
  for (const e of entries) {
    raw += e.size;
    if (e.name === 'info.json' || e.name === 'silhouettes/types.json') { if (e.size > 200000) throw new UploadError(400, 'bad zip'); continue; }
    if (!PNG.test(e.name) || e.name.includes('..') || e.size > 400000) throw new UploadError(400, 'unexpected file in zip: ' + e.name.slice(0, 60));
    pngs++;
  }
  if (!pngs) throw new UploadError(400, 'no silhouettes in zip');
  if (raw > 60 * 1024 * 1024) throw new UploadError(413, 'zip too big');
  return pngs;
}

export class Queue {
  constructor(dir) {
    this.dir = dir; this.inbox = path.join(dir, 'inbox'); this.done = path.join(dir, 'done');
    fs.mkdirSync(this.inbox, { recursive: true }); fs.mkdirSync(this.done, { recursive: true });
    this.hits = new Map();
  }
  rateOk(ip, now = Date.now()) {
    const a = (this.hits.get(ip) || []).filter((t) => now - t < 3600e3);
    if (a.length >= LIMITS.perIpHour) { this.hits.set(ip, a); return false; }
    a.push(now); this.hits.set(ip, a); return true;
  }
  list() { return fs.readdirSync(this.inbox).filter((f) => f.endsWith('.zip')).sort(); }
  add(buf, ip) {
    const files = this.list();
    if (files.length >= LIMITS.queueFiles) throw new UploadError(507, 'review queue is full');
    if (files.reduce((s, f) => s + fs.statSync(path.join(this.inbox, f)).size, 0) + buf.length > LIMITS.queueBytes) throw new UploadError(507, 'review queue is full');
    const n = checkZip(buf);
    const sha = crypto.createHash('sha1').update(buf).digest('hex');
    if (files.some((f) => f.includes(sha.slice(0, 12)))) return { id: files.find((f) => f.includes(sha.slice(0, 12))).replace(/\.zip$/, ''), silhouettes: n, duplicate: true };
    const id = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + '_' + sha.slice(0, 12);
    fs.writeFileSync(path.join(this.inbox, id + '.zip'), buf);
    fs.writeFileSync(path.join(this.inbox, id + '.json'), JSON.stringify({ at: new Date().toISOString(), ip: crypto.createHash('sha1').update(ip).digest('hex').slice(0, 8), bytes: buf.length, silhouettes: n }));
    return { id, silhouettes: n };
  }
  file(id) { if (!/^[0-9T]+_[0-9a-f]{12}$/.test(id)) throw new UploadError(400, 'bad id'); return path.join(this.inbox, id + '.zip'); }
  take(id) { const p = this.file(id); if (!fs.existsSync(p)) throw new UploadError(404, 'no such upload'); return fs.readFileSync(p); }
  // after the maintainer reviewed it: out of the queue, kept in done/
  finish(id) {
    const p = this.file(id); if (!fs.existsSync(p)) throw new UploadError(404, 'no such upload');
    fs.renameSync(p, path.join(this.done, id + '.zip')); fs.rmSync(p.replace(/\.zip$/, '.json'), { force: true });
  }
}
