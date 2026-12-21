<script lang="ts">
  import { takeQuery } from './games';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { onMount } from 'svelte';
  import Sprite from '#lib/components/Sprite.svelte';
  import MonPeek from '#lib/components/MonPeek.svelte';
  import { dexMon } from '#lib/peek';
  import type { SvData } from '#lib/sv/logic';
  import { loadJSON } from '#lib/data';
  import type { LgData } from '#lib/lgpe/logic';
  import type { WildData } from '#lib/swsh/wild';
  import type { DenData } from '#lib/swsh/logic';
  import type { PlaData } from '#lib/arceus/logic';
  import type { WildData as PlaWildData } from '#lib/arceus/wild';
  import type { GuData } from '#lib/bdsp/logic';
  import type { RegionalData } from '#lib/regional/wild';
  import { REGIONAL_GAMES } from '#lib/regional/games';
  import SearchBox from './SearchBox.svelte';
  import VersionTag from './VersionTag.svelte';
  import { searchAll, type AllSources } from './allgames';

  /** Opens one game's own view with the search carried over. */
  let { onopen }: { onopen: (game: string, mode: string, query: string) => void } = $props();

  let src = $state<AllSources | null>(null);
  let failed = $state(false);
  let query = $state(takeQuery() || page.url.searchParams.get('q') || '');
  // keep the search in the address so the page can be linked (?game=all&q=Raichu)
  $effect(() => {
    const u = new URL(page.url.href);
    if ((u.searchParams.get('q') ?? '') === query.trim()) return;
    if (query.trim()) u.searchParams.set('q', query.trim()); else u.searchParams.delete('q');
    goto(u, { replaceState: true, reset: false });
  });

  onMount(() => {
    Promise.all([
      loadJSON<LgData>('data/lgpe_locations.json'), loadJSON<WildData>('data/swsh_wild.json'), loadJSON<DenData>('data/swsh_dens.json'),
      loadJSON<PlaData>('data/pla_outbreaks.json'), loadJSON<PlaWildData>('data/pla_wild.json'), loadJSON<GuData>('data/bdsp_gu.json'), loadJSON<SvData>('data/sv_cells.json'),
      Promise.all(REGIONAL_GAMES.map((g) => loadJSON<RegionalData>(g.file).then((data) => ({ title: g.title, data }))))
    ]).then(([lgpe, wild, dens, pla, plaWild, gu, sv, regional]) => (src = { lgpe, wild, dens, pla, plaWild, gu, sv, regional }), () => (failed = true));
  });

  const results = $derived(src ? searchAll(src, query) : []);
</script>

<div class="view">
  <h2 class="mh">All games <span class="tag">every game where a Pokémon spawns</span></h2>
  <div class="note">Search once to see where a Pokémon can be found in every game on the Locator. Each result opens that game's own view, with its map or detail, on the same search.</div>

  {#if failed}<div class="note" style="margin-top:12px">Could not load the spawn data. Reload the page to try again.</div>
  {:else if !src}<div class="note" style="margin-top:12px">Loading…</div>
  {:else}
  <section class="card">
    <SearchBox bind:value={query} placeholder="Pokémon name or dex number" />
    {#if !query.trim()}<div class="mut">Start typing a Pokémon's name (or its dex number).</div>
    {:else if !results.length}<div class="mut">No game here lists that Pokémon in the wild. It may be a gift, trade, fixed encounter or evolution only.</div>{/if}
    {#each results as r (r.d)}
      <div class="species">
        <div class="head">
          <Sprite file="{r.d}.png" size={44} shiny={false} />
          <MonPeek mon={dexMon(r.d, r.name)}><b>{r.name}</b></MonPeek>
          <span class="mut">in {r.entries.length} {r.entries.length === 1 ? 'view' : 'views'}</span>
        </div>
        <div class="ents">
          {#each r.entries as e (e.game + e.mode)}
            <div class="ent">
              <button class="lnk" onclick={() => onopen(e.game, e.mode, String(r.d))}>{e.title}</button>
              <span class="mut">{e.total} {e.total === 1 ? 'listing' : 'listings'}</span>
              <ul>
                {#each e.spots as s (s.name + s.detail + (s.tag ?? ''))}
                  <li>{s.name} <span class="mut">· {s.detail}</span>{#if s.tag} <VersionTag v={s.tag} only />{/if}</li>
                {/each}
                {#if e.total > e.spots.length}<li class="mut">and {e.total - e.spots.length} more</li>{/if}
              </ul>
            </div>
          {/each}
        </div>
      </div>
    {/each}
  </section>
  {/if}
</div>

<style>
  .view > section { margin-top: 14px; }
  .species { margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--line); }
  .head { display: flex; align-items: center; gap: 10px; }
  .ents { display: grid; grid-template-columns: repeat(auto-fill, minmax(300px, 1fr)); gap: 10px; margin-top: 8px; }
  .ent { background: var(--panel); border: 1px solid var(--line); border-radius: 8px; padding: 8px 10px; }
  .ent ul { margin: 4px 0 0; padding-left: 16px; font-size: 13px; display: grid; gap: 2px; }
</style>
