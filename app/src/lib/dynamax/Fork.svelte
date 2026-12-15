<script lang="ts">
  import PathTile from './PathTile.svelte';
  import { FORKS, ROW_SIZES, isFilled, type RouteEvent } from './types';
  import type { Run } from './run.svelte';
  import type { Advisor } from './advisor';
  /** one row of the lair (the paths on offer right now), for the Pick and After screens; the Map tab draws the whole lair */
  let { run, f, map, canTake = false, showPre = false }: { run: Run; f: number; map: ReturnType<Advisor['adviseMap']>; canTake?: boolean; showPre?: boolean } = $props();
  const st = $derived(run.route[f]);
  const letters = ['A', 'B', 'C', 'D'];
  const EVENTS: [RouteEvent | null, string, string][] = [[null, '—', 'Nothing'], ['berries', '🍓', 'Berries'], ['scientist', '🧪', 'Scientist'], ['backpacker', '🎒', 'Backpacker']];
  const SLOTS = $derived(Array.from({ length: ROW_SIZES[f] }, (_, i) => i));
  const filled = $derived(st.options.filter(isFilled).length);
  const bestK = $derived(map && filled > 1 ? map.best.pick[f] ?? -1 : -1);
  const title = $derived(['Before fight 1', 'After fight 1', 'After fight 2', 'After fight 3'][f]);
  const leads = $derived(['leads to fight 1', 'leads to fight 2', 'leads to fight 3', 'leads to the final boss'][f]);
  // the paths you can really take from where you stand: the path taken in the row before leads to some of these. One tap per path corrects it.
  const prev = $derived(f > 0 ? run.route[f - 1] : null);
  const from = $derived(prev && prev.chosen != null ? prev.options[prev.chosen] : null);
  const preLabel = $derived(f === 0 ? 'Before the path' : `Right after fight ${f}`);
</script>

<div class="fk">
  <div class="dm-row hd"><b>{title}</b><span class="dm-note">{leads}</span></div>
  {#if showPre}
    <div class="pre" role="group" aria-label={`Encounter ${preLabel.toLowerCase()}, before choosing a path`}>
      <span class="dm-note">{preLabel}:</span>
      {#each EVENTS as [ev, icon, label]}
        <button type="button" class="chip" class:on={(st.pre ?? null) === ev} aria-pressed={(st.pre ?? null) === ev} aria-label={label} title={label} onclick={() => (ev ? run.setPre(f, ev) : st.pre && run.setPre(f, st.pre))}>{icon}</button>
      {/each}
    </div>
  {/if}
  {#if canTake && from && st.chosen == null && f < FORKS - 1}
    <div class="dm-row reach" role="group" aria-label="Paths you can take from here">
      <span class="dm-note">{from.linksGuess ? 'Guessed from where you stand. Tap to fix:' : 'You can take:'}</span>
      {#each SLOTS as j (j)}<button type="button" class="chip" class:on={(from.links ?? []).includes(j)} aria-pressed={(from.links ?? []).includes(j)} onclick={() => run.toggleLink(f - 1, prev!.chosen!, j)}>{letters[j]}</button>{/each}
    </div>
  {/if}
  <div class="tiles" style={`--n:${ROW_SIZES[f]}`} role="group" aria-label="Paths">
    {#each SLOTS as k (k)}<PathTile {run} {f} {k} {map} {canTake} />{/each}
  </div>
  {#if canTake && st.chosen != null}
    <div class="dm-row acts"><span class="dm-note">Took path {letters[st.chosen]}.</span></div>
  {/if}
</div>

<style>
  .fk { border-top: 1px solid var(--line); padding-top: 10px; margin-top: 12px; }
  .fk:first-of-type { border-top: 0; margin-top: 4px; padding-top: 0; }
  .hd { justify-content: space-between; flex-wrap: nowrap; }
  .pre { display: flex; align-items: center; gap: 4px; margin-top: 6px; flex-wrap: wrap; }
  .chip { all: unset; cursor: pointer; min-width: 34px; height: 30px; box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; border-radius: 9px; border: 1px solid var(--line); background: var(--panel2); font-size: 15px; color: var(--mut); }
  .chip.on { background: var(--acc); color: #fff; border-color: transparent; }
  .tiles { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; margin-top: 8px; }
  .acts { margin-top: 10px; gap: 6px; }
</style>
