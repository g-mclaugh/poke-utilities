import { lineMid, routeShort, type SchematicSpec, type SchemPlace } from './schematic';

/** Geometry of the labels SchematicMap draws, used by the layout test to prove nothing overlaps. Mirrors the OFF table and font sizes there. */
export type Rect = [number, number, number, number]; // x0 y0 x1 y1
export const OFF: Record<string, [number, number, 'start' | 'middle' | 'end']> = { n: [0, -3.4, 'middle'], s: [0, 5.2, 'middle'], e: [3.6, 1, 'start'], w: [-3.6, 1, 'end'], ne: [2.8, -2.6, 'start'], nw: [-2.8, -2.6, 'end'], se: [2.8, 4.4, 'start'], sw: [-2.8, 4.4, 'end'] };
export const LABS = Object.keys(OFF);
const CHAR = 0.6; // average bold glyph width in em (a little generous)
const PAD = 0.25; // text outline

export const fontOf = (p: SchemPlace) => (p.kind === 'town' ? 3.1 : 2.6);
export function labelRect(p: SchemPlace, lab = p.lab ?? 's'): Rect {
  const [x, y] = p.at!, [dx, dy, a] = OFF[lab], fs = fontOf(p), w = (p.lbl ?? p.name).length * CHAR * fs + PAD * 2;
  const tx = x + dx, ty = y + dy;
  const x0 = a === 'start' ? tx - PAD : a === 'end' ? tx - w + PAD : tx - w / 2;
  return [x0, ty - fs * 0.72 - PAD, x0 + w, ty + fs * 0.2 + PAD];
}
export function markerRect(p: SchemPlace): Rect {
  const [x, y] = p.at!, r = p.badge ? 4.3 : p.kind === 'town' ? 2.45 : 1.85;
  return [x - r, y - r, x + r, y + r];
}
export function routeNumRect(p: SchemPlace): Rect | null {
  const t = routeShort(p);
  if (!p.line || !t) return null;
  const [x, y] = p.numAt ?? lineMid(p.line), w = t.length * 0.62 * 2.6 + 0.9;
  return [x - w / 2, y + 0.9 - 2.1 - 0.4, x + w / 2, y + 0.9 + 0.5 + 0.4];
}
export const hit = (a: Rect, b: Rect, gap = 0) => a[0] < b[2] + gap && b[0] < a[2] + gap && a[1] < b[3] + gap && b[1] < a[3] + gap;
export const inside = (r: Rect, spec: SchematicSpec, m = 0.4) => r[0] >= m && r[1] >= m && r[2] <= spec.w - m && r[3] <= spec.h - m;

/** every overlap problem on a map: labels vs markers, other labels, route numbers and the border */
export function labelProblems(spec: SchematicSpec): string[] {
  const out: string[] = [];
  const dots = spec.places.filter((p) => p.at);
  const labeled = dots.filter((p) => !p.nolab);
  const labs = labeled.map((p) => ({ p, r: labelRect(p) }));
  const nums = spec.places.map((p) => ({ p, r: routeNumRect(p) })).filter((x): x is { p: SchemPlace; r: Rect } => !!x.r);
  for (const { p, r } of labs) {
    if (!inside(r, spec)) out.push(`${p.name}: label leaves the map`);
    for (const m of dots) if (m !== p && hit(r, markerRect(m))) out.push(`${p.name}: label covers the marker of ${m.name}`);
    if (hit(r, markerRect(p))) out.push(`${p.name}: label covers its own marker`);
    for (const n of nums) if (hit(r, n.r)) out.push(`${p.name}: label covers the number of ${n.p.name}`);
  }
  for (let i = 0; i < labs.length; i++) for (let j = i + 1; j < labs.length; j++) if (hit(labs[i].r, labs[j].r)) out.push(`${labs[i].p.name}: label overlaps the label of ${labs[j].p.name}`);
  for (const n of nums) {
    if (!inside(n.r, spec, 0)) out.push(`${n.p.name}: number leaves the map`);
    for (const m of dots) if (hit(n.r, markerRect(m))) out.push(`${n.p.name}: number covers the marker of ${m.name}`);
  }
  for (let i = 0; i < nums.length; i++) for (let j = i + 1; j < nums.length; j++) if (hit(nums[i].r, nums[j].r)) out.push(`${nums[i].p.name}: number overlaps ${nums[j].p.name}`);
  for (const d of spec.decor?.labels ?? []) {
    const r: Rect = [d.at[0] - d.text.length * 0.65 * 2.8 / 2, d.at[1] - 2.4, d.at[0] + d.text.length * 0.65 * 2.8 / 2, d.at[1] + 0.8];
    for (const { p, r: lr } of labs) if (hit(r, lr)) out.push(`${d.text}: region name overlaps the label of ${p.name}`);
    for (const m of dots) if (hit(r, markerRect(m))) out.push(`${d.text}: region name covers the marker of ${m.name}`);
  }
  return out;
}
