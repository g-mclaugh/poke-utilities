// Build-time only (imported from +page.server.ts / +server.ts): reads the spawn data off disk and
// works out, for every Pokémon, where it can be found. Used to prerender one real page per species.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { searchAll, type AllSources, type SpeciesResult } from './allgames';
import { REGIONAL_GAMES } from '#lib/regional/games';

const read = <T>(f: string): T => JSON.parse(readFileSync(join(process.cwd(), '..', f), 'utf8')) as T;

export const SITE = 'https://pokeutilities.com';
export const slugOf = (name: string) => name.replace('♀', '-f').replace('♂', '-m').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export interface Evo { d: number; how: string; to: Evo[] }
export interface DexMon {
  n: string; g: string; t: string[]; a: [string, boolean][]; s: number[]; h: number; w: number; gen: number; gr: number; cr: number; hap: number; hatch: number;
  egg: string[]; grow: string; ev: number; cat: string; dex: Record<string, number>;
}
export interface DexEntries { mons: Record<string, DexMon>; chains: Record<string, Evo> }
export interface Pokemon { d: number; slug: string; mon: DexMon; wild: SpeciesResult | null }

let cache: Pokemon[] | null = null;
let chains: DexEntries['chains'] = {};
export const chainOf = (id: number) => chains[id];

/** All 1025 species in dex order: the dex entry (data/dex_entries.json) plus, where it spawns in the wild, every spot. */
export function allPokemon(): Pokemon[] {
  if (cache) return cache;
  const src = {
    lgpe: read('data/lgpe_locations.json'), wild: read('data/swsh_wild.json'), dens: read('data/swsh_dens.json'),
    pla: read('data/pla_outbreaks.json'), plaWild: read('data/pla_wild.json'), gu: read('data/bdsp_gu.json'), sv: read('data/sv_cells.json'),
    regional: REGIONAL_GAMES.map((g) => ({ title: g.title, data: read(g.file) }))
  } as AllSources;
  const dex = read<DexEntries>('data/dex_entries.json');
  chains = dex.chains;
  const seen = new Set<string>();
  return (cache = Object.keys(dex.mons).map(Number).sort((a, b) => a - b).map((d) => {
    const mon = dex.mons[d];
    let slug = slugOf(mon.n) || String(d);
    if (seen.has(slug)) slug += '-' + d;
    seen.add(slug);
    const wild = searchAll(src, String(d), 100000).find((x) => x.d === d) ?? null;
    return { d, slug, mon, wild: wild?.entries.length ? wild : null };
  }));
}
