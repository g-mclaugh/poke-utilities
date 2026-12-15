<script lang="ts">
  import { cap, TCOL } from '#lib/types';
  import { verName, whereHint, type HintLine } from '#lib/isolation/engine';
  import { FAM, missNames, nameOfDex, typesOfDex } from '#lib/isolation/extras';
  import type { IsoController } from '#lib/isolation/controller.svelte';
  import { isOwned } from '#lib/dex/stores';
  import TypeChip from '../TypeChip.svelte';
  import Sprite from '../Sprite.svelte';
  import MonPeek from '#lib/components/MonPeek.svelte';
  import { svMon } from '#lib/peek';

  let { ctl }: { ctl: IsoController } = $props();
  const T = $derived(ctl.target ? ctl.app.species[ctl.target.keys[0]] : null);
  const types = $derived(ctl.target ? [...new Set(ctl.target.keys.flatMap((k) => ctl.app.species[k].types))] : []);
  const serebii = $derived(T ? `https://www.serebii.net/pokedex-sv/${T.name.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '')}/` : '');
  const st = $derived(ctl.status);
  const evo = $derived(ctl.evo);
  const sw = (l: HintLine) => ctl.switchTo(l.v, l.sw, l.t);
  const showTip = $derived(evo?.tip && !(evo.cur?.e && evo.cur.e.iso));

  function evoClick(it: NonNullable<typeof evo>['items'][number]) {
    if (it.x === ctl.evoDex) return;
    if (it.nk) ctl.setTarget(it.nk, it.e?.t); else ctl.showNoSpawn(it.x);
  }
</script>

{#if ctl.noSpawn}
  <div class="target">
    <Sprite file="{ctl.noSpawn.dex}.png" size={64} />
    <div><b>{ctl.noSpawn.label}</b> <small>#{ctl.noSpawn.dex}</small>
      <div class="stat bad" style="margin-top:6px"><b>No wild spawns</b><div class="note">{ctl.noSpawn.label} isn't in the wild spawn data (starter, gift, evolution, legendary or fixed encounter), so it can't be isolated with Encounter Power.</div></div>
    </div>
  </div>
{:else if T}
  <div class="target">
    <MonPeek mark={false} mon={svMon(T)}><Sprite file={T.shiny} size={64} /></MonPeek>
    <div><b>{cap(T.name)}</b> <small>#{T.dex}</small><br />
      {#each types as t (t)}<button class="chip tsel" class:cur={t === ctl.type} onclick={() => ctl.setType(t)}><TypeChip {t} /></button>{' '}{/each}
      <div class="note">Choose the type to force with Encounter Power</div>
      {#if $isOwned(T.dex, T.form)}<div class="own">✓ You already have this shiny</div>{/if}
      <a class="serebii" href={serebii} target="_blank" rel="noopener">Serebii page ↗</a>
    </div>
  </div>
  {#if st}
    {#if st.kind === 'bad'}
      <div class="stat bad"><b>{st.tn} can't be forced as {cap(ctl.type)}-type here</b><div class="note">No spawn cells in <b>{verName(ctl.ver)}</b> {#if ctl.time !== 'any'}at <b>{cap(ctl.time)}</b> {/if}list {st.tn} in the {cap(ctl.type)} pool.</div>
        {@render hint(st.hint, false)}</div>
    {:else if st.kind === 'ok'}
      <div class="stat ok"><b>✔ Isolatable as {cap(ctl.type)}-type</b><div class="note">{st.iso} spawn cell{st.iso > 1 ? 's' : ''} where only {st.tn} can appear.</div></div>
    {:else}
      <div class="stat warn"><b>✖ Not completely isolatable as {cap(ctl.type)}-type</b><div class="note">Best available: {st.best} cell{st.best > 1 ? 's' : ''} where it shares the {cap(ctl.type)} pool with <b>{st.mn}</b> other Pokémon{#if st.names.length} — which one depends on the spot (seen across these cells: <b>{st.names.join(', ')}</b>). Each zone below names its own competitors{/if}.{#if st.mn > ctl.maxComp} Raise the “Spots shared with other Pokémon” slider to see these spots.{/if}</div>
        {@render hint(st.hint, true)}</div>
    {/if}
  {/if}
{/if}

{#snippet hint(h: ReturnType<typeof whereHint>, onlyIso: boolean)}
  {#if !(onlyIso && !h.iso.length)}
    <div class="note" style="margin-top:6px">
      {#if h.iso.length}<b style="color:var(--gold)">✔ Isolatable at:</b><div>{#each h.iso as l}<button class="swb" onclick={() => sw(l)}>{l.txt} →</button>{/each}</div>{/if}
      {#if !onlyIso && h.spawn.length}<b>{h.iso.length ? 'Also spawns (not isolatable) at:' : 'Spawns, but not isolatable, at:'}</b><div>{#each h.spawn as l}<button class="swb" onclick={() => sw(l)}>{l.txt} →</button>{/each}</div>{/if}
      {#if !h.iso.length && !h.spawn.length}Not found in any version or time of day in the spawn data (it may be a gift, trade, evolution or fixed encounter).{/if}
    </div>
  {/if}
{/snippet}

{#if evo}
  <div id="evoBox">
    <div class="evoh">Evolution line</div>
    <div class="evos">
      {#each evo.items as it (it.x)}
        {@const pt = it.par ? typesOfDex(ctl.app, ctl.idx, it.par) : []}
        <div class="evo" class:cur={it.x === ctl.evoDex} role="button" tabindex="0" onclick={() => evoClick(it)} onkeydown={(e) => e.key === 'Enter' && evoClick(it)}>
          {#if it.nk}<Sprite file={ctl.app.species[ctl.idx.byName[it.nk][0]].shiny} size={38} />{:else}<Sprite file="{it.x}.png" size={38} />{/if}
          <div><b>{nameOfDex(ctl.app, ctl.idx, it.x)}{#if $isOwned(it.x)} <span class="own">✓</span>{/if}</b>
            <span class="evt">{#each typesOfDex(ctl.app, ctl.idx, it.x) as t}<span class="tchip" class:newt={it.par && !pt.includes(t)} style="background:{TCOL[t]}">{t}</span>{/each}</span>
            {#if it.par && FAM[ctl.evoDex].some((f) => f[0] === it.par) && (ctl.idx.keyByDex[it.par] || missNames.some((m) => m.dex === it.par))}<small>from {nameOfDex(ctl.app, ctl.idx, it.par)}</small>{/if}
            {#if !it.nk}<small>No wild spawns</small>
            {:else if !it.e}<small class="o">{it.avail}</small>
            {:else if it.e.iso}<small class="g">✔ Isolatable · {cap(it.e.t)}</small>
            {:else}<small class="o">⚠ Shares with {it.e.mn} · {cap(it.e.t)}</small>{/if}
          </div>
        </div>
      {/each}
    </div>
    {#if showTip && evo.tip}<div class="evotip">Tip: <b>{nameOfDex(ctl.app, ctl.idx, evo.tip.x)}</b> can be isolated as {cap(evo.tip.e!.t)}-type. Hunt it, then evolve it into {nameOfDex(ctl.app, ctl.idx, ctl.evoDex)} if that's your goal (shiny status carries over; some evolutions need items or trades).</div>{/if}
  </div>
{/if}

<style>
  .target { display: flex; gap: 10px; align-items: center; margin-top: 10px; background: var(--panel2); padding: 8px; border-radius: 10px; }
  .target :global(img) { width: 64px; height: 64px; }
  .own { color: var(--gold); font-size: 12px; font-weight: 700; margin-top: 2px; }
  .tsel { background: none; border: 0; padding: 0; margin: 2px; cursor: pointer; border-radius: 999px; }
  .tsel.cur { outline: 2px solid var(--gold); }
  .serebii { display: inline-block; margin-top: 4px; font-size: 12px; color: #7dd3fc; }
  .swb { display: inline-block; margin: 2px 4px 2px 0; padding: 3px 9px; border-radius: 999px; border: 1px solid var(--gold); background: var(--gold-bg); color: #fde68a; font-size: 12px; cursor: pointer; }
  .swb:hover { background: #3a3214; }
  #evoBox { margin-top: 8px; }
  .evoh { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--mut); margin-bottom: 4px; }
  .evos { display: flex; flex-wrap: wrap; gap: 6px; }
  .evo { display: flex; gap: 6px; align-items: center; padding: 5px 8px; border: 1px solid var(--line); border-radius: 10px; background: var(--panel); cursor: pointer; min-width: 0; flex: 1 1 130px; }
  .evo:hover { border-color: var(--line2); }
  .evo.cur { border-color: var(--gold); background: var(--panel2); }
  .evo :global(img) { width: 38px; height: 38px; flex: none; }
  .evo b { font-size: 12px; }
  .evo small { display: block; color: var(--mut); font-size: 11px; line-height: 1.25; }
  .evo small.g { color: var(--gold); }
  .evo small.o { color: #fb923c; }
  .evt { display: flex; gap: 3px; flex-wrap: wrap; margin: 2px 0; }
  .evo .tchip { font-size: 9px; padding: 1px 6px; }
  .evo .tchip.newt { outline: 2px solid #fff; outline-offset: 1px; }
  .evotip { margin-top: 6px; font-size: 12px; color: #fde68a; background: var(--gold-bg); border: 1px solid #5b4a14; border-radius: 8px; padding: 6px 8px; }
</style>
