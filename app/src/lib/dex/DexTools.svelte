<script lang="ts">
  import { TYPES, TCOL, typeInk } from './model';
  import { asset } from '#lib/config';
  import type { Dex } from './dex.svelte';
  let { dex }: { dex: Dex } = $props();
  const status = $derived<[string, string][]>([['all', 'All'], ['have', 'Collected'], ...(dex.hasGame ? [['game', dex.scope === 'home' ? 'Kept in a game' : 'Caught'] as [string, string]] : []), ['miss', 'Missing'], ...(dex.hasEvo ? [['evo', 'Needs evolving'] as [string, string]] : [])]);
</script>

<section class="tools">
  <div class="row">
    <input class="search" type="search" placeholder="Search name, form or dex number" aria-label="Search" autocomplete="off" value={dex.f.q} oninput={(e) => (dex.f.q = e.currentTarget.value.trim())} />
    <div class="seg" role="group" aria-label="Status">{#each status as [id, l] (id)}<button type="button" class:on={dex.f.status === id} onclick={() => (dex.f.status = id as typeof dex.f.status)}>{l}</button>{/each}</div>
    <div class="seg" role="group" aria-label="Layout"><button type="button" class:on={dex.mode === 'boxes'} onclick={() => (dex.mode = 'boxes')}>Boxes</button><button type="button" class:on={dex.mode === 'grid'} onclick={() => (dex.mode = 'grid')}>Grid</button></div>
    <button type="button" class="chip sw" class:on={dex.quick} aria-pressed={dex.quick} onclick={() => (dex.quick = !dex.quick)} title="Tap a missing Pokémon to add it to your collection straight away">⚡ Quick add</button>
    {#if dex.anyFilter}<button type="button" class="clear" onclick={() => dex.clearFilters()}>Clear filters</button>{/if}
  </div>
  <div class="row">
    <span class="lab">Type</span>
    <div class="types">
      {#each TYPES as t (t)}
        <button type="button" class="tc" aria-pressed={!!dex.f.types[t]} style="--tcol:{TCOL[t]};--tink:{typeInk(t)}" onclick={() => dex.toggleType(t)}><img src={asset(`types/${t.toLowerCase()}.png`)} alt="" width="20" height="20" loading="lazy" />{t}</button>
      {/each}
    </div>
  </div>
</section>

<style>
  .tools { display: grid; gap: 10px; margin-bottom: 12px; }
  .row { display: flex; gap: 10px; flex-wrap: wrap; align-items: center; }
  .search { flex: 1 1 220px; min-width: 180px; max-width: 360px; padding: 10px 16px; border: 0; background: rgba(255,255,255,.07); color: var(--txt); border-radius: 999px; font: inherit; }
  .sw.on { background: var(--gold); border-color: var(--gold); color: #1a1300; font-weight: 700; }
  .lab { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--mut); font-weight: 700; }
  .types { display: flex; gap: 6px; flex-wrap: wrap; }
  .tc { display: inline-flex; align-items: center; gap: 6px; border: 0; background: rgba(255,255,255,.07); color: var(--txt); border-radius: 99px; padding: 3px 12px 3px 3px; font: inherit; font-size: 13px; cursor: pointer; }
  .tc img { display: block; border-radius: 50%; }
  .tc[aria-pressed='true'] { background: var(--tcol); border-color: var(--tcol); color: var(--tink); }
  .clear { border: 0; background: transparent; color: var(--acc); font-weight: 600; cursor: pointer; padding: 6px; font: inherit; font-weight: 600; }
</style>
