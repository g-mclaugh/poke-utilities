<script lang="ts">
  import { ownsMon } from '#lib/dex/stores';
  import MonPicker from './MonPicker.svelte';
  import MonBadge from './MonBadge.svelte';
  import Fork from './Fork.svelte';
  import TypeRank from './TypeRank.svelte';
  import Sprite from './Sprite.svelte';
  import { displayName } from './calc';
  import { spriteFile } from './types';
  import type { Run } from './run.svelte';
  let { run }: { run: Run } = $props();
  const adv = $derived(run.advisor!);
  const plan = $derived(run.plan());
  const ids = $derived(run.startOptions.filter((x): x is string => !!x));
  const ranked = $derived(plan && ids.length ? adv.rankPicks(ids, plan) : []);
  const best = $derived(ranked[0]?.value ?? 0);
  const top = $derived(plan ? adv.topRentals({ ...plan, next: {} }, 15) : []);
  const map = $derived(plan ? adv.adviseMap({ stages: run.route, battle: 1, fightDone: false, team: run.members, plan, hearts: run.hearts }) : null);
  const picked = $derived(!!run.me.mon);
  const nextUp = $derived(run.draftNext());
  const anyOffer = $derived(run.startOptions.some((x) => !!x));
  const someoneTook = $derived(run.members.some((m, k) => k > 0 && !!m.mon));
  function choose(id: string) { run.draftMine(id); }
</script>

{#if !picked}
  <section class="dm-card">
    <h3>1 · Pick your rental</h3>
    <p class="dm-sub">Fastest: look for one of these in the three on offer (best first for this boss). Or type the first letters of each option below.</p>
    {#if top.length}
      <div class="tops">
        {#each top as t, i (t.mon.id)}
          <button type="button" class="tile" onclick={() => choose(t.mon.id)} title={displayName(t.mon)}><i class="n">{i + 1}</i><Sprite file={spriteFile(t.mon)} size={44} shiny={false} /><span class="nm">{t.mon.form ? `${t.mon.form} ` : ''}{t.mon.name}</span>{#if $ownsMon(t.mon.dex, t.mon.form)}<span class="ownmk" title="You have this shiny">✓</span>{/if}{#if t.mon.gmax}<b class="gx">G-Max</b>{/if}</button>
        {/each}
      </div>
    {/if}
    <div class="dm-grid" style="margin-top:10px">
      {#each run.startOptions as o, i}
        <div class="opt">
          <MonPicker advisor={adv} value={o} onpick={(id) => (run.startOptions[i] = id)} placeholder={o === null && someoneTook ? 'New option…' : `Option ${i + 1}…`} />
          {#if o && nextUp !== null}<button type="button" class="took" onclick={() => run.draftTake(i, nextUp)}>{run.name(nextUp)} took this</button>{/if}
        </div>
      {/each}
    </div>
    {#if nextUp !== null}<p class="dm-sub" style="margin:6px 0 0">Picking after someone? Tap "took this" on theirs: the other two stay and only the new one needs typing.</p>{/if}
  </section>

  {#if ranked.length}
    <section class="dm-card" aria-live="polite">
      {#each ranked as r, i (r.id)}
        <div class="dm-banner" class:go={i === 0}>
          <div class="dm-row" style="justify-content:space-between;flex-wrap:nowrap;gap:10px">
            <MonBadge mon={r.mon} size={44} />
            <button type="button" class="dm-btn {i === 0 ? 'pri' : 'sm'}" onclick={() => choose(r.id)}>{i === 0 ? 'Take (best)' : `Take · ${Math.round(best - r.value)} behind`}</button>
          </div>
          {#if i === 0}<ul class="dm-why">{#each r.reasons as w}<li>{w}</li>{/each}</ul>{/if}
        </div>
      {/each}
    </section>
  {/if}
{:else}
  <section class="dm-card">
    <div class="dm-row" style="justify-content:space-between;flex-wrap:nowrap">
      <MonBadge mon={adv.mon(run.me.mon)!} size={40} sub="Your rental" />
      <button type="button" class="dm-btn sm" onclick={() => run.draftUnpick()}>Change</button>
    </div>
  </section>
  {#if nextUp !== null}
    <section class="dm-card">
      <h3>{run.name(nextUp)} took… <span class="dm-sub">(optional)</span></h3>
      <p class="dm-sub" style="margin:0 0 6px">Tap their Pokémon (or search) so the advice can count it. Do the same for each teammate in turn.</p>
      <div class="tops">
        {#each top as t (t.mon.id)}
          <button type="button" class="tile" onclick={() => run.draftGive(nextUp, t.mon.id)} title={displayName(t.mon)}><Sprite file={spriteFile(t.mon)} size={40} shiny={false} /><span class="nm">{t.mon.form ? `${t.mon.form} ` : ''}{t.mon.name}</span></button>
        {/each}
      </div>
      <div style="margin-top:8px"><MonPicker advisor={adv} value={null} onpick={(id) => id && run.draftGive(nextUp, id)} placeholder={`${run.name(nextUp)}’s Pokémon…`} /></div>
    </section>
  {/if}
  {#if nextUp !== null && anyOffer}
    <section class="dm-card">
      <h3>Next pick <span class="dm-sub">(optional)</span></h3>
      <p class="dm-sub" style="margin:0 0 6px">{run.name(nextUp)} chooses from the two you left plus a new one.</p>
      <div class="dm-grid">
        {#each run.startOptions as o, i}
          <div class="opt">
            <MonPicker advisor={adv} value={o} onpick={(id) => (run.startOptions[i] = id)} placeholder="New option…" />
            {#if o}<button type="button" class="took" onclick={() => run.draftTake(i, nextUp)}>{run.name(nextUp)} took this</button>{/if}
          </div>
        {/each}
      </div>
    </section>
  {/if}
  <section class="dm-card">
    <h3>2 · Choose the first path</h3>
    <TypeRank {run} />
    <Fork {run} f={0} {map} canTake={true} />
  </section>
  <button type="button" class="dm-btn pri go" onclick={() => run.startFight()}>Start fight 1 →</button>
{/if}

<style>
  /* a tile per rental: rank badge, sprite, then the full name under it, so long names never clip */
  .tops { display: grid; grid-template-columns: repeat(auto-fill, minmax(76px, 1fr)); gap: 4px; }
  .tile { all: unset; cursor: pointer; position: relative; display: flex; flex-direction: column; align-items: center; gap: 1px; padding: 4px 2px 5px; border-radius: 8px; border: 1px solid var(--line); background: var(--deep); min-width: 0; text-align: center; }
  .tile .n { position: absolute; top: 2px; left: 4px; font-style: normal; font-size: 10px; font-weight: 700; color: var(--muted, #9aa); }
  .tile .nm { font-size: 11px; line-height: 1.15; overflow-wrap: anywhere; max-width: 100%; }
  .tile .gx { font-size: 9px; font-weight: 700; line-height: 1; padding: 1px 4px; border-radius: 4px; background: #c0284a; color: #fff; }
  .opt { display: flex; flex-direction: column; gap: 4px; }
  .took { all: unset; cursor: pointer; align-self: flex-start; font-size: 13px; padding: 6px 10px; min-height: 32px; box-sizing: border-box; border-radius: 8px; border: 1px dashed var(--line); color: var(--muted, #9aa); }
  .go { width: 100%; margin-top: 12px; padding: 12px; font-size: 16px; }
</style>
