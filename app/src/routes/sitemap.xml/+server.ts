import { slugged, SITE } from '#lib/locator/seoData';
export const prerender = true;
const PAGES = ['', '/locator', '/locator/pokemon', '/collection', '/dex', '/odds', '/breeding', '/games', '/dynamax', '/sandwich', '/outbreaks', '/isolation'];
export function GET() {
  const urls = [...PAGES.map((p) => SITE + p), ...slugged().map((r) => `${SITE}/locator/pokemon/${r.slug}`)];
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`;
  return new Response(body, { headers: { 'Content-Type': 'application/xml' } });
}
