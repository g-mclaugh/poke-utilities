<script lang="ts">
  import { onMount } from 'svelte';
  import Sprite from '#lib/components/Sprite.svelte';
  import LocatorMap from '#lib/components/LocatorMap.svelte';
  import MonPeek from '#lib/components/MonPeek.svelte';
  import Toggle from '#lib/components/Toggle.svelte';
  import { HISUI_MAP } from '#lib/arceus/map';
  import { loadJSON } from '#lib/data';
  import { findWild, areasOf, locsOf, bySpawn, bestRate, levelText, rateText, whenText, label, SECTION_LABEL, type WildData, type WSpawn } from '#lib/arceus/wild';
  import LocatorLayout from './LocatorLayout.svelte';
  import AreaChips from './AreaChips.svelte';
  import { takeQuery } from './games';

  let data = $state<WildData | null>(null);
  let failed = $state(false);
  let query = $state(takeQuery());
  let area = $state('Obsidian Fieldlands');
  let selected = $state<string | null>(null);
  let alphaOnly = $state(false);

  onMount(() => { loadJSON<WildData>('data/pla_wild.json').then((d) => (data = d), () => (failed = true)); });

  const found = $derived(data ? findWild(data, query, alphaOnly) : []);
  const litAreas = $derived(areasOf(found));
  const litLocs = $derived(locsOf(found));
  const areas = $derived(data ? Object.keys(data.areas) : []);
  /** locations with wild spawns (camps, arenas and the like list none) */
  const locs = $derived(data ? data.areas[area].filter((l) => l.spawns.length) : []);
  const loc = $derived(locs.find((l) => l.id === selected) ?? locs[0] ?? null);
  const pickArea = (a: string) => { area = a; selected = null; };
  const pickLoc = (a: string, id: string) => { area = a; selected = id; };
  const rows = $derived.by(() => {
    if (!data || !loc) return [];
    const groups = new Map<string, WSpawn[]>();
    for (const s of [...loc.spawns].sort(bySpawn)) { const k = data.sections[s.sec]; groups.set(k, [...(groups.get(k) ?? []), s]); }
    return [...groups].sort((a, b) => data!.sections.indexOf(a[0]) - data!.sections.indexOf(b[0]));
  });
  const rateLine = (s: WSpawn) => s.p.map(([r, cs]) => `${rateText(r)}${data && !(cs.length === 1 && data.conds[cs[0]] === 'All Day - All Weather') ? ` ${whenText(cs.map((c) => data!.conds[c]))}` : ''}`);
</script>

<LocatorLayout bind:query placeholder="Pokémon name or dex number" selKey={selected ?? area} title="Legends: Arceus wild spawns" tag="regular, alpha and special spawns by location" loading={!data} {failed}
  blurb="Everything that lives in each location, including alpha Pokémon, Pokémon in shaking trees and ore deposits, and the ones that only appear at certain times or in certain weather. Mass outbreaks and space-time distortions are on the other view.">
  {#snippet options()}
    <Toggle on={alphaOnly} label="Alpha only" sub="Hide regular spawns" onclick={() => (alphaOnly = !alphaOnly)} />
  {/snippet}

  {#snippet results()}
    {#if query.trim() && !found.length}<div class="mut">{alphaOnly ? 'No alpha of that Pokémon spawns in the wild.' : 'Not a wild spawn anywhere in Hisui. It may only appear in outbreaks or distortions.'}</div>{/if}
    {#each found as f (f.d)}
      <div class="hit">
        <Sprite file={f.hits[0].spawn.file} size={44} shiny={false} />
        <div>
          <MonPeek mon={{ d: f.d, n: f.n, file: f.hits[0].spawn.file, fl: f.hits[0].spawn.fl }}><b>{label(f.hits[0].spawn)}</b></MonPeek>
          <ul>
            {#each f.hits as h, i (i)}
              <li>
                <button class="lnk" onclick={() => pickLoc(h.area, h.loc.id)}>{h.loc.name}</button> <span class="mut">({h.area})</span>
                · {SECTION_LABEL[h.sec]}{h.spawn.alpha ? ' · alpha' : ''} · {rateText(bestRate(h.spawn))} · Lv {levelText(h.spawn.l)}
              </li>
            {/each}
          </ul>
        </div>
      </div>
    {/each}
  {/snippet}

  {#snippet map()}
    <LocatorMap map={HISUI_MAP} region={area} litRegions={litAreas} onregion={pickArea} onloc={() => {}} />
    <div class="mut" style="margin-top:6px">Area outlines are approximate; pick a location from the list. Map image: Game Freak / The Pokémon Company, via Serebii.net.</div>
  {/snippet}

  {#snippet picker()}
    <AreaChips items={areas.map((a) => ({ id: a, name: a }))} selected={area} onselect={pickArea} />
    <h3 style="margin-top:12px">{area}</h3>
    <AreaChips items={locs} selected={loc?.id ?? null} lit={litLocs} onselect={(id) => (selected = id)} />
  {/snippet}

  {#snippet detail()}
    {#if loc}
      <h3>{loc.name} <span class="tag">{area}</span></h3>
      {#each rows as [sec, list] (sec)}
        <h4>{SECTION_LABEL[sec] ?? sec}</h4>
        <table class="mk">
          <thead><tr><th></th><th>Pokémon</th><th class="r">Level</th><th>Rate</th></tr></thead>
          <tbody>
            {#each list as s, i (i)}
              <tr class:hl={query.trim() && found.some((f) => f.d === s.d)}>
                <td><MonPeek mon={{ d: s.d, n: s.n, file: s.file, fl: s.fl }}><Sprite file={s.file} size={32} shiny={false} /></MonPeek></td>
                <td>{label(s)}{#if s.alpha} <span class="alpha">Alpha</span>{/if}</td>
                <td class="r">{levelText(s.l)}</td>
                <td>{#each rateLine(s) as t, j (j)}<div>{t}</div>{/each}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      {/each}
      <div class="mut" style="margin-top:8px">A rate is the chance within one spawn group. A location has several groups, so the rates here add up to more than 100%. Several rates for one Pokémon are different groups.</div>
    {:else}<div class="mut">Pick a location.</div>{/if}
  {/snippet}

  {#snippet credits()}
    Spawn tables and rates: <a href="https://www.serebii.net/pokearth/hisui/" target="_blank" rel="noopener">Serebii.net's Hisui Pokéarth</a>. Map image: Game Freak / The Pokémon Company, via Serebii.net.
  {/snippet}
</LocatorLayout>

<style>
  .alpha { font-size: 10px; font-weight: 700; color: var(--gold); border: 1px solid var(--gold); border-radius: 6px; padding: 0 5px; margin-left: 4px; }
</style>
