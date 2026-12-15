<script lang="ts">
  import Sprite from '#lib/components/Sprite.svelte';
  import { loadJSON } from '#lib/data';
  import { loadRoster } from '#lib/dex/roster';
  import type { RosterRow } from '#lib/dex/csv';
  import { collection, removeMon, shinyDefault, trainerName } from '#lib/collection/store';
  import Dialog from '#lib/components/Dialog.svelte';
  import { toast } from '#lib/toast';
  import { GAMES, METHODS, BALLS, HOME, LOCATION_GROUPS, OTHER_LOCATIONS, type Mon } from '#lib/collection/types';
  import { genderRule } from '#lib/collection/io';
  import { MARK_GROUPS, RIBBON_GROUPS } from '#lib/collection/awards';
  import { norm } from '#lib/types';

  /** The one add / edit form for a collection entry, used by My collection and by My dex. */
  let { mon = $bindable(), onsave, onsaveadd, onclose }: { mon: Mon; onsave: (m: Mon) => void; onsaveadd?: (m: Mon) => void; onclose: () => void } = $props();

  let roster = $state<RosterRow[]>([]);
  let gtable = $state<Record<string, string>>({});
  let sq = $state('');
  $effect(() => {
    loadRoster().then((r) => (roster = r));
    loadJSON<Record<string, string>>('data/dex_gender.json').then((g) => (gtable = g)).catch(() => {});
  });
  const autofocus = (n: HTMLElement) => { n.focus(); };
  /** how many of this species (and form) you already have, so adding a duplicate is a choice rather than an accident */
  const already = $derived(!mon.id && mon.dex ? $collection.filter((m) => m.dex === mon.dex && (m.form ?? '') === (mon.form ?? '')).length : 0);

  const species = $derived.by(() => {
    const v = norm(sq);
    return roster.filter((r) => r.f !== 'f' && (!v || norm(r.n).includes(v) || String(r.d) === sq.trim())).slice(0, 8);
  });
  const rule = $derived(mon.dex ? genderRule(mon.dex, gtable) : 'pick');
  function toggleRibbon(r: string) { mon.ribbons = mon.ribbons.includes(r) ? mon.ribbons.filter((x) => x !== r) : [...mon.ribbons, r]; }
  function pick(r: RosterRow) {
    mon.dex = r.d; mon.species = r.n; mon.form = /^\d+$/.test(r.f) ? r.f : '';
    const g = genderRule(r.d, gtable);
    mon.gender = g === 'pick' ? '' : g;
    sq = '';
  }
  function del() {
    if (!mon.id) return;
    const gone = $collection.find((x) => x.id === mon.id) ?? { ...mon };
    removeMon(gone.id);
    onclose();
    toast(`Removed ${gone.nickname || gone.species}`, { label: 'Undo', fn: () => collection.update((l) => [gone, ...l]) });
  }
</script>
<Dialog title={mon.id ? 'Edit Pokémon' : 'Add a Pokémon'} {onclose}>
      <h2 style="margin-top:0">{mon.id ? 'Edit Pokémon' : 'Add a Pokémon'}</h2>
      {#if !mon.dex}
        <input type="text" placeholder="Search a Pokémon by name or dex number…" bind:value={sq} use:autofocus />
        <div class="sl">{#each species as r (r.k)}<button class="sug" onclick={() => pick(r)}><Sprite file="{r.d}.png" shiny={$shinyDefault} size={36} />{r.n}{r.f && r.f !== 'f' ? ` (form ${r.f})` : ''} <small>#{r.d}</small></button>{/each}</div>
      {:else}
        <div class="who"><Sprite file="{mon.dex}.png" shiny={mon.shiny} size={64} /><div><b>{mon.species}</b> <small>#{mon.dex}</small>{#if already}<br /><small class="dup">You already have {already} of this one. Fine for a duplicate; check you are not adding it twice.</small>{/if}{#if !mon.id}<br /><button class="lnk" onclick={() => { mon.dex = 0; mon.species = ''; }}>change</button>{/if}</div></div>
        <label class="ck"><input type="checkbox" bind:checked={mon.shiny} /> ✨ Shiny</label>
        <label class="fld">Nickname<input type="text" bind:value={mon.nickname} placeholder="Optional" maxlength="30" /></label>
        <div class="fld">Gender
          {#if rule === 'N'}<small>Genderless, so only a name applies.</small>
          {:else if rule === 'F' || rule === 'M'}<small>{rule === 'F' ? 'Always female ♀' : 'Always male ♂'}</small>
          {:else}<div class="seg"><button class:on={mon.gender === ''} onclick={() => (mon.gender = '')}>Not set</button><button class:on={mon.gender === 'M'} onclick={() => (mon.gender = 'M')}>♂ Male</button><button class:on={mon.gender === 'F'} onclick={() => (mon.gender = 'F')}>♀ Female</button></div>{/if}
        </div>
        <div class="two">
          <label class="fld">Game caught in<select bind:value={mon.game}><option value="">—</option>{#each GAMES as g}<option>{g}</option>{/each}</select></label>
          <label class="fld">Date caught<input type="date" bind:value={mon.date} /></label>
          <label class="fld wide">Currently stored in <small>(may differ from where it was caught)</small>
            <select bind:value={mon.location}>
              <option value="">{HOME} (default)</option>
              {#each LOCATION_GROUPS as g (g.label)}<optgroup label={g.label}>{#each g.versions as v (v)}<option>{v}</option>{/each}</optgroup>{/each}
              <optgroup label="Elsewhere">{#each OTHER_LOCATIONS as o (o)}<option>{o}</option>{/each}</optgroup>
            </select>
          </label>
          <label class="fld">How you found it<select bind:value={mon.method}><option value="">—</option>{#each METHODS as g}<option>{g}</option>{/each}</select></label>
          <label class="fld">Ball<select bind:value={mon.ball}><option value="">—</option>{#each BALLS as b}<option>{b}</option>{/each}{#if mon.ball && !BALLS.includes(mon.ball)}<option>{mon.ball}</option>{/if}</select></label>
        </div>
        <label class="fld">Tag <small>(optional, shown in the corner of its dex slot)</small><input type="text" bind:value={mon.tag} placeholder="e.g. SV box, trade" maxlength="12" /></label>
        <label class="ck"><input type="checkbox" bind:checked={mon.event} /> Event / Not-OT (a distribution, gift or trade, not caught by you)</label>
        <label class="fld">OT <small>(original trainer, optional)</small><input type="text" bind:value={mon.ot} maxlength="12" placeholder={$trainerName || 'Set your trainer name above to fill this in automatically'} /></label>
        <label class="fld">Mark <small>(a Pokémon can carry one)</small><select bind:value={mon.mark}><option value="">None</option>{#each MARK_GROUPS as [g, list]}<optgroup label={g}>{#each list as x}<option>{x}</option>{/each}</optgroup>{/each}</select></label>
        <details class="fld rbx"><summary>Ribbons{mon.ribbons.length ? ` (${mon.ribbons.length} selected)` : ''}</summary>
          {#each RIBBON_GROUPS as [g, list]}
            <div class="rg">{g}</div>
            <div class="rl">{#each list as x}<button type="button" class="rbt" class:on={mon.ribbons.includes(x)} aria-pressed={mon.ribbons.includes(x)} onclick={() => toggleRibbon(x)}>{x}</button>{/each}</div>
          {/each}
        </details>
        <label class="fld">Notes<textarea class="notebox" rows="3" bind:value={mon.notes}></textarea></label>
        <label class="ck"><input type="checkbox" bind:checked={mon.fav} /> ★ Favorite</label>
      {/if}
      <div class="act">
        {#if mon.id}<button class="chip danger" onclick={del}>Delete</button>{/if}
        <span style="flex:1"></span>
        <button class="chip" onclick={() => onclose()}>Cancel</button>
        {#if !mon.id && onsaveadd}<button class="chip" disabled={!mon.dex} onclick={() => mon.dex && onsaveadd(mon)} title="Save this one, then start another with the same game, place and ball">Save + add another</button>{/if}
        <button class="chip prim" disabled={!mon.dex} onclick={() => mon.dex && onsave(mon)}>Save</button>
      </div>
</Dialog>

<style>
  .rbx summary { cursor: pointer; color: var(--txt); font-size: 13px; }
  .rg { margin: 10px 0 4px; font-weight: 700; color: var(--txt); }
  .rl { display: flex; flex-wrap: wrap; gap: 4px; }
  .rbt { padding: 3px 8px; border-radius: 99px; border: 1px solid var(--line); background: var(--panel2); color: var(--txt); font-size: 11px; cursor: pointer; }
  .rbt.on { background: var(--gold); border-color: var(--gold); color: #1a1a1a; font-weight: 700; }
  .fld { display: block; margin: 10px 0; font-size: 12px; color: var(--mut); }
  .fld input, .fld select { display: block; width: 100%; margin-top: 4px; padding: 8px; border-radius: 8px; border: 1px solid var(--line); background: var(--panel2); color: var(--txt); font: inherit; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 0 10px; }
  .two .wide { grid-column: 1 / -1; }
  .who { display: flex; gap: 10px; align-items: center; }
  .lnk { background: none; border: 0; color: #7dd3fc; cursor: pointer; padding: 0; font-size: 12px; }
  .sl { margin-top: 8px; }
  .sug { display: flex; align-items: center; gap: 8px; width: 100%; padding: 4px 8px; background: none; border: 0; color: var(--txt); cursor: pointer; text-align: left; font: inherit; }
  .sug:hover { background: var(--hover); }
  .act { display: flex; gap: 8px; margin-top: 14px; flex-wrap: wrap; }
  .dup { color: var(--gold); }
  .prim { background: var(--line2); border-color: var(--acc); }
  .danger { color: var(--bad); }
</style>
