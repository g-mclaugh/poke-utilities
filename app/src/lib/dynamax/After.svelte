<script lang="ts">
  import MonBadge from './MonBadge.svelte';
  import Fork from './Fork.svelte';
  import TypeRank from './TypeRank.svelte';
  import Scientist from './Scientist.svelte';
  import ItemRank from './ItemRank.svelte';
  import ShinyCheck from './ShinyCheck.svelte';
  import { displayName } from './calc';
  import { FORKS, type RouteEvent } from './types';
  import type { Run } from './run.svelte';
  let { run, dash = false }: { run: Run; dash?: boolean } = $props();
  const adv = $derived(run.advisor!);
  const plan = $derived(run.plan());
  const foe = $derived(adv.mon(run.lastFoe));
  const final = $derived(run.battle >= 4 || run.lost);
  const claim = $derived(plan && foe && !final ? adv.adviseSwap(foe.id, run.members, plan, 'claim') : null);
  const map = $derived(plan ? adv.adviseMap({ stages: run.route, battle: run.battle, fightDone: run.fightDone, team: run.members, plan, foe: run.foe, hearts: run.hearts, preMet: run.preEvent != null }) : null);
  const fork = $derived(Math.min(FORKS - 1, run.battle));
  const taken = $derived(run.route[fork]?.chosen != null);
  const ev = $derived(run.pathEvent());
  const idx = (id: string) => run.members.findIndex((m) => m.id === id);
  const topIdx = $derived(claim?.top ? idx(claim.top.member.id) : -1);
  const PRE: [RouteEvent, string, string][] = [['berries', '🍓', 'Berries'], ['scientist', '🧪', 'Scientist'], ['backpacker', '🎒', 'Backpacker']];
  function claimIt(i: number) { run.claimBy(i); }
</script>

{#if final}
  <ShinyCheck {run} />
{:else}
  {#if foe && claim && run.claimed == null}
    <section class="dm-card" aria-live="polite">
      <div class="dm-row" style="justify-content:space-between;flex-wrap:nowrap"><MonBadge mon={foe} size={40} /><span class="dm-note">just beaten</span></div>
      {#if claim.verdict === 'take'}
        <div class="dm-banner go"><b class="big">{run.name(topIdx)}: take it (+{Math.round(claim.top!.gain)})</b>{claim.top!.why.join(', ')}</div>
      {:else if claim.verdict === 'maybe'}
        <div class="dm-banner no"><b class="big">Small upgrade for {run.name(topIdx)} (+{Math.round(claim.top!.gain)})</b>Take it if you like.</div>
      {:else if claim.verdict === 'pass'}
        <div class="dm-banner no"><b class="big">Keep what you have</b>Nobody’s Pokémon is clearly worse for what is coming.</div>
      {/if}
      {#if claim.eligible.length > 1}
        <div class="dm-note" style="margin:6px 0 0">
          {#each claim.eligible as r (r.member.id)}
            <div><b>{run.name(idx(r.member.id))}</b>: {r.gain >= 8 ? `take it (+${Math.round(r.gain)})` : r.gain >= 3 ? `small upgrade (+${Math.round(r.gain)})` : 'keep yours'}{#if r.gain >= 3 && r !== claim.top} · only one can take it{/if}</div>
          {/each}
        </div>
      {/if}
      <div class="dm-note" style="margin:6px 0 4px"><b>Who swapped to it?</b> One tap, CPUs included (they grab it at random if no person does).</div>
      <div class="dm-row" style="gap:6px">
        {#each run.members as m, i (m.id)}
          {@const r = claim.rows.find((x) => x.member.id === m.id)}
          <button type="button" class="dm-btn sm {r && r === claim.top && claim.verdict === 'take' ? 'pri' : ''}" onclick={() => claimIt(i)}>{run.name(i)}{r && m.kind !== 'cpu' ? ` (${r.gain >= 0 ? '+' : ''}${Math.round(r.gain)})` : ''}</button>
        {/each}
        <button type="button" class="dm-btn sm" onclick={() => (run.claimed = '')}>Nobody</button>
      </div>
      <p class="dm-note">The new Pokémon arrives with full HP and full PP.</p>
    </section>
  {:else if foe && run.claimed}
    <p class="dm-note" style="margin:10px 2px 0">{run.name(run.members.findIndex((m) => m.id === run.claimed))} took {displayName(foe)}.</p>
  {/if}

  {#if !taken || !ev || run.preEvent != null}
    <section class="dm-card" aria-live="polite">
      <div class="dm-row" style="justify-content:space-between;flex-wrap:nowrap"><b>{taken ? 'Met someone on the way to the fight?' : 'Met someone right after the fight?'}</b><span class="dm-note">{taken ? 'after the crossroads / path, before the fight' : 'before the next path / crossroads'}</span></div>
      {#if !taken && run.plannedPre() && run.preEvent == null}<p class="dm-note" style="margin:4px 0 0">You planned {PRE.find((p) => p[0] === run.plannedPre())?.[1]} {PRE.find((p) => p[0] === run.plannedPre())?.[2]} here: tap it if it happened.</p>{/if}
      <div class="dm-row" style="gap:4px;margin-top:6px" role="group" aria-label="Encounter right after the fight">
        {#each PRE as [ev, icon, label]}
          <button type="button" class="dm-btn sm" class:on={run.preEvent === ev} class:plan={run.preEvent == null && run.plannedPre() === ev} aria-pressed={run.preEvent === ev} onclick={() => run.setPreEvent(ev)}>{icon} {label}</button>
        {/each}
      </div>
      {#if run.preEvent === 'berries'}
        <p class="dm-note" style="margin:8px 0 0">🍓 Berries eaten: everyone healed 50%.</p>
      {:else if run.preEvent && !run.eventDone}
        <div style="margin-top:8px">
          {#if run.preEvent === 'scientist'}<Scientist {run} />{:else}<ItemRank {run} />{/if}
          <button type="button" class="dm-btn sm" style="margin-top:8px" onclick={() => (run.eventDone = true)}>Done</button>
        </div>
      {:else if run.preEvent}
        <p class="dm-note" style="margin:8px 0 0">Handled. Now pick the path.</p>
      {/if}
    </section>
  {/if}

  {#if dash}
    <div class="dm-banner" class:go={taken} aria-live="polite">
      {#if taken}<b class="big">Path chosen</b>Next: {ev && ev !== 'berries' && !run.eventDone ? 'deal with the encounter on that path, then ' : ''}start the next fight.
      {:else}<b class="big">{fork === FORKS - 1 ? 'Choose the path to the boss' : `Choose your path to fight ${fork + 1}`}</b>Tap the path on the map, then Take it. Any encounter on the way to it comes next.{/if}
    </div>
  {:else}
  <section class="dm-card">
    <h3>{fork === FORKS - 1 ? 'Path to the boss' : `Path to fight ${fork + 1}`}</h3>
    {#if fork < FORKS - 1 && !taken}<TypeRank {run} />{/if}
    <Fork {run} f={fork} {map} canTake={true} showPre={false} />
  </section>
  {/if}

  {#if taken && ev && ev !== 'berries' && !run.eventDone}
    <section class="dm-card" aria-live="polite">
      {#if ev === 'scientist'}
        <h3>🧪 Scientist</h3>
        <Scientist {run} />
      {:else}
        <h3>🎒 Backpacker</h3>
        <ItemRank {run} />
      {/if}
      <button type="button" class="dm-btn sm" style="margin-top:8px" onclick={() => (run.eventDone = true)}>Done</button>
    </section>
  {:else if taken && ev === 'berries'}
    <p class="dm-note" style="margin:10px 2px 0">🍓 Berries eaten: everyone healed 50%.</p>
  {/if}

  <button type="button" class="dm-btn pri go" disabled={dash && !taken} onclick={() => run.nextBattle()}>{run.battle >= 3 ? 'On to the final boss →' : `Start fight ${run.battle + 1} →`}</button>
{/if}

<style>
  .plan { border-style: dashed; border-color: #fde68a; }
  .go { width: 100%; margin-top: 12px; padding: 12px; font-size: 16px; }
</style>
