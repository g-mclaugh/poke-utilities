<script lang="ts">
  import { page } from '$app/state';
  import { loadJSON } from '#lib/data';
  import { norm } from '#lib/types';
  import { charm, players, openPlanner } from '#lib/stores';
  import { oddsFor, fmtN } from '#lib/odds';
  import { IsoController } from '#lib/isolation/controller.svelte';
  import type { IsoApp, TimeKey, Version } from '#lib/isolation/types';
  import IsoMap from '#lib/components/isolation/IsoMap.svelte';
  import TargetSearch from '#lib/components/isolation/TargetSearch.svelte';
  import TargetBox from '#lib/components/isolation/TargetBox.svelte';
  import Browse from '#lib/components/isolation/Browse.svelte';
  import ZoneDetail from '#lib/components/isolation/ZoneDetail.svelte';
  import Toggle from '#lib/components/Toggle.svelte';
  import TypeChip from '#lib/components/TypeChip.svelte';
  import Sprite from '#lib/components/Sprite.svelte';
  import MonPeek from '#lib/components/MonPeek.svelte';
  import { svMon } from '#lib/peek';
  import { cap } from '#lib/types';
  import { compTxt } from '#lib/isolation/engine';

  let ctl = $state<IsoController | null>(null);
  let cur = $state<Record<string, { where: string; src?: string }>>({});
  let error = $state('');
  let showAreas = $state(true);

  $effect(() => {
    loadJSON<IsoApp>('data/app_data.json').then((a) => {
      const c = new IsoController(a);
      ctl = c;
      const q = page.url.searchParams.get('mon');
      if (q && c.idx.byName[norm(q)]) c.setTarget(norm(q));
    }).catch((e) => (error = String(e)));
    loadJSON<typeof cur>('data/my_notes.json').then((j) => (cur = j ?? {})).catch(() => {});
  });

  const VERS: [Version, string][] = [['scarlet', 'Scarlet'], ['violet', 'Violet']];
  const TIMES: [TimeKey, string][] = [['any', '🕒 Any'], ['morning', '🌅 Morning'], ['day', '☀️ Day'], ['evening', '🌇 Evening'], ['night', '🌙 Night']];
  const a = $derived(oddsFor({ charm: $charm, sparkling: true }));
  const b = $derived(oddsFor({ charm: $charm }));
  const ncLabel = $derived(!ctl ? '' : ctl.maxComp === 0 ? '· isolated only' : ctl.maxComp >= ctl.maxC ? `· up to ${ctl.maxComp} (all)` : `· up to ${ctl.maxComp} other${ctl.maxComp > 1 ? 's' : ''}`);
  const none = $derived(ctl?.out ? ctl.out.results.filter((r) => r.present).length : 0);
</script>

<svelte:head><title>Isolation hunter · PokéUtilities</title></svelte:head>

<div class="grid">
  <aside>
    <h1>SV Isolation Hunter</h1>
    <div class="sub">Find where only one Pokémon of a type can spawn, then the sandwich to use.</div>
    {#if !ctl}<div class="note" style="margin-top:12px">{error || 'Loading spawn data…'}</div>{:else}
      <h2>Game version</h2>
      <div class="seg">{#each VERS as [v, l]}<button class:on={ctl.ver === v} onclick={() => ctl!.setVer(v)}>{l}</button>{/each}</div>
      <h2>Players making the sandwich <small>(each adds ≥1 filling &amp; ≥1 condiment)</small></h2>
      <div class="seg">{#each [1, 2, 3, 4] as n}<button class:on={$players === n} onclick={() => players.set(n)}>{n}</button>{/each}</div>
      <h2>Time of day <small>(applied where weights are known)</small></h2>
      <div class="seg time">{#each TIMES as [t, l]}<button data-k={t} class:on={ctl.time === t} onclick={() => ctl!.setTime(t)}>{l}</button>{/each}</div>
      <h2>Shiny odds</h2>
      <Toggle on={$charm} label="✨ Shiny Charm" sub="I have it (+2 shiny rolls)" onclick={() => charm.update((v) => !v)} />
      <div class="odds"><span class="big">1 in {fmtN(a.one)}</span> with Sparkling Power Lv.3{$charm ? ' + Shiny Charm' : ''} · 50% by ~{fmtN(a.half)} encounters, 90% by ~{fmtN(a.ninety)} <br />Without the sandwich: 1 in {fmtN(b.one)}</div>
      <h2>Target Pokémon</h2>
      <TargetSearch {ctl} />
      <TargetBox {ctl} />
      <Browse {ctl} />
      <div class="ncard"><b style="font-size:13px">Spots shared with other Pokémon</b> <small class="sub">{ncLabel}</small>
        <input type="range" min="0" max={ctl.maxC} value={ctl.maxComp} oninput={(e) => ctl!.setMaxComp(+e.currentTarget.value)} />
        <button class="chip" style="width:100%;margin-top:4px" onclick={() => ctl!.minComp()}>↺ Set to the minimum that shows spots</button>
        <div class="note">0 = only spots where just your target can spawn. Slide right to also see spots where it shares the type pool with 1, 2, 3… other Pokémon.</div></div>
      <h2>Hunt zones <small>{ctl.out ? `(${ctl.zones.length} here · ${ctl.total} total)` : ''}</small></h2>
      {#if !ctl.target || !ctl.out}<div class="note">Pick a Pokémon to see where to go.</div>
      {:else if !ctl.zones.length}<div class="note">No isolated zone for {cap(ctl.app.species[ctl.target.keys[0]].name)} as {cap(ctl.type)} in this region/version/time{#if none}. {none} spawn cells exist, but each has {cap(ctl.type)} competitors — move the slider right (or press “Set to the minimum”), or try another version or another time of day.{:else}.{/if}</div>
      {:else}
        {#each ctl.zones as z (z.n)}
          <div class="zone" class:on={ctl.selN === z.n} role="button" tabindex="0" onclick={() => ctl!.select(z.n, true)} onkeydown={(e) => e.key === 'Enter' && ctl!.select(z.n, true)}>
            <div class="znum" class:near={z.tier === 'near'}>{z.n}</div>
            <div><b>{ctl.app.pages[z.area]}</b>{#if z.confArea < 0.5} <small>(approx.)</small>{/if}{#if z.sliver} <small>(mostly water — stay on the coast/land inside the outline)</small>{/if}
              <div class="zmons">
                <span class="zm tgt" title="{cap(ctl.app.species[ctl.target.keys[0]].name)} (your target)"><MonPeek mark={false} mon={svMon(ctl.app.species[ctl.target.keys[0]])}><Sprite file={ctl.app.species[ctl.target.keys[0]].shiny} size={44} /></MonPeek><small>{cap(ctl.app.species[ctl.target.keys[0]].name)}</small></span>
                {#each ctl.zoneComps(z) as c}<span class="zm" title="{c.name} · {c.pct}% of the {cap(ctl.type)} pool"><MonPeek mark={false} mon={svMon(ctl.app.species[c.k])}><Sprite file={ctl.app.species[c.k].shiny} size={44} /></MonPeek><small>{c.name}</small></span>{/each}
              </div>
              <span class="note">{#if z.tier === 'iso'}<b style="color:var(--gold)">✔ Isolated</b> — only {cap(ctl.app.species[ctl.target.keys[0]].name)} can spawn{:else}<b style="color:#fb923c">⚠ Not isolated</b> — shares with <b style="color:#fff">{compTxt(ctl.app, ctl.ctx!, z.info)}</b>{/if} · {z.pct.toFixed(1)}% of map · {Math.round(z.info.share.frac * 100)}% {cap(ctl.type)} pool{z.info.share.known ? '' : ' (est.)'}</span></div>
          </div>
        {/each}
      {/if}
      <h2>Display</h2>
      <div class="ck"><span style="flex:1">Safety margin <small>({ctl.margin})</small></span></div>
      <input type="range" min="0" max="30" value={ctl.margin} oninput={(e) => ctl!.setMargin(+e.currentTarget.value)} />
      <div class="note">Spawns appear around you, so a bigger margin keeps you farther from the zone's edge. 0 shows the whole zone; raise it to see only the safer core (small zones may disappear).</div>
      <label class="ck"><input type="checkbox" bind:checked={showAreas} /> Show area names</label>
      <div class="note" style="margin-top:14px">Map &amp; spawn points: Serebii (via the community isolated-encounter optimizer). Weights/times: Bulbapedia. Spot notes: cbk_zip's sheets. Pools are <b>predicted</b> until verified in-game.</div>
    {/if}
  </aside>
  <main>{#if ctl}<IsoMap {ctl} {showAreas} />{/if}</main>
  <aside class="detail">{#if ctl}<ZoneDetail {ctl} {cur} />{:else}<div class="note">Click a marker or a ranked spot to see the spawn pool and sandwich.</div>{/if}</aside>
</div>

<style>
  .grid { display: grid; grid-template-columns: 320px 1fr 380px; height: calc(100vh - 53px); height: calc(100dvh - 53px); }
  aside { background: var(--panel); overflow: auto; padding: 14px; border-right: 1px solid var(--line); }
  .detail { border-left: 1px solid var(--line); border-right: 0; overflow-x: hidden; }
  main { position: relative; min-width: 0; }
  small { color: var(--mut); }
  .time button[data-k='morning'].on { background: linear-gradient(160deg, #f59e0b, #fb7185); color: #2b1300; }
  .time button[data-k='day'].on { background: linear-gradient(160deg, #38bdf8, var(--gold)); color: #082033; }
  .time button[data-k='evening'].on { background: linear-gradient(160deg, #f97316, #a855f7); color: #fff; }
  .time button[data-k='night'].on { background: linear-gradient(160deg, #1e293b, #4338ca); color: #fff; }
  @media (max-width: 1000px) { .grid { grid-template-columns: 1fr; grid-template-rows: auto 60vh auto; height: auto; } }
</style>
