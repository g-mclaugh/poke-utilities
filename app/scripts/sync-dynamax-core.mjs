// Copies the shared Dynamax advice logic from the dynamax-console repo (core/src) into src/lib/dynamax.
// The console is the source of truth: change advisor.ts, calc.ts, items.ts and types.ts THERE, then run
//   node scripts/sync-dynamax-core.mjs [path/to/dynamax-console] [--check]     (default ../../dynamax-console)
// --check changes nothing and exits 1 when this copy differs from the console's (run it in CI).
// and re-run the tests. data/dynamax_adventures.json is the same file as the console's core/data.json.
// Line endings are ignored: a Windows checkout (core.autocrlf) has CRLF files, so both sides are read, and written, as LF.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(process.argv.slice(2).find((a) => !a.startsWith('--')) ?? resolve(here, '../../../dynamax-console'));
const HEADER = '// SYNCED from g-mclaugh/dynamax-console core/src: do not edit here, change it there and run scripts/sync-dynamax-core.mjs\n';
const check = process.argv.includes('--check');
let drift = 0;
/** a text file with its line endings made LF, so CRLF on Windows and LF in CI compare equal */
const read = (p) => readFileSync(p, 'utf8').replace(/\r\n/g, '\n');
const put = (dst, text) => {
  let cur = null; try { cur = read(dst); } catch { /* new file */ }
  if (cur === text) return;
  if (check) { console.error('out of sync with the console:', dst); drift++; } else writeFileSync(dst, text);
};
for (const f of ['advisor', 'calc', 'items', 'types', 'lair']) put(resolve(here, '../src/lib/dynamax', f + '.ts'), HEADER + read(resolve(repo, 'core/src', f + '.ts')));
// the console page's own advice code (core/logic.js, plain JS with a DMX global): wrapped so the site can hand it its own advisor
{
  let src = read(resolve(repo, 'core/logic.js'));
  if (!/if \(typeof module !== 'undefined'\) module\.exports = /.test(src)) throw new Error('core/logic.js: export line not found');
  src = src.replace(/if \(typeof module !== 'undefined'\) module\.exports = /, 'return ');
  put(resolve(here, '../src/lib/dynamax/logic.gen.ts'), HEADER + '// @ts-nocheck\n/* eslint-disable */\nexport default function makeLogic(DMX: any): any {\n' + src + '\n}\n');
}
// the shared test fixtures: the same inputs must give the same pictures in both repos
put(resolve(here, '../src/lib/dynamax/lair.fixture.json'), read(resolve(repo, 'core/tests/lair.fixture.json')));
const dataSrc = resolve(repo, 'core/data.json'), dataDst = resolve(here, '../../data/dynamax_adventures.json');
if (JSON.stringify(JSON.parse(readFileSync(dataSrc, 'utf8'))) !== JSON.stringify(JSON.parse(readFileSync(dataDst, 'utf8')))) { if (check) { console.error('out of sync with the console: data/dynamax_adventures.json'); drift++; } else copyFileSync(dataSrc, dataDst); }
if (check) { if (drift) process.exit(1); console.log('in sync with', repo); } else console.log('synced from', repo);
