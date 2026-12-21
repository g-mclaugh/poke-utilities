import { loadJSON } from '#lib/data';
import { resolve } from '$app/paths';

/** The address of a Pokémon's dex-entry page, by National Dex number. The slugs load on first use (data/dex_slugs.json). */
export const loadSlugs = () => loadJSON<string[]>('data/dex_slugs.json');
export const entryHref = (slugs: string[] | null, d: number) => (slugs?.[d - 1] ? resolve('/pokemon/[slug]', { slug: slugs[d - 1] }) : null);
