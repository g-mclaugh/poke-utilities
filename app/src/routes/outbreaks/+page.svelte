<script lang="ts">
  import { page } from '$app/state';
  import { loadJSON } from '#lib/data';
  import { norm } from '#lib/types';
  import { charm, openPlanner } from '#lib/stores';
  import { obSpark, obStand } from '#lib/outbreak/stores';
  import { buildIndex, type Index } from '#lib/outbreak/model';
  import type { AppData, OutbreakData, OutbreakSandwiches, RegionKey } from '#lib/outbreak/types';
  import OutbreakMap from '#lib/components/outbreak/OutbreakMap.svelte';
  import SpeciesSearch from '#lib/components/outbreak/SpeciesSearch.svelte';
  import DetailPanel from '#lib/components/outbreak/DetailPanel.svelte';
  import Counter from '#lib/components/outbreak/Counter.svelte';
  import TestLog from '#lib/components/outbreak/TestLog.svelte';
  import Toggle from '#lib/components/Toggle.svelte';
  import Pin from '#lib/components/Pin.svelte';

  let data = $state<{ app: AppData; ob: OutbreakData; sw: OutbreakSandwiches; idx: Index } | null>(null);
  let error = $state('');
  let selected = $state<string | null>(null);
  let region = $state<RegionKey>('paldea');
  let type = $state<string | null>(null);
  let pair = $state<string | null>(null);

  const entry = $derived(data && selected ? (data.idx.list.find((e) => e.n === selected) ?? null) : null);

  $effect(() => {
    Promise.all([loadJSON<AppData>('data/app_data.json'), loadJSON<OutbreakData>('data/outbreak_data.json'), loadJSON<OutbreakSandwiches>('data/outbreak_sandwiches.json')])
      .then(([app, ob, sw]) => {
        const idx = buildIndex(app, ob);
        data = { app, ob, sw, idx };
        const q = page.url.searchParams.get('mon');
        if (q && idx.list.some((e) => e.n === norm(q))) pick(norm(q), idx);
      })
      .catch((e) => (error = String(e)));
  });

  function pick(n: string, idx = data!.idx) {
    const e = idx.list.find((x) => x.n === n);
    if (!e) return;
    selected = n; pair = null;
    const regs = Object.keys(e.regs) as RegionKey[];
    if (!regs.includes(region)) region = regs[0];
    const ks = idx.byName[n] ?? [];
    type = ks.length ? data!.app.species[ks[0]].types[0] : null;
    // keep the search box showing the picked name
  }
</script>

<svelte:head><title>Outbreak Finder · PokéUtilities</title></svelte:head>

<div class="grid">
  <aside>
    <h1>SV Outbreak Finder</h1>
    <div class="sub">Where a species' mass outbreak can appear, plus the sandwiches for getting it and for hunting it.</div>
    <h2>Outbreak Pokémon</h2>
    {#if data}
      <SpeciesSearch list={data.idx.list} species={data.app.species} value={entry?.label ?? ''} onpick={(n) => pick(n)} />
    {:else}<div class="note">{error || 'Loading…'}</div>{/if}
    {#if !entry}<div class="note" style="margin-top:8px">Pick a Pokémon. Only species that can have mass outbreaks are listed.</div>{/if}

    <h2>Shiny odds</h2>
    <Toggle on={$charm} label="✨ Shiny Charm" sub="I have it (+2 shiny rolls)" onclick={() => charm.update((v) => !v)} />
    <div style="margin-top:6px"><Toggle on={$obSpark} label="🥪 Sparkling Power Lv.3 active" sub="(+3 shiny rolls, only for the matching type)" onclick={() => obSpark.update((v) => !v)} /></div>
    <button class="chip plan" onclick={() => openPlanner(type ?? undefined)}>🧮 Open Herba planner</button>

    <h2>Stand-near zone</h2>
    <div class="card" style="margin-top:0">
      <label class="row"><input type="checkbox" checked={$obStand} onchange={(e) => obStand.set(e.currentTarget.checked)} /> <span>Show where to stand</span> <span style="margin-left:auto"><Pin w={22} h={28} /></span></label>
      <div class="note">Reddit reports outbreaks spawn less often right on top of you, and the area you stand in feeds the outbreak's species pool. The shaded zone and pins are in the same area, a short distance from the biome, and skip spots you can't walk to (Area Zero's crater wall, Terarium's outer ring). Look for this pin on the map: A starting point for your own testing, not a confirmed rule.</div>
    </div>

    <h2>Test log <small>(this Pokémon)</small></h2>
    <TestLog n={selected} />

    <h2>Outbreak counter <small>(defeated or caught from the outbreak)</small></h2>
    <Counter />

    <div class="note" style="margin-top:12px">Outbreak biome lists: Bulbapedia. Map &amp; area data: Serebii/Bulbapedia via the isolation hunter. Sandwich recipes are solved with a simulator validated against official recipes. Shading is <b>approximate</b>.</div>
  </aside>

  <main>
    {#if data}
      <OutbreakMap app={data.app} ob={data.ob} idx={data.idx} {entry} {region} onregion={(r) => (region = r)} />
    {:else}<div class="note" style="padding:20px">{error || 'Loading map data…'}</div>{/if}
  </main>

  <aside class="detail">
    {#if data && entry}
      <DetailPanel app={data.app} ob={data.ob} idx={data.idx} sw={data.sw} {entry} {region} bind:type bind:pair />
    {:else}<div class="note">Pick a Pokémon to see where its outbreak can appear.</div>{/if}
  </aside>
</div>

<style>
  .grid { display: grid; grid-template-columns: 320px 1fr 380px; height: calc(100vh - 53px); height: calc(100dvh - 53px); }
  aside { background: var(--panel); overflow: auto; padding: 14px; border-right: 1px solid var(--line); }
  .detail { border-left: 1px solid var(--line); border-right: 0; }
  main { position: relative; min-width: 0; }
  .plan { display: block; width: 100%; text-align: center; margin-top: 12px; font-weight: 700; }
  .row { display: flex; gap: 8px; align-items: center; }
  small { color: var(--mut); }
  @media (max-width: 1000px) { .grid { grid-template-columns: 1fr; grid-template-rows: auto 60vh auto; height: auto; } }
</style>
