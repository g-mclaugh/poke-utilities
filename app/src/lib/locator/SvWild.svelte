<script lang="ts">
  import LocatorLayout from './LocatorLayout.svelte';
  import AreaChips from './AreaChips.svelte';
  import LocatorMap from '#lib/components/LocatorMap.svelte';
  import VersionTag from './VersionTag.svelte';
  import { takeQuery } from './games';
  import { onMount } from 'svelte';
  import Sprite from '#lib/components/Sprite.svelte';
  import MonPeek from '#lib/components/MonPeek.svelte';
  import { dexMon } from '#lib/peek';
  import { loadJSON } from '#lib/data';
  import {
    SV_REGIONS, speciesIndex, findDex, litCells, areasWith, areasOf, buildMap, cellKey, cellRows, areaRows, summarise, biomeList, rowHasBiome, rowOn, dexOf,
    whereText, timesText, levelText, type SvData, type SvRegion, type SvVer, type Cell
  } from '#lib/sv/logic';

  let data = $state<SvData | null>(null);
  let forms = $state<Record<string, string>>({});
  let failed = $state(false);
  let query = $state(takeQuery());
  let region = $state<SvRegion>('paldea');
  let area = $state<string | null>(null);
  let ver = $state<SvVer>('both');
  /** a single map cell picked on the map (null: show the whole area) */
  let cell = $state<Cell | null>(null);
  let scope = $state<'cell' | 'area'>('cell');
  let biome = $state<string | null>(null);
  /** bumped on every pick so the layout opens the details tab, even when the same area is clicked again */
  let nonce = $state(0);

  onMount(() => {
    loadJSON<SvData>('data/sv_cells.json').then((d) => (data = d), () => (failed = true));
    loadJSON<Record<string, string>>('data/sv_forms.json').then((f) => (forms = f), () => {});
  });

  const reg = $derived(SV_REGIONS.find((r) => r.id === region)!);
  const index = $derived(data ? speciesIndex(data) : new Map<number, string>());
  const wanted = $derived(findDex(index, query));
  const lit = $derived(data ? litCells(data, region, wanted, ver) : new Set<string>());
  const areas = $derived(data ? areasOf(data, region) : new Map<string, Cell[]>());
  const litAreas = $derived(new Set(data ? areasWith(data, region, wanted, ver) : []));
  const spec = $derived(data ? buildMap(data, region, ver) : null);
  /** the picked area's cells; while a search is active only the cells that have it (so the outline matches the gold ones) */
  const selected = $derived.by(() => {
    const cs = area ? areas.get(area) ?? [] : [];
    const hit = wanted.size ? cs.filter((c) => lit.has(cellKey(c))) : [];
    return new Set((hit.length ? hit : cs).map(cellKey));
  });
  /** Serebii's "Surrounding Spawns" note, e.g. "Bulbasaur and nearby Pokémon 10%" */
  const near = (n: string) => { const m = /(\d+%)\s*$/.exec(n); return m ? `Surrounding spawns: ${m[1]} chance` : `Surrounding spawns: ${n}`; };
  const byCell = $derived(!!cell && scope === 'cell');
  /** the listings shown: one cell's, or every cell of the area summed up */
  const cellList = $derived(cell && byCell ? cellRows(cell, ver) : []);
  const summary = $derived(area && !byCell ? summarise(areas.get(area) ?? [], ver, area) : null);
  const biomes = $derived(biomeList(byCell ? cellList : (areas.get(area ?? '') ?? []).flatMap((c) => areaRows(c, ver, area ?? ''))));
  const biomeNow = $derived(biome !== null && biomes.includes(biome) ? biome : null);
  const shownCell = $derived(biomeNow ? cellList.filter((r) => rowHasBiome(r, biomeNow)) : cellList);
  const shownArea = $derived(summary ? (biomeNow ? summary.mons.filter((m) => m.biomes.includes(biomeNow)) : summary.mons) : []);

  /** Where the searched species spawns, in every region (one line per species and region). */
  const hits = $derived.by(() => {
    if (!data || !wanted.size) return [];
    return [...wanted].sort((a, b) => a - b).slice(0, 40).map((d) => ({
      dex: d, name: index.get(d) ?? '',
      where: SV_REGIONS.map((r) => ({ region: r.id, areas: areasWith(data!, r.id, new Set([d]), ver) })).filter((w) => w.areas.length)
    }));
  });
  const rn = (id: SvRegion) => SV_REGIONS.find((r) => r.id === id)!.name;
  const pick = (r: SvRegion, a: string | null) => { region = r; area = a; cell = null; biome = null; nonce++; };
  const onCell = (id: string) => { const c = data?.[region].cells.find((x) => cellKey(x) === id); if (c) { area = c[2]; cell = c; biome = null; nonce++; } };
  const file = (key: string) => forms[key] ?? `${parseInt(key, 10)}.png`;
  const verTag = (v: number): 'scarlet' | 'violet' | null => (ver !== 'both' || v === 0 ? null : v === 1 ? 'scarlet' : 'violet');
  const isHit = (dex: number) => !!query.trim() && wanted.has(dex);
  const VK = ['', 'scarlet', 'violet'] as const;
  const pickArea = (n: string) => { area = n || null; cell = null; biome = null; nonce++; };
  const nLit = $derived(lit.size);
  const REG_CLASS = { paldea: 'pal', kitakami: 'kit', terarium: 'ter' } as Record<string, string>;

  const areaItems = $derived([...areas.keys()].map((n) => ({ id: n, name: n })));
  const areaCounts = $derived(Object.fromEntries([...areas.entries()].map(([n, cs]) => [n, cs.length])));
</script>

<LocatorLayout bind:query placeholder="Find a Pokémon: name or dex number" selKey={String(nonce)} title="Scarlet / Violet wild spawns" tag="Paldea, the Teal Mask and the Indigo Disk" loading={!data} {failed}
  detailTitle={area ? `${area} · ${areas.get(area)?.length ?? 0} cells` : 'Spawns'}
  blurb="Search a Pokémon to light up the map cells where it spawns, or pick an area. Each cell is a block of the map with its own spawn list from Serebii, so click a cell to see exactly what spawns there; the area view adds up all of its cells.">
  {#snippet options()}
    <div class="regs" role="group" aria-label="Region">
      {#each SV_REGIONS as r (r.id)}<button class="{REG_CLASS[r.id] ?? ''}" class:on={region === r.id} onclick={() => pick(r.id, null)}>{r.name}</button>{/each}
    </div>
    <div class="vers" role="group" aria-label="Version">
      <button class="both" class:on={ver === 'both'} onclick={() => (ver = 'both')}>Both</button>
      <button class="sc" class:on={ver === 'scarlet'} onclick={() => (ver = 'scarlet')}><i></i>Scarlet</button>
      <button class="vi" class:on={ver === 'violet'} onclick={() => (ver = 'violet')}><i></i>Violet</button>
    </div>
    {#if query.trim()}<span class="cnt">{nLit} {nLit === 1 ? 'cell' : 'cells'} here</span>{/if}
  {/snippet}

  {#snippet results()}
    {#if query.trim() && !hits.length}<div class="mut">No wild spawns found for that name.</div>{/if}
    {#each hits as h (h.dex)}
      <div class="hit">
        <Sprite file="{h.dex}.png" size={44} shiny={false} />
        <div>
          <MonPeek mon={dexMon(h.dex, h.name)}><b>{h.name}</b></MonPeek>
          {#if !h.where.length}<div class="mut">Not a wild spawn in this version.</div>{/if}
          <ul>
            {#each h.where as w (w.region)}
              <li><span class="mut">{rn(w.region)}:</span>
                {#each w.areas as a, i (a)}{i ? ', ' : ' '}<button class="lnk" onclick={() => pick(w.region, a)}>{a}</button>{/each}
              </li>
            {/each}
          </ul>
        </div>
      </div>
    {/each}
  {/snippet}

  {#snippet map()}
    {#if spec}
      <LocatorMap map={spec} pan region="" current={byCell && cell ? cellKey(cell) : null} {selected} litRegions={[...lit]} onregion={onCell} onloc={() => {}} />
    {/if}
    <div class="mut"><span class="k gold"></span>has your search <span class="k blue"></span>picked area <span class="k pink"></span>viewing cell <span class="k grey"></span>nothing in this version</div>
  {/snippet}

  {#snippet picker()}
    <AreaChips items={areaItems} selected={area} lit={litAreas} counts={areaCounts} onselect={pickArea} />
  {/snippet}

  {#snippet detailTop()}
    {#if area}
      <div class="head">
        <div class="seg2">
          <button class:on={scope === 'cell' && !!cell} disabled={!cell} onclick={() => (scope = 'cell')}>{cell ? 'This cell' : 'Pick a cell'}</button>
          <button class:on={scope === 'area' || !cell} onclick={() => (scope = 'area')}>Whole area</button>
        </div>
        <span class="mut sm">{byCell ? 'what the pink cell can spawn' : 'every Pokémon in any cell, with the cells it appears in'}</span>
      </div>
      {#if biomes.length > 1}
        <div class="biomes" aria-label="Biomes">
          <button class:on={biomeNow === null} onclick={() => (biome = null)}>All</button>
          {#each biomes as b (b)}<button class:on={biomeNow === b} onclick={() => (biome = b)}>{b}</button>{/each}
        </div>
      {/if}
    {/if}
  {/snippet}

  {#snippet detail()}
    {#if !area}
      <div class="empty mut"><div class="big">🗺️</div>Click a cell on the map, or an area under it, to see what spawns there.</div>
    {:else if byCell}
      {#if !shownCell.length}<div class="mut pad">Nothing spawns in this cell{ver === 'both' ? '' : ' in this version'}.</div>
      {:else}
        <table class="mk">
          <thead><tr><th></th><th>Pokémon</th><th class="r">Level</th><th>Where</th><th>Time</th></tr></thead>
          <tbody>
            {#each shownCell as r, i (i)}
              <tr class:hl={isHit(dexOf(r))}>
                <td><MonPeek mon={{ ...dexMon(dexOf(r), r[1]), file: file(r[0]) }}><Sprite file={file(r[0])} size={32} shiny={false} /></MonPeek></td>
                <td>{r[1]}{#if verTag(r[7])}<VersionTag v={VK[r[7]] as 'scarlet' | 'violet'} only />{/if}{#if r[8]}<div class="mut sm">{r[8].includes('Cavern') || r[8].includes('Labyrinth') ? `In ${r[8]}, the cave under this spot` : `Spawns in ${r[8]}, next to this spot`}</div>{/if}{#if r[3]}<div class="mut sm">{r[3]}</div>{/if}{#if r[6]}<div class="mut sm" title="Serebii's Surrounding Spawns column: the chance that other Pokémon spawn around this one ({r[6]})">{near(r[6])}</div>{/if}</td>
                <td class="r">{levelText(r)}</td>
                <td>{whereText(r[4])}</td>
                <td>{timesText(r[5])}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      {/if}
    {:else if summary}
      {#if !shownArea.length}<div class="mut pad">No wild spawns for this area{ver === 'both' ? '' : ' in this version'}.</div>
      {:else}
        <table class="mk">
          <thead><tr><th></th><th>Pokémon</th><th class="r">Level</th><th class="r">Cells</th><th>Where</th></tr></thead>
          <tbody>
            {#each shownArea as m (m.key)}
              <tr class:hl={isHit(m.dex)}>
                <td><MonPeek mon={{ ...dexMon(m.dex, m.name), file: file(m.key) }}><Sprite file={file(m.key)} size={32} shiny={false} /></MonPeek></td>
                <td>{m.name}{#if verTag(m.ver)}<VersionTag v={VK[m.ver] as 'scarlet' | 'violet'} only />{/if}{#if m.biomes.length}<div class="mut sm">{m.biomes.join(', ')}</div>{/if}</td>
                <td class="r">{m.lo === m.hi ? m.lo : `${m.lo}–${m.hi}`}</td>
                <td class="r">{m.cells}/{summary.total}</td>
                <td>{whereText(m.where)}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      {/if}
    {/if}
  {/snippet}

  {#snippet credits()}
    Spawn tables and map cells: <a href="https://www.serebii.net/pokearth/paldea/" target="_blank" rel="noopener">Serebii.net's Paldea, Kitakami and Blueberry maps</a> (one table per map cell; cells that stack several tables are merged here). Single-sourced and not cross-checked against a second source. Map: Game Freak / The Pokémon Company, via Serebii.net.
  {/snippet}
</LocatorLayout>

<style>
  .regs, .vers { display: inline-flex; padding: 4px; gap: 4px; background: var(--panel); border: 1px solid var(--line); border-radius: 16px; }
  .regs button, .vers button { border: 0; background: var(--panel2); color: var(--mut); font: inherit; font-weight: 800; font-size: 13px; padding: 9px 16px; border-radius: 12px; cursor: pointer; display: inline-flex; align-items: center; gap: 7px; transition: background .15s, color .15s; }
  .regs button:hover, .vers button:hover { color: var(--txt); }
  .regs button.pal.on { background: linear-gradient(135deg, #ff9a3c, #ff5a3c); color: #1b0b02; }
  .regs button.kit.on { background: linear-gradient(135deg, #5be08a, #1fb06a); color: #04170d; }
  .regs button.ter.on { background: linear-gradient(135deg, #6cc8ff, #4a7cff); color: #04112a; }
  .vers i { width: 10px; height: 10px; border-radius: 50%; display: inline-block; }
  .vers .sc i { background: #ff5a3c; } .vers .vi i { background: #a174ff; }
  .vers button.on.both { background: linear-gradient(90deg, #ff5a3c, #a174ff); color: #fff; }
  .vers button.on.sc { background: rgba(255, 90, 60, .25); color: #ffc2b5; box-shadow: inset 0 0 0 1px #ff5a3c; }
  .vers button.on.vi { background: rgba(161, 116, 255, .27); color: #dccdff; box-shadow: inset 0 0 0 1px #a174ff; }
  .cnt { font-size: 12px; color: var(--gold); }
  .k { display: inline-block; width: 11px; height: 11px; border-radius: 3px; margin: 0 4px -1px 8px; }
  .k.gold { background: rgba(255, 213, 74, .7); border: 1px solid var(--gold); margin-left: 0; } .k.blue { border: 2px solid var(--acc); } .k.pink { background: rgba(255, 79, 163, .6); border: 1px solid #ff4fa3; } .k.grey { background: rgba(150, 150, 150, .3); }
  .head { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; padding-top: 10px; }
  .seg2 { display: inline-flex; background: var(--panel2); border: 1px solid var(--line); border-radius: 12px; padding: 3px; }
  .seg2 button { border: 0; background: transparent; color: var(--mut); font: inherit; font-weight: 800; font-size: 12px; padding: 7px 13px; border-radius: 9px; cursor: pointer; }
  .seg2 button:disabled { opacity: .5; cursor: default; }
  .seg2 button.on { background: #ff4fa3; color: #fff; }
  .biomes { display: flex; gap: 6px; padding: 8px 0 4px; overflow-x: auto; scrollbar-width: thin; white-space: nowrap; }
  .biomes button { flex: none; border: 1px solid var(--line); background: var(--panel2); color: var(--mut); border-radius: 999px; padding: 4px 11px; font: inherit; font-size: 12px; font-weight: 700; cursor: pointer; }
  .biomes button:hover { color: var(--txt); border-color: var(--acc); }
  .biomes button.on { background: var(--acc); color: #fff; border-color: transparent; }
  tbody :global(td) { white-space: nowrap; } tbody :global(td:nth-child(2)) { white-space: normal; }
  .pad { padding: 14px 0; } .empty { padding: 60px 24px; text-align: center; } .empty .big { font-size: 38px; margin-bottom: 8px; }
  .sm { font-size: 11px; line-height: 1.3; }
</style>
