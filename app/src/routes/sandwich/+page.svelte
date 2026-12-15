<script lang="ts">
  import { onMount } from 'svelte';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import Icon from '#lib/components/Icon.svelte';
  import TypeChip from '#lib/components/TypeChip.svelte';
  import { loadJSON } from '#lib/data';
  import { makeSandwich, parseRecipe, toRecipe, PER_PLAYER, MAX_PLAYERS, POWER_FULL, FLAVORS } from '#lib/sandwich/logic';
  import { savedSandwiches, currentRecipe, saveSandwich, removeSandwich } from '#lib/sandwich/store';
  import type { Build, SandwichData } from '#lib/sandwich/types';

  let data = $state<SandwichData | null>(null);
  let official = $state<Record<string, string[]>>({});
  let loadError = $state('');
  let build = $state<Build>({ fillings: [], condiments: [], bread: true });
  let name = $state('');
  let paste = $state('');
  let pasteErr = $state('');
  let flash = $state('');

  const result = $derived(data ? makeSandwich(data, build) : null);
  const recipe = $derived(toRecipe(build));
  const hasAny = $derived(build.fillings.length + build.condiments.length > 0);
  const maxF = MAX_PLAYERS * PER_PLAYER.fillings;
  const maxC = MAX_PLAYERS * PER_PLAYER.condiments;
  const sparkling = $derived(result?.effects.find((e) => e.power === 'Sparkling' && e.level === 3));
  const presets = $derived(data ? data.presets.filter((p) => p.effects.length).sort((a, b) => a.number - b.number) : []);
  const maxTaste = $derived(result ? Math.max(100, ...result.tastes.map((t) => t.points)) : 100);

  onMount(async () => {
    try {
      const [d, o] = await Promise.all([loadJSON<SandwichData>('data/sandwich_data.json'), loadJSON<Record<string, string[]>>('data/official_recipes.json')]);
      data = d;
      official = o;
      const fromUrl = page.url.searchParams.get('r');
      const start = parseRecipe(fromUrl ?? $currentRecipe, d);
      if (start) build = start;
      if (fromUrl !== null) goto(resolve('/sandwich', {}), { replace: true, reset: false });
    } catch (e) {
      loadError = e instanceof Error ? e.message : 'Could not load the ingredient data.';
    }
  });
  // remember what is on the table
  $effect(() => { if (data) currentRecipe.set(hasAny ? recipe : ''); });

  const fillingDefault = (n: string) => data?.fillings.find((f) => f.name === n)?.pieces ?? 1;
  const addFilling = (n: string) => { if (build.fillings.length < maxF) build.fillings.push({ name: n, pieces: fillingDefault(n) }); };
  const addCondiment = (n: string) => { if (build.condiments.length < maxC) build.condiments.push(n); };
  const setPieces = (i: number, by: number) => { const f = build.fillings[i]; f.pieces = Math.min(fillingDefault(f.name), Math.max(0, f.pieces + by)); };
  const clear = () => (build = { fillings: [], condiments: [], bread: build.bread });
  const loadBuild = (b: Build | null) => { if (b) build = b; };
  const loadOfficial = (type: string) => {
    const [f, h1, h2] = official[type] ?? [];
    if (f) build = { fillings: [{ name: f, pieces: fillingDefault(f) }], condiments: [h1, h2], bread: true };
  };
  const loadPreset = (num: number) => {
    const p = presets.find((x) => x.number === num);
    if (p) build = { fillings: p.fillings.map((n) => ({ name: n, pieces: fillingDefault(n) })), condiments: [...p.condiments], bread: true };
  };
  function doPaste() {
    const b = data ? parseRecipe(paste, data) : null;
    pasteErr = b ? '' : "That doesn't look like a recipe from this site or the Pokémon Sandwich Simulator.";
    if (b) { build = b; paste = ''; }
  }
  async function copy(text: string, what: string) {
    try { await navigator.clipboard.writeText(text); flash = `${what} copied`; } catch { flash = 'Copy is blocked in this browser'; }
    setTimeout(() => (flash = ''), 2000);
  }
  const link = (r: string) => `${location.origin}${resolve('/sandwich', {})}?r=${encodeURIComponent(r)}`;
  const label = (r: string) => {
    const b = data ? parseRecipe(r, data) : null;
    if (!b) return r;
    const f: Record<string, number> = {};
    b.fillings.forEach((x) => (f[x.name] = (f[x.name] ?? 0) + 1));
    return [...Object.entries(f).map(([n, c]) => (c > 1 ? `${n} ×${c}` : n)), ...b.condiments].join(', ');
  };
  /** Herba's fixed bonus (10,000 Title with one, 20,000 Sparkling with two) is shown apart from the ingredient total */
  const shown = (n: string, v: number) => {
    const bonus = n === 'Title' && (result?.herba ?? 0) >= 1 ? 10000 : n === 'Sparkling' && (result?.herba ?? 0) >= 2 ? 20000 : 0;
    return bonus ? `${v - bonus} + bonus` : String(v);
  };
  const typeOf = (n: string) => n[0].toUpperCase() + n.slice(1);
</script>

<svelte:head><title>Sandwich builder · PokéUtilities</title></svelte:head>

<div class="page">
  <h1 style="font-size:20px">Sandwich builder <span class="tag">Scarlet / Violet</span></h1>
  <div class="note">Pick fillings and condiments and see the three meal powers you'd get. Anything you build is saved in this browser. Recipes use the same text format as the Pokémon Sandwich Simulator, so you can paste them in either direction.</div>

  {#if loadError}
    <div class="stat bad">Couldn't load the ingredient data: {loadError}</div>
  {:else if !data}
    <div class="note" style="margin-top:12px">Loading ingredients…</div>
  {:else}
    <div class="grid">
      <section class="card">
        <h2 style="margin-top:0">Fillings <small>{build.fillings.length}/{maxF}</small></h2>
        <div class="picker">{#each data.fillings as f}
          <button type="button" class="pick" onclick={() => addFilling(f.name)} disabled={build.fillings.length >= maxF} title="Add {f.name}"><Icon name={f.name} />{f.name}</button>
        {/each}</div>
        <h2>Condiments <small>{build.condiments.length}/{maxC}</small></h2>
        <div class="picker">{#each data.condiments as c}
          <button type="button" class="pick" class:herba={c.name.includes('Herba')} onclick={() => addCondiment(c.name)} disabled={build.condiments.length >= maxC} title="Add {c.name}"><Icon name={c.name} />{c.name.replace(' Herba Mystica', ' Herba')}</button>
        {/each}</div>

        <h2>Quick start</h2>
        <div class="row">
          <label class="sel">Level 3 for a type
            <select onchange={(e) => { if (e.currentTarget.value) loadOfficial(e.currentTarget.value); e.currentTarget.value = ''; }}>
              <option value="">Choose a type…</option>
              {#each Object.keys(official) as t}<option value={t}>{typeOf(t)}</option>{/each}
            </select>
          </label>
          <label class="sel">Official sandwich
            <select onchange={(e) => { if (e.currentTarget.value) loadPreset(+e.currentTarget.value); e.currentTarget.value = ''; }}>
              <option value="">Choose a sandwich…</option>
              {#each presets as p}<option value={p.number}>#{p.number} {p.name}</option>{/each}
            </select>
          </label>
        </div>
        <label class="paste">Paste a recipe
          <span><input type="text" placeholder="Bread_Onion-3,Onion-3_Salt,Sweet Herba Mystica" bind:value={paste} onkeydown={(e) => e.key === 'Enter' && doPaste()} /><button class="chip" type="button" onclick={doPaste} disabled={!paste.trim()}>Load</button></span>
        </label>
        {#if pasteErr}<div class="note err">{pasteErr}</div>{/if}
      </section>

      <section class="card">
        <h2 style="margin-top:0">Your sandwich</h2>
        <label class="bread"><input type="checkbox" bind:checked={build.bread} /> Top bread on <small>(official recipes need it)</small></label>
        {#if !hasAny}<div class="note">Nothing yet. Tap ingredients on the left.</div>{/if}
        {#each build.fillings as f, i (i)}
          <div class="line">
            <span class="ing fill"><Icon name={f.name} />{f.name}</span>
            <span class="pcs" title="Pieces left on the sandwich (drop some to change the quality)">
              <button type="button" aria-label="Fewer {f.name} pieces" onclick={() => setPieces(i, -1)} disabled={f.pieces <= 0}>−</button>
              <b>{f.pieces}</b>/{fillingDefault(f.name)}
              <button type="button" aria-label="More {f.name} pieces" onclick={() => setPieces(i, 1)} disabled={f.pieces >= fillingDefault(f.name)}>+</button>
            </span>
            <button type="button" class="x" aria-label="Remove {f.name}" onclick={() => build.fillings.splice(i, 1)}>×</button>
          </div>
        {/each}
        {#each build.condiments as c, i (i)}
          <div class="line">
            <span class="ing" class:herba={c.includes('Herba')}><Icon name={c} />{c}</span>
            <button type="button" class="x" aria-label="Remove {c}" onclick={() => build.condiments.splice(i, 1)}>×</button>
          </div>
        {/each}
        {#if hasAny}
          <div class="btns">
            <button class="chip" type="button" onclick={() => copy(recipe, 'Recipe')}>Copy recipe</button>
            <button class="chip" type="button" onclick={() => copy(link(recipe), 'Link')}>Copy link</button>
            <button class="chip bad" type="button" onclick={clear}>Clear</button>
            {#if flash}<span class="note">{flash}</span>{/if}
          </div>
        {/if}

        {#if result}
          <div class="result">
            {#if result.problems.length}
              <div class="stat warn">{#each result.problems as p}<div>{p}</div>{/each}</div>
            {:else}
              <div class="stars" aria-label="{result.stars} star sandwich">{'★'.repeat(result.stars)}<span class="off">{'★'.repeat(4 - result.stars)}</span></div>
              {#if result.preset}<div class="note">Official sandwich: <b>{result.preset}</b>. Its effects are fixed by the game.</div>{/if}
              {#if result.players > 1}<div class="note">Needs {result.players} players.</div>{/if}
              {#if result.effects.length}
                <ol class="effects">{#each result.effects as e}
                  <li><b>{POWER_FULL[e.power] ?? e.power}</b> {#if e.type}<TypeChip t={e.type.toLowerCase()} />{/if} <span class="lv">Lv. {e.level}</span></li>
                {/each}</ol>
              {:else}
                <div class="stat warn">This sandwich gives no meal powers (a power needs a positive total and a type reaching level 1).</div>
              {/if}
              {#if sparkling}
                <div class="stat ok">✨ Sparkling Power Lv. 3 for <b>{sparkling.type}</b>: +3 shiny rolls on {sparkling.type}-type Pokémon. The <a href={resolve('/odds', {})}>odds calculator</a> counts it.</div>
              {/if}

              <h3>Flavors</h3>
              {#each result.tastes as t}
                <div class="bar"><span class="bn">{t.name}</span><span class="track"><i class:full={t.points >= 100} style="width:{Math.max(0, Math.min(100, (t.points / maxTaste) * 100))}%"></i></span><span class="bv">{t.points}</span></div>
              {/each}
              <div class="note">All five flavors at 100 or more makes a 4-star sandwich.</div>

              <details>
                <summary>Power and type totals</summary>
                <div class="two">
                  <div><h3>Powers</h3>{#each result.powers.filter((p) => p.power !== 0).slice(0, 6) as p}<div class="kv"><span>{POWER_FULL[p.name]}</span><b>{shown(p.name, p.power)}</b></div>{/each}</div>
                  <div><h3>Types</h3>{#each result.types.slice(0, 6) as t}<div class="kv"><span><TypeChip t={t.name.toLowerCase()} /></span><b>{t.power}</b></div>{/each}</div>
                </div>
                <div class="note">Level 1 needs 1 point, level 2 needs 200, level 3 needs 400. Herba Mystica adds a large fixed bonus to Title (one) and Sparkling (two), shown as "+bonus".</div>
              </details>
            {/if}
          </div>
        {/if}

        {#if hasAny}
          <h2>Save it</h2>
          <div class="row">
            <input class="nm" type="text" placeholder="Name (e.g. Water Lv.3)" bind:value={name} maxlength="60" onkeydown={(e) => { if (e.key === 'Enter') { saveSandwich(name, recipe); name = ''; } }} />
            <button class="chip prim" type="button" onclick={() => { saveSandwich(name, recipe); name = ''; }}>Save</button>
          </div>
        {/if}
      </section>
    </div>

    <section class="card" style="margin-top:14px">
      <h2 style="margin-top:0">Saved sandwiches</h2>
      {#if !$savedSandwiches.length}<div class="note">Nothing saved yet. Saved sandwiches stay in this browser and are included in your backup.</div>{/if}
      {#each $savedSandwiches as s (s.id)}
        <div class="saved">
          <div><b>{s.name}</b><div class="note">{label(s.recipe)}</div></div>
          <div class="btns">
            <button class="chip" type="button" onclick={() => loadBuild(parseRecipe(s.recipe, data!))}>Load</button>
            <button class="chip" type="button" onclick={() => copy(s.recipe, 'Recipe')}>Copy</button>
            <button class="chip bad" type="button" onclick={() => removeSandwich(s.id)}>Delete</button>
          </div>
        </div>
      {/each}
    </section>
  {/if}

  <section class="card credits" style="margin-top:14px">
    <h2 style="margin-top:0">Credits</h2>
    <p>This builder stands on other people's work.</p>
    <ul>
      <li><a href="https://github.com/cecilbowen/pokemon-sandwich-simulator" target="_blank" rel="noopener"><b>Pokémon Sandwich Simulator</b></a> by cecilbowen (<a href="https://cecilbowen.github.io/pokemon-sandwich-simulator/" target="_blank" rel="noopener">live site</a>): the ingredient values and the list of official sandwiches come from its data, the recipe text format is the same so recipes move between the two, and the calculation was checked against its collection of recipes with known in-game results.</li>
      <li><a href="https://www.serebii.net/scarletviolet/sandwich.shtml" target="_blank" rel="noopener"><b>Serebii.net</b></a>: the sandwich and ingredient data the simulator itself builds on.</li>
      <li>The Pokémon community on <a href="https://redd.it/z8q0ko" target="_blank" rel="noopener">Reddit</a> and elsewhere, who worked out how flavors, powers and types combine.</li>
    </ul>
    <div class="note">Please show them some love if this is useful to you. Not affiliated with Nintendo, Game Freak or The Pokémon Company.</div>
  </section>
</div>

<style>
  .page { padding: 18px; max-width: 1060px; margin: 0 auto; }
  .tag { font-size: 12px; font-weight: 600; color: var(--mut); margin-left: 6px; }
  .grid { display: grid; grid-template-columns: minmax(300px, 1fr) minmax(300px, 1fr); gap: 14px; margin-top: 12px; align-items: start; }
  @media (max-width: 820px) { .grid { grid-template-columns: 1fr; } }
  .card { padding: 14px; }
  h3 { font-size: 12px; text-transform: uppercase; letter-spacing: 0.04em; color: var(--mut); margin: 12px 0 4px; }
  .picker { display: flex; flex-wrap: wrap; gap: 5px; }
  .pick { display: inline-flex; align-items: center; gap: 5px; padding: 4px 9px 4px 5px; border-radius: 999px; border: 1px solid var(--line); background: var(--panel); color: var(--txt); font: inherit; font-size: 12px; font-weight: 600; cursor: pointer; }
  .pick:hover:not(:disabled) { border-color: var(--acc); }
  .pick:disabled { opacity: 0.4; cursor: default; }
  .pick.herba { background: linear-gradient(135deg, #7c3aed, #db2777); border: 0; color: #fff; }
  .row { display: flex; gap: 10px; flex-wrap: wrap; align-items: end; }
  .sel { display: flex; flex-direction: column; gap: 3px; font-size: 12px; color: var(--mut); }
  select, input[type='text'] { padding: 7px 9px; border-radius: 8px; border: 1px solid var(--line); background: var(--panel); color: var(--txt); font: inherit; font-size: 13px; }
  .paste { display: block; margin-top: 10px; font-size: 12px; color: var(--mut); }
  .paste span { display: flex; gap: 6px; margin-top: 3px; }
  .paste input { flex: 1; min-width: 0; }
  .err { color: #f87171; }
  .bread { display: flex; gap: 6px; align-items: center; font-size: 13px; margin-bottom: 6px; }
  .line { display: flex; align-items: center; gap: 8px; }
  .line .ing { flex: 1; }
  .pcs { display: inline-flex; align-items: center; gap: 5px; font-size: 12px; color: var(--mut); }
  .pcs b { color: var(--txt); }
  .pcs button, .x { width: 24px; height: 24px; border-radius: 6px; border: 1px solid var(--line); background: var(--panel); color: var(--txt); cursor: pointer; font: inherit; line-height: 1; }
  .pcs button:disabled { opacity: 0.35; cursor: default; }
  .x { color: var(--mut); }
  .btns { display: flex; gap: 8px; flex-wrap: wrap; margin: 10px 0; align-items: center; }
  .result { margin-top: 12px; padding-top: 4px; border-top: 1px solid var(--line); }
  .stars { font-size: 26px; color: var(--gold); letter-spacing: 2px; }
  .stars .off { color: #3a4566; }
  .effects { margin: 8px 0 4px 20px; padding: 0; }
  .effects li { margin: 4px 0; }
  .lv { color: var(--mut); font-size: 12px; margin-left: 4px; }
  .bar { display: grid; grid-template-columns: 56px 1fr 40px; gap: 8px; align-items: center; font-size: 12px; margin: 3px 0; }
  .bn { color: var(--mut); }
  .track { height: 8px; border-radius: 4px; background: var(--panel); overflow: hidden; }
  .track i { display: block; height: 100%; background: #5568a8; }
  .track i.full { background: var(--gold); }
  .bv { text-align: right; }
  details { margin-top: 10px; }
  summary { cursor: pointer; font-weight: 700; font-size: 13px; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
  .kv { display: flex; justify-content: space-between; gap: 8px; font-size: 12px; padding: 2px 0; border-bottom: 1px solid #1f2a46; }
  .nm { flex: 1; min-width: 160px; }
  .saved { display: flex; justify-content: space-between; gap: 10px; align-items: center; flex-wrap: wrap; padding: 8px 0; border-bottom: 1px solid #1f2a46; }
  .credits ul { margin: 6px 0 8px 18px; padding: 0; }
  .credits li { margin: 5px 0; font-size: 13px; }
  .page a { color: var(--acc); }
  .page a:hover { text-decoration: underline; }
  .chip.prim { background: var(--acc); color: #0b1020; border-color: transparent; font-weight: 700; }
  .chip.bad { border-color: #7f1d1d; color: #f87171; }
  .chip:disabled { opacity: 0.4; cursor: default; }
</style>
