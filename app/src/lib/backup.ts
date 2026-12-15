/**
 * "Export everything": one JSON file holding every piece of data this site keeps in the browser, and a safe way to put it back.
 *
 * Matching is by key prefix, not a fixed list, so tools added later are included automatically:
 *   - `sv_*`        the app (collection, hunts, notes, Herba stock, toggles, ...)
 *   - `shinydex.*`  the standalone dex tracker (progress per view, pins, UI choices, ...)
 * Left out on purpose: restore-point snapshots (`shinydex.snaps*`, a local undo that can be large), the tracker's storage probe,
 * and the last-backup timestamp itself.
 */

export const BACKUP_APP = 'shiny-utilities';
export const BACKUP_FORMAT = 1;
export const LAST_BACKUP_KEY = 'sv_last_backup';

const MAX_KEYS = 500;
const MAX_KEY_LEN = 200;
const MAX_BYTES = 30 * 1024 * 1024;

/** The small part of the Storage API we use, so tests can pass a fake. */
export interface StorageLike {
  readonly length: number;
  key(i: number): string | null;
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export interface BackupFile {
  app: typeof BACKUP_APP;
  format: number;
  exported: string;
  /** raw localStorage strings, exactly as stored, so nothing is reinterpreted on the way through */
  keys: Record<string, string>;
}

export function isBackupKey(k: string): boolean {
  if (k === LAST_BACKUP_KEY || k === 'shinydex.probe' || k.startsWith('shinydex.snaps')) return false;
  return k.startsWith('sv_') || k.startsWith('shinydex.');
}

export function exportAll(st: StorageLike, now = new Date()): BackupFile {
  const keys: Record<string, string> = {};
  for (let i = 0; i < st.length; i++) {
    const k = st.key(i);
    if (k && isBackupKey(k)) {
      const v = st.getItem(k);
      if (v !== null) keys[k] = v;
    }
  }
  return { app: BACKUP_APP, format: BACKUP_FORMAT, exported: now.toISOString(), keys };
}

/** What a value must look like for a key we know the shape of: a wrong shape would break the page that reads it. */
function shapeError(k: string, v: string): string | null {
  const needsArray = k === 'sv_collection' || k === 'sv_hunts';
  const needsObject = k === 'shinydex.v1' || /^shinydex\.v1\./.test(k) || k === 'sv_dex' || k === 'sv_herba' || k === 'sv_notes' || k === 'sv_ob_log';
  if (!needsArray && !needsObject) return null;
  let j: unknown;
  try { j = JSON.parse(v); } catch { return `${k} is not valid data`; }
  if (needsArray && !Array.isArray(j)) return `${k} should be a list`;
  if (needsObject && (typeof j !== 'object' || j === null || Array.isArray(j))) return `${k} should be an object`;
  return null;
}

export function parseBackup(text: string): { ok: true; file: BackupFile } | { ok: false; error: string } {
  if (text.length > MAX_BYTES) return { ok: false, error: 'That file is too large to be a backup from this site.' };
  let j: unknown;
  try { j = JSON.parse(text); } catch { return { ok: false, error: 'That file is not a backup (it is not valid JSON).' }; }
  const o = j as Partial<BackupFile> | null;
  if (!o || typeof o !== 'object' || o.app !== BACKUP_APP) return { ok: false, error: 'That does not look like a PokéUtilities backup.' };
  if (typeof o.format !== 'number' || o.format > BACKUP_FORMAT) return { ok: false, error: 'That backup was made by a newer version of the site. Reload the page to get the latest version and try again.' };
  if (!o.keys || typeof o.keys !== 'object' || Array.isArray(o.keys)) return { ok: false, error: 'The backup has no data in it.' };
  const entries = Object.entries(o.keys);
  if (entries.length > MAX_KEYS) return { ok: false, error: 'The backup has too many entries.' };
  const keys: Record<string, string> = {};
  for (const [k, v] of entries) {
    if (typeof v !== 'string') return { ok: false, error: `The backup entry ${k.slice(0, 40)} is damaged.` };
    if (k.length > MAX_KEY_LEN || !isBackupKey(k)) continue; // ignore anything that is not ours
    const bad = shapeError(k, v);
    if (bad) return { ok: false, error: `The backup is damaged: ${bad}.` };
    keys[k] = v;
  }
  return { ok: true, file: { app: BACKUP_APP, format: o.format, exported: typeof o.exported === 'string' ? o.exported : '', keys } };
}

/**
 * Write a parsed backup into storage. Every key in the file overwrites the current one; keys the file does not mention are left alone.
 * All-or-nothing: if the browser refuses a write (storage full), everything already written is put back.
 */
export function importAll(st: StorageLike, file: BackupFile): { ok: true; written: number } | { ok: false; error: string } {
  const before = new Map<string, string | null>();
  try {
    for (const [k, v] of Object.entries(file.keys)) {
      before.set(k, st.getItem(k));
      st.setItem(k, v);
    }
  } catch {
    for (const [k, old] of before) {
      try { if (old === null) st.removeItem(k); else st.setItem(k, old); } catch { /* best effort */ }
    }
    return { ok: false, error: "This browser's storage is full or blocked, so nothing was restored." };
  }
  return { ok: true, written: before.size };
}

export interface Row { label: string; detail: string }

const SETTINGS_LABEL = 'Settings and other data';
/** True when there is real data (collection, hunts, dex progress, notes...) and not just the default settings the app writes on every visit. */
export const hasContent = (rows: Row[]) => rows.some((r) => r.label !== SETTINGS_LABEL);

const parse = (v: string | undefined): unknown => { try { return v === undefined ? undefined : JSON.parse(v); } catch { return undefined; } };
const count = (v: unknown, one: string, many = one + 's') => (Array.isArray(v) && v.length ? `${v.length.toLocaleString('en-US')} ${v.length === 1 ? one : many}` : '');

/** Human-readable contents, for the "what's in here" lists on both the current data and a backup file about to be restored. */
export function summarize(keys: Record<string, string>): Row[] {
  const rows: Row[] = [];
  const add = (label: string, detail: string) => { if (detail) rows.push({ label, detail }); };

  add('My collection', count(parse(keys.sv_collection), 'Pokémon', 'Pokémon'));
  add('Hunt tracker', count(parse(keys.sv_hunts), 'hunt'));

  // Dex progress: the standalone tracker keeps one set per view/game; the app keeps a fallback copy.
  const dexSets = Object.keys(keys).filter((k) => k === 'shinydex.v1' || /^shinydex\.v1\./.test(k));
  const filled = dexSets.reduce((n, k) => {
    const c = (parse(keys[k]) as { codes?: Record<string, unknown> } | undefined)?.codes;
    return n + (c && typeof c === 'object' ? Object.values(c).filter((x) => x !== 0 && x !== '' && x != null).length : 0);
  }, 0);
  if (filled) add('Dex tracker', `${dexSets.length} dex ${dexSets.length === 1 ? 'set' : 'sets'}, ${filled.toLocaleString('en-US')} marked ${filled === 1 ? 'slot' : 'slots'}`);

  const herba = parse(keys.sv_herba);
  const herbaTotal = herba && typeof herba === 'object' ? Object.values(herba as Record<string, number>).reduce((s, n) => s + (+n || 0), 0) : 0;
  if (herbaTotal) add('Herba stock', `${herbaTotal.toLocaleString('en-US')} Herba Mystica`);
  const notes = parse(keys.sv_notes);
  const nNotes = notes && typeof notes === 'object' ? Object.keys(notes as object).length : 0;
  if (nNotes) add('Spawn notes', `${nNotes.toLocaleString('en-US')} ${nNotes === 1 ? 'note' : 'notes'}`);
  const obLog = parse(keys.sv_ob_log);
  const nLog = obLog && typeof obLog === 'object' ? Object.keys(obLog as object).length : 0;
  if (nLog) add('Outbreak date-skip log', `${nLog.toLocaleString('en-US')} species logged`);

  const shown = new Set(['sv_collection', 'sv_hunts', 'sv_herba', 'sv_notes', 'sv_ob_log', ...dexSets]);
  const rest = Object.keys(keys).filter((k) => !shown.has(k)).length;
  if (rest) add(SETTINGS_LABEL, `${rest} ${rest === 1 ? 'item' : 'items'}`);
  return rows;
}

export const backupFileName = (d = new Date()) => `shiny-utilities-backup-${d.toISOString().slice(0, 10)}.json`;

/** Size of the data in bytes (as it would be written to the file). */
export const sizeOf = (f: BackupFile) => new Blob([JSON.stringify(f)]).size;
