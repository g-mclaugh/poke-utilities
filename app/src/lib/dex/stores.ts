import { derived, readable } from 'svelte/store';
import { persisted, boolStore } from '../persist';
import { collected, type Codes } from './csv';

/** Private: lives only in this browser's localStorage; the site ships with an empty dex. */
const ownCodes = persisted<Codes>('sv_dex', {});
/** The dex keeps its older progress codes in localStorage 'shinydex.v1' (newer progress is in My collection); read them so everything stays in step. */
function readStandalone(): Codes {
  try { const s = JSON.parse(localStorage.getItem('shinydex.v1') || 'null'); return s && typeof s.codes === 'object' && s.codes ? s.codes : {}; } catch { return {}; }
}
const standalone = readable<Codes>(readStandalone(), (set) => {
  const upd = () => set(readStandalone());
  const t = setInterval(upd, 2000);
  window.addEventListener('storage', upd); window.addEventListener('focus', upd);
  return () => { clearInterval(t); window.removeEventListener('storage', upd); window.removeEventListener('focus', upd); };
});
export const dexCodes = derived([ownCodes, standalone], ([a, b]) => ({ ...a, ...b }));
/** Mark the shinies you already have everywhere on the site (and let the SV tools hide them). Off by default. */
export const useDex = boolStore('sv_usedex', false);
/** Hide species already collected when browsing by sandwich type. */
export const hideOwned = boolStore('sv_hideowned', false);

/** Collected keys as `dex` (base form) or `dex-form`. */
import { writable } from 'svelte/store';
import { loadRoster, buildOwnerIndex, keysForMon, rosterByDex } from './roster';
import type { RosterRow } from './csv';
import { collection } from '../collection/store';
const rosterIdx = writable<Map<string, string>>(new Map());
const byDex = writable<Map<number, RosterRow[]>>(new Map());
export const ownedIds = derived([dexCodes, useDex, collection, rosterIdx], ([c, on, col, idx]) => {
  const s = new Set<string>();
  if (!on) return s;
  for (const k in c) if (collected(c[k])) s.add(k);
  // every shiny in My collection also counts as owned
  for (const m of col) { if (m.shiny === false) continue; const k = idx.get(`${m.dex}:${/^\d+$/.test(m.form) ? m.form : '0'}`); if (k) s.add(k); }
  return s;
});
let started = false;
/** Load the public roster once so species (dex + form) can be matched to dex keywords. */
export function initDex() { if (started || typeof window === 'undefined') return; started = true; loadRoster().then((r) => { rosterIdx.set(buildOwnerIndex(r)); byDex.set(rosterByDex(r)); }).catch(() => {}); }
/** `(dex, form) => do I own this shiny?`  Always false while "use my dex" is off. */
export const isOwned = derived([ownedIds, rosterIdx], ([o, idx]) => (dex: number, form = 0) => { const k = idx.get(`${dex}:${form}`); return !!k && o.has(k); });
/** `(dex, form name?) => do I own this shiny?` for pages that know a form by its name ("Alolan") rather than its number. Always false while "use my dex" is off. */
export const ownsMon = derived([ownedIds, byDex], ([o, m]) => (dex: number, fl?: string | null) => o.size > 0 && keysForMon(m, dex, fl).some((k) => o.has(k)));
