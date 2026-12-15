<script lang="ts">
  import { charm } from '#lib/stores';
  import { obCount, obSpark } from '#lib/outbreak/stores';
  import { oddsForRolls, fmtN } from '#lib/odds';
  import { outbreakExtra } from '#lib/outbreak/hunt';

  const bump = (d: number) => obCount.update((c) => Math.max(0, Math.min(999, c + d)));
  const base = $derived(1 + ($charm ? 2 : 0) + ($obSpark ? 3 : 0));
  const ex = $derived(outbreakExtra($obCount));
  const rolls = $derived(base + ex);
  const next = $derived($obCount < 30 ? 30 : $obCount < 60 ? 60 : null);
</script>

<div class="card" style="margin-top:0">
  <div class="ctr">
    <button class="chip" onclick={() => bump(-10)}>−10</button><button class="chip" onclick={() => bump(-1)}>−1</button>
    <span class="big">{$obCount}</span>
    <button class="chip" onclick={() => bump(1)}>+1</button><button class="chip" onclick={() => bump(10)}>+10</button>
  </div>
  <div class="bar"><i style="width:{Math.min(100, ($obCount / 120) * 100)}%"></i><u style="left:25%"></u><u style="left:50%"></u></div>
  <div class="stage"><span>0</span><span>30 (+1 roll)</span><span>60 (+2 rolls)</span><span>120</span></div>
  <div style="margin-top:8px">
    <b style="color:#facc15;font-size:16px">1 in {fmtN(oddsForRolls(rolls).one)}</b> per outbreak spawn <small>({rolls} rolls{ex ? `, incl. +${ex} from the outbreak` : ''})</small>
    {#if next}<br /><small>{next - $obCount} more to reach {next} → 1 in {fmtN(oddsForRolls(base + outbreakExtra(next)).one)}</small>{:else}<br /><small>Max outbreak bonus reached.</small>{/if}
  </div>
  <div style="margin-top:8px"><button class="chip" onclick={() => obCount.set(0)}>↺ New outbreak (reset to 0)</button></div>
</div>

<style>
  .ctr { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
  .ctr button { min-width: 42px; }
  .big { font-size: 34px; font-weight: 800; line-height: 1; margin: 0 8px; }
  .bar { height: 12px; border-radius: 6px; background: var(--deep); border: 1px solid var(--line); position: relative; overflow: hidden; margin: 8px 0; }
  .bar i { position: absolute; left: 0; top: 0; bottom: 0; background: linear-gradient(90deg, #2dd4bf, var(--gold)); }
  .bar u { position: absolute; top: 0; bottom: 0; width: 2px; background: #fff; opacity: 0.8; }
  .stage { display: flex; justify-content: space-between; font-size: 11px; color: var(--mut); }
  small { color: var(--mut); }
</style>
