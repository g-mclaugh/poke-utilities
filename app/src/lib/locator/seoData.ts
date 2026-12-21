// Build-time only (imported from +page.server.ts / +server.ts): reads the spawn data off disk and
// works out, for every Pokémon, where it can be found. Used to prerender one real page per species.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { searchAll, type AllSources, type SpeciesResult } from './allgames';
import { REGIONAL_GAMES } from '#lib/regional/games';

const read = <T>(f: string): T => JSON.parse(readFileSync(join(process.cwd(), '..', f), 'utf8')) as T;

export const SITE = 'https://pokeutilities.com';
export const slugOf = (name: string) => name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

let cache: SpeciesResult[] | null = null;
/** Every species that spawns in at least one game, in dex order, with every spot listed. */
export function allSpecies(): SpeciesResult[] {
  if (cache) return cache;
  const src = {
    lgpe: read('data/lgpe_locations.json'), wild: read('data/swsh_wild.json'), dens: read('data/swsh_dens.json'),
    pla: read('data/pla_outbreaks.json'), plaWild: read('data/pla_wild.json'), gu: read('data/bdsp_gu.json'), sv: read('data/sv_cells.json'),
    regional: REGIONAL_GAMES.map((g) => ({ title: g.title, data: read(g.file) }))
  } as AllSources;
  const out: SpeciesResult[] = [];
  for (let d = 1; d <= 1025; d++) {
    const r = searchAll(src, String(d), 100000).find((x) => x.d === d);
    if (r?.entries.length) out.push(r);
  }
  return (cache = out);
}

/** name-based slug; a repeat (two species that slug alike) gets its dex number added */
export function slugged(): (SpeciesResult & { slug: string })[] {
  const seen = new Set<string>();
  return allSpecies().map((r) => {
    let slug = slugOf(r.name) || String(r.d);
    if (seen.has(slug)) slug += '-' + r.d;
    seen.add(slug);
    return { ...r, slug };
  });
}
