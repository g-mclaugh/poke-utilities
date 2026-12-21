import { findSpecies as lgFind, rateOf, type LgData } from '#lib/lgpe/logic';
import { findSpawns, levelText, type WildData } from '#lib/swsh/wild';
import { findDens, type DenData } from '#lib/swsh/logic';
import { whereIs, type PlaData } from '#lib/arceus/logic';
import { findWild, bestRate, rateText, levelText as plaLevel, SECTION_LABEL as PLA_SECTION, type WildData as PlaWildData } from '#lib/arceus/wild';
import { findSpecies as guFind, groupHits, range, STAGE_LABEL, type GuData } from '#lib/bdsp/logic';
import { speciesIndex, findDex, areasWith, areasOf, summarise, SV_REGIONS, type SvData } from '#lib/sv/logic';
import { findSpecies as regionFind, levelText as regionLevel, rateText as regionRate, verOf, type RegionalData } from '#lib/regional/wild';
import type { VKey } from './versions';

/** Everything the cross-game search reads. */
/** `regional` holds the games drawn on a site-made region map, each with the Locator tab title it opens. */
export interface AllSources { lgpe: LgData; wild: WildData; dens: DenData; pla: PlaData; plaWild: PlaWildData; gu: GuData; sv: SvData; regional?: { title: string; data: RegionalData }[] }

export interface SpotLine { name: string; detail: string; tag?: VKey }
/** One view of one game that has the species. `game`/`mode` match the Locator tabs, so the row can link there. */
export interface GameEntry { game: string; mode: string; title: string; total: number; spots: SpotLine[] }
export interface SpeciesResult { d: number; name: string; entries: GameEntry[] }

/** Spots shown per game before "and N more". */
export const SPOT_LIMIT = 4;
let spotLimit = SPOT_LIMIT;

const lgTag = (v: 'B' | 'P' | 'E'): VKey | undefined => (v === 'P' ? 'pikachu' : v === 'E' ? 'eevee' : undefined);
const swTag = (g: 'B' | 'S' | 'H'): VKey | undefined => (g === 'S' ? 'sword' : g === 'H' ? 'shield' : undefined);
const denTag = (g: 'both' | 'sword' | 'shield'): VKey | undefined => (g === 'both' ? undefined : g);

/** Collapse repeats of one place (same name and detail) and keep the first few. */
function entry(game: string, mode: string, title: string, lines: SpotLine[]): GameEntry {
  const seen = new Set<string>(), uniq: SpotLine[] = [];
  for (const l of lines) { const k = `${l.name}|${l.detail}|${l.tag ?? ''}`; if (!seen.has(k)) { seen.add(k); uniq.push(l); } }
  return { game, mode, title, total: uniq.length, spots: uniq.slice(0, spotLimit) };
}

/** Every game and view where a Pokémon spawns, grouped by species. Same matching as each game's own search: the start of a name, or a dex number. */
/** `limit` is how many spots each game lists before "and N more" (the static Pokémon pages list them all). */
export function searchAll(src: AllSources, query: string, limit = SPOT_LIMIT): SpeciesResult[] {
  spotLimit = limit;
  if (!query.trim()) return [];
  const by = new Map<number, { name: string; entries: GameEntry[] }>();
  const add = (d: number, name: string, e: GameEntry) => {
    if (!e.total) return;
    const cur = by.get(d) ?? { name, entries: [] };
    by.set(d, cur);
    cur.entries.push(e);
  };

  for (const f of lgFind(src.lgpe, query, 'both'))
    add(f.d, f.n, entry('lgpe', 'wild', "Let's Go · wild spawns", f.hits.map((h) => ({
      name: h.area.name + (h.part ? ` (${h.part})` : ''),
      detail: `${h.kind}${rateOf(h.mon.r) >= 0 ? ` ${h.mon.r}` : ''} · Lv ${h.mon.l}`, tag: lgTag(h.mon.v)
    }))));

  const wild = new Map<number, SpotLine[]>(), wn = new Map<number, string>();
  for (const f of findSpawns(src.wild, query, 'both', null)) {
    const l = wild.get(f.mon.d) ?? []; wild.set(f.mon.d, l); wn.set(f.mon.d, f.mon.n);
    for (const h of f.hits) l.push({ name: h.loc.name, detail: `${h.method}${h.rate !== null ? ` ${h.rate}%` : ''} · Lv ${levelText(h.lo, h.hi)}`, tag: swTag(h.games) });
  }
  for (const [d, l] of wild) add(d, wn.get(d)!, entry('swsh', 'wild', 'Sword / Shield · wild spawns', l));

  const dens = new Map<number, SpotLine[]>(), dn = new Map<number, string>();
  for (const f of findDens(src.dens, query, 'both')) {
    const l = dens.get(f.mon.d) ?? []; dens.set(f.mon.d, l); dn.set(f.mon.d, f.mon.n);
    for (const h of f.hits) l.push({ name: h.loc.name, detail: `Den ${h.den.n} · ${h.den.kind}`, tag: denTag(h.games) });
  }
  for (const [d, l] of dens) add(d, dn.get(d)!, entry('swsh', 'dens', 'Sword / Shield · raid dens', l));

  for (const f of findWild(src.plaWild, query))
    add(f.d, f.n, entry('pla', 'wild', 'Legends: Arceus · wild spawns', f.hits.map((h) => ({
      name: h.loc.name, detail: `${PLA_SECTION[h.sec] ?? h.sec}${h.spawn.alpha ? ' · alpha' : ''} · ${rateText(bestRate(h.spawn))} · Lv ${plaLevel(h.spawn.l)}`
    }))));

  const pla = new Map<number, SpotLine[]>(), pn = new Map<number, string>();
  for (const h of whereIs(src.pla, query)) {
    const l = pla.get(h.mon.d) ?? []; pla.set(h.mon.d, l); pn.set(h.mon.d, h.mon.n);
    for (const w of h.where) l.push({ name: w.area, detail: w.kind === 'mo' ? 'mass outbreak' : 'massive mass outbreak' });
  }
  for (const [d, l] of pla) add(d, pn.get(d)!, entry('pla', 'outbreaks', 'Legends: Arceus · outbreaks', l));

  for (const g of groupHits(guFind(src.gu, query))) {
    const lines: SpotLine[] = [];
    for (const [h, stages] of g.places) for (const [st, x] of stages)
      lines.push({ name: h, detail: `${STAGE_LABEL[st] ?? st} · Lv ${range(x.l)}${x.r !== null ? ` · ${x.r}%` : ''}`, tag: x.ver.size === 2 ? undefined : (x.ver.has('BD') ? 'bd' : 'sp') });
    add(g.mon.d, g.mon.n, entry('bdsp', 'gu', 'Brilliant Diamond / Shining Pearl · Grand Underground', lines));
  }

  for (const { title, data } of src.regional ?? []) {
    const by = new Map<number, { n: string; lines: SpotLine[] }>();
    for (const f of regionFind(data, query, 'both')) {
      const cur = by.get(f.d) ?? { n: f.name.replace(/ \(.*\)$/, ''), lines: [] };
      by.set(f.d, cur);
      for (const h of [...f.hits].sort((a, b) => (b.rate ?? -1) - (a.rate ?? -1)))
        cur.lines.push({ name: h.place.name, detail: `${h.method}${h.rate !== null ? ` ${regionRate(h.rate)}` : ''} · Lv ${regionLevel(h.lo, h.hi)}`, tag: verOf(data, h.v) });
    }
    for (const [d, x] of by) add(d, x.n, entry(data.game, 'wild', `${title} · wild spawns`, x.lines));
  }

  const svIdx = speciesIndex(src.sv);
  for (const d of findDex(svIdx, query)) {
    const lines: SpotLine[] = [];
    for (const r of SV_REGIONS) {
      const areas = areasOf(src.sv, r.id), want = new Set([d]);
      for (const area of areasWith(src.sv, r.id, want, 'both')) {
        const mons = summarise(areas.get(area) ?? [], 'both', area).mons.filter((m) => m.dex === d);
        const lo = Math.min(...mons.map((m) => m.lo)), hi = Math.max(...mons.map((m) => m.hi));
        const v = mons.every((m) => m.ver === 1) ? 'scarlet' : mons.every((m) => m.ver === 2) ? 'violet' : undefined;
        lines.push({ name: area, detail: `${r.name} · Lv ${lo === hi ? lo : `${lo}–${hi}`}`, tag: v });
      }
    }
    add(d, svIdx.get(d)!, entry('sv', 'wild', 'Scarlet / Violet · wild spawns', lines));
  }

  return [...by.entries()].sort((a, b) => a[0] - b[0]).map(([d, v]) => ({ d, name: v.name, entries: v.entries }));
}
