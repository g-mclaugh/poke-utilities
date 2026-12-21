import { error } from '@sveltejs/kit';
import { slugged } from '#lib/locator/seoData';

// A real HTML page per Pokémon (built ahead of time), so search engines can read where it is found.
export const prerender = true;
export const ssr = true;
export const entries = () => slugged().map((r) => ({ slug: r.slug }));

export function load({ params }) {
  const all = slugged();
  const i = all.findIndex((r) => r.slug === params.slug);
  if (i < 0) error(404, 'Unknown Pokémon');
  const r = all[i];
  const link = (x: (typeof all)[number] | undefined) => (x ? { name: x.name, slug: x.slug, d: x.d } : null);
  return { slug: r.slug, d: r.d, name: r.name, entries: r.entries, prev: link(all[i - 1]), next: link(all[i + 1]) };
}
