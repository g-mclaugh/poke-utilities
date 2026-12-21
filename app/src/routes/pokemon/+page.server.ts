import { allPokemon } from '#lib/locator/seoData';
export const prerender = true;
export const ssr = true;
export const load = () => ({ list: allPokemon().map((p) => ({ d: p.d, name: p.mon.n, slug: p.slug, types: p.mon.t })) });
