<script lang="ts">
  import { ownsMon } from '#lib/dex/stores';
  import Toggle from '#lib/components/Toggle.svelte';
  import { combo } from '#lib/chain/store';
  import { charm } from '#lib/stores';
  import { COMBO_TIERS, comboOdds, comboRolls, tierIndex, toNextTier, bumpCount } from '#lib/chain/logic';
  import { cumulative, fmtN, fmtPct } from '#lib/odds';
  import { resolve } from '$app/paths';
  import { onMount } from 'svelte';
  import { loadJSON } from '#lib/data';
  import { lgVersion } from '#lib/lgpe/store';
  import type { LgData, Version } from '#lib/lgpe/logic';
  import { speciesList, advise, comboShare, catchRateOf, estCatchSeconds } from '#lib/chain/advisor';

  const opts = $derived({ lure: $combo.lure, charm: $charm });
  const o = $derived(comboOdds($combo.combo, opts));
  const tier = $derived(tierIndex($combo.combo));
  const next = $derived(toNextTier($combo.combo));
  const found = $derived(cumulative($combo.encounters, o.p));
  const setCombo = (n: number) => combo.update((c) => ({ ...c, combo: bumpCount(n, 0) }));
  const bumpEnc = (by: number) => combo.update((c) => ({ ...c, encounters: bumpCount(c.encounters, by) }));

  // Keep catching or wait: the shiny boost only reaches the next spawn of your species, but the spawn boost stays on.
  const pBoost = $derived(comboOdds(31, opts).p);
  const pBase = $derived(comboOdds(0, opts).p);
  let lg: LgData | null = $state(null);
  let lgFailed = $state(false);
  onMount(() => {
    loadJSON<LgData>('data/lgpe_locations.json').then((d) => (lg = d), () => (lgFailed = true));
    return () => clearInterval(timer);
  });
  const VERS: [Version, string][] = [['both', 'Both games'], ['P', 'Pikachu'], ['E', 'Eevee']];
  const species = $derived(lg ? speciesList(lg, $lgVersion) : []);
  let pick = $state(137); // Porygon, the classic example
  let where = $state(0);
  const sp = $derived(species.find((s) => s.d === pick) ?? species[0]);
  const target = $derived(sp?.targets[Math.min(where, (sp?.targets.length ?? 1) - 1)]);
  const isBird = $derived(!!sp && sp.d >= 144 && sp.d <= 146);
  let catchSec = $state(estCatchSeconds(catchRateOf(137)));
  const choose = (d: number) => { pick = d; where = 0; catchSec = estCatchSeconds(catchRateOf(d)); };

  // 60-second spawn count: tap once per new spawn of your species while standing still.
  const COUNT_SEC = 60;
  let spawnsPerMin = $state(4);
  let counting = $state(false);
  let seen = $state(0);
  let startedAt = 0;
  let elapsed = $state(0);
  let timer: ReturnType<typeof setInterval> | undefined;
  function finish() {
    clearInterval(timer);
    counting = false;
    const secs = Math.max(1, elapsed);
    spawnsPerMin = Math.round(((seen * 60) / secs) * 10) / 10;
  }
  function startCount() {
    seen = 0; elapsed = 0; counting = true; startedAt = Date.now();
    clearInterval(timer);
    timer = setInterval(() => {
      elapsed = Math.min(COUNT_SEC, (Date.now() - startedAt) / 1000);
      if (elapsed >= COUNT_SEC) finish();
    }, 250);
  }
  const adv = $derived(advise({ spawnsPerMin, catchSec, pBoost, pBase }));
  const fmtRate = (n: number) => (n >= 10 ? n.toFixed(0) : n.toFixed(2));
  const fmtHours = (n: number) => (n > 0 ? (1 / n).toFixed(1) : '–');
</script>

<svelte:head><title>Catch combo · PokéUtilities</title></svelte:head>

<div class="page">
  <h1 style="font-size:20px">Catch combo <span class="tag">Let's Go, Pikachu! / Eevee!</span></h1>
  <div class="note">Keep catching the same species. The combo raises the shiny chance of the next Pokémon of that species that spawns, in steps at 11, 21 and 31. A Lure adds 1 roll and the Shiny Charm adds 2. Saved in this browser.</div>
  <div class="note warn"><b>The boost is for the next spawn only.</b> Because of a quirk in the game, reaching 31 does not lock the odds in. Only the next spawn after a catch gets them, so you have to keep catching to keep them. If you stop and wait for a shiny to appear, every spawn uses the normal odds, even though your combo is still there. The combo does still keep your species spawning more often while you wait (at 31+, about half of spawns are your species), which is why waiting is sometimes better. Rare spawns like Porygon are the exception: they get no spawn boost, so keep catching those. See the advisor below.</div>

  <div class="grid">
    <section class="card">
      <div class="lbl">Combo</div>
      <div class="big">{$combo.combo}</div>
      <div class="note">Tier {COMBO_TIERS[tier].label}{next > 0 ? ` · ${next} more catch${next === 1 ? '' : 'es'} to the next tier` : ' · top tier'}</div>
      <div class="btns">
        <button class="chip prim" type="button" onclick={() => setCombo($combo.combo + 1)}>+1 Caught</button>
        <button class="chip" type="button" onclick={() => setCombo($combo.combo - 1)}>−1</button>
        <button class="chip bad" type="button" onclick={() => combo.update((c) => ({ ...c, combo: 0, encounters: 0 }))}>Combo broke</button>
      </div>
      <label class="here">Set combo to
        <input type="number" min="0" step="1" value={$combo.combo} oninput={(e) => setCombo(+e.currentTarget.value || 0)}
        onchange={(e) => (e.currentTarget.value = String($combo.combo))} />
      </label>

      <h2>Boosts</h2>
      <div class="ctl">
        <Toggle on={$combo.lure} label="Lure" sub="+1 shiny roll (Lure, Super Lure or Max Lure)" onclick={() => combo.update((c) => ({ ...c, lure: !c.lure }))} />
        <Toggle on={$charm} label="Shiny Charm" sub="+2 shiny rolls" onclick={() => charm.update((v) => !v)} />
      </div>
    </section>

    <section class="card">
      <div class="big">1 in {fmtN(o.one)}</div>
      <div class="note">per spawn · {(o.p * 100).toFixed(2)}% · {comboRolls($combo.combo, opts)} roll{comboRolls($combo.combo, opts) === 1 ? '' : 's'}</div>

      <h2>Spawns at this combo</h2>
      <div class="btns">
        <button class="chip" type="button" onclick={() => bumpEnc(1)}>+1 spawn</button>
        <button class="chip" type="button" onclick={() => bumpEnc(-1)}>−1</button>
        <button class="chip" type="button" onclick={() => combo.update((c) => ({ ...c, encounters: 0 }))}>Reset</button>
      </div>
      <div class="note">Spawns counted: <b>{$combo.encounters}</b>{#if $combo.encounters > 0} · a <b>{fmtPct(found)}</b> chance of a shiny by now{/if}.</div>

      <h2>Odds by tier with your boosts</h2>
      <table class="mk">
        <thead><tr><th>Combo</th><th class="r">Per spawn</th></tr></thead>
        <tbody>
          {#each COMBO_TIERS as t, i}
            <tr class:cur={i === tier}><td>{t.label}</td><td class="r">1 in {fmtN(comboOdds(t.min, opts).one)}</td></tr>
          {/each}
        </tbody>
      </table>
      <div class="note">These per-spawn odds apply to the <b>first spawn after each catch</b>. If you wait instead of catching, use the 0–10 row.</div>
      <div class="note">Rolls are compounded like everywhere else on this site, so a figure can differ by a hair from guides that divide 4096 by the roll count (for example 1 in 342 here against their 341.3).</div>
    </section>
  </div>

  <section class="card" style="margin-top:14px">
    <h2 style="margin-top:0">At 31+: keep catching or wait?</h2>
    <div class="note">Once you stop catching, the combo still makes about half of all spawns your species, but each one only gets <b>1 in {fmtN(comboOdds(0, opts).one)}</b>. Each catch makes the next one <b>1 in {fmtN(comboOdds(31, opts).one)}</b>, about <b>{(pBoost / pBase).toFixed(1)}×</b> better. Waiting wins when your species pops in faster than you can catch it.</div>

    {#if lgFailed}<div class="note">Could not load the spawn tables. You can still use the counter and timings below.</div>{/if}
    <div class="vers">{#each VERS as [v, t] (v)}<button type="button" class="chip" class:on={$lgVersion === v} onclick={() => lgVersion.set(v)}>{t}</button>{/each}</div>
    {#if species.length}
      <div class="est">
        <label>Species
          <select value={sp?.d} onchange={(e) => choose(+e.currentTarget.value)}>
            {#each species as s (s.d)}<option value={s.d}>#{s.d} {s.n}{$ownsMon(s.d) ? ' ✓ (yours)' : ''}</option>{/each}
          </select>
        </label>
        {#if sp}
          <label>Where
            <select value={where} onchange={(e) => (where = +e.currentTarget.value)}>
              {#each sp.targets as t, i (i)}<option value={i}>{t.area} · {t.kind}{t.rare ? '' : ` ${t.ratePct}%`}</option>{/each}
            </select>
          </label>
        {/if}
      </div>
    {/if}

    {#if target?.rare}
      <div class="verdict catch">
        <b>Keep catching.</b>
        {#if isBird}
          Legendary birds are 1 in 2,000 per sky spawn whatever you chain, and only one of each can be out at a time. Chaining one (for example from GO Park) still gives the next one the boosted shiny odds.
        {:else}
          {sp?.n} is a rare spawn here. The combo does not make rare spawns more common, and only one can be out at a time, so a new one only appears after the last one leaves. Catching it clears it right away and gives the next one the boosted odds.
        {/if}
      </div>
    {:else}
      {#if target}
        <div class="note">At 31+, <b>{sp?.n}</b> fills about <b>{Math.round(comboShare(target.ratePct) * 100)}%</b> of {target.kind.toLowerCase()} spawns here (normally {target.ratePct}%). Catch rate {catchRateOf(sp?.d ?? 0)}.</div>
      {/if}
      <h2>Count spawns while standing still</h2>
      <div class="note">Stand still and tap each time a new {sp?.n ?? 'one'} appears. Keep your Lure on if you use one.</div>
      <div class="btns">
        {#if counting}
          <button class="chip prim tap" type="button" onclick={() => seen++}>+1 spawned ({seen})</button>
          <button class="chip" type="button" onclick={finish}>Stop · {Math.ceil(COUNT_SEC - elapsed)} s left</button>
        {:else}
          <button class="chip prim" type="button" onclick={startCount}>Start 60-second count</button>
        {/if}
      </div>
      <div class="est">
        <label>Spawns of your species per minute <input type="number" min="0" step="0.5" bind:value={spawnsPerMin} /></label>
        <label>Seconds per catch (walk in to back out) <input type="number" min="1" step="1" bind:value={catchSec} /></label>
      </div>
      <div class="verdict" class:catch={adv.best === 'catch'} class:wait={adv.best === 'wait'}>
        <b>{adv.best === 'catch' ? 'Keep catching.' : 'Stop and wait.'}</b>
        Catching comes out ahead below <b>{adv.breakEvenPerMin.toFixed(1)}</b> spawns a minute at {catchSec} s a catch.
      </div>
      <table class="mk">
        <thead><tr><th>Plan</th><th class="r">Shinies per hour</th><th class="r">Hours per shiny</th></tr></thead>
        <tbody>
          <tr class:cur={adv.best === 'catch'}><td>Keep catching</td><td class="r">{fmtRate(adv.catchPerHour)}</td><td class="r">{fmtHours(adv.catchPerHour)}</td></tr>
          <tr class:cur={adv.best === 'wait'}><td>Stop and wait</td><td class="r">{fmtRate(adv.waitPerHour)}</td><td class="r">{fmtHours(adv.waitPerHour)}</td></tr>
        </tbody>
      </table>
      <div class="note">Seconds per catch starts from a guess by catch rate (about 25 s of screens plus 8 s a throw), so change it to your own. Waiting also means no flee risk to your combo. Spawn mechanics from <a href="https://gist.github.com/Lusamine/c9c6be1287daa3aff2c5010a01d662f7" target="_blank" rel="noopener">Lusamine's datamine</a>.</div>
    {/if}
  </section>

  <div class="note" style="margin-top:12px">The combo carries across routes, as long as you keep catching the same species (Nintendo Life). Tiers and Lure/Charm rolls, the same-species spawn chance and the next-spawn-only rule from <a href="https://www.serebii.net/letsgopikachueevee/shinypokemon.shtml" target="_blank" rel="noopener">Serebii</a>, cross-checked with Bulbapedia, Smogon and Nintendo Life. Found one? <a href={resolve('/collection', {})}>Add it to My collection</a>.</div>
</div>

<style>
  .page { padding: 18px; max-width: 980px; margin: 0 auto; }
  .tag { font-size: 12px; font-weight: 600; color: var(--mut); margin-left: 6px; }
  .grid { display: grid; grid-template-columns: minmax(280px, 380px) 1fr; gap: 14px; margin-top: 12px; align-items: start; }
  @media (max-width: 760px) { .grid { grid-template-columns: 1fr; } }
  .card { padding: 14px; }
  .lbl { font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: var(--mut); }
  .big { font-size: 34px; font-weight: 800; color: var(--gold); line-height: 1.1; }
  .btns { display: flex; gap: 8px; flex-wrap: wrap; margin: 10px 0; }
  .here { display: flex; align-items: center; gap: 8px; }
  .here input { width: 90px; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--line); background: var(--panel2); color: var(--txt); font: inherit; }
  .mk { width: 100%; border-collapse: collapse; font-size: 13px; }
  .mk th { font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: var(--mut); text-align: left; padding: 3px 6px; border-bottom: 1px solid var(--line); }
  .mk td { padding: 4px 6px; border-bottom: 1px solid #1f2a46; }
  .mk tr.cur td { background: #2a2540; color: var(--gold); font-weight: 700; }
  .r, .mk th.r { text-align: right; }
  .est { display: flex; gap: 14px; flex-wrap: wrap; margin: 10px 0; }
  .est label { display: grid; gap: 4px; font-size: 12px; color: var(--mut); }
  .est input { width: 120px; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--line); background: var(--panel2); color: var(--txt); font: inherit; }
  .est select { padding: 8px 10px; border-radius: 8px; border: 1px solid var(--line); background: var(--panel2); color: var(--txt); font: inherit; max-width: 280px; }
  .vers { display: flex; gap: 6px; flex-wrap: wrap; margin: 10px 0 0; }
  .chip.on { border-color: var(--gold); color: var(--gold); }
  .chip.tap { font-size: 18px; padding: 14px 22px; }
  .verdict { border-radius: 10px; padding: 10px 12px; margin: 10px 0; border: 1px solid var(--line); }
  .verdict.catch { border-color: #15803d; background: rgba(21, 128, 61, 0.14); }
  .verdict.wait { border-color: #1d4ed8; background: rgba(29, 78, 216, 0.14); }
  .note.warn { border: 1px solid #b45309; background: rgba(180, 83, 9, 0.14); color: var(--txt); border-radius: 10px; padding: 10px 12px; margin-top: 10px; }
  h2 { font-size: 14px; }
  .page a { color: var(--acc); }
  .page a:hover { text-decoration: underline; }
  .chip.prim { background: var(--acc); color: #0b1020; border-color: transparent; font-weight: 700; }
  .chip.bad { border-color: #7f1d1d; color: #f87171; }
  .chip:disabled { opacity: 0.4; cursor: default; }
</style>
