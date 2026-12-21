import { slugged } from '#lib/locator/seoData';
export const prerender = true;
export const ssr = true;
export const load = () => ({ list: slugged().map((r) => ({ d: r.d, name: r.name, slug: r.slug, games: r.entries.length })) });
