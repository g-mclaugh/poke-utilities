import atlas from './atlas.json';

/** Where a sprite file name such as `25.png`, `3-f.png` or `10100.png` (Alolan Raichu) sits in the collection page's sprite sheet. */
const FORM: Record<string, string> = {
  '10100': '0026-1', '10102': '0028-1', '10106': '0051-1', '10108': '0053-1', '10115': '0105-1', '10126': '0745-1',
  '10167': '0110-1', '10168': '0122-1', '10175': '0264-1', '10180': '0618-1', '10016': '0550-1', '423-east': '0423-1'
};
const INDEX = new Map<string, number>(atlas.stems.map((s, i) => [s, i]));
export const ATLAS = { cols: atlas.cols, rows: atlas.rows };

/** The sprite file for a species and its form number ("79", "1" → `79-1.png`). */
export const monFile = (dex: number, form?: string | null) => `${dex}${form && /^\d+$/.test(form) ? '-' + form : ''}.png`;

export function atlasPos(file: string | null): { x: number; y: number } | null {
  if (!file) return null;
  const name = (file.split('/').pop() ?? file).replace(/\.png$/, '');
  const m = /^(\d+)(-f|-\d+)?$/.exec(name);
  const stem = FORM[name] ?? (m ? m[1].padStart(4, '0') + (m[2] ?? '') : null);
  const ix = stem ? INDEX.get(stem) : undefined;
  return ix === undefined ? null : { x: ix % atlas.cols, y: Math.floor(ix / atlas.cols) };
}
