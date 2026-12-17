/**
 * Which collection entry fills which dex slot, for every dex (Home plus one per game).
 *
 * Each dex has its own rules: where it looks for Pokémon (anywhere / only Pokémon Home / only inside a game) and whether a copy it uses
 * is no longer available to the dexes below it in the priority order ("each copy counts once").
 */
import { GAMES } from './model';
import { locationGame, LOCATION_GROUPS, type Mon } from '../collection/types';

export type Where = 'any' | 'home' | 'game';
export interface DexRule { where?: Where; claim?: boolean }
export type Rules = Record<string, DexRule>;
export type Pins = Record<string, Record<string, string>>;

export const dxWhere = (rules: Rules, id: string): Where => { const w = rules[id]?.where; return w === 'home' || w === 'game' ? w : 'any'; };
/** a dex that never had its own setting follows the old global "separate boxes" switch */
export const dxClaim = (rules: Rules, id: string, legacySep: boolean) => { const c = rules[id]?.claim; return typeof c === 'boolean' ? c : legacySep; };

/** Priority order of the dexes: the saved order first, then any that are missing. */
export function setIds(order: string[] | null): string[] {
  const all = ['home', ...GAMES.map((g) => g.id)];
  const o = (order ?? []).filter((id) => all.includes(id));
  for (const id of all) if (!o.includes(id)) o.push(id);
  return o;
}

/** May this collection entry fill a slot in dex `id`, going by where the entry is kept? */
export function locOk(m: Pick<Mon, 'location'>, id: string, where: Where): boolean {
  if (where === 'any') return true;
  const g = locationGame(m.location ?? '');
  if (where === 'home') return g === 'home';
  return id === 'home' ? g !== 'home' && g !== 'other' : g === id;
}
/** Roster lookups: "dex:form" → the regular slot's key, and back. Rows of female forms ('f') and named forms are skipped. */
export function rosterSlots(roster: { k: string; d: number; f: string; n: string }[]) {
  const idx = new Map<string, string>(), rev = new Map<string, { d: number; f: string; n: string }>();
  for (const r of roster) {
    const f = /^\d+$/.test(r.f) ? r.f : r.f === '' ? '0' : null;
    if (f === null) continue;
    idx.set(`${r.d}:${f}`, r.k);
    if (!rev.has(r.k)) rev.set(r.k, { d: r.d, f: f === '0' ? '' : f, n: r.n });
  }
  return { idx, rev };
}

/** Suffix of the hidden key that holds entries of a dimorphic species saved without a gender: the single-slot dexes still
 *  count them, but they fill neither slot of the dimorphic dex until a gender is set. */
export const NO_GENDER = '-u';
/** The slot key a collection entry fills ('' when none). `idx` maps "dex:form" to the regular slot's key.
 *  Where male and female look different the genders get their own slots: a female fills only the female slot ('…-f'), a male
 *  only the regular slot, and one without a gender neither (it goes to the hidden '…-u' key, see NO_GENDER). */
export function slotKeyOf(idx: Map<string, string>, keys: Set<string>, m: Pick<Mon, 'dex' | 'form' | 'gender'>): string {
  const k = idx.get(`${m.dex}:${/^\d+$/.test(m.form || '') ? m.form : '0'}`);
  if (!k) return '';
  if (!keys.has(k + '-f')) return k;
  return m.gender === 'F' ? k + '-f' : m.gender === 'M' ? k : k + NO_GENDER;
}
/** A species with separate male and female slots, saved without a gender (so the dimorphic dex cannot place it). */
export const needsGender = (idx: Map<string, string>, keys: Set<string>, m: Pick<Mon, 'dex' | 'form' | 'gender'>) => slotKeyOf(idx, keys, m).endsWith(NO_GENDER);
/** The keys whose entries fill a slot: the slot itself, plus (single-slot dexes) the female and no-gender keys of the same species. */
export const slotKeys = (key: string, master: boolean) => (master ? [key] : [key, key + '-f', key + NO_GENDER]);

export const firstVersion = (gid: string) => LOCATION_GROUPS.find((g) => g.game === gid)?.versions[0] ?? '';

export interface FillInput {
  ids: string[];
  pins: Pins;
  /** every collection entry, and those grouped by the slot key they could fill */
  all: Mon[];
  byKey: Record<string, Mon[]>;
  slotKey: (m: Mon) => string;
  keysOf: (id: string) => Set<string>;
  /** shiny dex: only shiny entries count */
  kindOk: (m: Mon) => boolean;
  evtOn: (id: string) => boolean;
  manual: boolean;
  rules: Rules;
  legacySep: boolean;
}
export interface Assignment { by: Record<string, Record<string, Mon>>; used: Record<string, string> }

/** Pinned entries first, then (unless fill is manual) the favorite or oldest candidate. */
export function computeAssign(i: FillInput): Assignment {
  const by: Assignment['by'] = {}, used: Assignment['used'] = {}, byId: Record<string, Mon> = {};
  for (const id of i.ids) by[id] = {};
  for (const m of i.all) byId[m.id] = m;
  const claims = (id: string) => dxClaim(i.rules, id, i.legacySep);
  for (const id of i.ids) {
    const pk = i.pins[id] ?? {}, ks = i.keysOf(id), w = dxWhere(i.rules, id);
    for (const k of Object.keys(pk)) {
      const m = byId[pk[k]];
      if (!m || !ks.has(k) || !i.kindOk(m) || i.slotKey(m) !== k || (!i.evtOn(id) && m.event) || !locOk(m, id, w) || used[m.id]) continue;
      by[id][k] = m;
      if (claims(id)) used[m.id] = id;
    }
  }
  if (!i.manual) {
    for (const id of i.ids) {
      const w = dxWhere(i.rules, id);
      for (const k of i.keysOf(id)) {
        if (by[id][k]) continue;
        const c = (i.byKey[k] ?? []).filter((m) => i.kindOk(m) && (i.evtOn(id) || !m.event) && locOk(m, id, w) && !used[m.id]);
        if (!c.length) continue;
        c.sort((a, b) => (b.fav ? 1 : 0) - (a.fav ? 1 : 0) || (a.added || 0) - (b.added || 0));
        by[id][k] = c[0];
        if (claims(id)) used[c[0].id] = id;
      }
    }
  }
  return { by, used };
}

/** Quick-setup presets: Home dex and game dexes all read Pokémon Home, optionally with each copy counted once, or game dexes read the games themselves. */
export function presetRules(preset: 'home' | 'homegames' | 'games', ids: string[]): { rules: Rules; order: string[] | null } {
  const rules: Rules = {};
  for (const id of ids) rules[id] = preset === 'games' ? { where: id === 'home' ? 'home' : 'game', claim: false } : { where: 'home', claim: preset === 'homegames' };
  return { rules, order: preset === 'homegames' ? ['home', ...ids.filter((id) => id !== 'home')] : null };
}
