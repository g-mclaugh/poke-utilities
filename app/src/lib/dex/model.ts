/**
 * The shiny living dex's data model: the four dex lists (rows from the original sheet), the Pokédex each game covers,
 * how slots are laid out in Home-style boxes, and the legacy per-slot progress codes. Pure functions, no browser APIs.
 */

export interface Game { id: string; short: string; label: string; sheet?: 'SwSh' | 'BDSP' | 'PLA' | 'SV' | 'PLZA' }
export const GAMES: Game[] = [
  { id: 'rby', short: 'RBY', label: 'Red/Blue/Yellow' },
  { id: 'gsc', short: 'GSC', label: 'Gold/Silver/Crystal' },
  { id: 'rse', short: 'RSE', label: 'Ruby/Sapphire/Emerald' },
  { id: 'frlg', short: 'FRLG', label: 'FireRed/LeafGreen' },
  { id: 'dppt', short: 'DPPt', label: 'Diamond/Pearl/Platinum' },
  { id: 'hgss', short: 'HGSS', label: 'HeartGold/SoulSilver' },
  { id: 'bw', short: 'BW', label: 'Black/White' },
  { id: 'b2w2', short: 'B2W2', label: 'Black 2/White 2' },
  { id: 'xy', short: 'XY', label: 'X/Y' },
  { id: 'oras', short: 'ORAS', label: 'Omega Ruby/Alpha Sapphire' },
  { id: 'sm', short: 'SM', label: 'Sun/Moon' },
  { id: 'usum', short: 'USUM', label: 'Ultra Sun/Ultra Moon' },
  { id: 'swsh', short: 'SwSh', label: 'Sword/Shield', sheet: 'SwSh' },
  { id: 'lgpe', short: 'LGPE', label: "Let's Go Pikachu/Eevee" },
  { id: 'bdsp', short: 'BDSP', label: 'Brilliant Diamond/Shining Pearl', sheet: 'BDSP' },
  { id: 'pla', short: 'PLA', label: 'Legends: Arceus', sheet: 'PLA' },
  { id: 'sv', short: 'SV', label: 'Scarlet/Violet', sheet: 'SV' },
  { id: 'plza', short: 'PLZA', label: 'Legends: Z-A', sheet: 'PLZA' }
];
export const gameLabel = (id: string) => GAMES.find((g) => g.id === id)?.label ?? id;
export const gameShort = (id: string) => GAMES.find((g) => g.id === id)?.short ?? id;

/** VIEWS[0] must stay 'lf': it is the master list every other list points into. Display order is VIEW_ORDER. */
export const VIEWS = [
  { id: 'nat', label: 'Shiny National Dex', desc: 'One slot for every dex number. Any form of that Pokémon fills it: the regular form or a regional form like Alolan, Galarian, Hisuian or Paldean.' },
  { id: 'lf', label: 'Shiny Dimorphic Living Form Dex', desc: 'The Living Form Dex plus a separate slot for each Pokémon whose male and female look different.' },
  { id: 'lite', label: 'Shiny Living Form Dex', desc: 'Every Pokémon with its pre-evolutions, regional forms and special forms like Alcremie flavors. Male and female are not tracked separately.' },
  { id: 'living', label: 'Shiny Living Dex', desc: 'One of every Pokémon and each of its pre-evolutions, with regional forms. No special forms or gender differences.' },
  { id: 'ffform', label: 'Shiny Final Form Dex', desc: 'Only the final evolution of every Pokémon, with regional forms and special forms.' }
] as const;
export type ViewId = (typeof VIEWS)[number]['id'];
export const VIEW_ORDER: ViewId[] = ['nat', 'living', 'lite', 'ffform', 'lf'];

export const TYPES = ['Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy'];
export const TCOL: Record<string, string> = { Normal: '#A8A77A', Fire: '#EE8130', Water: '#6390F0', Electric: '#F7D02C', Grass: '#7AC74C', Ice: '#96D9D6', Fighting: '#C22E28', Poison: '#A33EA1', Ground: '#E2BF65', Flying: '#A98FF3', Psychic: '#F95587', Bug: '#A6B91A', Rock: '#B6A136', Ghost: '#735797', Dragon: '#6F35FC', Dark: '#705746', Steel: '#B7B7CE', Fairy: '#D685AD' };
const lum = (hex: string) => { const n = parseInt(hex.slice(1), 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
export const typeInk = (t: string) => (lum(TCOL[t] ?? '#888888') > 0.62 ? '#1a1a1a' : '#ffffff');

export const REGIONS = [
  { id: 'kanto', name: 'Kanto', gen: 1, lo: 1, hi: 151 }, { id: 'johto', name: 'Johto', gen: 2, lo: 152, hi: 251 }, { id: 'hoenn', name: 'Hoenn', gen: 3, lo: 252, hi: 386 },
  { id: 'sinnoh', name: 'Sinnoh', gen: 4, lo: 387, hi: 493 }, { id: 'unova', name: 'Unova', gen: 5, lo: 494, hi: 649 }, { id: 'kalos', name: 'Kalos', gen: 6, lo: 650, hi: 721 },
  { id: 'alola', name: 'Alola', gen: 7, lo: 722, hi: 809 }, { id: 'galar', name: 'Galar & Hisui', gen: 8, lo: 810, hi: 905 }, { id: 'paldea', name: 'Paldea', gen: 9, lo: 906, hi: 1025 }
];
export const regionOfDex = (d: number) => REGIONS.find((r) => d >= r.lo && d <= r.hi)?.id ?? '';
const DEMONYMS: Record<string, string> = { kanto: 'Kantonian', johto: 'Johtonian', hoenn: 'Hoennian', sinnoh: 'Sinnohan', unova: 'Unovan', kalos: 'Kalosian', alola: 'Alolan', galar: 'Galarian', paldea: 'Paldean' };

/* ---------- legacy progress codes ---------- */
/** An old sheet code written as "OR" meant ORAS. */
export const fixCode = (c: string) => c.replace(/^OR(-E)?$/i, (_m, e) => 'ORAS' + (e || ''));
export interface Stat { k: 'have' | 'miss' | 'pend'; code?: string; raw?: string; evo?: boolean; tbe?: boolean; game?: string }
/** '0' = in Home, complete; '' / '1' = missing; 'SV' = caught in that game; 'SV-E' = in that game and a pre-evolution; 'TBE' = the To Be Evolved box. */
export function stat(j: string | null | undefined): Stat {
  const s = fixCode((j == null ? '' : String(j)).trim());
  if (s === '0') return { k: 'have' };
  if (s === '' || s === '1') return { k: 'miss' };
  const code = s.toUpperCase(), tbe = code === 'TBE', legacy = code === 'X';
  const evo = tbe || legacy || /-E$/.test(code);
  return { k: 'pend', code, raw: s, evo, tbe, game: tbe || legacy ? '' : code.replace(/-E$/, '') };
}

/** What a slot looks like: in Home, kept in a game / elsewhere, a pre-evolution still to evolve, or missing. */
export type SlotClass = 'have' | 'game' | 'evo' | 'miss';
/** `show`: the slot of a different form that fills a National Dex slot (so its picture is shown); `shiny`: only shiny copies fill this slot of a regular dex */
export interface Status { cls: SlotClass; text: string; tag: string; show?: Entry; shiny?: boolean }

/* ---------- model ---------- */
export interface Entry {
  i: number; key: string; page: number; box: number; no: number; row: number; slot: number;
  name: string; dex: string; dexN: number; form: string; f: string; g: string;
  games: Record<'SwSh' | 'BDSP' | 'PLA' | 'SV' | 'PLZA', string>;
  types: string[];
  /** true for rows of the master (dimorphic) list, which hold the progress for their key */
  master: boolean;
  region: string;
  /** "Kantonian" instead of the sheet's "Original" for the base form of a Pokémon that has regional forms */
  formName: string;
  label: string;
  sp: { x: number; y: number } | null;
  /** lower-case text the search box matches against */
  hay: string;
}
export interface DexData {
  tabs: Record<string, string[][]>;
  type: string[][];
  atlas: { stems: string[]; cols: number; rows: number };
  avail: Record<string, Record<string, string>>;
}
export interface Model {
  views: Record<ViewId, Entry[]>;
  /** every progress key (master rows plus any key only another list has) */
  keys: Set<string>;
  alolan: Set<number>;
  atlas: { cols: number; rows: number };
  availBy: DexData['avail'];
  cache: Map<string, unknown>;
  /** every slot of the other lists, by dex number: the National Dex slot of that number is in a game if any of them is */
  natSibs: Map<number, Entry[]>;
}

/** The National Dex's slots are not progress keys of their own: they are `nat-0001` and are filled by any collection entry of that dex number. */
export const isNat = (e: Pick<Entry, 'key'>) => e.key.startsWith('nat-');
export const natKey = (dex: number) => 'nat-' + ('0000' + dex).slice(-4);
const REGIONAL = /^(alolan|galarian|hisuian|paldean)/i;
/** a regional form of a Pokémon (Alolan Vulpix and so on), as opposed to the Pokémon itself */
export const isRegionalForm = (e: Pick<Entry, 'form' | 'key'>) => !isNat(e) && REGIONAL.test(e.form);

/** One slot per dex number, laid out in dex order, 30 to a box. Each takes the look (sprite, types) of that number's regular form. */
function buildNat(src: Entry[]): { list: Entry[]; sibs: Map<number, Entry[]> } {
  const sibs = new Map<number, Entry[]>();
  for (const e of src) { const a = sibs.get(e.dexN); if (a) a.push(e); else sibs.set(e.dexN, [e]); }
  const rank = (e: Entry) => (REGIONAL.test(e.form) ? 3 : e.g ? 2 : e.f ? 1 : 0);
  const list: Entry[] = [];
  for (const d of [...sibs.keys()].sort((a, b) => a - b)) {
    const base = [...sibs.get(d)!].sort((a, b) => rank(a) - rank(b) || a.i - b.i)[0];
    const n = list.length;
    list.push({
      ...base, i: n + 1, key: natKey(d), master: false, form: '', f: '', g: '', formName: '', label: base.name,
      page: Math.floor(n / 900) + 1, box: Math.floor(n / 30) + 1, no: (n % 30) + 1, row: Math.floor((n % 30) / 6) + 1, slot: (n % 6) + 1,
      hay: `${base.name} ${natKey(d)} ${base.dex} ${d}`.toLowerCase()
    });
  }
  return { list, sibs };
}

function parseTab(vals: string[][], master: boolean, sprIdx: Map<string, number>, cols: number, tmap: Map<string, string[]>): Entry[] {
  const out: Entry[] = [];
  for (let i = 1; i < vals.length; i++) {
    const r = vals[i] ?? [];
    const name = String(r[7] ?? '').trim(), dexRaw = String(r[8] ?? '').trim();
    // the sheet puts "Gen" divider rows between generations: no dex number, no box
    if (!name || !/\d/.test(dexRaw) || isNaN(parseInt(r[2], 10))) continue;
    const f = String(r[14] ?? '').trim(), g = String(r[15] ?? '').trim();
    const key = (String(r[21] ?? '').trim() || name + f + g).toLowerCase();
    let dex = dexRaw;
    // the sheet lists Passimian under Oranguru's number (0765); it is #766
    if (name === 'Passimian' && dex === '0765') dex = '0766';
    const dexN = parseInt(dex, 10);
    const form = String(r[11] ?? '').trim();
    const region = regionOfDex(dexN);
    const formName = form.toLowerCase() !== 'original' ? form : dexN >= 899 && dexN <= 905 ? 'Hisuian' : DEMONYMS[region] ?? 'Original';
    const d4 = ('0000' + dex.replace(/\D/g, '')).slice(-4);
    let sp: Entry['sp'] = null;
    for (const t of [d4 + f + g, d4 + f, d4 + g, d4]) { const ix = sprIdx.get(t); if (ix !== undefined) { sp = { x: ix % cols, y: Math.floor(ix / cols) }; break; } }
    const e: Entry = {
      i: i + 1, key, page: parseInt(r[1], 10), box: parseInt(r[2], 10), no: parseInt(r[3], 10), row: parseInt(r[4], 10), slot: parseInt(r[5], 10),
      name, dex, dexN, form, f, g,
      games: { SwSh: r[16] ?? '', BDSP: r[17] ?? '', PLA: r[18] ?? '', SV: r[19] ?? '', PLZA: r[20] ?? '' },
      types: tmap.get(key) ?? [], master, region, formName, sp,
      label: name + (g === '-f' ? ' ♀' : '') + (formName ? ` (${formName})` : ''),
      hay: `${name} ${form} ${formName} ${key} ${dex} ${dexN}`.toLowerCase()
    };
    out.push(e);
  }
  out.sort((a, b) => a.page - b.page || a.box - b.box || a.no - b.no || a.i - b.i);
  // box numbers restart on every page in the sheet (30 boxes a page); number them straight through instead
  const mx: Record<number, number> = {};
  for (const e of out) mx[e.page] = Math.max(mx[e.page] ?? 0, e.box);
  const off: Record<number, number> = {};
  let run = 0;
  for (const pg of Object.keys(mx).map(Number).sort((a, b) => a - b)) { off[pg] = run; run += Math.max(30, mx[pg]); }
  for (const e of out) e.box += off[e.page];
  return out;
}

export function buildModel(D: DexData): Model {
  const tmap = new Map<string, string[]>();
  for (let i = 1; i < (D.type ?? []).length; i++) { const t = D.type[i] ?? []; const k = String(t[2] ?? '').trim().toLowerCase(); if (k) tmap.set(k, [t[3], t[4]].filter(Boolean)); }
  const sprIdx = new Map<string, number>();
  D.atlas.stems.forEach((s, i) => sprIdx.set(s, i));
  const views = {} as Record<ViewId, Entry[]>;
  for (const v of VIEWS) if (v.id !== 'nat') views[v.id] = parseTab(D.tabs[v.id] ?? [], v.id === 'lf', sprIdx, D.atlas.cols, tmap);
  if (!views.lf.length) throw new Error('The dex data is empty.');
  const nat = buildNat(views.lf);
  views.nat = nat.list;
  const keys = new Set<string>();
  for (const v of VIEWS) if (v.id !== 'nat') for (const e of views[v.id]) keys.add(e.key);
  const alolan = new Set<number>();
  for (const e of views.lf) if (/alolan/i.test(e.form)) alolan.add(e.dexN);
  return { views, keys, alolan, atlas: { cols: D.atlas.cols, rows: D.atlas.rows }, availBy: D.avail, cache: new Map(), natSibs: nat.sibs };
}

/** The gender a slot of the dimorphic dex is for: the female slot ('…-f') is female and its regular sibling is male.
 *  '' when the species has one slot for both genders (and in the single-slot dexes, where either gender counts). */
export function slotGender(keys: Set<string>, key: string, master = true): 'F' | 'M' | '' {
  if (/-f$/.test(key)) return 'F';
  return master && keys.has(key + '-f') ? 'M' : '';
}

/** In the single-slot dexes one gender is enough: a female Zubat fills the Zubat slot. Returns the key whose code counts for this entry. */
export function holderKey(m: Model, e: Entry, codes: Record<string, string>): string {
  if (e.master) return e.key;
  const sib = e.key + '-f';
  if (!m.keys.has(sib)) return e.key;
  const rank = (k: string) => { const t = stat(codes[k]); return t.k === 'have' ? 3 : t.k === 'pend' ? (t.evo ? 1 : 2) : 0; };
  return rank(sib) > rank(e.key) ? sib : e.key;
}

/* ---------- which Pokémon each game's Pokédex contains ---------- */
function formKind(e: Entry): string {
  const f = e.form.toLowerCase();
  if (/alolan/.test(f)) return 'alolan';
  if (/galarian/.test(f)) return 'galarian';
  if (/hisuian/.test(f)) return 'hisuian';
  if (/paldean/.test(f)) return 'paldean';
  if (f === 'original') return 'original';
  return 'other';
}
/** The game's own Pokédex number for this entry ('' when it is not in that game). SwSh, PLA, SV, BDSP and PLZA come from the sheet's dex columns; the rest from the availability table. */
export function avail(m: Model, e: Entry, gid: string): string {
  if (isNat(e)) { for (const s of m.natSibs.get(e.dexN) ?? []) { const v = avail(m, s, gid); if (v) return v; } return ''; }
  const g = GAMES.find((x) => x.id === gid);
  if (!g) return '';
  if (g.sheet) return String(e.games[g.sheet] ?? '').trim();
  const A = m.availBy[gid];
  if (!A) return '';
  const num = A[e.dexN];
  if (!num) return '';
  const k = formKind(e);
  if (k === 'galarian' || k === 'hisuian' || k === 'paldean') return '';
  if (gid !== 'sm' && gid !== 'usum' && gid !== 'lgpe') return k === 'alolan' ? '' : num;
  if (gid === 'sm' || gid === 'usum') return k === 'original' && m.alolan.has(e.dexN) ? '' : num;
  return num;
}

/** The list for a dex view. For a single game the list is ordered by that game's own Pokédex, so the boxes can be moved into the game as they are. */
export function viewList(m: Model, view: ViewId, scope: string): Entry[] {
  const l = m.views[view] ?? [];
  if (scope === 'home') return l;
  const ck = `list|${scope}|${view}`;
  const hit = m.cache.get(ck) as Entry[] | undefined;
  if (hit) return hit;
  // DLC dex numbers (Kitakami, Blueberry, Armor, Crown) follow the main ones
  const key = (e: Entry): [number, number] => {
    const v = String(avail(m, e, scope)), mm = /^([A-Za-z]*)0*(\d+)/.exec(v);
    const P = mm ? mm[1].toUpperCase() : '~';
    return [P === '' || P === 'P' ? 0 : P === 'K' ? 1 : P === 'B' ? 2 : 3 + (P.charCodeAt(0) || 0), mm ? parseInt(mm[2], 10) : 0];
  };
  const out = l.filter((e) => avail(m, e, scope)).map((e, i) => ({ e, k: key(e), i })).sort((a, b) => a.k[0] - b.k[0] || a.k[1] - b.k[1] || a.i - b.i).map((x) => x.e);
  m.cache.set(ck, out);
  return out;
}

export interface Box { page: number; box: number; slots: ({ e: Entry; idx: number } | null)[]; k: string }
/** Home-style 6x5 boxes for a list. In Home the sheet's own box / row / slot positions are used; for a single game the list simply fills boxes in order. */
export function boxesFor(m: Model, view: ViewId, scope: string): Box[] {
  const ck = `boxes|${scope}|${view}`;
  const hit = m.cache.get(ck) as Box[] | undefined;
  if (hit) return hit;
  const by = new Map<string, Box>(), order: Box[] = [];
  const mk = (k: string, page: number, box: number) => { const b: Box = { page, box, slots: Array.from({ length: 30 }, () => null), k }; by.set(k, b); order.push(b); return b; };
  viewList(m, view, scope).forEach((e, idx) => {
    if (scope !== 'home') {
      const n = Math.floor(idx / 30) + 1, k2 = 'g-' + n;
      (by.get(k2) ?? mk(k2, 1, n)).slots[idx % 30] = { e, idx };
      return;
    }
    const k = e.page + '-' + e.box, b = by.get(k) ?? mk(k, e.page, e.box);
    let pos = (e.row - 1) * 6 + (e.slot - 1);
    if (!(pos >= 0 && pos < 30)) pos = e.no - 1;
    if (!(pos >= 0 && pos < 30) || b.slots[pos]) pos = b.slots.findIndex((s) => !s);
    // the sheet puts two Pokémon in one slot of a box; give the extra one a sixth row instead of leaving it out
    if (pos < 0) { pos = b.slots.length; for (let q = 0; q < 6; q++) b.slots.push(null); }
    b.slots[pos] = { e, idx };
  });
  m.cache.set(ck, order);
  return order;
}

/** Master keys a dex covers: every key for Home, otherwise those in that game's Pokédex. */
export function keysOf(m: Model, id: string): Set<string> {
  const ck = `keys|${id}`;
  const hit = m.cache.get(ck) as Set<string> | undefined;
  if (hit) return hit;
  const s = new Set<string>();
  // a dimorphic species also gets the hidden '-u' key for copies saved without a gender (see NO_GENDER in fill.ts)
  for (const e of m.views.lf) if (id === 'home' || avail(m, e, id)) { s.add(e.key); if (m.keys.has(e.key + '-f')) s.add(e.key + '-u'); }
  m.cache.set(ck, s);
  return s;
}
