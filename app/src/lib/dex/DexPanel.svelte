<script lang="ts">
  import DexSprite from './DexSprite.svelte';
  import { GAMES, TCOL, gameLabel, isNat, typeInk, type Entry } from './model';
  import { locOk, slotKeys } from './fill';
  import { asset } from '#lib/config';
  import { resolve } from '$app/paths';
  import { goto } from '$app/navigation';
  import { searchTerm } from '#lib/locator/games';
  import { loadSlugs, entryHref } from '#lib/dexSlug';
  import { onMount } from 'svelte';
  let slugs = $state<string[] | null>(null);
  onMount(() => { loadSlugs().then((x) => (slugs = x), () => {}); });
  import { HOME, type Mon } from '#lib/collection/types';
  import type { Dex } from './dex.svelte';
  let { dex, onadd }: { dex: Dex; onadd: (e: Entry) => void } = $props();
  const e = $derived(dex.sel);
  const st = $derived(e ? dex.statusOf(e) : null);
  const nav = $derived(dex.filtered);
  const ix = $derived(e ? nav.indexOf(e) : -1);
  const m = $derived(dex.model);
  const keys = $derived(e ? (isNat(e) ? [e.key] : slotKeys(e.key, e.master)) : []);
  const A = $derived(dex.assignment.by[dex.scope] ?? {});
  const pins = $derived(dex.pins[dex.scope] ?? {});
  const split = $derived.by(() => {
    const cands: { m: Mon; k: string }[] = [];
    let skipped = 0;
    for (const k of keys) for (const x of dex.logByKey[k] ?? []) if (dex.kindOk(x) && (dex.evtOn(dex.scope) || !x.event)) { if (locOk(x, dex.scope, dex.where)) cands.push({ m: x, k }); else skipped++; }
    return { cands, skipped };
  });
  function locate(x: Entry) { goto(`${resolve('/locator', {})}?game=all&mode=search&q=${encodeURIComponent(searchTerm(x.name, x.dexN))}`); }
  const where = (x: Mon) => (x.location && x.location !== HOME ? `kept in ${x.location}` : '');
  function go(d: number) { const n = nav[ix + d]; if (n) { dex.sel = n; document.querySelector(`[data-sel-target]`)?.scrollIntoView?.({ block: 'nearest' }); } }
  function key(ev: KeyboardEvent) {
    if (!e || document.querySelector('[role=dialog][aria-modal=true]') || /INPUT|SELECT|TEXTAREA/.test((ev.target as HTMLElement)?.tagName ?? '')) return;
    if (ev.key === 'Escape') dex.sel = null;
    else if (ev.key === 'ArrowRight') go(1);
    else if (ev.key === 'ArrowLeft') go(-1);
  }
</script>

<svelte:window onkeydown={key} />
{#if e && st && m}
  <div class="panel" role="complementary" aria-label="Pokémon details">
    <div class="ph">
      <div><button class="ib" type="button" aria-label="Previous" disabled={ix <= 0} onclick={() => go(-1)}>‹</button> <button class="ib" type="button" aria-label="Next" disabled={ix < 0 || ix >= nav.length - 1} onclick={() => go(1)}>›</button></div>
      <button class="ib" type="button" aria-label="Close" onclick={() => (dex.sel = null)}>✕</button>
    </div>
    <div class="pb">
      <div class="hero" data-st={st.cls}><DexSprite e={st.show ?? e} size={132} kind={dex.spriteKind(st)} cols={m.atlas.cols} rows={m.atlas.rows} ghost={st.cls === 'miss'} /></div>
      <h3>{(st.show ?? e).label}</h3>
      <div class="pm">#{e.dex} · Box {e.box} · Row {e.row} · Slot {e.slot}</div>
      <div class="pm"><b>{st.text}</b></div>
      <div class="ptypes">{#each e.types as t (t)}<span class="tp" style="--tcol:{TCOL[t] ?? '#888'};--tink:{typeInk(t)}"><img src={asset(`types/${t.toLowerCase()}.png`)} alt="" width="16" height="16" />{t}</span>{/each}</div>
      <div class="add"><button type="button" class="chip" onclick={() => locate(e)}>📍 Locator: where to find {e.name}</button>{#if entryHref(slugs, e.dexN)} <a class="chip" href={entryHref(slugs, e.dexN)}>📖 Dex entry</a>{/if}</div>
      <div class="lab">Pokédex entry in each game</div>
      <div class="pg">{#each GAMES as g (g.id)}{@const v = dex.availIn(e, g.id)}<div class:na={!v} title={g.label}>{g.short}<b>{v || 'none'}</b></div>{/each}</div>

      <div class="lab">In your collection</div>
      {#if !isNat(e) && split.cands.length && dex.fill === 'manual' && !split.cands.some((c) => A[c.k])}<p class="note">Fill is set to "Only the ones I choose", so pick one with "Use this".</p>{/if}
      {#if !split.cands.length}
        <p class="note">Nothing in your collection fills this slot{dex.scope === 'home' ? '' : ' yet'}.{split.skipped ? ` ${split.skipped} ${split.skipped === 1 ? 'copy is' : 'copies are'} kept somewhere this dex does not look (see "Counts" at the top).` : ''}{dex.anyClaim && dex.scope !== 'home' ? ' Where "Each copy counts once" is on, a dex only gets copies the dexes above it did not use.' : ''}</p>
      {/if}
      {#each split.cands as c (c.m.id)}
        {@const using = isNat(e) ? split.cands[0]?.m === c.m : A[c.k] === c.m}
        {@const pinned = pins[c.k] === c.m.id}
        {@const elsewhere = dex.assignment.used[c.m.id] && dex.assignment.used[c.m.id] !== dex.scope ? dex.assignment.used[c.m.id] : ''}
        <div class="lgrow">
          <div>
            <b>{c.m.nickname || c.m.species}</b>{c.m.gender === 'F' ? ' ♀' : c.m.gender === 'M' ? ' ♂' : ''}{c.m.fav ? ' ★' : ''}{#if c.m.event} <span class="evb">Event / Not-OT</span>{/if}{#if pinned} <span class="evb">Pinned</span>{/if}
            <small>{[c.m.ball, c.m.game, where(c.m), c.m.date, c.m.tag].filter(Boolean).join(' · ')}{elsewhere ? ` · in ${elsewhere === 'home' ? 'Home dex' : gameLabel(elsewhere)}` : ''}</small>
          </div>
          <div class="lgb">
            {#if isNat(e)}{#if using}<span class="evb">Using</span>{/if}
            {:else if using}{#if pinned}<button type="button" class="chip" onclick={() => dex.unpin(c.k)}>Unpin</button>{:else}<span class="evb">Using</span>{/if}
            {:else}<button type="button" class="chip" title={elsewhere ? `Moves it here from ${elsewhere === 'home' ? 'the Home dex' : gameLabel(elsewhere)}` : 'Use this one for this slot'} onclick={() => dex.pin(c.m)}>{elsewhere ? 'Use here' : 'Use this'}</button>{/if}
            <button type="button" class="chip" title="Remove from your collection" aria-label="Remove from your collection" onclick={() => dex.removeFromCollection(c.m.id)}>✕</button>
          </div>
        </div>
      {/each}
      <div class="add"><button type="button" class="chip addb" onclick={() => onadd(e)}>＋ Add to your collection…</button></div>
      {#if dex.progress.codes[e.key]}<div class="add"><button type="button" class="chip" onclick={() => dex.clearMark(e.key)} title="Removes the old progress mark for this slot (a restore point is saved first)">Clear the old progress mark ({dex.progress.codes[e.key]})</button></div>{/if}
    </div>
  </div>
{/if}

<style>
  .panel { position: fixed; z-index: 40; right: 16px; top: calc(var(--topbar-h, 52px) + 12px); bottom: 16px; width: min(380px, calc(100vw - 32px)); background: var(--panel); border: 1px solid var(--line); border-radius: 18px; box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5); display: flex; flex-direction: column; overflow: hidden; }
  .ph { display: flex; justify-content: space-between; align-items: center; padding: 12px 14px 0; gap: 8px; }
  .ph > div { display: flex; gap: 6px; }
  .pb { padding: 6px 18px 18px; overflow: auto; flex: 1; overscroll-behavior: contain; -webkit-overflow-scrolling: touch; }
  .ib { border: 1px solid var(--line); background: var(--panel2); color: var(--txt); border-radius: 10px; width: 36px; height: 36px; display: grid; place-items: center; font-size: 16px; cursor: pointer; }
  .ib:disabled { opacity: 0.35; cursor: default; }
  .hero { display: grid; place-items: center; margin: 2px 0 6px; border-radius: 16px; padding: 8px; background: var(--panel2); }
  .hero[data-st='have'] { background: radial-gradient(circle at 50% 45%, rgba(246, 196, 83, 0.2), transparent 70%), var(--panel2); }
  .hero[data-st='game'] { background: radial-gradient(circle at 50% 45%, rgba(63, 216, 195, 0.17), transparent 70%), var(--panel2); }
  h3 { font-size: 22px; line-height: 1.1; margin: 6px 0 2px; text-transform: none; letter-spacing: 0; color: var(--txt); }
  .pm { color: var(--mut); font-size: 13px; }
  .pm b { color: var(--txt); }
  .ptypes { display: flex; gap: 6px; margin: 10px 0; flex-wrap: wrap; }
  .tp { display: inline-flex; align-items: center; gap: 5px; padding: 3px 10px 3px 4px; border-radius: 99px; font-size: 12px; font-weight: 600; background: var(--tcol); color: var(--tink); }
  .tp img { border-radius: 50%; display: block; }
  .lab { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--mut); font-weight: 700; margin: 12px 0 6px; }
  .pg { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; margin: 6px 0 4px; }
  .pg div { background: var(--panel2); border-radius: 10px; padding: 6px 4px; text-align: center; font-size: 12px; color: var(--mut); }
  .pg b { display: block; color: var(--txt); font-size: 13px; font-variant-numeric: tabular-nums; }
  .pg div.na b { color: var(--mut); font-weight: 400; }
  .lgrow { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px solid var(--line); }
  .lgrow small { display: block; color: var(--mut); }
  .lgb { display: flex; gap: 6px; align-items: center; }
  .evb { font-size: 11px; border: 1px solid var(--line); border-radius: 6px; padding: 0 5px; color: var(--mut); }
  .add { margin: 8px 0; }
  a.chip { text-decoration: none; display: inline-block; }
  .addb { background: var(--line2); border-color: var(--acc); }
  .note { font-size: 12px; color: var(--mut); margin: 6px 0; }
  @media (max-width: 640px) { .panel { left: 8px; right: 8px; top: auto; bottom: 8px; width: auto; max-height: 78vh; max-height: 78dvh; padding-bottom: env(safe-area-inset-bottom); } .hero :global(.spr) { --s: 104px !important; } }
</style>
