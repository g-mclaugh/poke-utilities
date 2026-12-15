<script lang="ts">
  import Sprite from '#lib/components/Sprite.svelte';
  import MonPeek from '#lib/components/MonPeek.svelte';
  import { dexMon } from '#lib/peek';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { collection, collectionMeta, markBackedUp, saveMon, toggleFav, bulkUpdate, bulkRemove, shinyDefault, trainerName, newMon, newMonRemembered } from '#lib/collection/store';
  import { GAMES, HOME, LOCATION_GROUPS, OTHER_LOCATIONS, locationGame, type Mon } from '#lib/collection/types';
  import { buildCollectionCsv, readCollectionCsv, mergeImport } from '#lib/collection/io';
  import MonEditor from '#lib/collection/MonEditor.svelte';
  import { toast } from '#lib/toast';
  import { norm } from '#lib/types';

  let q = $state('');
  let sort = $state<'recent' | 'dex' | 'name'>('dex');
  let group = $state<'' | 'species' | 'location' | 'game'>('');
  let favOnly = $state(false);
  let gameF = $state('');
  let locF = $state('');
  let kindF = $state<'' | 'shiny' | 'reg'>('');
  let editing = $state<Mon | null>(null);
  let clearing = $state(false);
  let menu = $state(false);
  let selecting = $state(false);
  let picked = $state<Set<string>>(new Set());
  let bulkLoc = $state('');
  let bulkGame = $state('');

  const SYM = { M: '♂', F: '♀', N: '' } as const;
  const where = (m: Mon) => (!m.location || m.location === HOME ? HOME : m.location);
  const filtersOn = $derived([q, gameF, locF, kindF].filter(Boolean).length + (favOnly ? 1 : 0));
  function clearFilters() { q = ''; gameF = ''; locF = ''; kindF = ''; favOnly = false; }

  const shown = $derived.by(() => {
    const v = norm(q);
    const l = $collection.filter((m) => (!favOnly || m.fav) && (!gameF || m.game === gameF) && (!locF || (locF === HOME ? locationGame(m.location ?? '') === 'home' : (m.location ?? '') === locF)) && (!kindF || (kindF === 'shiny') === (m.shiny !== false)) && (!v || norm(m.nickname + ' ' + m.species + ' ' + m.notes + ' ' + (m.tag ?? '') + ' ' + (m.mark ?? '') + ' ' + (m.ot ?? '') + ' ' + (m.ribbons ?? []).join(' ')).includes(v)));
    return [...l].sort((a, b) => (sort === 'dex' ? a.dex - b.dex || b.added - a.added : sort === 'name' ? (a.nickname || a.species).localeCompare(b.nickname || b.species) : b.added - a.added));
  });
  const groups = $derived.by(() => {
    if (!group) return [{ label: '', list: shown }];
    const by = new Map<string, Mon[]>();
    for (const m of shown) {
      const k = group === 'species' ? `${m.species}` : group === 'location' ? where(m) : m.game || 'No game set';
      (by.get(k) ?? by.set(k, []).get(k)!).push(m);
    }
    return [...by].map(([label, list]) => ({ label, list })).sort((a, b) => (group === 'species' ? (a.list[0].dex - b.list[0].dex) : b.list.length - a.list.length));
  });

  // the overview strip: totals, and how many are kept where (each place is also a quick filter)
  const stats = $derived.by(() => {
    const l = $collection, at = new Map<string, number>();
    for (const m of l) at.set(where(m), (at.get(where(m)) ?? 0) + 1);
    return { total: l.length, shiny: l.filter((m) => m.shiny !== false).length, fav: l.filter((m) => m.fav).length, species: new Set(l.map((m) => m.dex)).size, at: [...at].sort((a, b) => b[1] - a[1]) };
  });

  function edit(m: Mon) { editing = { ...m, shiny: m.shiny !== false, mark: m.mark ?? '', ribbons: [...(m.ribbons ?? [])], ot: m.ot ?? '', location: m.location ?? '' }; }
  function add() { editing = newMonRemembered(); }
  // "?add=<dex>&form=<n>&shiny=0" (used by other pages) opens the form on a chosen Pokémon
  $effect(() => {
    const u = page.url.searchParams, d = +(u.get('add') ?? 0);
    // the hunt tracker also passes game, method, date and notes for a shiny it just found
    if (!d || editing) return;
    editing = newMon({ dex: d, species: u.get('n') ?? '', form: u.get('form') ?? '', gender: (u.get('g') ?? '') as Mon['gender'], shiny: u.get('shiny') !== '0', ot: $trainerName, game: u.get('game') ?? '', location: u.get('loc') ?? '', method: u.get('method') ?? '', date: u.get('date') ?? '', notes: u.get('notes') ?? '' });
    // consume the prefill so closing or saving the form doesn't reopen it
    goto(resolve('/collection', {}), { replace: true, reset: false });
  });
  function save() { if (!editing || !editing.dex) return; const m = editing; saveMon(m); editing = null; toast(`Saved ${m.nickname || m.species}`); }
  function saveAdd() {
    if (!editing || !editing.dex) return;
    const m = editing; saveMon(m);
    toast(`Saved ${m.nickname || m.species}. Add the next one.`);
    editing = newMon({ game: m.game, location: m.location, method: m.method, ball: m.ball, date: m.date, ot: m.ot, shiny: m.shiny });
  }
  function restore(before: Mon[], msg: string) { toast(msg, { label: 'Undo', fn: () => collection.set(before) }); }
  function clearAll() { const before = $collection; collection.set([]); clearing = false; restore(before, `Deleted ${before.length} Pokémon`); }
  function download() {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([buildCollectionCsv($collection)], { type: 'text/csv;charset=utf-8' }));
    a.download = `collection-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click(); URL.revokeObjectURL(a.href);
    markBackedUp(); toast('Backup downloaded. Keep the file somewhere safe.');
  }
  async function onFile(e: Event) {
    const input = e.currentTarget as HTMLInputElement, f = input.files?.[0];
    if (!f) return;
    const r = readCollectionCsv(await f.text());
    input.value = '';
    if ('error' in r) { toast(r.error); return; }
    const before = $collection, { fresh, skipped } = mergeImport(before, r.list);
    collection.update((l) => [...fresh, ...l]);
    const msg = `Added ${fresh.length} Pokémon${skipped ? ` (${skipped} already in your collection, skipped)` : ''}`;
    if (fresh.length) restore(before, msg); else toast(msg);
  }

  // selecting several at once
  const ago = (t: number) => { const d = Math.floor((Date.now() - t) / 86400000); return d <= 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`; };
  const needBackup = $derived($collection.length > 0 && ($collectionMeta.lastBackup === 0 || $collectionMeta.changes >= 20 || ($collectionMeta.changes > 0 && Date.now() - $collectionMeta.lastBackup > 7 * 86400000)));
  function toggleSel() { selecting = !selecting; picked = new Set(); }
  function pick(id: string) { const s = new Set(picked); if (s.has(id)) s.delete(id); else s.add(id); picked = s; }
  function selectShown() { picked = new Set(shown.map((m) => m.id)); }
  function applyBulk(patch: Partial<Mon>, msg: string) {
    if (!picked.size) return;
    const n = picked.size, before = bulkUpdate(picked, patch);
    restore(before, `${msg} for ${n} Pokémon`);
  }
  function bulkDelete() {
    const n = picked.size; if (!n) return;
    const before = bulkRemove(picked); picked = new Set();
    restore(before, `Removed ${n} Pokémon`);
  }
</script>

<svelte:head><title>My collection · PokéUtilities</title></svelte:head>

<div class="page">
  <h1 style="font-size:20px">My collection</h1>
  <div class="note">Your own showcase, separate from the living dex: keep duplicates, shiny and regular Pokémon, events, nicknames, and anything outside the official dex. Stored <b>only in this browser</b>; use the backup button to keep a copy.</div>

  {#if $collection.length}
    <div class="stats" aria-label="Collection overview">
      <span><b>{stats.total}</b> Pokémon</span><span><b>{stats.shiny}</b> shiny</span><span><b>{stats.total - stats.shiny}</b> regular</span><span><b>{stats.species}</b> species</span><span><b>{stats.fav}</b> ★</span>
    </div>
    <div class="where" role="group" aria-label="Where they are kept">
      <span class="lab">Kept in</span>
      <button type="button" class="chip" class:on={!locF} onclick={() => (locF = '')}>All</button>
      {#each stats.at as [name, n] (name)}<button type="button" class="chip" class:on={locF === name} onclick={() => (locF = locF === name ? '' : name)}>{name} <b>{n}</b></button>{/each}
    </div>
  {/if}

  {#if needBackup}
    <div class="card bnr"><span>{#if !$collectionMeta.lastBackup}<b>Back up your collection.</b> It is saved only in this browser, so clearing browser data or switching device would lose it.{:else}<b>{$collectionMeta.changes} change{$collectionMeta.changes === 1 ? '' : 's'} since your last backup</b> ({ago($collectionMeta.lastBackup)}).{/if}</span><button class="chip prim" onclick={download}>⬇ Download backup</button></div>
  {/if}

  <div class="card tools">
    <div class="row">
      <button class="chip prim" onclick={add}>＋ Add a Pokémon</button>
      <input type="text" placeholder="Search nickname, species, notes…" bind:value={q} style="max-width:260px" aria-label="Search" />
      <select bind:value={sort} aria-label="Sort"><option value="recent">Newest first</option><option value="dex">Dex number</option><option value="name">Name</option></select>
      <select bind:value={group} aria-label="Group by"><option value="">No grouping</option><option value="species">Group by species</option><option value="location">Group by where kept</option><option value="game">Group by game caught in</option></select>
      <span style="flex:1"></span>
      <button class="chip" class:on={selecting} onclick={toggleSel} disabled={!$collection.length} aria-pressed={selecting}>☑ Select</button>
      <button class="chip" onclick={() => (menu = !menu)} aria-expanded={menu}>⚙ Settings &amp; backup {menu ? '▴' : '▾'}</button>
    </div>
    <div class="row">
      <span class="lab">Filter</span>
      <select bind:value={kindF} aria-label="Shiny or regular"><option value="">Shiny + regular</option><option value="shiny">✨ Shiny only</option><option value="reg">Regular only</option></select>
      <select bind:value={gameF} aria-label="Game caught in"><option value="">Caught in: any game</option>{#each GAMES as g}<option>{g}</option>{/each}</select>
      <select bind:value={locF} aria-label="Currently stored in"><option value="">Stored in: anywhere</option><option value={HOME}>{HOME}</option>{#each LOCATION_GROUPS as g (g.label)}<optgroup label={g.label}>{#each g.versions as v (v)}<option>{v}</option>{/each}</optgroup>{/each}<optgroup label="Elsewhere">{#each OTHER_LOCATIONS as o (o)}<option>{o}</option>{/each}</optgroup></select>
      <label class="ck" style="margin:0"><input type="checkbox" bind:checked={favOnly} /> ★ only</label>
      {#if filtersOn}<button class="chip" onclick={clearFilters}>Clear filters ({filtersOn})</button>{/if}
    </div>
    {#if menu}
      <div class="row menu">
        <label class="ck" style="margin:0" title="Your original-trainer name. New entries start with it as their OT."><span>Trainer name</span> <input type="text" class="tn" bind:value={$trainerName} maxlength="12" placeholder="for OT" /></label>
        <label class="ck" style="margin:0" title="New entries start marked shiny. Turn off if you are logging regular Pokémon."><input type="checkbox" bind:checked={$shinyDefault} /> New ones are shiny</label>
        <span style="flex:1"></span>
        <span class="note">{$collectionMeta.lastBackup ? `Last backup ${ago($collectionMeta.lastBackup)}` : 'Not backed up yet'}</span>
        <button class="chip" onclick={download} disabled={!$collection.length}>⬇ Backup (CSV)</button>
        <label class="chip pick">⬆ Import<input type="file" accept=".csv,text/csv" onchange={onFile} hidden /></label>
        <button class="chip bad" onclick={() => (clearing = true)} disabled={!$collection.length}>🗑 Clear collection</button>
      </div>
    {/if}
  </div>
  {#if clearing}
    <div class="card clr" role="alertdialog" aria-label="Clear your collection?">
      <b>Delete all {$collection.length} Pokémon from your collection?</b>
      <div class="note">You can undo it right after, but download a backup first if you might want them back later. Your dex and hunts are not touched.</div>
      <div class="row">
        <button class="chip" onclick={download}>⬇ Backup (CSV) first</button>
        <button class="chip bad" onclick={clearAll}>Yes, delete everything</button>
        <button class="chip" onclick={() => (clearing = false)}>Cancel</button>
      </div>
    </div>
  {/if}

  {#if selecting}
    <div class="card bulk" role="toolbar" aria-label="Edit the selected Pokémon">
      <b>{picked.size} selected</b>
      <button class="chip" onclick={selectShown}>Select all {shown.length} shown</button>
      <button class="chip" onclick={() => (picked = new Set())} disabled={!picked.size}>None</button>
      <span class="sepv"></span>
      <select bind:value={bulkLoc} aria-label="Move to"><option value="">Move to…</option><option value={HOME}>{HOME}</option>{#each LOCATION_GROUPS as g (g.label)}<optgroup label={g.label}>{#each g.versions as v (v)}<option>{v}</option>{/each}</optgroup>{/each}<optgroup label="Elsewhere">{#each OTHER_LOCATIONS as o (o)}<option>{o}</option>{/each}</optgroup></select>
      <button class="chip" disabled={!picked.size || !bulkLoc} onclick={() => { applyBulk({ location: bulkLoc === HOME ? '' : bulkLoc }, `Moved to ${bulkLoc}`); bulkLoc = ''; }}>Set stored in</button>
      <select bind:value={bulkGame} aria-label="Caught in"><option value="">Caught in…</option>{#each GAMES as g}<option>{g}</option>{/each}</select>
      <button class="chip" disabled={!picked.size || !bulkGame} onclick={() => { applyBulk({ game: bulkGame }, `Set caught in ${bulkGame}`); bulkGame = ''; }}>Set caught in</button>
      <button class="chip" disabled={!picked.size} onclick={() => applyBulk({ fav: true }, 'Starred')}>★ Star</button>
      <button class="chip" disabled={!picked.size} onclick={() => applyBulk({ fav: false }, 'Un-starred')}>☆ Unstar</button>
      <button class="chip bad" disabled={!picked.size} onclick={bulkDelete}>🗑 Delete</button>
      <span style="flex:1"></span>
      <button class="chip" onclick={toggleSel}>Done</button>
    </div>
  {/if}

  <h2>{shown.length} shown <small>of {$collection.length}</small></h2>
  {#if !$collection.length}
    <div class="empty">Nothing here yet. Press <b>＋ Add a Pokémon</b> to start your collection, or import a backup from Settings.</div>
  {:else if !shown.length}
    <div class="empty">Nothing matches these filters. <button class="chip" onclick={clearFilters}>Clear filters</button></div>
  {/if}
  {#each groups as g (g.label)}
    {#if g.label}<h3 class="gh">{g.label} <small>{g.list.length}</small></h3>{/if}
    <div class="grid">
      {#each g.list as m (m.id)}
        {@const isSel = picked.has(m.id)}
        <div class="mon" class:sel={isSel} role="button" tabindex="0" onclick={() => (selecting ? pick(m.id) : edit(m))} onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), selecting ? pick(m.id) : edit(m))}>
          {#if selecting}<span class="chk" aria-hidden="true">{isSel ? '☑' : '☐'}</span>{:else}<button class="star" class:on={m.fav} title="Favorite" aria-label="Favorite" aria-pressed={m.fav} onclick={(e) => { e.stopPropagation(); toggleFav(m.id); }}>★</button>{/if}
          <MonPeek mark={false} mon={dexMon(m.dex, m.species)}><Sprite file="{m.dex}.png" shiny={m.shiny !== false} size={96} /></MonPeek>
          {#if m.shiny !== false}<span class="sh" title="Shiny">✨</span>{/if}
          <b class="nm">{m.nickname || m.species}{#if m.gender && m.gender !== 'N'} <span class="g {m.gender}">{SYM[m.gender]}</span>{/if}</b>
          {#if m.nickname}<small>{m.species}{m.form ? ` · form ${m.form}` : ''}</small>{/if}
          <span class="badges"><span class="loc" class:home={where(m) === HOME} title="Currently stored in {where(m)}">{where(m)}</span>{#if m.tag}<span class="tg">{m.tag}</span>{/if}{#if m.event}<span class="ev">Event / Not-OT</span>{/if}{#if m.mark}<span class="mk" title="Mark">🏷 {m.mark}</span>{/if}{#if m.ribbons?.length}<span class="mk" title={m.ribbons.join(', ')}>🎀 {m.ribbons.length}</span>{/if}</span>
          {#if m.game || m.date}<small>{[m.game, m.date].filter(Boolean).join(' · ')}</small>{/if}
          {#if m.ot && m.ot !== $trainerName}<small>OT {m.ot}</small>{/if}
        </div>
      {/each}
    </div>
  {/each}
</div>

{#if editing}
  <MonEditor bind:mon={editing} onsave={save} onsaveadd={saveAdd} onclose={() => (editing = null)} />
{/if}

<style>
  .stats { display: flex; gap: 14px; flex-wrap: wrap; margin: 12px 0 6px; color: var(--mut); font-size: 13px; }
  .stats b { color: var(--txt); font-size: 16px; }
  .where { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; margin-bottom: 8px; }
  .lab { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--mut); }
  .chip.on { background: var(--acc); color: #0b1020; border-color: transparent; font-weight: 700; }
  .chip b { opacity: 0.8; margin-left: 2px; }
  .bnr { display: flex; gap: 12px; align-items: center; justify-content: space-between; flex-wrap: wrap; border-color: #6b5614; background: #2a2410; margin-bottom: 8px; }
  .tools { display: grid; gap: 8px; margin-top: 8px; }
  .row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .menu { border-top: 1px solid var(--line); padding-top: 8px; }
  .bulk { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-top: 8px; border-color: var(--acc); position: sticky; top: calc(var(--topbar-h, 52px) + 4px); z-index: 20; }
  .sepv { width: 1px; align-self: stretch; background: var(--line); }
  select { padding: 8px; border-radius: 8px; border: 1px solid var(--line); background: var(--panel2); color: var(--txt); }
  .pick { cursor: pointer; }
  .prim { background: #3b4a7a; border-color: #5b6cff; }
  .bad { color: #f87171; }
  .bad:not(:disabled):hover { border-color: #f87171; }
  .chip:disabled { opacity: 0.45; cursor: default; }
  .clr { margin-top: 10px; border-color: #7f1d1d; background: #2a1010; display: grid; gap: 8px; }
  .empty { margin: 24px 0; padding: 28px; text-align: center; border: 1px dashed var(--line); border-radius: 12px; color: var(--mut); }
  .gh { margin: 18px 0 8px; font-size: 14px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 10px; }
  .mon { position: relative; display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 10px 6px; border: 1px solid var(--line); border-radius: 12px; background: var(--panel2); cursor: pointer; text-align: center; }
  .mon:hover, .mon:focus-visible { border-color: var(--gold); outline: none; }
  .mon.sel { border-color: var(--acc); background: #243055; }
  .chk { position: absolute; top: 4px; right: 8px; font-size: 18px; color: var(--acc); }
  .badges { display: flex; flex-wrap: wrap; gap: 3px; justify-content: center; }
  .loc { font-size: 10px; font-weight: 700; padding: 1px 6px; border-radius: 6px; background: #2c3a63; color: #b9c8ff; }
  .loc.home { background: #26334f; color: var(--mut); font-weight: 600; }
  .tg { font-size: 10px; font-weight: 700; padding: 1px 6px; border-radius: 6px; background: var(--gold); color: #1a1a1a; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ev { font-size: 10px; color: var(--mut); border: 1px solid var(--line); border-radius: 6px; padding: 0 5px; }
  .tn { width: 110px; padding: 6px 8px; border-radius: 8px; border: 1px solid var(--line); background: var(--panel2); color: var(--txt); font: inherit; }
  .mk { font-size: 11px; color: var(--mut); }
  .sh { position: absolute; top: 6px; left: 8px; font-size: 13px; }
  .star { position: absolute; top: 4px; right: 6px; background: none; border: 0; color: #475569; font-size: 18px; cursor: pointer; }
  .star.on { color: var(--gold); }
  .nm { font-size: 13px; }
  .g.M { color: #60a5fa; } .g.F { color: #f472b6; }
  small { color: var(--mut); }
</style>
