<script lang="ts">
  import { LIVES } from './types';
  import type { Run } from './run.svelte';
  let { run }: { run: Run } = $props();
  let edit = $state(false);
  const final = $derived(run.battle >= 4);
  const holderName = $derived(run.name(run.dmx.holder));
  const dmLabel = $derived(run.dmx.active
    ? `${holderName === 'You' ? 'You are' : holderName + ' is'} Dynamaxed · ${run.dmx.left} left`
    : run.dmx.meter >= 3 ? `${holderName === 'You' ? 'Yours' : holderName + '’s'} now` : `${holderName === 'You' ? 'Yours' : holderName + '’s'} in ${3 - run.dmx.meter}`);
</script>

<div class="sb" aria-label="Run status">
  <span class="cell"><b>{final ? 'Boss' : `Fight ${run.battle}/3`}</b>{#if run.tab === 'fight'} · T{run.turn}/10{/if}</span>
  <span class="cell hearts" role="group" aria-label="Hearts left">
    {#each Array(LIVES) as _, k}
      <button type="button" aria-label={`Set ${k + 1} heart${k ? 's' : ''} left`} class:off={k >= run.hearts} onclick={() => run.setHearts(k + 1 === run.hearts ? k : k + 1)}>♥</button>
    {/each}
  </span>
  <button type="button" class="cell dm" class:mine={run.dyn !== 'unavailable'} onclick={() => (edit = !edit)} aria-expanded={edit} aria-label="Dynamax meter: tap to correct">
    <span class="pips">{#each [0, 1, 2] as k}<i class:full={run.dmx.active || k < run.dmx.meter}></i>{/each}</span>
    <span class="dmt">{dmLabel}</span>
  </button>
  {#if run.canUndo}<button type="button" class="cell undo" aria-label="Undo" onclick={() => run.undo()}>↶</button>{/if}
</div>
{#if edit}
  <div class="ed">
    <div class="dm-row" style="gap:4px"><span class="dm-note">Energy with</span>
      {#each run.members as _, i}<button type="button" class="dm-btn sm" class:on={run.dmx.holder === i} onclick={() => run.setMeter({ holder: i })}>{run.name(i)}</button>{/each}
    </div>
    <div class="dm-row" style="gap:4px;margin-top:6px"><span class="dm-note">Meter</span>
      {#each [0, 1, 2, 3] as k}<button type="button" class="dm-btn sm" class:on={!run.dmx.active && run.dmx.meter === k} onclick={() => run.setMeter({ meter: k, active: false, left: 0 })}>{k}/3</button>{/each}
      <button type="button" class="dm-btn sm" class:on={run.dmx.active} onclick={() => run.setMeter({ active: true, left: 3, meter: 3 })}>Dynamaxed</button>
    </div>
    <p class="dm-note" style="margin:6px 0 0">The energy goes round the team in order and carries over between fights. CPUs never Dynamax, so it passes them by.</p>
  </div>
{/if}

<style>
  .sb { position: sticky; top: var(--topbar-h, 52px); z-index: 20; display: flex; gap: 6px; align-items: center; flex-wrap: wrap; padding: 6px 8px; margin: 10px 0 0; background: var(--panel); border: 1px solid var(--line); border-radius: 12px; font-size: 13px; }
  .cell { display: inline-flex; align-items: center; gap: 4px; }
  .hearts button { all: unset; cursor: pointer; color: #f43f5e; font-size: 18px; line-height: 1; padding: 2px 1px; }
  .hearts button.off { color: #3b4566; }
  .dm { border: 1px solid var(--line); background: var(--panel2); color: var(--txt); border-radius: 9px; padding: 5px 8px; font: inherit; font-size: 12px; cursor: pointer; }
  .dm.mine { border-color: #b4549b; }
  .pips { display: inline-flex; gap: 2px; }
  .pips i { width: 10px; height: 10px; border-radius: 3px; background: var(--line); display: inline-block; }
  .pips i.full { background: #e64fb0; }
  .undo { margin-left: auto; border: 1px solid var(--line); background: var(--panel2); color: var(--txt); border-radius: 9px; padding: 5px 9px; font: inherit; font-size: 12px; cursor: pointer; }
  .ed { background: var(--panel); border: 1px solid var(--line); border-radius: 12px; padding: 10px; margin-top: 6px; }
</style>
