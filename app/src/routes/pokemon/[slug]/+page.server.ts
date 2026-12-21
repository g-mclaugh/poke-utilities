import { error } from '@sveltejs/kit';
import { allPokemon, chainOf, type Evo } from '#lib/locator/seoData';

// One real HTML page per Pokémon, built ahead of time, so search engines can read its dex entry and where it is found.
export const prerender = true;
export const ssr = true;
export const entries = () => allPokemon().map((p) => ({ slug: p.slug }));

export function load({ params }) {
  const all = allPokemon();
  const i = all.findIndex((p) => p.slug === params.slug);
  if (i < 0) error(404, 'Unknown Pokémon');
  const p = all[i];
  const byD = new Map(all.map((x) => [x.d, x]));
  const label = (d: number) => ({ d, name: byD.get(d)?.mon.n ?? `#${d}`, slug: byD.get(d)?.slug ?? '' });
  const decorate = (e: Evo): unknown => ({ ...label(e.d), how: e.how, to: e.to.map(decorate) });
  const link = (x: (typeof all)[number] | undefined) => (x ? label(x.d) : null);
  return { slug: p.slug, d: p.d, mon: p.mon, wild: p.wild?.entries ?? [], evo: decorate(chainOf(p.mon.ev)) as EvoNode, prev: link(all[i - 1]), next: link(all[i + 1]) };
}
export interface EvoNode { d: number; name: string; slug: string; how: string; to: EvoNode[] }
