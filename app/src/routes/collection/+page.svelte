<script lang="ts">
  import Sprite from '#lib/dynamax/Sprite.svelte';
  import { monFile } from '#lib/dynamax/atlas';
  import MonPeek from '#lib/components/MonPeek.svelte';
  import { dexMon } from '#lib/peek';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { collection, collectionMeta, markBackedUp, saveMon, toggleFav, bulkUpdate, bulkRemove, trainerName, newMon, newMonRemembered } from '#lib/collection/store';
  import { GAMES, HOME, LOCATION_GROUPS, OTHER_LOCATIONS, locationGame, normalizeGame, type Mon } from '#lib/collection/types';
  import { buildCollectionCsv, readCollectionCsv, mergeImport } from '#lib/collection/io';
  import MonEditor from '#lib/collection/MonEditor.svelte';
  import { toast } from '#lib/toast';
  import { norm } from '#lib/types';
  import { loadRoster } from '#lib/dex/roster';
  import { needsGender, rosterSlots } from '#lib/dex/fill';
  import { onMount } from 'svelte';
  import SettingsDialog from '#lib/components/SettingsDialog.svelte';

  let q = $state('');
  let sort = $state<'recent' | 'dex' | 'name'>('dex');
  let group = $state<'' | 'species' | 'location' | 'game'>('');
  let favOnly = $state(false);
  // "/collection?game=Sword/Shield" (from a Game page) opens the list filtered to what was caught in that game
  const linkGame = normalizeGame(page.url.searchParams.get('game'));
  let gameF = $state(GAMES.includes(linkGame) ? linkGame : '');
  let locF = $state('');
  // "/collection?gender=missing" (from the dimorphic dex): Pokémon whose male and female have separate dex slots, saved without a gender
  let noGenF = $state(page.url.searchParams.get('gender') === 'missing');
  let dimo = $state<{ idx: Map<string, string>; keys: Set<string> } | null>(null);
  onMount(() => { loadRoster().then((r) => (dimo = { idx: rosterSlots(r).idx, keys: new Set(r.map((x) => x.k)) })).catch(() => {}); });
  const lacksGender = (m: Mon) => !!dimo && needsGender(dimo.idx, dimo.keys, m);
  let kindF = $state<'' | 'shiny' | 'reg'>('');
  let editing = $state<Mon | null>(null);
  let clearing = $state(false);
  let more = $state(false);
  let selecting = $state(false);
  let picked = $state<Set<string>>(new Set());
  let bulkLoc = $state('');
  let bulkGame = $state('');

  const SYM = { M: '♂', F: '♀', N: '' } as const;
  const where = (m: Mon) => (!m.location || m.location === HOME ? HOME : m.location);
  const filtersOn = $derived([q, gameF, locF, kindF].filter(Boolean).length + (favOnly ? 1 : 0) + (noGenF ? 1 : 0));
  function clearFilters() { q = ''; gameF = ''; locF = ''; kindF = ''; favOnly = false; noGenF = false; }

  const shown = $derived.by(() => {
    const v = norm(q);
    const l = $collection.filter((m) => (!favOnly || m.fav) && (!noGenF || lacksGender(m)) && (!gameF || normalizeGame(m.game) === gameF) && (!locF || (locF === HOME ? locationGame(m.location ?? '') === 'home' : (m.location ?? '') === locF)) && (!kindF || (kindF === 'shiny') === (m.shiny !== false)) && (!v || norm(m.nickname + ' ' + m.species + ' ' + m.notes + ' ' + (m.tag ?? '') + ' ' + (m.mark ?? '') + ' ' + (m.ot ?? '') + ' ' + (m.ribbons ?? []).join(' ') + ' ' + (m.nature ?? '') + ' ' + (m.ability ?? '') + ' ' + (m.moves ?? []).join(' ')).includes(v)));
    return [...l].sort((a, b) => (sort === 'dex' ? a.dex - b.dex || b.added - a.added : sort === 'name' ? (a.nickname || a.species).localeCompare(b.nickname || b.species) : b.added - a.added));
  });
  const groups = $derived.by(() => {
    if (!group) return [{ label: '', list: shown }];
    const by = new Map<string, Mon[]>();
    for (const m of shown) {
      const k = group === 'species' ? `${m.species}` : group === 'location' ? where(m) : normalizeGame(m.game) || 'No game set';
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

  let settings = $state(false);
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
  <header class="hero">
    <div>
      <p class="eyebrow">My collection</p>
      <h1>{#if $collection.length}<span class="big">{stats.total}</span> Pokémon{:else}Your Pokémon, all in one place{/if}</h1>
      {#if $collection.length}
        <p class="sub2">{stats.species} species{stats.shiny ? ` · ✨ ${stats.shiny} shiny` : ''}{stats.fav ? ` · ${stats.fav} favorite${stats.fav === 1 ? '' : 's'}` : ''}</p>
      {:else}
        <p class="sub2">Keep duplicates, events, nicknames and anything outside the official dex. Stored only in this browser, so back it up now and then.</p>
      {/if}
    </div>
    <button class="addbtn" onclick={add}>＋ Add a Pokémon</button>
  </header>

  {#if $collection.length > 1 && stats.at.length > 1}
    <div class="where" role="group" aria-label="Where they are kept">
      <button type="button" class="pill" class:on={!locF} onclick={() => (locF = '')}>Everywhere</button>
      {#each stats.at as [name, n] (name)}<button type="button" class="pill" class:on={locF === name} onclick={() => (locF = locF === name ? '' : name)}>{name} <b>{n}</b></button>{/each}
    </div>
  {/if}

  {#if needBackup}
    <div class="card bnr"><span>{#if !$collectionMeta.lastBackup}<b>Back up your collection.</b> It is saved only in this browser, so clearing browser data or switching device would lose it.{:else}<b>{$collectionMeta.changes} change{$collectionMeta.changes === 1 ? '' : 's'} since your last backup</b> ({ago($collectionMeta.lastBackup)}).{/if}</span><button class="chip prim" onclick={download}>⬇ Download backup</button></div>
  {/if}

  <div class="tools">
    <input type="search" class="find" placeholder="Search by name, nickname or note" bind:value={q} aria-label="Search" />
    <div class="kinds" role="group" aria-label="Show">
      <button type="button" class="pill" class:on={!kindF && !favOnly} onclick={() => { kindF = ''; favOnly = false; }}>All</button>
      <button type="button" class="pill" class:on={kindF === 'reg'} onclick={() => { kindF = kindF === 'reg' ? '' : 'reg'; }}>Regular</button>
      <button type="button" class="pill" class:on={kindF === 'shiny'} onclick={() => { kindF = kindF === 'shiny' ? '' : 'shiny'; }}>✨ Shiny</button>
      <button type="button" class="pill" class:on={favOnly} onclick={() => (favOnly = !favOnly)}>★ Favorites</button>
    </div>
    <span class="grow"></span>
    <button class="pill" class:on={more || !!(gameF || locF || group || sort !== 'dex')} onclick={() => (more = !more)} aria-expanded={more}>Sort &amp; filter</button>
    <button class="pill" class:on={selecting} onclick={toggleSel} disabled={!$collection.length} aria-pressed={selecting}>Select</button>
    <button class="pill" onclick={() => (settings = true)} aria-label="Settings and backup" title="Settings, backup and import">⚙</button>
  </div>
  {#if noGenF}
    <p class="nogen" role="status">Showing Pokémon whose male and female have separate slots in the Dimorphic Living Form Dex but have no gender set, so that dex cannot place them. Open one and pick ♂ or ♀. <button class="pill" onclick={() => (noGenF = false)}>Show all</button></p>
  {/if}
  {#if more}
    <div class="panel">
      <label>Sort<select bind:value={sort}><option value="dex">Dex number</option><option value="recent">Newest first</option><option value="name">Name</option></select></label>
      <label>Group by<select bind:value={group}><option value="">Nothing</option><option value="species">Species</option><option value="location">Where kept</option><option value="game">Game caught in</option></select></label>
      <label>Caught in<select bind:value={gameF}><option value="">Any game</option>{#each GAMES as g}<option>{g}</option>{/each}</select></label>
      <label>Stored in<select bind:value={locF}><option value="">Anywhere</option><option value={HOME}>{HOME}</option>{#each LOCATION_GROUPS as g (g.label)}<optgroup label={g.label}>{#each g.versions as v (v)}<option>{v}</option>{/each}</optgroup>{/each}<optgroup label="Elsewhere">{#each OTHER_LOCATIONS as o (o)}<option>{o}</option>{/each}</optgroup></select></label>
      {#if filtersOn}<button class="pill" onclick={clearFilters}>Clear filters ({filtersOn})</button>{/if}
    </div>
  {/if}
  {#if settings}
    <SettingsDialog onclose={() => (settings = false)}>
      <h3 class="dsec">Your collection</h3>
      <div class="dd">
        <span class="note">{$collectionMeta.lastBackup ? `Last backup ${ago($collectionMeta.lastBackup)}` : 'Not backed up yet'}</span>
        <button class="pill" onclick={download} disabled={!$collection.length}>⬇ Backup (CSV)</button>
        <label class="pill pick">⬆ Import<input type="file" accept=".csv,text/csv" onchange={(e) => { settings = false; onFile(e); }} hidden /></label>
        <button class="pill bad" onclick={() => { settings = false; clearing = true; }} disabled={!$collection.length}>🗑 Clear collection</button>
      </div>
    </SettingsDialog>
  {/if}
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

  {#if $collection.length && shown.length !== $collection.length}<p class="count">Showing {shown.length} of {$collection.length}</p>{/if}
  {#if !$collection.length}
    <div class="empty"><div class="em">✨</div><b>Nothing here yet</b><p>Add your first Pokémon, or import a backup from the ⚙ menu.</p><button class="addbtn" onclick={add}>＋ Add a Pokémon</button></div>
  {:else if !shown.length}
    <div class="empty">Nothing matches these filters. <button class="pill" onclick={clearFilters}>Clear filters</button></div>
  {/if}
  {#each groups as g (g.label)}
    {#if g.label}<h3 class="gh">{g.label} <small>{g.list.length}</small></h3>{/if}
    <div class="grid">
      {#each g.list as m (m.id)}
        {@const isSel = picked.has(m.id)}
        <div class="mon" class:sel={isSel} role="button" tabindex="0" onclick={() => (selecting ? pick(m.id) : edit(m))} onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), selecting ? pick(m.id) : edit(m))}>
          {#if selecting}<span class="chk" aria-hidden="true">{isSel ? '☑' : '☐'}</span>{:else}<button class="star" class:on={m.fav} title="Favorite" aria-label="Favorite" aria-pressed={m.fav} onclick={(e) => { e.stopPropagation(); toggleFav(m.id); }}>★</button>{/if}
          <MonPeek mark={false} mon={{ ...dexMon(m.dex, m.species), file: monFile(m.dex, m.form) }}><Sprite file={monFile(m.dex, m.form)} shiny={m.shiny !== false} size={120} /></MonPeek>
          {#if m.shiny !== false}<span class="sh" title="Shiny">✨</span>{/if}
          <b class="nm">{m.nickname || m.species}{#if m.gender && m.gender !== 'N'} <span class="g {m.gender}">{SYM[m.gender]}</span>{/if}</b>
          {#if m.nickname}<small>{m.species}{m.form ? ` · form ${m.form}` : ''}</small>{/if}
          <span class="meta">{where(m) === HOME ? '' : where(m)}{#if m.game}{where(m) === HOME ? '' : ' · '}{m.game}{/if}</span>
          {#if m.nature || m.ability}<span class="meta">{[m.nature, m.ability].filter(Boolean).join(' · ')}</span>{/if}
          {#if m.tag || m.event}<span class="badges">{#if m.tag}<span class="tg">{m.tag}</span>{/if}{#if m.event}<span class="ev">Event</span>{/if}</span>{/if}
        </div>
      {/each}
    </div>
  {/each}
</div>

{#if editing}
  <MonEditor bind:mon={editing} onsave={save} onsaveadd={saveAdd} onclose={() => (editing = null)} />
{/if}

<style>
  .hero { display: flex; gap: 16px; align-items: flex-end; justify-content: space-between; flex-wrap: wrap; padding: 28px 0 8px; }
  .eyebrow { margin: 0 0 6px; font-size: 13px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: var(--pink); }
  .hero h1 { margin: 0; font-size: clamp(28px, 5vw, 44px); letter-spacing: -.03em; line-height: 1.05; }
  .big { color: var(--pink); }
  .sub2 { margin: 8px 0 0; color: var(--mut); max-width: 520px; }
  .addbtn { background: var(--pink); color: #fff; border: 0; border-radius: 12px; padding: 12px 20px; font: inherit; font-weight: 800; font-size: 15px; cursor: pointer; }
  .addbtn:hover { filter: brightness(1.1); }
  .where { display: flex; gap: 6px; flex-wrap: wrap; margin: 14px 0 4px; }
  .pill { border: 0; background: rgba(255,255,255,.07); color: var(--mut); border-radius: 999px; padding: 8px 14px; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; }
  .pill:hover:not(:disabled) { background: rgba(255,255,255,.12); color: var(--txt); }
  .pill.on { background: var(--acc); color: #fff; }
  .pill b { opacity: .8; margin-left: 2px; }
  .pill:disabled { opacity: .4; cursor: default; }
  .bad { color: var(--bad); }
  .pick { cursor: pointer; display: inline-block; }
  .bnr { display: flex; gap: 12px; align-items: center; justify-content: space-between; flex-wrap: wrap; border: 0; border-radius: 16px; background: rgba(255,200,61,.12); margin: 12px 0; }
  .prim { background: var(--acc); border-color: transparent; color: #fff; }
  .tools { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin: 16px 0 6px; }
  .grow { flex: 1; }
  .kinds { display: flex; gap: 6px; flex-wrap: wrap; }
  .find { flex: 0 1 280px; min-width: 180px; padding: 10px 16px; border-radius: 999px; border: 0; background: rgba(255,255,255,.07); color: var(--txt); font: inherit; }
  .panel { display: flex; gap: 12px 16px; align-items: flex-end; flex-wrap: wrap; padding: 14px 16px; margin: 6px 0; border-radius: 16px; background: rgba(255,255,255,.045); }
  .panel label { display: grid; gap: 4px; font-size: 11px; text-transform: uppercase; letter-spacing: .08em; color: var(--mut); font-weight: 700; }
  .panel select { padding: 8px 10px; border-radius: 10px; border: 0; background: rgba(255,255,255,.09); color: var(--txt); font: inherit; font-size: 14px; text-transform: none; letter-spacing: 0; }
  .bulk { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; margin-top: 8px; border-color: var(--acc); position: sticky; top: calc(var(--topbar-h, 52px) + 4px); z-index: 20; }
  .sepv { width: 1px; align-self: stretch; background: var(--line); }
  .bulk select { padding: 8px; border-radius: 8px; border: 1px solid var(--line); background: var(--panel2); color: var(--txt); }
  .chip.on { background: var(--acc); color: #fff; border-color: transparent; font-weight: 700; }
  .chip:disabled { opacity: .45; cursor: default; }
  .clr { margin-top: 10px; border-color: var(--bad-line); background: var(--bad-bg); display: grid; gap: 8px; }
  .row { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; }
  .count { margin: 14px 0 0; color: var(--mut); font-size: 13px; }
  .empty { margin: 32px 0; padding: 48px 20px; text-align: center; border-radius: 24px; background: rgba(255,255,255,.04); color: var(--mut); display: grid; gap: 8px; justify-items: center; }
  .empty b { color: var(--txt); font-size: 20px; } .empty p { margin: 0 0 8px; } .em { font-size: 44px; }
  .gh { margin: 28px 0 12px; font-size: 18px; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 14px; margin-top: 16px; }
  .mon { position: relative; display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 18px 8px 14px; border: 0; border-radius: 24px; background: var(--panel); cursor: pointer; text-align: center; transition: transform .15s, background .15s; }
  .mon:hover, .mon:focus-visible { background: var(--panel2); transform: translateY(-3px); outline: none; }
  .mon.sel { background: rgba(139,123,255,.3); box-shadow: 0 0 0 2px var(--acc); }
  .chk { position: absolute; top: 8px; right: 12px; font-size: 18px; color: var(--acc); }
  .mon :global(img) { width: 112px; height: 112px; }
  .nm { font-size: 15px; margin-top: 4px; }
  .meta { font-size: 12px; color: var(--mut); min-height: 0; }
  .badges { display: flex; flex-wrap: wrap; gap: 4px; justify-content: center; margin-top: 2px; }
  .tg { font-size: 10px; font-weight: 700; padding: 2px 8px; border-radius: 999px; background: var(--gold); color: #1a1a1a; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ev { font-size: 10px; color: var(--mut); background: rgba(255,255,255,.08); border-radius: 999px; padding: 2px 8px; }
  .sh { position: absolute; top: 10px; left: 12px; font-size: 14px; }
  .star { position: absolute; top: 6px; right: 8px; background: none; border: 0; color: rgba(255,255,255,.18); font-size: 20px; cursor: pointer; }
  .star.on { color: var(--gold); }
  .g.M { color: #60a5fa; } .g.F { color: #f472b6; }
  small { color: var(--mut); }
  @media (max-width: 760px) { .grid { grid-template-columns: repeat(2, 1fr); gap: 10px; } .find { flex: 1 1 100%; } .addbtn { width: 100%; } }
  @media (prefers-reduced-motion: reduce) { .mon { transition: none; } .mon:hover { transform: none; } }
  .nogen { font-size: 13px; margin: 8px 0; padding: 8px 12px; border-radius: 12px; background: color-mix(in srgb, #ffc83d 14%, var(--panel)); }
  .dsec { margin: 18px 0 8px; font-size: 12px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--mut); }
  .dd { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
</style>
