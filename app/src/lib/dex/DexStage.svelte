<script lang="ts">
  import DexSprite from './DexSprite.svelte';
  import { gameLabel, type Entry } from './model';
  import type { Dex } from './dex.svelte';
  let { dex, onpick }: { dex: Dex; onpick: (e: Entry) => void } = $props();
  const m = $derived(dex.model!);
  const filt = $derived(dex.anyFilter);
  const na = (e: Entry) => dex.scope === 'home' && !!dex.f.game && !dex.availIn(e, dex.f.game);
  const hitSet = $derived(new Set(dex.filtered));
  const stats = $derived(dex.boxes.map((b) => {
    let have = 0, tot = 0, hit = 0;
    for (const c of b.slots) { if (!c) continue; tot++; if (dex.statusOf(c.e).cls !== 'miss') have++; if (hitSet.has(c.e)) hit++; }
    return { b, have, tot, hit };
  }));
  const shown = $derived(stats.filter((s) => !filt || s.hit));
  const slotLabel = (e: Entry) => {
    const s = dex.statusOf(e);
    return `${e.label}${na(e) ? `, not available in ${gameLabel(dex.f.game)}` : ''}, ${s.text}`;
  };
  function click(e: Entry) { if (dex.quick && dex.statusOf(e).cls === 'miss') onpick(e); else dex.sel = e; }
  const none = $derived(dex.anyFilter ? 'Nothing matches these filters.' : 'Nothing here yet.');
</script>

{#if dex.error}
  <div class="msg">Could not load the dex data. {dex.error}</div>
{:else if !dex.model}
  <div class="boxes">{#each Array(6) as _, i (i)}<div class="box skel"><div class="bg">{#each Array(30) as _, j (j)}<i></i>{/each}</div></div>{/each}</div>
{:else if dex.mode === 'grid'}
  {#if dex.filtered.length}
    <div class="grid">
      {#each dex.filtered as e (e.i + e.key + e.master)}
        {@const s = dex.statusOf(e)}
        <button type="button" class="card" class:selc={dex.sel === e} data-st={s.cls} onclick={() => click(e)} title={slotLabel(e)}>
          {#if s.tag}<span class="tag">{s.tag}</span>{/if}
          <DexSprite e={s.show ?? e} size={72} kind={dex.spriteKind(s)} cols={m.atlas.cols} rows={m.atlas.rows} ghost={s.cls === 'miss'} />
          <span class="nm">{e.label}</span><span class="sb">#{e.dex}</span>
        </button>
      {/each}
    </div>
  {:else}<div class="none">{none}</div>{/if}
{:else}
  <div class="bmap" aria-label="Box map">
    <span class="lab">Box map</span>
    {#each stats as s (s.b.k)}
      <a href="#b-{s.b.k}" class:off={filt && !s.hit} title="Box {s.b.box}: {s.have}/{s.tot}" onclick={(ev) => { ev.preventDefault(); document.getElementById('b-' + s.b.k)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }}><i style="height:{s.tot ? (s.have / s.tot) * 100 : 0}%"></i></a>
    {/each}
  </div>
  {#if dex.f.game}<p class="gleg"><span class="gk"></span> Crossed-out slots are not in the {gameLabel(dex.f.game)} Pokédex. Silhouettes are in it but not collected yet.</p>{/if}
  {#if shown.length}
    <div class="boxes">
      {#each shown as s (s.b.k)}
        <section class="box" id="b-{s.b.k}">
          <div class="bh"><h3>Box {s.b.box}</h3><span>{s.have} / {s.tot}</span></div>
          <div class="bg">
            {#each s.b.slots as c, i (i)}
              {#if !c}<span class="slot empty"></span>
              {:else}
                {@const st = dex.statusOf(c.e)}
                <button type="button" class="slot" class:dim={filt && !hitSet.has(c.e)} class:hit={filt && hitSet.has(c.e)} class:na={na(c.e)} class:selc={dex.sel === c.e} data-st={st.cls} title="{c.e.label} #{c.e.dex}{na(c.e) ? ` · not in ${gameLabel(dex.f.game)}` : ''}" aria-label={slotLabel(c.e)} onclick={() => click(c.e)}>
                  {#if !na(c.e)}<DexSprite e={st.show ?? c.e} kind={dex.spriteKind(st)} cols={m.atlas.cols} rows={m.atlas.rows} ghost={st.cls === 'miss'} />{/if}
                  {#if st.tag && !na(c.e)}<span class="tag">{st.tag}</span>{/if}
                </button>
              {/if}
            {/each}
          </div>
        </section>
      {/each}
    </div>
  {:else}<div class="none">{none}</div>{/if}
{/if}

<style>
  .msg { padding: 14px 16px; border: 1px solid var(--bad-line); border-radius: 12px; background: var(--bad-bg); }
  .none { padding: 40px 10px; text-align: center; color: var(--mut); }
  .lab { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--mut); font-weight: 700; margin-right: 6px; }
  .bmap { display: flex; gap: 4px; flex-wrap: wrap; margin: 0 0 14px; align-items: center; }
  .bmap a { width: 18px; height: 18px; border-radius: 6px; border: 0; background: rgba(255,255,255,.08); position: relative; overflow: hidden; display: block; }
  .bmap a i { position: absolute; left: 0; right: 0; bottom: 0; background: var(--gold); }
  .bmap a.off { opacity: 0.25; }
  .gleg { display: flex; align-items: center; gap: 8px; margin: 0 0 12px; font-size: 12px; color: var(--mut); }
  .gk { display: inline-block; width: 18px; height: 18px; border-radius: 5px; flex: none; background: repeating-linear-gradient(135deg, transparent 0 4px, var(--line) 4px 5px), var(--panel2); box-shadow: inset 0 0 0 1px var(--line); }
  .boxes { --s: 60px; display: grid; grid-template-columns: repeat(auto-fill, minmax(404px, 1fr)); gap: 14px; justify-content: start; }
  .box { background: var(--panel); border: 0; border-radius: 24px; padding: 14px 16px 16px; scroll-margin-top: calc(var(--topbar-h, 52px) + 90px); }
  .bh { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; margin: 2px 2px 8px; }
  .bh h3 { margin: 0; font-size: 17px; font-weight: 800; text-transform: none; letter-spacing: 0; color: var(--txt); }
  .bh span { font-size: 12px; color: var(--mut); font-variant-numeric: tabular-nums; }
  .bg { display: grid; grid-template-columns: repeat(6, var(--s)); gap: 4px; justify-content: center; }
  .slot { position: relative; width: var(--s); height: var(--s); padding: 0; border: 0; border-radius: 14px; background: rgba(255,255,255,.05); cursor: pointer; transition: background 0.12s, opacity 0.12s; }
  .slot.empty { background: transparent; border: 1px dashed var(--line); opacity: 0.5; cursor: default; }
  .slot:hover:not(.empty) { background: var(--line); }
  .slot[data-st='have'], .card[data-st='have'] { background: radial-gradient(circle at 50% 40%, rgba(246, 196, 83, 0.2), transparent 72%), var(--panel2); box-shadow: inset 0 0 0 1px var(--gold); }
  .slot[data-st='game'], .card[data-st='game'] { background: radial-gradient(circle at 50% 40%, rgba(63, 216, 195, 0.17), transparent 72%), var(--panel2); box-shadow: inset 0 0 0 1px var(--teal); }
  .slot[data-st='evo'], .card[data-st='evo'] { background: radial-gradient(circle at 50% 40%, rgba(183, 148, 255, 0.19), transparent 72%), var(--panel2); box-shadow: inset 0 0 0 1px var(--evo); }
  .slot[data-st='game'] :global(.spr), .slot[data-st='evo'] :global(.spr) { opacity: 0.85; }
  .tag { position: absolute; right: 2px; top: 2px; font-size: 9px; font-weight: 700; line-height: 1; background: var(--teal); color: #0c0f1d; padding: 3px 4px; border-radius: 6px; pointer-events: none; }
  .slot[data-st='have'] .tag { background: var(--gold); }
  .slot[data-st='evo'] .tag { background: var(--evo); }
  .slot.dim { opacity: 0.14; }
  .slot.hit { background: radial-gradient(circle at 50% 40%, rgba(255,255,255,.16), transparent 75%), var(--panel2); box-shadow: inset 0 0 0 2px var(--acc); }
  .slot.hit[data-st='miss'] :global(.spr), .card[data-st='miss'] :global(.spr) { filter: brightness(0) invert(1) opacity(0.6); }
  .card[data-st='miss'] { box-shadow: inset 0 0 0 2px var(--acc); }
  .slot.na { background: repeating-linear-gradient(135deg, transparent 0 5px, var(--line) 5px 6px), var(--panel2); box-shadow: inset 0 0 0 1px var(--line); opacity: 0.8; }
  .slot.na::before { content: '✕'; position: absolute; inset: 0; display: grid; place-items: center; color: var(--mut); font-size: 22px; opacity: 0.55; }
  .slot.selc, .card.selc { outline: 2px solid var(--acc); outline-offset: 1px; }
  .skel .bg i { display: block; width: var(--s); height: var(--s); border-radius: 12px; background: var(--panel2); }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 10px; }
  .card { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 8px 6px 10px; border: 0; border-radius: 18px; background: var(--panel); text-align: center; position: relative; color: var(--txt); font: inherit; cursor: pointer; margin: 0; }
  .card[data-st='have'] { border-color: var(--gold); }
  .card[data-st='game'] { border-color: var(--teal); }
  .card[data-st='evo'] { border-color: var(--evo); }
  .card .tag { right: 6px; top: 6px; font-size: 10px; }
  .nm { font-weight: 600; font-size: 13px; line-height: 1.2; }
  .sb { font-size: 11px; color: var(--mut); }
  @media (max-width: 640px) { .boxes { --s: 50px; grid-template-columns: 1fr; } .bg { gap: 3px; } }
</style>
