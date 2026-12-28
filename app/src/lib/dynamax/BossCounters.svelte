<script lang="ts">
  import TypeChip from '#lib/components/TypeChip.svelte';
  import Sprite from './Sprite.svelte';
  import { displayName } from './calc';
  import { spriteFile } from './types';
  import type { Run } from './run.svelte';
  let { run }: { run: Run } = $props();
  const c = $derived(run.boss && run.advisor ? run.advisor.bossCounters(run.boss, run.ctx, 6) : null);
</script>

<!-- a one-glance reminder of what beats the final boss; opens for the best Pokémon -->
{#if c && run.boss}
  <details class="bc">
    <summary>
      <span class="s1">Vs {run.boss.name} <span class="dm-note">Lv {run.boss.level} · {run.boss.ability} · {run.boss.moves.join(', ')}</span></span>
      <span class="ty">{#each c.types.slice(0, 4) as t (t.type)}<span class="tt"><TypeChip t={t.type} icon />{#if t.mult >= 4}<b>×4</b>{/if}</span>{/each}</span>
    </summary>
    <div class="dm-note" style="margin:6px 0 4px">Hits it hardest: {c.types.map((t) => `${t.type}${t.mult >= 4 ? ' ×4' : ''}`).join(', ') || 'nothing is super effective'}. Best Pokémon to have for it:</div>
    <div class="best">
      {#each c.best as b (b.mon.id)}
        <span class="b"><Sprite file={spriteFile(b.mon)} size={44} shiny={false} /><span class="n">{displayName(b.mon).replace(' (G-Max)', '')}</span></span>
      {/each}
    </div>
  </details>
{/if}

<style>
  .bc { margin: 8px 0 0; padding: 6px 10px; border: 1px solid var(--line); border-radius: 12px; background: var(--panel); }
  summary { cursor: pointer; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; list-style: none; min-height: 30px; }
  summary::-webkit-details-marker { display: none; }
  .s1 { font-weight: 700; font-size: 13px; }
  .ty { display: inline-flex; gap: 4px; flex-wrap: wrap; }
  .tt { display: inline-flex; align-items: center; gap: 2px; }
  .tt b { font-size: 11px; color: #fde68a; }
  .best { display: grid; grid-template-columns: repeat(auto-fill, minmax(70px, 1fr)); gap: 4px; }
  .b { display: flex; flex-direction: column; align-items: center; padding: 4px 2px; border: 1px solid var(--line); border-radius: 10px; background: var(--deep); }
  .n { font-size: 10px; text-align: center; line-height: 1.1; }
</style>
