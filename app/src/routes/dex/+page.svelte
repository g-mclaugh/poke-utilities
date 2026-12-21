<script lang="ts">
  import { onMount } from 'svelte';
  import { resolve } from '$app/paths';
  import { Dex } from '#lib/dex/dex.svelte';
  import { gameLabel, type Entry } from '#lib/dex/model';
  import DexSetBar from '#lib/dex/DexSetBar.svelte';
  import DexSummary from '#lib/dex/DexSummary.svelte';
  import DexViews from '#lib/dex/DexViews.svelte';
  import DexTools from '#lib/dex/DexTools.svelte';
  import DexStage from '#lib/dex/DexStage.svelte';
  import DexPanel from '#lib/dex/DexPanel.svelte';
  import DexRules from '#lib/dex/DexRules.svelte';
  import DexShare from '#lib/dex/DexShare.svelte';
  import DexBackup from '#lib/dex/DexBackup.svelte';
  import MonEditor from '#lib/collection/MonEditor.svelte';
  import { saveMon, newMonRemembered } from '#lib/collection/store';
  import type { Mon } from '#lib/collection/types';
  import { toast } from '#lib/toast';

  const dex = new Dex();
  onMount(() => dex.init());
  // remember the settings whenever one changes
  $effect(() => { dex.saveUi(); });
  $effect(() => { document.title = title + ' · PokéUtilities'; });

  let adding = $state<Mon | null>(null);
  let lock = $state<'M' | 'F' | undefined>(undefined);
  let rules = $state(false);
  let backup = $state(false);
  let share = $state(false);
  const title = $derived((dex.kind === 'reg' ? '' : 'Shiny ') + 'Living Dex' + (dex.scope !== 'home' ? ' · ' + gameLabel(dex.scope) : ''));
  function add(e: Entry) {
    const d = dex.addDraft(e);
    if (!d) { toast('This Pokémon is still loading. Try again in a moment.'); return; }
    adding = newMonRemembered({ ...d, game: '', method: '', ball: '' });
    // a slot of the dimorphic dex is for one gender only
    lock = d.gender === 'M' || d.gender === 'F' ? d.gender : undefined;
  }
  function save(m: Mon) { saveMon(m); adding = null; toast(`Saved ${m.nickname || m.species}`); }
</script>

<div class="page dexpage" class:open={!!dex.sel}>
  <header>
    <p class="eyebrow">My dex</p>
    <h1>{title}</h1>
    <p class="note">{dex.kind === 'reg' ? 'Track every Pokémon, box by box.' : 'Track every shiny, box by box.'} It fills itself from <a href={resolve('/collection', {})}>My collection</a>; where each Pokémon is kept decides which dex counts it.</p>
  </header>
  <DexSetBar {dex} onrules={() => (rules = true)} onbackup={() => (backup = true)} onshare={() => (share = true)} />
  <DexSummary {dex} />
  <DexViews {dex} />
  <DexTools {dex} />
  <DexStage {dex} onpick={add} />
  <p class="foot">Based on the original Shiny Living Formdex spreadsheet created by AustinJohnPlays on YouTube. Unofficial fan tool. Pokémon and its artwork belong to Nintendo, Game Freak and The Pokémon Company; sprites come from pokejungle.net.</p>
</div>

<DexPanel {dex} onadd={add} />
{#if rules}<DexRules {dex} onclose={() => (rules = false)} />{/if}
{#if share && dex.model}<DexShare {dex} onclose={() => (share = false)} />{/if}
{#if backup}<DexBackup {dex} onclose={() => (backup = false)} />{/if}
{#if adding}<MonEditor bind:mon={adding} lockGender={lock} onsave={save} onclose={() => (adding = null)} />{/if}

<style>
  .dexpage { --teal: #2dd4bf; --evo: #b794ff; max-width: 2000px; margin: 0 auto; padding: 32px clamp(14px,2.6vw,44px) 16px; }
  .eyebrow { margin: 0 0 6px; font-size: 13px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: var(--pink); }
  header h1 { font-size: clamp(30px, 5vw, 46px); margin: 0 0 6px; text-transform: none; color: var(--txt); }
  /* on a wide screen the details panel sits beside the boxes instead of covering them */
  @media (min-width: 1100px) { .dexpage.open { padding-right: 412px; } }
  .dexpage :global(a) { color: var(--acc); }
  .dexpage :global(.seg button.on) { box-shadow: none; }
  .foot { margin: 32px 0 0; color: var(--mut); font-size: 12px; max-width: 760px; }
</style>
