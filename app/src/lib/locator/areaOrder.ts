/** Numbered place families that get their own section, in number order: "Route 12", "Wild Zone 3". */
const FAMILIES: [RegExp, string][] = [
  [/^Route\s+(\d+)\b/i, 'Routes'],
  [/^Wild Zone\s+(\d+)\b/i, 'Wild Zones']
];

/** Route number of an area name like "Route 12" or "Route 212 (north)"; null when the name is not a route. */
export function routeNumber(name: string): number | null {
  const m = FAMILIES[0][0].exec(name.trim());
  return m ? Number(m[1]) : null;
}

/** The numbered family an area belongs to and its number, or null. */
function family(name: string): { label: string; n: number } | null {
  for (const [re, label] of FAMILIES) { const m = re.exec(name.trim()); if (m) return { label, n: Number(m[1]) }; }
  return null;
}

export type AreaGroup<T> = { label: string | null; items: T[] };

/**
 * Split area chips into a section per numbered family ("Routes", "Wild Zones"), each sorted by number (1, 2, 3 … 10),
 * then a "Places" section for everything else, sorted alphabetically. Lists with no numbered family keep their own order in one unlabeled group.
 */
export function groupAreas<T extends { name: string }>(items: T[]): AreaGroup<T>[] {
  const out: AreaGroup<T>[] = [];
  for (const [, label] of FAMILIES) {
    const its = items.filter((it) => family(it.name)?.label === label);
    if (its.length) out.push({ label, items: its.sort((a, b) => family(a.name)!.n - family(b.name)!.n || a.name.localeCompare(b.name)) });
  }
  if (!out.length) return [{ label: null, items }];
  const others = items.filter((it) => !family(it.name)).sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true, sensitivity: 'base' }));
  if (others.length) out.push({ label: 'Places', items: others });
  return out;
}
