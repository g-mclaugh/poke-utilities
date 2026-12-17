/**
 * Progress sync: keeps a saved copy of everything the Backup page would export on the site's server (server/sync), under a sync code.
 * No accounts: the code is the key. Enter it on another device to get the same data there.
 *
 * How it stays safe:
 *   - every 15 s (and when the tab is hidden) this device's data is compared with what it last synced; if it changed, it is saved
 *     over the server's copy, naming the rev it was based on. If another device saved since, the server says 409 and nothing is lost.
 *   - when the page opens or comes back into view, a newer server copy is loaded, but only if this device has no unsynced changes;
 *     if both changed, the person picks which one to keep (`conflict`).
 *   - loading works like a restore from a backup file (same checks, same import), then reloads the page so every tool reads it.
 *     Other open tabs reload too, so none of them writes its old data back.
 */
import { get, writable, type Readable } from 'svelte/store';
import { exportAll, importAll, parseBackup, BACKUP_APP, BACKUP_FORMAT, hasContent, summarize, type StorageLike } from './backup';

export const SYNC_KEY = 'pu_sync';
export const CODE_LEN = 16;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** What this device remembers: the code, and the server rev + data hash of its last successful sync. */
export interface SyncState { code: string; rev: number; hash: string; at: number; applied?: number }
export interface Remote { rev: number; saved: string; data: Record<string, string> }
export type Status =
  | { kind: 'off' }
  | { kind: 'ok'; at: number }
  | { kind: 'busy' }
  | { kind: 'conflict'; remote: Remote }
  | { kind: 'gone' }
  | { kind: 'error'; text: string };

export const normCode = (s: string) => {
  const c = s.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return c.length === CODE_LEN && [...c].every((ch) => ALPHABET.includes(ch)) ? c : '';
};
export const formatCode = (c: string) => c.replace(/(.{4})(?=.)/g, '$1-');

/** The data in a fixed order, so the same data always gives the same hash. */
export const canonical = (keys: Record<string, string>) => JSON.stringify(Object.keys(keys).sort().map((k) => [k, keys[k]]));
/** cyrb53: a fast 53-bit string hash; only used to notice changes, not for security. */
export function hash(s: string): string {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}
const hashKeys = (k: Record<string, string>) => hash(canonical(k));

class HttpError extends Error { constructor(public status: number, msg: string, public body?: any) { super(msg); } }

export interface Deps { storage: StorageLike; fetch: typeof fetch; reload: () => void; base?: string; now?: () => number }

export class Sync {
  private st = writable<Status>({ kind: 'off' });
  readonly status: Readable<Status> = { subscribe: this.st.subscribe };
  private running = false;
  constructor(private d: Deps) { if (this.state()) this.st.set({ kind: 'ok', at: this.state()!.at }); }

  state(): SyncState | null {
    try { const s = JSON.parse(this.d.storage.getItem(SYNC_KEY) || 'null'); return s && typeof s.code === 'string' ? s : null; } catch { return null; }
  }
  private save(s: SyncState | null) { if (s) this.d.storage.setItem(SYNC_KEY, JSON.stringify(s)); else this.d.storage.removeItem(SYNC_KEY); }
  private now() { return (this.d.now ?? Date.now)(); }
  private local() { return exportAll(this.d.storage).keys; }

  private async api(method: string, code: string | null, opts: { body?: unknown; since?: number } = {}): Promise<{ status: number; body: any }> {
    const headers: Record<string, string> = {};
    if (code) headers.authorization = 'Sync ' + code;
    if (opts.body !== undefined) headers['content-type'] = 'application/json';
    let r: Response;
    try {
      r = await this.d.fetch(`${this.d.base ?? ''}/api/sync${opts.since !== undefined ? '?since=' + opts.since : ''}`, { method, headers, body: opts.body === undefined ? undefined : JSON.stringify(opts.body), keepalive: false });
    } catch { throw new HttpError(0, "Can't reach the server. Sync will try again when you're back online."); }
    const isJson = (r.headers.get('content-type') || '').includes('application/json');
    const body = r.status === 204 || !isJson ? null : await r.json().catch(() => null);
    if (r.ok || r.status === 409) return { status: r.status, body };
    if (!isJson) throw new HttpError(r.status, 'Sync is not available on this copy of the site. Use pokeutilities.com.');
    throw new HttpError(r.status, body?.error ? `Sync: ${body.error}.` : `Sync failed (${r.status}).`, body);
  }

  /** Run one step, never two at once; turn failures into a status. */
  private async step<T>(fn: () => Promise<T>): Promise<T | undefined> {
    if (this.running) return undefined;
    this.running = true;
    try { return await fn(); }
    catch (e) {
      if (e instanceof HttpError && e.status === 404 && this.state()) this.st.set({ kind: 'gone' });
      else this.st.set({ kind: 'error', text: e instanceof Error ? e.message : String(e) });
      return undefined;
    } finally { this.running = false; }
  }
  private ok(s: SyncState) { this.save(s); this.st.set({ kind: 'ok', at: s.at }); }

  /** Save this device's data if it changed since the last sync. */
  tick() { return this.waiting() ? Promise.resolve(undefined) : this.step(() => this.pushIfChanged(false)); }
  /** While a conflict waits for an answer, or the code was deleted, the background loop does nothing. */
  private waiting() { const k = get(this.st).kind; return k === 'conflict' || k === 'gone'; }
  private async pushIfChanged(force: boolean) {
    const s = this.state(); if (!s) return;
    const keys = this.local(), h = hashKeys(keys);
    if (h === s.hash && !force) { this.st.set({ kind: 'ok', at: s.at }); return; }
    const r = await this.api('PUT', s.code, { body: { rev: s.rev, data: keys, force } });
    if (r.status === 409) return this.onRemote(await this.fetchRemote(s.code));
    this.ok({ ...s, rev: r.body.rev, hash: h, at: this.now() });
  }
  private async fetchRemote(code: string): Promise<Remote> { return (await this.api('GET', code)).body as Remote; }

  /** Look for a newer copy from another device. */
  check() {
    if (get(this.st).kind === 'gone') return Promise.resolve(undefined);
    return this.step(async () => {
      const s = this.state(); if (!s) return;
      const r = await this.api('GET', s.code, { since: s.rev });
      if (r.status === 204) return this.pushIfChanged(false);
      return this.onRemote(r.body as Remote);
    });
  }

  private async onRemote(remote: Remote) {
    const s = this.state()!; const keys = this.local(), h = hashKeys(keys), rh = hashKeys(remote.data);
    if (rh === h) return this.ok({ ...s, rev: remote.rev, hash: h, at: this.now() });         // already the same
    if (h === s.hash) return this.apply(remote);                                              // only the server changed
    this.st.set({ kind: 'conflict', remote });                                                // both changed: ask
  }

  /** Put the server's copy into this browser, like restoring a backup file, then reload. */
  private apply(remote: Remote) {
    const p = parseBackup(JSON.stringify({ app: BACKUP_APP, format: BACKUP_FORMAT, exported: remote.saved, keys: remote.data }));
    if (!p.ok) throw new Error('The saved copy could not be loaded: ' + p.error);
    const r = importAll(this.d.storage, p.file);
    if (!r.ok) throw new Error(r.error);
    const s = this.state()!;
    this.save({ ...s, rev: remote.rev, hash: hashKeys(remote.data), at: this.now(), applied: this.now() });
    this.st.set({ kind: 'busy' });
    this.d.reload();
  }

  /** Start syncing with a new code, from this device's data. */
  create() {
    return this.step(async () => {
      const { code } = (await this.api('POST', null)).body as { code: string };
      this.save({ code, rev: 0, hash: '', at: this.now() });
      await this.pushIfChanged(true);
      return code;
    });
  }

  /** Use a code made on another device. If this device has data of its own that differs, ask first (conflict). */
  link(input: string) {
    return this.step(async () => {
      const code = normCode(input);
      if (!code) throw new Error(`A sync code is ${CODE_LEN} letters and numbers, like ABCD-EFGH-JKLM-NPQR.`);
      let remote: Remote;
      try { remote = await this.fetchRemote(code); }
      catch (e) { if (e instanceof HttpError && e.status === 404) throw new Error('No saved copy has that sync code. Check it and try again.'); throw e; }
      const keys = this.local();
      // an empty saved copy, or a device with nothing but default settings: no question to ask
      this.save({ code, rev: remote.rev, hash: hasContent(summarize(keys)) ? '' : hashKeys(keys), at: this.now() });
      if (remote.rev === 0 || !Object.keys(remote.data).length) return this.pushIfChanged(true);
      return this.onRemote(remote);
    });
  }

  /** Settle a conflict: keep this device's data (saved over the server's) or the server's (loaded here). */
  resolve(keep: 'device' | 'saved') {
    return this.step(async () => {
      if (keep === 'device') return this.pushIfChanged(true);
      const s = this.state(); if (!s) return;
      return this.apply(await this.fetchRemote(s.code));
    });
  }

  /** Stop syncing on this device; with `erase`, also delete the server's copy (for every device). */
  unlink(erase: boolean) {
    return this.step(async () => {
      const s = this.state();
      if (s && erase) await this.api('DELETE', s.code).catch((e) => { if (!(e instanceof HttpError && e.status === 404)) throw e; });
      this.save(null);
      this.st.set({ kind: 'off' });
    });
  }

  /** Another tab loaded a newer copy: this tab's stores hold old data, so reload before they write it back. */
  onStorage(e: { key: string | null; newValue: string | null; oldValue: string | null }) {
    if (e.key !== SYNC_KEY) return;
    const a = (v: string | null) => { try { return v ? JSON.parse(v).applied ?? 0 : 0; } catch { return 0; } };
    if (a(e.newValue) !== a(e.oldValue)) this.d.reload();
    else { const s = this.state(); this.st.set(s ? { kind: 'ok', at: s.at } : { kind: 'off' }); }
  }
}

let shared: Sync | null = null;
/** The page's one Sync, started from the layout. */
export function startSync(): Sync {
  if (shared) return shared;
  const s = (shared = new Sync({ storage: localStorage, fetch: fetch.bind(window), reload: () => location.reload() }));
  // ask the browser not to clear this site's storage on its own (Safari otherwise may after 7 days without a visit)
  try { void navigator.storage?.persist?.(); } catch { /* not supported */ }
  if (s.state()) void s.check();
  setInterval(() => { if (s.state() && document.visibilityState === 'visible') void s.tick(); }, 15_000);
  document.addEventListener('visibilitychange', () => { if (!s.state()) return; if (document.visibilityState === 'visible') void s.check(); else void s.tick(); });
  window.addEventListener('storage', (e) => s.onStorage(e));
  return s;
}
