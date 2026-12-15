<script lang="ts">
  import { radar } from '#lib/chain/store';
  import { RADAR_DENOMS, RADAR_MAX_CHAIN, RADAR_IV_STEPS, radarOdds, clampChain } from '#lib/chain/logic';
  import { cumulative, fmtN, fmtPct } from '#lib/odds';
  import { resolve } from '$app/paths';

  const o = $derived(radarOdds($radar.chain, $radar.patches));
  const sinceUses = $derived(cumulative($radar.uses, o.use));
  const set = (chain: number, uses = 0) => radar.update((r) => ({ ...r, chain: clampChain(chain), uses }));
  const setPatches = (n: number) => radar.update((r) => ({ ...r, patches: n }));
  const atMax = $derived($radar.chain >= RADAR_MAX_CHAIN);
</script>

<svelte:head><title>Poké Radar chain · PokéUtilities</title></svelte:head>

<div class="page">
  <h1 style="font-size:20px">Poké Radar chain <span class="tag">Brilliant Diamond / Shining Pearl</span></h1>
  <div class="note">Count your chain and see the shiny chance of each shaking patch. The Shiny Charm does <b>not</b> change the Poké Radar in these games, so there is no charm switch here. Saved in this browser.</div>

  <div class="grid">
    <section class="card">
      <div class="lbl">Chain</div>
      <div class="big">{$radar.chain}{#if atMax}<span class="max"> max</span>{/if}</div>
      <div class="btns">
        <button class="chip prim" type="button" onclick={() => set($radar.chain + 1)} disabled={atMax}>+1 Same species</button>
        <button class="chip" type="button" onclick={() => set($radar.chain - 1)}>−1</button>
        <button class="chip bad" type="button" onclick={() => set(0)}>Chain broke</button>
      </div>
      <label class="here">Set chain to
        <input type="number" min="0" max="40" step="1" value={$radar.chain} oninput={(e) => { set(+e.currentTarget.value || 0, $radar.uses); }}
        onchange={(e) => (e.currentTarget.value = String($radar.chain))} />
      </label>

      <h2>Patches shaking</h2>
      <div class="seg">{#each [1, 2, 3, 4] as n}<button type="button" class:on={$radar.patches === n} onclick={() => setPatches(n)}>{n}</button>{/each}</div>
      <div class="note">The radar shows up to four patches at a time.</div>

      <h2>Radar uses at this chain</h2>
      <div class="btns">
        <button class="chip" type="button" onclick={() => radar.update((r) => ({ ...r, uses: r.uses + 1 }))}>+1 radar use</button>
        <button class="chip" type="button" onclick={() => radar.update((r) => ({ ...r, uses: Math.max(0, r.uses - 1) }))}>−1</button>
        <button class="chip" type="button" onclick={() => radar.update((r) => ({ ...r, uses: 0 }))}>Reset</button>
      </div>
      <div class="note">Uses so far: <b>{$radar.uses}</b>. Re-using the radar to redraw the patches is how you hunt once the chain is built.</div>
    </section>

    <section class="card">
      <div class="big">1 in {fmtN(o.denom)}</div>
      <div class="note">per shaking patch at chain {$radar.chain}{atMax ? ' (40 or more)' : ''} · {(o.patch * 100).toFixed(2)}%</div>
      <div class="stat ok">One radar use with {o.patches} {o.patches === 1 ? 'patch' : 'patches'}: <b>{(o.use * 100).toFixed(2)}%</b> that one is shiny.</div>
      {#if $radar.uses > 0}
        <div class="stat">After {$radar.uses} {$radar.uses === 1 ? 'use' : 'uses'} at this chain you had a <b>{fmtPct(sinceUses)}</b> chance of a shiny by now.</div>
      {/if}

      <h2>Radar uses needed</h2>
      <table class="mk">
        <thead><tr><th>Chance of a shiny</th><th class="r">Radar uses</th></tr></thead>
        <tbody>
          <tr><td>50%</td><td class="r">{fmtN(o.half)}</td></tr>
          <tr><td>90%</td><td class="r">{fmtN(o.ninety)}</td></tr>
          <tr><td>99%</td><td class="r">{fmtN(o.ninetyNine)}</td></tr>
        </tbody>
      </table>
      {#if !atMax}<div class="note">Odds only top out at chain 40; the jumps at 30, 36 and 38 are big, so a long chain pays off more than the early links do.</div>{/if}
    </section>
  </div>

  <section class="card" style="margin-top:14px">
    <h2 style="margin-top:0">Chain breaks</h2>
    <ul class="rules">
      <li>Running away from the Pokémon.</li>
      <li>Meeting a different Pokémon on the patch.</li>
      <li>Another wild Pokémon appearing before you reach the patch. Use a Repel while chaining.</li>
      <li>Using the radar again does <b>not</b> break the chain; it just redraws the patches.</li>
    </ul>
    <div class="note">Rules from Serebii's BDSP Poké Radar page and Bulbapedia's Poké Radar article. A shiny patch sparkles instead of shaking.</div>
  </section>

  <details class="card" style="margin-top:14px">
    <summary>Full chain table</summary>
    <table class="mk">
      <thead><tr><th>Chain</th><th class="r">Per patch</th><th class="r">Max IVs</th></tr></thead>
      <tbody>
        {#each RADAR_DENOMS as d, i}
          <tr class:cur={i === $radar.chain}><td>{i}</td><td class="r">1 in {fmtN(d)}</td><td class="r">{RADAR_IV_STEPS[i] ?? ''}</td></tr>
        {/each}
      </tbody>
    </table>
  </details>

  <div class="note" style="margin-top:12px">Odds from <a href="https://www.serebii.net/brilliantdiamondshiningpearl/pokeradar.shtml" target="_blank" rel="noopener">Serebii</a> and <a href="https://www.random-pokemon-generator.co/pokemon-brilliant-diamond-shining-pearl-shiny-odds/" target="_blank" rel="noopener">random-pokemon-generator.co</a> (both agree on every row), with Bulbapedia for the 1-in-99 cap. Found one? <a href={resolve('/collection', {})}>Add it to My collection</a>.</div>
</div>

<style>
  .page { padding: 18px; max-width: 980px; margin: 0 auto; }
  .tag { font-size: 12px; font-weight: 600; color: var(--mut); margin-left: 6px; }
  .grid { display: grid; grid-template-columns: minmax(280px, 380px) 1fr; gap: 14px; margin-top: 12px; align-items: start; }
  @media (max-width: 760px) { .grid { grid-template-columns: 1fr; } }
  .card { padding: 14px; }
  .lbl { font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: var(--mut); }
  .big { font-size: 34px; font-weight: 800; color: var(--gold); line-height: 1.1; }
  .max { font-size: 13px; color: var(--mut); font-weight: 600; }
  .btns { display: flex; gap: 8px; flex-wrap: wrap; margin: 10px 0; }
  .here { display: flex; align-items: center; gap: 8px; }
  .here input { width: 80px; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--line); background: var(--panel2); color: var(--txt); font: inherit; }
  .mk { width: 100%; border-collapse: collapse; font-size: 13px; }
  .mk th { font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: var(--mut); text-align: left; padding: 3px 6px; border-bottom: 1px solid var(--line); }
  .mk td { padding: 4px 6px; border-bottom: 1px solid #1f2a46; }
  .mk tr.cur td { background: #2a2540; color: var(--gold); font-weight: 700; }
  .r { text-align: right; }
  .rules { margin: 6px 0 8px 18px; padding: 0; }
  summary { cursor: pointer; font-weight: 700; }
  .page a { color: var(--acc); }
  .page a:hover { text-decoration: underline; }
  .chip.prim { background: var(--acc); color: #0b1020; border-color: transparent; font-weight: 700; }
  .chip.bad { border-color: #7f1d1d; color: #f87171; }
  .chip:disabled { opacity: 0.4; cursor: default; }
</style>
