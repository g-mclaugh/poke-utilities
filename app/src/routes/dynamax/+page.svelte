<script lang="ts">
  import { onMount } from 'svelte';
  import '#lib/dynamax/dynamax.css';
  import { Run } from '#lib/dynamax/run.svelte';
  import MonPicker from '#lib/dynamax/MonPicker.svelte';
  import TeamCard from '#lib/dynamax/TeamCard.svelte';
  import StartPick from '#lib/dynamax/StartPick.svelte';
  import Fight from '#lib/dynamax/Fight.svelte';
  import After from '#lib/dynamax/After.svelte';
  import RouteMap from '#lib/dynamax/RouteMap.svelte';
  import StatusBar from '#lib/dynamax/StatusBar.svelte';
  import RouteStrip from '#lib/dynamax/RouteStrip.svelte';
  import RaidView from '#lib/dynamax/RaidView.svelte';
  import RoomCard from '#lib/dynamax/RoomCard.svelte';
  import { RoomLink } from '#lib/dynamax/room.svelte';
  import BossCounters from '#lib/dynamax/BossCounters.svelte';

  let wide = $state(false);
  const run = new Run();
  const room = new RoomLink();
  onMount(() => {
    run.init();
    const mq = matchMedia('(min-width: 1180px)'); wide = mq.matches;
    const on = (e: MediaQueryListEvent) => (wide = e.matches); mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  });
  // on a wide screen everything is on one dashboard and the step follows the run by itself: picking, fighting, or after a fight
  // (who took the Pokémon, the encounters, choosing the path on the map)
  const step = $derived(run.fightDone ? 'after' : run.battle > 1 || run.tab === 'fight' ? 'fight' : 'start');
  const stepName = $derived(({ start: 'Getting ready', fight: run.battle >= 4 ? 'Boss fight' : `Fight ${run.battle}`, after: run.lost ? 'Run over' : run.battle >= 4 ? 'Boss beaten' : `After fight ${run.battle}` } as const)[step]);
  $effect(() => { run.save(); });
  let confirmReset = $state(false);
  let setup = $state(false);
  const tabs = [['start', 'Pick'], ['route', 'Map'], ['fight', 'Fight'], ['after', 'After']] as const;
  // once a run is under way the setup card folds into one line, so the fight fits on a phone screen
  const started = $derived(!!run.me.mon && (run.tab !== 'start' || run.battle > 1));
  function reset() {
    if (!confirmReset) { confirmReset = true; setTimeout(() => (confirmReset = false), 4000); return; }
    confirmReset = false; run.reset(); setup = false;
  }
</script>

{#snippet setupCard()}
<section class="dm-card">
        <h3>Your run</h3>
        <div class="dm-note" style="margin-bottom:6px">Final boss you are going for</div>
        <MonPicker advisor={run.advisor!} value={run.target || null} onpick={(id) => (run.target = id ?? '')} placeholder="Legendary or Ultra Beast…" pool="bosses" />
        <div class="dm-row" style="margin-top:12px">
          <span class="dm-note">Other people with you</span>
          <span class="dm-row" style="gap:4px" role="group" aria-label="Other people in the lobby">
            {#each [0, 1, 2, 3] as n}<button type="button" class="dm-btn sm" class:on={run.humans === n} aria-pressed={run.humans === n} onclick={() => run.setPeople(n)}>{n === 0 ? 'None' : n}</button>{/each}
          </span>
          <button type="button" class="dm-btn sm" style="margin-left:auto" onclick={reset}>{confirmReset ? 'Tap again to clear this run' : 'New run'}</button>
        </div>
        {#if run.boss}
          <p class="dm-note" style="margin:10px 0 0">{run.boss.name} is Lv {run.boss.level} and knows {run.boss.moves.join(', ')}. Ability: {run.boss.ability}.</p>
        {/if}
        {#if started}<button type="button" class="dm-btn sm" style="margin-top:8px" onclick={() => (setup = false)}>Done</button>{/if}
      </section>
{/snippet}

<svelte:head><title>Dynamax Adventures · PokéUtilities</title></svelte:head>
<div class="page" class:wide>
  {#if !started && room.status === 'off'}
    <h1>Dynamax Adventures <span class="tag">what to pick, use, claim and take</span></h1>
    <p class="sub">Aim: beat three regular fights and the legendary, for four shiny rolls. Set your target and group before you start; during the run it is one tap per turn. Saved in this browser.</p>
  {/if}

  {#if run.error}
    <div class="dm-banner no">{run.error}</div>
  {:else if !run.advisor}
    <p class="note">Loading Pokémon data…</p>
  {:else}
    <RoomCard link={room} />
    {#if room.status !== 'off' && room.snap}
      <RaidView snap={room.snap} advisor={run.advisor} slot={room.slot} />
    {:else if room.status !== 'off'}
      <p class="note">Connecting to the room…</p>
    {:else}
    {#if !started || (setup && !wide)}
      {@render setupCard()}
    {:else}
      <div class="dm-row mini">
        <span class="dm-note">vs <b>{run.boss?.name ?? '?'}</b> · {run.humans === 0 ? 'you + 3 CPUs' : `you + ${run.humans} ${run.humans === 1 ? 'person' : 'people'}${run.humans < 3 ? ` + ${3 - run.humans} CPU${run.humans === 2 ? '' : 's'}` : ''}`}</span>
        <button type="button" class="dm-btn sm" onclick={() => (setup = !setup)}>{wide ? '☰ Setup & boss' : 'Setup'}</button>
        <button type="button" class="dm-btn sm" onclick={reset}>{confirmReset ? 'Tap again to clear' : 'New run'}</button>
      </div>
    {/if}

    {#if run.boss}
      {#if started}<StatusBar {run} />{/if}
      {#if !wide}<BossCounters {run} />{/if}
      {#if wide}
        <div class="dash">
          <div class="col"><RouteMap {run} dash /></div>
          <div class="col">
            <div class="dm-card stepbar"><b>Right now</b><span class="dm-pill">{stepName}</span></div>
            {#if step === 'start'}<StartPick {run} />{:else if step === 'fight'}<Fight {run} />{:else}<After {run} dash />{/if}
            <BossCounters {run} />
            <TeamCard {run} />
          </div>
        </div>
        {#if started && setup}
          <button type="button" class="scrim" aria-label="Close setup" onclick={() => (setup = false)}></button>
          <aside class="drawer" aria-label="Setup and extras">
            <div class="dm-row" style="justify-content:space-between"><b>Setup &amp; extras</b><button type="button" class="dm-btn sm" onclick={() => (setup = false)}>Close</button></div>
            {@render setupCard()}
          </aside>
        {/if}
      {:else}
      <div class="dm-tabs" role="tablist" aria-label="Run step">
        {#each tabs as [k, l]}<button type="button" role="tab" aria-selected={run.tab === k} class="dm-btn" class:on={run.tab === k} onclick={() => (run.tab = k)}>{l}</button>{/each}
      </div>
      {#if run.tab !== 'route'}<RouteStrip {run} />{/if}
      {#if run.tab === 'start'}<StartPick {run} />{:else if run.tab === 'fight'}<Fight {run} />{:else if run.tab === 'after'}<After {run} />{:else}<RouteMap {run} />{/if}

      {#if run.tab === 'start' || run.tab === 'route'}
        <TeamCard {run} />
      {:else}
        <details class="dm-card team"><summary>Your team, items and PP</summary><TeamCard {run} /></details>
      {/if}

      {/if}

      <section class="dm-card">
        <h3>How it works</h3>
        <p class="dm-note" style="margin:0">Levels, abilities and movesets come from Serebii; base stats and move data from PokeAPI; the Backpacker’s 23-item pool from Angnix’s Dynamax Adventure guide on GameFAQs. Rentals have random IVs and natures every run, so the advice compares types, moves and base stats rather than exact numbers. The team shares 4 hearts for the whole run (each faint costs one; the Pokémon is back at full HP next turn), PP never refills between fights, the Dynamax energy goes round the team in order and carries over between fights, and a fight is lost after 10 turns. Bosses can send out a shockwave that wipes stat changes and switches off most abilities. These are estimates, not a simulation: when the game shows you something the advisor doesn’t know, trust the game.</p>
      </section>
    {/if}
    {/if}
  {/if}
</div>

<style>
  :global(.page.wide) { max-width: 2000px; }
  .dash { display: grid; grid-template-columns: minmax(520px, 1.15fr) minmax(460px, 1fr); gap: 12px; align-items: start; }
  @media (min-width: 1900px) {
    :global(.page.wide) { max-width: 2100px; }
    .dash { grid-template-columns: minmax(900px, 1.2fr) minmax(620px, 1fr); }
  }
  .dash .col { min-width: 0; }
  .scrim { position: fixed; inset: 0; z-index: 40; background: rgba(0, 0, 0, .5); border: 0; padding: 0; cursor: default; }
  .drawer { position: fixed; top: 0; right: 0; bottom: 0; z-index: 41; width: min(480px, 92vw); overflow-y: auto; padding: 14px; background: var(--deep, var(--panel)); border-left: 1px solid var(--line); }
  .stepbar { display: flex; align-items: center; justify-content: space-between; margin-top: 0; }
  .mini { margin-top: 6px; justify-content: space-between; }
  .team summary { cursor: pointer; font-weight: 700; font-size: 14px; }
  .team :global(.dm-card) { border: 0; padding: 0; margin: 8px 0 0; background: none; }
</style>
