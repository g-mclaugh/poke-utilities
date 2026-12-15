<script lang="ts">
  import { HP_STATES, type HpState } from './types';
  let { value, onchange, label = 'HP bar' }: { value: HpState; onchange: (h: HpState) => void; label?: string } = $props();
  const L: Record<HpState, [string, string]> = { full: ['Full', '#34d399'], green: ['Green', '#86efac'], yellow: ['Yellow', '#facc15'], red: ['Red', '#f87171'], fainted: ['Fainted', '#64748b'] };
</script>

<!-- One tap sets the bar. Big enough for a thumb, small enough to sit on one line. -->
<div class="hd" role="group" aria-label={label}>
  {#each HP_STATES as s}
    <button type="button" class:on={value === s} aria-pressed={value === s} aria-label={L[s][0]} title={L[s][0]} onclick={() => onchange(s)}>
      <i style="background:{L[s][1]}"></i>{#if s === 'fainted'}<span>✕</span>{/if}
    </button>
  {/each}
</div>

<style>
  .hd { display: inline-flex; gap: 4px; }
  button { width: 38px; height: 34px; border-radius: 9px; border: 1px solid var(--line); background: var(--panel2); display: inline-flex; align-items: center; justify-content: center; gap: 2px; cursor: pointer; padding: 0; color: var(--txt); font-size: 11px; }
  button.on { border-color: var(--acc); background: var(--hover); box-shadow: 0 0 0 1px var(--acc) inset; }
  i { width: 14px; height: 14px; border-radius: 50%; display: inline-block; }
</style>
