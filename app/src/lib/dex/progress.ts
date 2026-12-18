/**
 * The older way of recording dex progress: one code per slot (see `stat`), kept per set (shiny/regular, Home or one game) in localStorage.
 * New progress lives in My collection; these codes are still read so nothing is lost, and "Move my dex into the collection" converts them.
 */
import { VIEWS, stat, fixCode, type Model } from './model';
import { isLoc, parseCsv } from './csv';

export type Codes = Record<string, string>;
export interface Snap { t: number; why: string; codes: Codes }
export interface Meta { lastBackup: number; changes: number }
export interface Progress { codes: Codes; meta: Meta; snaps: Snap[]; ok: boolean }

/** Shiny/Home keeps the original keys so nothing existing moves. */
export function storageKeys(kind: 'shiny' | 'reg', scope: string) {
  const sfx = (kind === 'reg' ? '.reg' : '') + (scope !== 'home' ? '.g.' + scope : '');
  return { codes: 'shinydex.v1' + sfx, snaps: 'shinydex.snaps' + sfx, meta: 'shinydex.meta' + sfx };
}
const get = (k: string): unknown => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const set = (k: string, v: unknown): boolean => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

export function loadProgress(kind: 'shiny' | 'reg', scope: string): Progress {
  const K = storageKeys(kind, scope);
  let ok = true;
  try { localStorage.setItem('shinydex.probe', '1'); localStorage.removeItem('shinydex.probe'); } catch { ok = false; }
  const s = get(K.codes) as { codes?: Codes } | null;
  const codes: Codes = {};
  if (s && s.codes && typeof s.codes === 'object') for (const k of Object.keys(s.codes)) codes[k] = fixCode(String(s.codes[k]));
  const m = get(K.meta) as Partial<Meta> | null;
  const sn = get(K.snaps);
  return { codes, ok, meta: { lastBackup: +(m?.lastBackup ?? 0) || 0, changes: +(m?.changes ?? 0) || 0 }, snaps: Array.isArray(sn) ? (sn as Snap[]) : [] };
}
export function saveProgress(kind: 'shiny' | 'reg', scope: string, p: Progress): boolean {
  const K = storageKeys(kind, scope);
  const a = set(K.codes, { v: 1, saved: new Date().toISOString(), codes: p.codes });
  return set(K.meta, p.meta) && a;
}
/** A restore point of the progress as it is right now; the newest five are kept. */
export function addSnapshot(kind: 'shiny' | 'reg', scope: string, p: Progress, why: string): Progress {
  const K = storageKeys(kind, scope);
  let snaps = [{ t: Date.now(), why, codes: { ...p.codes } }, ...p.snaps].slice(0, 5);
  if (!set(K.snaps, snaps)) { snaps = snaps.slice(0, 2); set(K.snaps, snaps); }
  return { ...p, snaps };
}

export function countCodes(codes: Codes) {
  let have = 0, pend = 0;
  for (const k of Object.keys(codes)) { const s = stat(codes[k]); if (s.k === 'have') have++; else if (s.k === 'pend') pend++; }
  return { have, pend, total: have + pend };
}

export function describeStat(s: ReturnType<typeof stat>): string {
  if (s.k === 'miss') return 'Missing';
  if (s.k === 'have') return 'In Home, complete';
  if (s.tbe) return 'In Home, waiting to be evolved';
  if (s.evo && !s.game) return 'Needs evolving';
  return 'In ' + s.game + (s.evo ? ', pre-evolution' : '');
}

/* ---------- backup file (CSV) ---------- */
const cell = (v: unknown) => { const s = String(v ?? ''); return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
/** Keyword, Name, Form, Dex, Collected (1 = you have it, 0 = missing), Location (HOME, a game code, -E for a pre-evolution, or TBE), Status. */
export function buildProgressCsv(m: Model, codes: Codes): string {
  const seen = new Set<string>(), rows: unknown[][] = [['Keyword', 'Name', 'Form', 'Dex', 'Collected', 'Location', 'Status']];
  for (const v of VIEWS) if (v.id !== 'nat') for (const e of m.views[v.id]) {
    if (seen.has(e.key)) continue;
    seen.add(e.key);
    const st = stat(codes[e.key] ?? '');
    rows.push([e.key, e.label, e.formName, e.dex, st.k === 'miss' ? 0 : 1, st.k === 'have' ? 'HOME' : st.k === 'pend' ? st.code : '', describeStat(st)]);
  }
  return '﻿' + rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

const codeFromJK = (jr: string, kr: string) => {
  const j = jr.trim(), k = kr.trim().toUpperCase();
  if (j === '0') return k && isLoc(k) ? k : '0';
  if (j === '' || j === '1') return k && isLoc(k) ? k : '';
  return j.toUpperCase();
};
const codeFromLoc = (cr: string, lr: string) => {
  const c = cr.trim().toLowerCase(), l = lr.trim().toUpperCase();
  if (c === '0' || c === '' || c === 'no' || c === 'false') return '';
  if (l === '' || l === 'HOME' || l === '0') return '0';
  return isLoc(l) ? l : '0';
};
export function readProgressCsv(text: string, m: Model): { codes: Codes; known: number; unknown: number } | { error: string } {
  const rows = parseCsv(text);
  if (rows.length < 2) return { error: 'That file is empty.' };
  const head = rows[0].map((x) => String(x).trim().toLowerCase());
  let ik = head.indexOf('keyword'); if (ik < 0) ik = head.indexOf('key');
  const ij = head.indexOf('j'), ikk = head.indexOf('k'), ic = head.indexOf('collected'), il = head.indexOf('location'), modern = ic >= 0 && il >= 0;
  if (ik < 0 || (!modern && ij < 0)) return { error: 'This does not look like a dex progress backup. It should have Keyword, Collected and Location columns.' };
  const codes: Codes = {};
  let known = 0, unknown = 0;
  for (let r = 1; r < rows.length; r++) {
    const key = String(rows[r][ik] ?? '').trim().toLowerCase();
    if (!key) continue;
    const code = fixCode(modern ? codeFromLoc(rows[r][ic] ?? '', rows[r][il] ?? '') : codeFromJK(rows[r][ij] ?? '', ikk >= 0 ? rows[r][ikk] ?? '' : ''));
    if (m.keys.has(key)) known++; else unknown++;
    if (code) codes[key] = code;
  }
  if (!known) return { error: 'None of the Pokémon in that file match this tracker.' };
  return { codes, known, unknown };
}
