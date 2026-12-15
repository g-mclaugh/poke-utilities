<script lang="ts">
  import OddsControls from '#lib/components/OddsControls.svelte';
  import GamePicker from '#lib/components/GamePicker.svelte';
  import { charm } from '#lib/stores';
  import { persisted } from '#lib/persist';
  import { oddsFor, cumulative, triesFor, fmtN, fmtPct, progress, type OddsInput } from '#lib/odds';
  import { gameOdds, methodOf, resolveOdds } from '#lib/oddsGames';

  // The calculator remembers its last settings in this browser; the Shiny Charm switch is shared with the other tools.
  const saved = persisted<{ game: string; odds: OddsInput }>('sv_odds_calc', { game: 'sv', odds: {} });
  let game = $state($saved.game);
  let odds = $state<OddsInput>({ ...$saved.odds, charm: $charm });
  $effect(() => { saved.set({ game, odds: { ...odds } }); });
  $effect(() => { odds.charm = $charm; });

  let tries = $state(0);
  // only the method and boosts the chosen game has count; the others come back if you switch games again
  const res = $derived(resolveOdds(odds, game));
  const eff = $derived(res.input);
  const o = $derived(oddsFor(eff));
  const g = $derived(gameOdds(game));
  const unit = $derived(eff.method === 'egg' || eff.method === 'shiny-parent' ? 'egg' : 'encounter');
  const prog = $derived(progress(tries, o.p));
  const detail = $derived(o.rolls ? `${o.rolls} ${o.rolls === 1 ? 'roll' : 'rolls'} at 1 in ${fmtN(eff.denom ?? 4096)} (${res.parts.join(' + ')})` : `${methodOf(g, eff.method).label}: ${res.parts.join(', ')}`);
  const marks = $derived([0.25, 0.5, 0.75, 0.9, 0.99].map((c) => ({ c, n: triesFor(c, o.p) })));
  const chanceAt = $derived([100, 500, 1000, 2500, 5000, 10000].map((n) => ({ n, c: cumulative(n, o.p) })));
</script>

<svelte:head><title>Odds calculator · PokéUtilities</title></svelte:head>

<div class="page">
  <h1 style="font-size:20px">Odds calculator</h1>
  <div class="note">Shiny odds per encounter and how many encounters a hunt usually takes, for every game where shinies can be found. Most boosts add extra shiny rolls, and each roll is its own chance at the game's base rate (1 in 8192 before X/Y, 1 in 4096 after). Your settings are saved in this browser.</div>

  <div class="grid">
    <section class="card">
      <h2 style="margin-top:0">Game</h2>
      <GamePicker bind:game />
      <h2>Method and boosts</h2>
      <OddsControls {game} bind:odds />
    </section>

    <section class="card">
      <div class="big">1 in {fmtN(o.one)}</div>
      <div class="note">{(o.p * 100).toFixed(o.p < 0.01 ? 3 : 1)}% per {unit} · {detail}</div>
      {#if g.estimate}<div class="stat warn">Estimated rates, not game data.</div>{/if}

      <h2>How many encounters?</h2>
      <table class="mk">
        <thead><tr><th>Chance of at least one shiny</th><th class="r">{unit === 'egg' ? 'Eggs' : 'Encounters'}</th></tr></thead>
        <tbody>{#each marks as m}<tr><td>{Math.round(m.c * 100)}%</td><td class="r">{fmtN(m.n)}</td></tr>{/each}</tbody>
      </table>

      <h2>Chance by encounter count</h2>
      <table class="mk">
        <thead><tr><th>After</th><th class="r">Chance you've found one</th></tr></thead>
        <tbody>{#each chanceAt as m}<tr><td>{fmtN(m.n)}</td><td class="r">{fmtPct(m.c)}</td></tr>{/each}</tbody>
      </table>

      <h2>Where am I?</h2>
      <label class="here">I'm
        <input type="number" min="0" step="1" value={tries || ''} placeholder="0" oninput={(e) => (tries = Math.max(0, Math.floor(+e.currentTarget.value || 0)))} />
        encounters in</label>
      {#if tries > 0}
        <div class="stat ok">You had a <b>{fmtPct(prog.found)}</b> chance of finding one by now. The chance of still not having one is <b>{fmtPct(prog.unlucky)}</b>.</div>
      {/if}
    </section>
  </div>
</div>

<style>
  .page { padding: 18px; max-width: 980px; margin: 0 auto; }
  .grid { display: grid; grid-template-columns: minmax(280px, 380px) 1fr; gap: 14px; margin-top: 12px; align-items: start; }
  @media (max-width: 760px) { .grid { grid-template-columns: 1fr; } }
  .card { padding: 14px; }
  .big { font-size: 34px; font-weight: 800; color: var(--gold); line-height: 1.1; }
  .mk { width: 100%; border-collapse: collapse; font-size: 13px; }
  .mk th { font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: var(--mut); text-align: left; padding: 3px 6px; border-bottom: 1px solid var(--line); }
  .mk td { padding: 4px 6px; border-bottom: 1px solid #1f2a46; }
  .r { text-align: right; }
  .here { display: flex; align-items: center; gap: 8px; }
  .here input { width: 130px; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--line); background: var(--panel2); color: var(--txt); font: inherit; }
</style>
