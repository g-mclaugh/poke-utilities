<script lang="ts">
  import Sprite from './Sprite.svelte';
  import MonPicker from './MonPicker.svelte';
  import TypeChip from '#lib/components/TypeChip.svelte';
  import { TCOL, TYPE_LIST as ALL_TYPES } from '#lib/types';
  import { asset } from '#lib/config';
  import { displayName } from './calc';
  import { FORKS, ROW_SIZES, isFilled, spriteFile } from './types';
  import type { Run } from './run.svelte';
  import type { Advisor } from './advisor';
  import { nodeLetter } from './letters';
  /**
   * One path of the lair, edited in place: tap a type, optionally a species, and (for the first two rows) which paths above it leads to.
   * Everything is one tap except typing a species name.
   */
  let { run, f, k, map, canTake = false, go = false, full = false }: { run: Run; f: number; k: number; map: ReturnType<Advisor['adviseMap']>; canTake?: boolean; go?: boolean; full?: boolean } = $props();
  const adv = $derived(run.advisor!);
  const st = $derived(run.route[f]);
  const o = $derived(st.options[k] ?? { mon: null, type: null, event: null });
  const toBoss = $derived(f === FORKS - 1);
  const m = $derived(toBoss ? adv.mon(run.target) : adv.mon(o.mon));
  const L = (j: number) => nodeLetter(f, j);
  const nextL = (j: number) => nodeLetter(f + 1, j);
  const TYPES = [...ALL_TYPES].sort();
  const filled = $derived(st.options.filter(isFilled).length);
  const bestK = $derived(map && filled > 1 ? map.best.pick[f] ?? -1 : -1);
  const score = $derived(isFilled(o) && map && filled > 1 && st.chosen == null ? map.combos.find((x) => x.pick[f] === k)?.score : undefined);
  const next = $derived(f < FORKS - 2 ? ROW_SIZES[f + 1] : 0);
  let typing = $state(false);
  // the stretch walked to reach this path (from the path taken in the row before, or from the start): an encounter can be on it, and the lair read may already know
  const srcK = $derived(f > 0 ? run.route[f - 1].chosen : null);
  const edgeOk = $derived(!go && (f === 0 || srcK != null));
  const edge = $derived(edgeOk ? run.edgeEv(f, k) : null);
  const EV_ICON = { berries: '🍓', scientist: '🧪', backpacker: '🎒' } as const;
  function cycleEdge() { if (f === 0) run.cycleEdge(-1, 0, k); else if (srcK != null) run.cycleEdge(f - 1, srcK, toBoss ? 0 : k); }
  const typed = $derived(!!o.type || !!o.mon);
  /** every card is the same size: a row of 2 or 1 cards keeps the width of a card in a row of 4 */
  const span = $derived(4 / ROW_SIZES[f]);
  function pickSpecies(id: string | null) {
    if (!id) return;
    run.setOption(f, k, { mon: id, type: o.type ?? adv.mon(id)?.types[0] ?? null });
    typing = false;
  }
</script>

<div class="tile" class:wide={typing} class:bossy={toBoss} style:grid-column={typing || toBoss || full ? '1 / -1' : `${k * span + 1} / span ${span}`} style:width={typing || toBoss || full ? '100%' : span === 1 ? '100%' : `calc((100% - ${(span - 1) * 6}px) / ${span})`} class:taken={st.chosen === k} class:best={st.chosen == null && bestK === k} class:ghost={!run.reachable(f, k)}
  style:--tc={o.type ? TCOL[o.type] : undefined} role="group" aria-label={`Path ${L(k)}${o.type ? ', ' + o.type : ''}${m ? ', ' + displayName(m) : ''}`}>
  <div class="top">{#if !toBoss}<b class="ltr">{L(k)}</b>{/if}
    {#if edgeOk}<button type="button" class="evb" class:on={!!edge} aria-label={`Encounter on the way to path ${L(k)}: ${edge ?? 'none'}. Tap to change`} title="Encounter on the way to this path (tap: none, berries, scientist, backpacker)" onclick={cycleEdge}>{edge ? EV_ICON[edge] : '＋'}</button>{/if}
    {#if st.chosen === k}<i class="tag taken">TAKEN</i>{:else if st.chosen == null && bestK === k}<i class="tag best">BEST</i>{:else if score !== undefined}<i class="tag">{Math.round(score)}</i>{/if}
  </div>

  {#if toBoss}
    {#if m}<div class="body"><Sprite file={spriteFile(m)} size={96} shiny={false} /><span class="nm big">{displayName(m)}</span><span class="tps">{#each m.types as t}<TypeChip {t} icon />{/each}</span></div>{/if}
  {:else if typing}
    <MonPicker advisor={adv} value={null} onpick={pickSpecies} placeholder="Species…" autofocus />
    <button type="button" class="mini" onclick={() => (typing = false)}>Cancel</button>
  {:else if !typed}
    <div class="types" role="group" aria-label={`Path ${L(k)} type`}>
      {#each TYPES as ty (ty)}
        <button type="button" class="tb" style={`background:${TCOL[ty]}`} aria-label={ty} title={ty} onclick={() => run.setOption(f, k, { type: ty as never })}><img src={asset(`types/${ty}.png`)} alt="" width="18" height="18" /></button>
      {/each}
    </div>
    <button type="button" class="mini" onclick={() => (typing = true)}>Species</button>
  {:else}
    <div class="body">
      {#if m}<Sprite file={spriteFile(m)} size={44} shiny={false} /><span class="nm">{m.name}</span><span class="tps">{#each m.types as t}<TypeChip {t} icon />{/each}</span>
      {:else if o.type}<span class="tps"><TypeChip t={o.type} icon /></span>{/if}
    </div>
    <div class="btns">
      <button type="button" class="mini" onclick={() => (typing = true)}>{o.mon ? 'Change species' : 'Species'}</button>
      <button type="button" class="mini" onclick={() => run.clearOption(f, k)}>Clear</button>
    </div>
  {/if}

  {#if f === 0 && !typing}
    <div class="lk" role="group" aria-label={`Path ${L(k)} leads up to`}>
      <span class="up">↑</span>
      {#each Array(next) as _, j}
        <button type="button" class:on={(o.links ?? []).includes(j)} aria-pressed={(o.links ?? []).includes(j)} disabled={!run.linkOk(f, k, j)} aria-label={`Leads to ${nextL(j)}`} onclick={() => run.toggleLink(f, k, j)}>{nextL(j)}</button>
      {/each}
    </div>
  {:else if f === 1 && !typing}
    <div class="lk" role="group" aria-label={`Path ${L(k)} enters crossroads`}>
      <span class="up">✚ into</span>
      {#each [0, 1] as g}
        <button type="button" class:on={run.xrOf(k) === g} aria-pressed={run.xrOf(k) === g} aria-label={`Crossroads ${g + 1}`} onclick={() => run.setXr(k, g)}>{g + 1}</button>
      {/each}
    </div>
  {/if}
  {#if canTake && !typing && (isFilled(o) || toBoss) && st.chosen == null && run.reachable(f, k)}
    <button type="button" class="take {bestK === k ? 'pri' : ''}" onclick={() => (go ? run.takeOnMap(f, k) : run.take(f, k))}>{go ? `Take ${L(k)} → fight` : `Take ${L(k)}`}</button>
  {:else if canTake && st.chosen === k}
    <button type="button" class="mini" onclick={() => run.untake(f)}>Undo choice</button>
  {/if}
</div>

<style>
  .tile { box-sizing: border-box; position: relative; display: flex; flex-direction: column; gap: 4px; padding: 5px 4px 6px; border-radius: 12px; border: 2px solid var(--line); min-width: 0; background: linear-gradient(160deg, color-mix(in srgb, var(--tc, var(--line)) 34%, var(--deep)) 0%, var(--deep) 80%); }
  .tile { justify-self: center; }
  .tile.bossy { padding: 10px; }
  .nm.big { font-size: 18px; }
  .tps { display: flex; flex-wrap: wrap; gap: 3px; justify-content: center; font-size: 11px; }
  .tile.ghost { opacity: 0.45; }
  .tile.best { border-color: #2f7d4f; }
  .tile.taken { border-color: var(--acc); }
  .top { display: flex; justify-content: space-between; align-items: center; min-height: 18px; }
  .ltr { font-size: 12px; width: 18px; height: 18px; border-radius: 50%; background: #0b1020aa; display: inline-flex; align-items: center; justify-content: center; }
  .evb { all: unset; cursor: pointer; font-size: 14px; min-width: 26px; height: 22px; text-align: center; border-radius: 7px; border: 1px dashed var(--line); color: var(--mut); }
  .evb.on { border-style: solid; background: var(--panel2); color: var(--txt); }
  .tag { font-style: normal; font-size: 9px; font-weight: 800; padding: 1px 4px; border-radius: 6px; background: var(--line); color: var(--txt); }
  .tag.best { background: #14532d; color: #bbf7d0; }
  .tag.taken { background: var(--acc); color: #fff; }
  /* narrow cards: 3 columns of big targets; wide cards: two rows of 9 */
  .types { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 2px; }
  @media (min-width: 700px) { .types { grid-template-columns: repeat(9, minmax(0, 1fr)); } .tb { height: auto !important; aspect-ratio: 1; } }
  .tb { all: unset; cursor: pointer; box-sizing: border-box; height: 26px; display: flex; align-items: center; justify-content: center; border-radius: 7px; }
  .tb img { max-width: none; }
  .tb:active { outline: 2px solid #fff; }
  .body { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; min-width: 0; padding: 2px 0; }
  .nm { font-size: 11px; font-weight: 700; text-align: center; line-height: 1.1; max-width: 100%; overflow-wrap: anywhere; }
  .btns { display: flex; flex-direction: column; gap: 3px; }
  .mini { all: unset; cursor: pointer; box-sizing: border-box; text-align: center; min-height: 28px; display: flex; align-items: center; justify-content: center; padding: 0 6px; border-radius: 8px; border: 1px solid var(--line); background: var(--panel2); font-size: 11px; font-weight: 700; color: var(--txt); }
  .take { all: unset; cursor: pointer; box-sizing: border-box; text-align: center; min-height: 34px; display: flex; align-items: center; justify-content: center; border-radius: 9px; border: 1px solid var(--line); background: var(--panel2); font-size: 13px; font-weight: 700; color: var(--txt); }
  .take.pri { background: var(--acc); color: #fff; border-color: transparent; }
  .lk { display: flex; align-items: center; gap: 2px; justify-content: center; }
  .lk .up { font-size: 11px; color: var(--mut); margin-right: 1px; }
  .lk button { all: unset; cursor: pointer; box-sizing: border-box; width: 22px; height: 24px; display: inline-flex; align-items: center; justify-content: center; border-radius: 7px; border: 1px solid var(--line); font-size: 11px; font-weight: 700; color: var(--mut); background: var(--deep); }
  .lk button:disabled { opacity: .3; cursor: not-allowed; }
  .lk button.on { background: var(--acc); color: #fff; border-color: transparent; }
</style>
