import type { MapSpec, Shape } from '#lib/locator/map';

export type SvRegion = 'paldea' | 'kitakami' | 'terarium';
export type SvVer = 'both' | 'scarlet' | 'violet';
export const SV_REGIONS: { id: SvRegion; name: string; half: number }[] = [
  { id: 'paldea', name: 'Paldea', half: 125 },
  { id: 'kitakami', name: 'Kitakami', half: 50 },
  { id: 'terarium', name: 'Blueberry (Terarium)', half: 50 }
];
export const MAP_PX = 1280;

/**
 * One spawn listing of a map cell, as Serebii publishes it per cell:
 * [sprite key (dex number, plus a form letter like "194-p"), name, level range, biomes, where (l/w/f = land/water/flying), times (m/d/e/n), nearby-spawn note, version (0 both, 1 Scarlet, 2 Violet),
 * and, for a listing that belongs to another area (the next area over, or the cave under the cell), that area
 * (scripts/fix_terarium_biomes.py, scripts/fix_sv_area_edges.py)].
 */
export type CellRow = [string, string, string, string, string, string, string, number, string?];
/** A map cell: its center on the 5000- or 2000-unit map, the area it is in, and every listing of the tables stacked on it. */
export type Cell = [number, number, string, CellRow[]];
export interface SvData { [region: string]: { d: number; cells: Cell[] } }

const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
export const dexOf = (r: CellRow) => parseInt(r[0], 10);
export const rowOn = (r: CellRow, ver: SvVer) => ver === 'both' || r[7] === 0 || (ver === 'scarlet' ? r[7] === 1 : r[7] === 2);
export const cellKey = (c: Cell) => `c${c[0]}_${c[1]}`;
export const cellRows = (c: Cell, ver: SvVer) => c[3].filter((r) => rowOn(r, ver));
/** The area a listing belongs to: its cell's, or the cave's under it. */
export const rowArea = (c: Cell, r: CellRow) => r[8] || c[2];
/** A cell's listings that belong to one area. */
export const areaRows = (c: Cell, ver: SvVer, area: string) => cellRows(c, ver).filter((r) => rowArea(c, r) === area);

/** Species (dex number -> name) that appear anywhere, for searching. */
export function speciesIndex(data: SvData): Map<number, string> {
  const m = new Map<number, string>();
  for (const rg of Object.values(data)) for (const c of rg.cells) for (const r of c[3]) if (!m.has(dexOf(r))) m.set(dexOf(r), r[1]);
  return m;
}
/** Dex numbers whose name starts with the query, or that equal it. */
export function findDex(index: Map<number, string>, query: string): Set<number> {
  const q = fold(query), out = new Set<number>();
  if (!q) return out;
  const num = /^\d+$/.test(query.trim()) ? Number(query.trim()) : null;
  for (const [d, n] of index) if (num !== null ? d === num : fold(n).startsWith(q)) out.add(d);
  return out;
}
export const cellHas = (c: Cell, dex: Set<number>, ver: SvVer) => c[3].some((r) => dex.has(dexOf(r)) && rowOn(r, ver));
export function litCells(data: SvData, region: SvRegion, dex: Set<number>, ver: SvVer): Set<string> {
  const out = new Set<string>();
  if (dex.size) for (const c of data[region].cells) if (cellHas(c, dex, ver)) out.add(cellKey(c));
  return out;
}
/** Areas of a region that have a cell with the species. */
export function areasWith(data: SvData, region: SvRegion, dex: Set<number>, ver: SvVer): string[] {
  const s = new Set<string>();
  if (dex.size) for (const c of data[region].cells) for (const r of c[3]) if (dex.has(dexOf(r)) && rowOn(r, ver)) s.add(rowArea(c, r));
  return [...s].sort();
}
/** Areas of a region with their cells, in name order. */
export function areasOf(data: SvData, region: SvRegion): Map<string, Cell[]> {
  const m = new Map<string, Cell[]>();
  for (const c of data[region].cells) for (const a of new Set([c[2], ...c[3].map((r) => rowArea(c, r))])) m.set(a, [...(m.get(a) ?? []), c]);
  return new Map([...m].sort((a, b) => a[0].localeCompare(b[0])));
}

export function buildMap(data: SvData, region: SvRegion, ver: SvVer): MapSpec {
  const r = SV_REGIONS.find((x) => x.id === region)!, k = MAP_PX / data[region].d, h = r.half * k;
  const shapes: Shape[] = data[region].cells.map((c) => {
    const on = cellRows(c, ver).length > 0;
    return { id: cellKey(c), name: c[2], rect: [c[0] * k - h, c[1] * k - h, c[0] * k + h, c[1] * k + h], state: on ? undefined : 'off', title: c[2], tab: false };
  });
  return { name: `Map of ${r.name} with a cell for each spawn table`, overview: { image: `assets/maps/sv-${region}.jpg`, w: MAP_PX, h: MAP_PX, variant: 'tiles', shapes }, regions: {} };
}

/** One species across the cells of an area: its level span, where, and in how many cells it can appear. */
export interface AreaMon { dex: number; key: string; name: string; lo: number; hi: number; biomes: string[]; where: string; times: string; cells: number; ver: number }
export function summarise(cells: Cell[], ver: SvVer, area?: string): { mons: AreaMon[]; total: number } {
  const by = new Map<string, AreaMon>();
  for (const c of cells) {
    const seen = new Set<string>();
    for (const r of area ? areaRows(c, ver, area) : cellRows(c, ver)) {
      const [lo, hi] = r[2].split('-').map(Number);
      const e = by.get(r[0]) ?? { dex: dexOf(r), key: r[0], name: r[1], lo, hi: hi ?? lo, biomes: [], where: '', times: '', cells: 0, ver: r[7] };
      by.set(r[0], e);
      e.lo = Math.min(e.lo, lo); e.hi = Math.max(e.hi, hi ?? lo);
      for (const b of r[3].split(',').map((x) => x.trim()).filter(Boolean)) if (!e.biomes.includes(b)) e.biomes.push(b);
      for (const ch of r[4]) if (!e.where.includes(ch)) e.where += ch;
      for (const ch of r[5]) if (!e.times.includes(ch)) e.times += ch;
      if (!seen.has(r[0])) { seen.add(r[0]); e.cells++; }
      if (e.ver !== r[7]) e.ver = 0;
    }
  }
  return { mons: [...by.values()].sort((a, b) => a.dex - b.dex || a.key.localeCompare(b.key)), total: cells.length };
}
export const WHERE: Record<string, string> = { l: 'Land', w: 'Water', f: 'Flying' };
export const whereText = (w: string) => [...w].map((c) => WHERE[c] ?? c).join(' / ');
export const timesText = (t: string) => (t.length === 4 ? 'All day' : [...t].map((c) => ({ m: 'Morning', d: 'Day', e: 'Evening', n: 'Night' } as Record<string, string>)[c]).join(', '));
export const levelText = (r: CellRow) => r[2].replace('-', '–');
export const biomeList = (rows: CellRow[]) => [...new Set(rows.flatMap((r) => r[3].split(',').map((x) => x.trim()).filter(Boolean)))].sort();
export const rowHasBiome = (r: CellRow, b: string) => r[3].split(',').some((x) => x.trim() === b);

/** Species names in Serebii's data are already capitalised; kept for the search hit title. */
export const title = (n: string) => n;
