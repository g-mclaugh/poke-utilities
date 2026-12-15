<script lang="ts">
  import { HP_FRAC } from './types';
  import { ITEM_BY_NAME } from './items';
  import ItemPicker from './ItemPicker.svelte';
  import type { Run } from './run.svelte';
  let { run }: { run: Run } = $props();
  const adv = $derived(run.advisor!);
  const plan = $derived(run.plan());
  /**
   * Every player is offered their OWN five items: yours is what you type, and a teammate's offer is only known
   * if you enter it. Until then a teammate gets the whole pool ranked, so nothing assumes they were shown what you were.
   */
  const offerOf = (i: number): string[] => {
    const l = run.offers[i] ?? [];
    return l.filter((n) => ITEM_BY_NAME.has(n));
  };
  const people = $derived(plan ? run.members.map((m, i) => ({ m, i })).filter((x) => x.m.mon && x.m.kind !== 'cpu').map((x) => {
    const offer = offerOf(x.i), hp = HP_FRAC[x.m.hp], pp = adv.memberPP(x.m);
    return { ...x, offer, r: offer.length ? adv.adviseItems(x.m.mon!, hp, offer, plan, x.m.item, pp, x.m.status) : adv.rankPool(x.m.mon!, hp, plan, x.m.item, pp, x.m.status) };
  }) : []);
  let editing = $state<number | null>(null);
  const setOffer = (i: number, n: string[]) => { run.offers = { ...run.offers, [i]: n }; };
</script>

<p class="dm-note" style="margin:0 0 4px">Everyone is offered their own five items, so each person is ranked on their own list.</p>
{#each people as p (p.m.id)}
  <div class="rw">
    <div class="dm-row" style="justify-content:space-between"><b>{run.name(p.i)}</b><span class="dm-note">{p.m.item ? `holding ${p.m.item}` : 'no item'}</span></div>
    {#if p.offer.length}
      {#if p.r.best}
        <div class="dm-banner go"><b class="big">Take {p.r.best.item}</b>{p.r.best.text} (+{p.r.best.gain.toFixed(1)})</div>
      {:else}
        <div class="dm-banner no"><b class="big">Skip the items</b>None of these beats {p.m.item ?? 'going without'}.</div>
      {/if}
    {:else}
      <p class="dm-note" style="margin:4px 0 0">{p.i === 0 ? 'Whole pool, best first: take the highest one you are offered.' : 'Their five may differ from yours. Whole pool, best first: have them take the highest one they see, or enter what they were offered.'}</p>
    {/if}
    <ol class="ir">
      {#each (p.offer.length ? p.r.rows : p.r.rows.slice(0, 8)) as r, k (r.item)}
        <li class:none={r.gain < 0.5}>
          <button type="button" class:on={p.m.item === r.item} onclick={() => run.giveItem(p.i, p.m.item === r.item ? null : r.item)} title={r.text}>
            <span class="k">{k + 1}</span><b>{r.item}</b><span class="g">{r.gain >= 0 ? '+' : ''}{r.gain.toFixed(1)}</span>
          </button>
        </li>
      {/each}
    </ol>
    {#if p.m.item && !p.r.rows.some((r) => r.gain >= 0.5)}<div class="dm-note">Nothing beats {p.m.item}: skip the Backpacker.</div>{/if}
    <button type="button" class="dm-btn sm" style="margin-top:6px" onclick={() => (editing = editing === p.i ? null : p.i)}>{editing === p.i ? 'Hide' : p.offer.length ? `${p.i === 0 ? 'Your' : 'Their'} offer (${p.offer.length}): edit` : `Enter ${p.i === 0 ? 'your' : 'their'} offer`}</button>
    {#if editing === p.i}
      <div style="margin-top:6px"><ItemPicker chosen={p.offer} onchange={(n) => setOffer(p.i, n)} /></div>
    {/if}
  </div>
{/each}

<style>
  .rw { padding: 8px 10px; border: 1px solid var(--line); border-radius: 10px; margin: 6px 0; background: var(--deep); }
  .ir { list-style: none; margin: 6px 0 0; padding: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 4px; }
  .ir li.none { opacity: 0.5; }
  .ir button { all: unset; box-sizing: border-box; width: 100%; display: flex; gap: 6px; align-items: center; padding: 6px 8px; border-radius: 8px; border: 1px solid var(--line); background: var(--panel2); cursor: pointer; font-size: 13px; }
  .ir button.on { border-color: var(--acc); background: var(--hover); }
  .k { color: var(--mut); font-size: 11px; width: 16px; }
  .g { margin-left: auto; font-size: 11px; color: var(--mut); }
</style>
