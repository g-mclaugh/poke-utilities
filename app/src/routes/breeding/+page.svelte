<script lang="ts">
  import { resolve } from '$app/paths';
  import OddsControls from '#lib/components/OddsControls.svelte';
  import GamePicker from '#lib/components/GamePicker.svelte';
  import Toggle from '#lib/components/Toggle.svelte';
  import { charm } from '#lib/stores';
  import { breedSettings, type Rate } from '#lib/breeding/store';
  import { PAIRINGS, pairing, ovalModelled, ovalSpeedup, adjustRate, rateFromSample, horizons, secondsFor, fmtDuration, boxesFor, BOX_SIZE, BASKET_SIZE } from '#lib/breeding/logic';
  import { oddsFor, fmtN } from '#lib/odds';
  import { page } from '$app/state';
  import { gameParam, syncParams } from '#lib/urlState';
  import { gameOdds, resolveOdds, type GameOdds } from '#lib/oddsGames';

  // Settings (and the rate you measured for each game) are remembered in this browser; the Shiny Charm switch is shared with the other tools.
  const saved = $breedSettings;
  // "/breeding?game=swsh" opens the planner on that game; the address follows the game you pick
  let game = $state(gameParam(page.url.searchParams.get('game')) ?? saved.game);
  let odds = $state({ ...saved.odds, charm: $charm });
  let pair = $state(saved.pair);
  let haveOval = $state(saved.haveOval);
  let rates = $state<Record<string, Rate>>({ ...saved.rates });
  $effect(() => { breedSettings.set({ game, odds: { ...odds }, pair, haveOval, rates: { ...rates } }); });
  $effect(() => { odds.charm = $charm; });
  $effect(() => { syncParams({ game }); });

  // eggs only care about the Shiny Charm and Masuda (plus the custom modifiers), at the game's own base rate
  const hasEggs = (g: GameOdds) => g.id === 'other' || g.methods.some((m) => m.id === 'egg');
  const g = $derived(gameOdds(game));
  const res = $derived(resolveOdds({ denom: odds.denom, extra: odds.extra, charm: odds.charm, masuda: odds.masuda, method: 'egg' }, game));
  const eff = $derived(res.input);
  const o = $derived(oddsFor(eff));
  const hz = $derived(horizons(eff));

  const modelled = $derived(ovalModelled(game));
  const sv = $derived(game === 'sv');
  const r = $derived<Rate>(rates[game] ?? { perHour: 0, hatchSec: 0, withOval: false });
  const setRate = (patch: Partial<Rate>) => (rates = { ...rates, [game]: { ...r, ...patch } });
  const rate = $derived(adjustRate(r.perHour, { game, pair, measuredWithOval: r.withOval, haveOval }));
  const adjusted = $derived(rate > 0 && Math.abs(rate - r.perHour) > 0.01);

  // a timed sample turns "N eggs in M minutes" into a rate, measured with the Oval Charm state you have now
  let sEggs = $state(0), sMin = $state(0);
  const sample = $derived(rateFromSample(sEggs, sMin));
  function useSample() { setRate({ perHour: Math.round(sample * 10) / 10, withOval: haveOval }); sEggs = 0; sMin = 0; }

  const pr = $derived(pairing(pair));
  const huntHref = $derived(`${resolve('/hunts', {})}?new=1&game=${game}&method=egg${odds.masuda ? '&masuda=1' : ''}${odds.charm ? '&charm=1' : ''}`);
  const num = (e: Event) => Math.max(0, +(e.currentTarget as HTMLInputElement).value || 0);
</script>

<svelte:head><title>Breeding planner · PokéUtilities</title></svelte:head>

<div class="page">
  <h1>Breeding planner</h1>
  {#if g.id !== 'other'}<a class="guide" href={resolve(`/games/${g.id}` as '/games', {})}>All hunting methods for {g.label} →</a>{/if}
  <div class="note">How many eggs a shiny hunt by breeding takes, how many boxes that is, and how long it will take at <b>your</b> speed. Shiny odds are exact; times come from the eggs-per-hour you measure, since egg speed depends on your setup.</div>

  <div class="grid">
    <section class="card">
      <h2 style="margin-top:0">Game</h2>
      <GamePicker bind:game filter={hasEggs} />

      <h2>Shiny odds</h2>
      <OddsControls {game} bind:odds only={['charm', 'masuda']} lockMethod="egg" />

      {#if !['dppt', 'hgss', 'bw'].includes(game)}
      <h2>Oval Charm</h2>
      <Toggle on={haveOval} label="I have the Oval Charm" sub="Makes eggs appear more often. It does not change shiny odds." onclick={() => (haveOval = !haveOval)} />
      {#if modelled}
        <label class="fld">Your two parents
          <select bind:value={pair}>{#each PAIRINGS as p}<option value={p.id}>{p.label}</option>{/each}</select>
        </label>
        <div class="note">Chance of an egg at each check: <b>{pr.base}%</b> without the charm, <b>{pr.charm}%</b> with it (about <b>{ovalSpeedup(pair).toFixed(2)}×</b> as many eggs). Source: Bulbapedia.</div>
      {:else if sv}
        <div class="note">Picnic egg rates aren't published as numbers, so there's no figure to apply here. Measure your eggs per hour with the charm and without, and keep the one that matches your setup (Egg Power sandwiches change it too).</div>
      {:else}
        <div class="note">No egg-rate figures for this game. Enter the rate you measure.</div>
      {/if}
      {/if}
    </section>

    <section class="card">
      <div class="big">1 in {fmtN(o.one)}</div>
      <div class="note">per egg · {o.rolls} {o.rolls === 1 ? 'roll' : 'rolls'} at 1 in {fmtN(eff.denom ?? 4096)} ({res.parts.join(' + ')})</div>
      {#if g.masuda && !odds.masuda}<div class="stat warn">Masuda is off. It needs parents whose original games are in different languages, and it adds {g.masuda} shiny rolls.</div>{/if}

      <h2>How many eggs?</h2>
      <table class="mk">
        <thead><tr><th></th><th class="r">Eggs</th><th class="r">Boxes of {BOX_SIZE}</th>{#if sv}<th class="r">Baskets of {BASKET_SIZE}</th>{/if}<th class="r">Time</th></tr></thead>
        <tbody>
          {#each hz as h}
            <tr>
              <td>{h.label}</td><td class="r">{fmtN(h.eggs)}</td><td class="r">{fmtN(boxesFor(h.eggs))}</td>
              {#if sv}<td class="r">{fmtN(boxesFor(h.eggs, BASKET_SIZE))}</td>{/if}
              <td class="r">{rate > 0 ? fmtDuration(secondsFor(h.eggs, rate, r.hatchSec)) : '–'}</td>
            </tr>
          {/each}
        </tbody>
      </table>
      {#if rate <= 0}<div class="note" style="margin-top:6px">Enter your eggs per hour below to see how long each takes.</div>{/if}

      <h2>Your speed</h2>
      <div class="two">
        <label class="fld">Eggs collected per hour
          <input type="number" min="0" step="0.1" value={r.perHour || ''} placeholder="e.g. 60" oninput={(e) => setRate({ perHour: num(e) })} />
        </label>
        <label class="fld">Seconds to hatch each egg
          <input type="number" min="0" step="1" value={r.hatchSec || ''} placeholder="0" oninput={(e) => setRate({ hatchSec: num(e) })} />
        </label>
      </div>
      {#if modelled && r.perHour > 0}
        <div class="seg" style="margin-top:8px">
          <button type="button" class:on={!r.withOval} onclick={() => setRate({ withOval: false })}>Measured without the charm</button>
          <button type="button" class:on={r.withOval} onclick={() => setRate({ withOval: true })}>Measured with the charm</button>
        </div>
        {#if adjusted}<div class="note" style="margin-top:6px">Adjusted for the Oval Charm: <b>{rate.toFixed(1)}</b> eggs/hour {haveOval ? 'with' : 'without'} it.</div>{/if}
      {/if}
      <div class="note" style="margin-top:6px">Collecting and hatching are added together per egg, as if you do one then the other. Leave hatching at 0 if you only want collection time.</div>

      <h2>Time a sample</h2>
      <div class="samp">I collected <input type="number" min="0" value={sEggs || ''} placeholder="0" oninput={(e) => (sEggs = num(e))} /> eggs in <input type="number" min="0" step="0.5" value={sMin || ''} placeholder="0" oninput={(e) => (sMin = num(e))} /> minutes
        <button class="chip" disabled={!(sample > 0)} onclick={useSample}>Use {sample > 0 ? sample.toFixed(1) : '–'} / hour</button></div>

      <div class="row"><a class="chip prim" href={huntHref}>Start a hunt with these settings →</a></div>
    </section>
  </div>
</div>

<style>
  .guide { display: inline-block; margin: 2px 0 8px; font-size: 13px; font-weight: 700; color: var(--acc); text-decoration: none; }
  .guide:hover { text-decoration: underline; }

  .page { padding: 18px; max-width: 1000px; margin: 0 auto; }
  .grid { display: grid; grid-template-columns: minmax(280px, 380px) 1fr; gap: 14px; margin-top: 12px; align-items: start; }
  @media (max-width: 780px) { .grid { grid-template-columns: 1fr; } }
  .card { padding: 14px; }
  .big { font-size: 34px; font-weight: 800; color: var(--gold); line-height: 1.1; }
  .mk { width: 100%; border-collapse: collapse; font-size: 13px; }
  .mk th { font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: var(--mut); text-align: left; padding: 3px 6px; border-bottom: 1px solid var(--line); }
  .mk td { padding: 5px 6px; border-bottom: 1px solid var(--line); }
  .r { text-align: right; }
  .fld { display: grid; gap: 4px; font-size: 12px; color: var(--mut); margin-top: 8px; }
  .fld input, .fld select, .samp input { padding: 8px 10px; border-radius: 8px; border: 1px solid var(--line); background: var(--panel2); color: var(--txt); font: inherit; width: 100%; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .samp { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
  .samp input { width: 84px; }
  .row { margin-top: 14px; }
  .prim { background: var(--acc); color: #fff; border-color: transparent; font-weight: 700; text-decoration: none; display: inline-block; }
  .chip:disabled { opacity: 0.5; cursor: default; }
</style>
