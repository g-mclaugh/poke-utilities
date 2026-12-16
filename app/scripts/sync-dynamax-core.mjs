// Copies the shared Dynamax advice logic from the dynamax-console repo (core/src) into src/lib/dynamax.
// The console is the source of truth: change advisor.ts, calc.ts, items.ts and types.ts THERE, then run
//   node scripts/sync-dynamax-core.mjs [path/to/dynamax-console]     (default ../../dynamax-console)
// and re-run the tests. data/dynamax_adventures.json is the same file as the console's core/data.json.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(process.argv[2] ?? resolve(here, '../../../dynamax-console'));
const HEADER = '// SYNCED from g-mclaugh/dynamax-console core/src: do not edit here, change it there and run scripts/sync-dynamax-core.mjs\n';
for (const f of ['advisor', 'calc', 'items', 'types']) {
  const text = readFileSync(resolve(repo, 'core/src', f + '.ts'), 'utf8');
  writeFileSync(resolve(here, '../src/lib/dynamax', f + '.ts'), HEADER + text);
}
const dataSrc = resolve(repo, 'core/data.json'), dataDst = resolve(here, '../../data/dynamax_adventures.json');
if (JSON.stringify(JSON.parse(readFileSync(dataSrc, 'utf8'))) !== JSON.stringify(JSON.parse(readFileSync(dataDst, 'utf8')))) copyFileSync(dataSrc, dataDst);
console.log('synced from', repo);
