<script lang="ts">
  import { GAMES, gameLabel } from './model';
  import type { Dex } from './dex.svelte';
  import { toast } from '#lib/toast';
  import SettingsDialog from '#lib/components/SettingsDialog.svelte';
  let settings = $state(false);
  let { dex, onrules, onbackup, onshare }: { dex: Dex; onrules: () => void; onbackup: () => void; onshare: () => void } = $props();
  let armed = $state(false);
  const whereText = $derived(dex.where === 'any' ? 'Anywhere' : dex.where === 'home' ? 'Only Pokémon Home' : dex.scope === 'home' ? 'Only inside a game' : `Only inside ${gameLabel(dex.scope)}`);
  const canMigrate = $derived(dex.kind === 'shiny' && dex.scope === 'home' && dex.legacyCount > 0 && dex.roster.length > 0);
  function migrate() {
    if (!armed) { armed = true; return; }
    armed = false;
    const n = dex.migrate();
    toast(n < 0 ? 'Could not save to the collection (browser storage is full or blocked)' : n ? `${n} added to your collection. A restore point was saved first.` : 'Nothing to move');
  }
</script>

<div class="bar">
  <div class="seg" role="group" aria-label="Regular or shiny">
    <button type="button" class:on={dex.kind === 'reg'} onclick={() => dex.setSet('reg', dex.scope)}>Regular</button>
    <button type="button" class:on={dex.kind === 'shiny'} onclick={() => dex.setSet('shiny', dex.scope)}>✨ Shiny</button>
  </div>
  <label class="f">Dex for
    <select value={dex.scope} onchange={(e) => dex.setSet(dex.kind, e.currentTarget.value)} aria-label="Whole collection or one game">
      <option value="home">Everything (Home)</option>
      {#each GAMES as g (g.id)}<option value={g.id}>Only {g.label}</option>{/each}
    </select>
  </label>
  {#if dex.kind === 'reg'}
    <label class="f">Shiny-only copies
      <select value={dex.regShiny} onchange={(e) => { dex.regShiny = e.currentTarget.value as 'show' | 'count' | 'off'; dex.saveUi(); }} aria-label="How shiny copies count in a regular dex">
        <option value="show">Count them, show the shiny</option>
        <option value="count">Count them, show regular</option>
        <option value="off">Do not count them</option>
      </select>
    </label>
  {/if}
  {#if dex.view === 'nat'}
    <label class="ck" title="On: a regional form (Alolan Persian) fills the slot when you have no regular one. Off: only the Pokémon's own form fills it."><input type="checkbox" checked={dex.natRegional} onchange={(e) => { dex.natRegional = e.currentTarget.checked; dex.saveUi(); }} /> Regional forms can fill a slot</label>
  {/if}
  <button type="button" class="chip" onclick={() => (settings = true)} title="Trainer name (OT tag) and defaults, shared with My collection">⚙ Settings</button>
  <button type="button" class="chip rules" onclick={onrules} title="Choose where this dex looks for your Pokémon">⚙ Counts: <b>{whereText}{dex.claim ? ' · once each' : ''}</b></button>
  <button type="button" class="chip" disabled={!dex.model} onclick={onshare} title="Make a picture of this dex to copy, save or send">📷 Share</button>
  {#if dex.legacyCount > 0 || dex.progress.snaps.length}<button type="button" class="chip" onclick={onbackup} title="Backup and restore points for dex progress saved the old way">Old progress backup</button>{/if}
</div>
{#if canMigrate}
  <div class="mig">
    <span>Your dex progress ({dex.legacyCount}) is saved the old way and is not in your collection yet. Moving it lets the game dexes and the Pokémon picker use it.</span>
    {#if armed}<button type="button" class="chip prim" onclick={migrate}>Tap again: add {dex.legacyCount} to the collection</button><button type="button" class="chip" onclick={() => (armed = false)}>Cancel</button>
    {:else}<button type="button" class="chip" onclick={migrate}>Move my dex into the collection</button>{/if}
  </div>
{/if}
{#if dex.scope !== 'home'}<p class="note">Boxes for {gameLabel(dex.scope)}, in that game's Pokédex order.</p>{/if}

{#if settings}<SettingsDialog onclose={() => (settings = false)} />{/if}

<style>
  .ck { display: flex; gap: 6px; align-items: center; font-size: 13px; padding: 9px 4px; }
  .bar { display: flex; gap: 10px; align-items: end; flex-wrap: wrap; margin: 14px 0 10px; }
  .f { display: grid; gap: 3px; font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--mut); font-weight: 700; }
  select { padding: 9px 14px; border-radius: 999px; border: 0; background: rgba(255,255,255,.08); color: var(--txt); text-transform: none; letter-spacing: 0; font-weight: 400; font-size: 14px; }
  .rules b { font-weight: 600; margin-left: 2px; }
  .mig { display: flex; gap: 8px; align-items: center; flex-wrap: wrap; border: 1px solid var(--gold); border-radius: 10px; background: var(--gold-bg); padding: 8px 12px; font-size: 13px; margin-bottom: 10px; }
  .mig span { flex: 1 1 280px; }
  .prim { background: var(--line2); border-color: var(--acc); }
</style>
