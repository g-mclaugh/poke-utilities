<script lang="ts">
  import PathTile from './PathTile.svelte';
  import { ROW_SIZES, isFilled, spriteFile } from './types';
  import LairMap from './LairMap.svelte';
  import { lairFromStages } from './lairStages';
  import TypeRank from './TypeRank.svelte';
  import type { Run } from './run.svelte';
  import { nodeLetter } from './letters';
  let { run, dash = false }: { run: Run; dash?: boolean } = $props();
  const adv = $derived(run.advisor!);
  const plan = $derived(run.plan());
  const map = $derived(plan ? adv.adviseMap({ stages: run.route, battle: run.battle, fightDone: run.fightDone, team: run.members, plan, foe: run.foe, hearts: run.hearts, preMet: run.preEvent != null }) : null);
  const anyChoice = $derived(run.route.some((s) => s.options.filter((o) => o.mon || o.type || o.event).length > 1 && s.chosen == null));
  const weak = $derived(map ? map.best.steps.reduce((a, s) => (s.p < a.p ? s : a), map.best.steps[0]) : null);
  const evIcon = { berries: '🍓', scientist: '🧪', backpacker: '🎒' } as const;
  const route = $derived(map ? map.best.pick.map((k, f) => (f >= map.from && k >= 0 ? nodeLetter(f, k) : f < map.from ? '·' : '?')) : []);
  let sel = $state<[number, number] | null>(null);
  let xsel = $state<number | null>(null);
  const rowName = ['Fight 1', 'Fight 2', 'Fight 3', 'Final boss'];
  const rowHint = ['pick 1 of 2', 'up to 4 paths', 'up to 4 paths', ''];
  function clear() { run.route.forEach((s) => { s.options = []; s.chosen = null; s.pre = null; }); }
</script>

<section class="dm-card" class:dash>
  <h3>Route map</h3>
  <p class="dm-sub">Drawn like the lair, from the bottom up: 2 paths into fight 1, then 4, then 4, then the boss. Tap a type on a path (or Species to type a name), then tick which paths above it leads up to. Each line between rows is a path you walk: pick berries 🍓, scientist 🧪 or backpacker 🎒 on it if that path has an encounter.</p>
  {#if !run.members.some((m) => m.mon)}
    <div class="dm-banner no">Pick your Pokémon first (step 1). The route is judged on your team.</div>
  {/if}
  {#if map && anyChoice && map.best}
    <div class="dm-banner go" aria-live="polite">
      <b class="big">Best route: {route.filter((r) => r !== '·').join(' → ')}</b>
      {#each map.best.steps as s}
        <div class="dm-note" style="color:inherit">{s.event ? evIcon[s.event] + ' ' : ''}{s.title} vs {s.foe}: team {Math.round(s.strength)}{s.faints ? ` · expect ${s.faints} faint${s.faints > 1 ? 's' : ''}` : ''}</div>
      {/each}
      <div class="dm-note" style="color:inherit;margin-top:4px">Chance your {run.hearts} heart{run.hearts === 1 ? '' : 's'} last the route: about {Math.round(map.best.survive * 100)}%.</div>
      {#if weak && map.best.steps.length > 1}<div style="margin-top:6px">Riskiest fight on this route: {weak.title} ({weak.foe}).</div>{/if}
    </div>
  {/if}
  <TypeRank {run} />

  <div class="lair">
    <div class="pic"><LairMap input={lairFromStages(run.route, { best: map && anyChoice ? map.best.pick : null, cur: run.nextFork, typeOf: (f, k) => run.route[f].options[k]?.type ?? adv.mon(run.route[f].options[k]?.mon)?.types[0] ?? null })}
      spriteOf={(f, k) => { const m = adv.mon(run.route[f].options[k]?.mon); return m ? spriteFile(m) : null; }}
      selected={sel} selectedCross={xsel} oncross={(g) => { xsel = xsel === g ? null : g; sel = null; }} startEvents={run.route[0].options.map((o) => o?.event ?? null)} onselect={(f, k) => { xsel = null; sel = sel && sel[0] === f && sel[1] === k ? null : [f, k]; }}
      onmark={(m) => (m.edge.j === null ? run.cyclePost(m.edge.f, m.edge.k) : run.cycleEdge(m.edge.f, m.edge.k, m.edge.j))} onstart={(j) => run.cycleEdge(-1, 0, j)} /></div>
    <div class="side">
    <p class="dm-note" class:hid={xsel != null || sel != null} style="margin:4px 0 0">Tap a path to set its type and species, or a crossroads (the ✚ diamonds after fight 2) to set which paths enter it and where it leads. Tap a <b>+</b> on a line for the encounter on it (🍓 berries, 🧪 scientist, 🎒 backpacker).</p>
    {#if xsel != null}
      <div class="xpanel">
        <div class="rl"><b>Crossroads {xsel + 1} (after fight 2)</b><button type="button" class="dm-btn sm" onclick={() => (xsel = null)}>Close</button></div>
        <p class="dm-note" style="margin:2px 0">Every path out of fight 2 goes through one of the two crossroads. Fight 2 paths that enter this one:</p>
        <div class="dm-row" style="gap:4px">{#each [0, 1, 2, 3] as k}<button type="button" class="dm-btn sm" class:on={run.xrOf(k) === xsel} aria-pressed={run.xrOf(k) === xsel} onclick={() => run.setXr(k, xsel!)}>{nodeLetter(1, k)}</button>{/each}</div>
        <p class="dm-note" style="margin:8px 0 2px">It leads to these fight 3 paths (at most 3, and never from an end path to the opposite end: C to J, F to G):</p>
        <div class="dm-row" style="gap:4px">{#each [0, 1, 2, 3] as j}<button type="button" class="dm-btn sm" class:on={run.xrTargets(xsel).includes(j)} aria-pressed={run.xrTargets(xsel).includes(j)} disabled={!run.xrTargetOk(xsel, j)} onclick={() => run.toggleXrTarget(xsel!, j)}>{nodeLetter(2, j)}</button>{/each}</div>
      </div>
    {/if}
    {#if sel}
      <div class="tiles one" style={`--n:${ROW_SIZES[sel[0]]}`}>
        <div class="rl"><b>{rowName[sel[0]]}{sel[0] < 3 ? ' · path ' + nodeLetter(sel[0], sel[1]) : ''}</b><button type="button" class="dm-btn sm" onclick={() => (sel = null)}>Close</button></div>
        {#key sel[0] + '-' + sel[1]}<PathTile {run} f={sel[0]} k={sel[1]} {map} canTake={sel[0] === run.nextFork} go full />{/key}
      </div>
    {/if}
    </div>
  </div>

  <div class="dm-row" style="margin-top:12px;justify-content:space-between">
    <span class="dm-note">Numbers are relative scores for comparing paths, not win chances.</span>
    <button type="button" class="dm-btn sm" onclick={clear}>Clear map</button>
  </div>
</section>

<style>
  .lair { margin-top: 10px; }
  .side { min-width: 0; }
  .hid { display: none; }
  /* a very wide screen (2160 px): the editor sits beside the map, so the whole raid fits without scrolling */
  @media (min-width: 1900px) {
    section.dash .pic { width: max(300px, min(520px, calc((100vh - 620px) * .714))); }
    section.dash .lair { display: grid; grid-template-columns: auto minmax(300px, 1fr); gap: 14px; align-items: start; }
    section.dash .side > :global(.tiles.one), section.dash .xpanel { margin-top: 0; }
  }
  .rl { display: flex; justify-content: space-between; align-items: baseline; font-size: 12px; color: var(--mut); margin-top: 2px; }
  .rl b { color: var(--txt); white-space: nowrap; }
  .tiles.one .rl { align-items: center; margin-bottom: 4px; }
  section.dash { display: flex; flex-direction: column; }
  section.dash > :global(*) { order: 2; }
  section.dash > h3 { order: 0; }
  section.dash > .lair { order: 1; margin-top: 0; }
  section.dash > .dm-sub { display: none; }
  .xpanel { margin-top: 10px; }
  .xpanel .rl { align-items: center; margin-bottom: 4px; }
  .tiles.one { margin-top: 10px; }
  .tiles { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; margin-top: 4px; }
</style>
