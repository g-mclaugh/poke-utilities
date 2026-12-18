<script lang="ts">
  import { untrack } from 'svelte';
  import Sprite from '#lib/dynamax/Sprite.svelte';
  import { monFile } from '#lib/dynamax/atlas';
  import { loadJSON } from '#lib/data';
  import { loadRoster } from '#lib/dex/roster';
  import type { RosterRow } from '#lib/dex/csv';
  import { collection, removeMon, shinyDefault, trainerName } from '#lib/collection/store';
  import Dialog from '#lib/components/Dialog.svelte';
  import { toast } from '#lib/toast';
  import { asset } from '#lib/config';
  import Combo from '#lib/collection/Combo.svelte';
  import { IV_LABELS, NATURE_LIST, natureHint, GAMES, METHODS, BALLS, HOME, LOCATION_GROUPS, OTHER_LOCATIONS, type Mon } from '#lib/collection/types';
  const NOICON = new Set(['Feather Ball', 'Wing Ball', 'Jet Ball', 'Leaden Ball', 'Gigaton Ball', 'Origin Ball']);
  const ballSrc = (b: string) => asset(`balls/${b.toLowerCase().replace(/é/g, 'e').replace(/ /g, '-')}.png`);
  import { genderRule } from '#lib/collection/io';
  import { MARK_GROUPS, RIBBON_GROUPS } from '#lib/collection/awards';
  import { norm } from '#lib/types';

  /** The one add / edit form for a collection entry, used by My collection and by My dex. */
  /** `lockGender`: opened for a slot of the dimorphic dex, whose male and female slots are separate, so the slot decides the gender. */
  let { mon = $bindable(), onsave, onsaveadd, onclose, lockGender }: { mon: Mon; onsave: (m: Mon) => void; onsaveadd?: (m: Mon) => void; onclose: () => void; lockGender?: 'M' | 'F' } = $props();
  // the lock belongs to the slot's species: picking another Pokémon with "change" lifts it
  const lockFor = untrack(() => (lockGender ? { dex: mon.dex, form: mon.form ?? '' } : null));
  const locked = $derived(lockGender && lockFor && mon.dex === lockFor.dex && (mon.form ?? '') === lockFor.form ? lockGender : null);
  $effect(() => { if (locked && mon.gender !== locked) mon.gender = locked; });
  const keep = (m: Mon): Mon => (locked ? { ...m, gender: locked } : m);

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
  const formLabel = $derived(roster.find((r) => r.d === mon.dex && r.f === (mon.form ?? ''))?.l ?? '');
  const rule = $derived(mon.dex ? genderRule(mon.dex, gtable) : 'pick');
  // entries saved before the battle details existed lack them: fill in blanks so the inputs below have something to bind to
  mon.level ??= null; mon.nature ??= ''; mon.ability ??= '';
  if (!mon.ivs || mon.ivs.length !== 6) mon.ivs = [null, null, null, null, null, null];
  mon.moves = [...(mon.moves ?? []), '', '', '', ''].slice(0, 4);
  let battle = $state<{ abilities: string[]; moves: string[] }>({ abilities: [], moves: [] });
  $effect(() => { loadJSON<typeof battle>('data/dex_battle.json').then((d) => (battle = d)).catch(() => {}); });
  const ivSet = (v: number | null) => (mon.ivs = mon.ivs!.map(() => v));
  const hasBattle = $derived(!!(mon.level || mon.nature || mon.ability || mon.ivs?.some((v) => v != null) || mon.moves?.some(Boolean)));
  const ivNum = (i: number, e: Event) => { const t = (e.currentTarget as HTMLInputElement).value; const n = t === '' ? null : Math.max(0, Math.min(31, Math.round(+t))); mon.ivs = mon.ivs!.map((x, j) => (j === i ? n : x)); };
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
        <div class="sl">{#each species as r (r.k)}<button class="sug" onclick={() => pick(r)}><Sprite file={monFile(r.d, r.f)} shiny={$shinyDefault} size={36} />{r.n}{r.l ? ` (${r.l})` : r.f && r.f !== 'f' ? ` (form ${r.f})` : ''} <small>#{r.d}</small></button>{/each}</div>
      {:else}
        <div class="who"><Sprite file={monFile(mon.dex, mon.form)} shiny={mon.shiny} size={64} /><div><b>{mon.species}</b>{#if formLabel} <small>({formLabel})</small>{/if} <small>#{mon.dex}</small>{#if already}<br /><small class="dup">You already have {already} of this one. Fine for a duplicate; check you are not adding it twice.</small>{/if}{#if !mon.id}<br /><button class="lnk" onclick={() => { mon.dex = 0; mon.species = ''; }}>change</button>{/if}</div></div>
        <label class="ck"><input type="checkbox" bind:checked={mon.shiny} /> ✨ Shiny</label>
        <label class="fld">Nickname<input type="text" bind:value={mon.nickname} placeholder="Optional" maxlength="30" /></label>
        <div class="fld">Gender
          {#if rule === 'N'}<small>Genderless, so only a name applies.</small>
          {:else if rule === 'F' || rule === 'M'}<small>{rule === 'F' ? 'Always female ♀' : 'Always male ♂'}</small>
          {:else if locked}<div class="seg" title="Set by the dex slot"><button disabled class:on={locked === 'M'}>♂ Male</button><button disabled class:on={locked === 'F'}>♀ Female</button></div>
            <small class="lockr">Set by the {locked === 'F' ? 'female' : 'male'} slot of the Dimorphic Living Form Dex: male and female look different, so each has its own slot.</small>
          {:else}<div class="seg"><button class:on={mon.gender === ''} onclick={() => (mon.gender = '')}>Not set</button><button class:on={mon.gender === 'M'} onclick={() => (mon.gender = 'M')}>♂ Male</button><button class:on={mon.gender === 'F'} onclick={() => (mon.gender = 'F')}>♀ Female</button></div>{/if}
        </div>
        <div class="two">
          <div class="fld">Game caught in<Combo bind:value={mon.game} groups={[{ items: GAMES }]} label="Game caught in" /></div>
          <label class="fld">Date caught<input type="date" bind:value={mon.date} /></label>
          <div class="fld wide">Currently stored in <small>(may differ from where it was caught)</small>
            <Combo bind:value={mon.location} empty="{HOME} (default)" label="Currently stored in" groups={[...LOCATION_GROUPS.map((g) => ({ label: g.label, items: g.versions })), { label: 'Elsewhere', items: OTHER_LOCATIONS }]} />
          </div>
          <div class="fld">How you found it<Combo bind:value={mon.method} groups={[{ items: METHODS }]} label="How you found it" /></div>
          <div class="fld">Ball<Combo bind:value={mon.ball} groups={[{ items: BALLS }]} label="Ball" >{#snippet icon(b)}{#if BALLS.includes(b) && !NOICON.has(b)}<img class="ic" src={ballSrc(b)} alt="" width="24" height="24" loading="lazy" />{:else}<svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.5" fill="#f4f6ff" stroke="#1b1f33" stroke-width="1.5" /><path d="M1.5 10a8.5 8.5 0 0 1 17 0z" fill="#8a93b8" /><path d="M1.5 10h17" stroke="#1b1f33" stroke-width="1.5" /><circle cx="10" cy="10" r="2.4" fill="#f4f6ff" stroke="#1b1f33" stroke-width="1.5" /></svg>{/if}{/snippet}</Combo></div>
        </div>
        <label class="fld">Tag <small>(optional, shown in the corner of its dex slot)</small><input type="text" bind:value={mon.tag} placeholder="e.g. SV box, trade" maxlength="12" /></label>
        <label class="ck"><input type="checkbox" bind:checked={mon.event} /> Event / Not-OT (a distribution, gift or trade, not caught by you)</label>
        <label class="fld">OT <small>(original trainer, optional)</small><input type="text" bind:value={mon.ot} maxlength="12" placeholder={$trainerName || 'Set your trainer name in Settings to fill this in automatically'} /></label>
        <div class="fld">Mark <small>(a Pokémon can carry one)</small><Combo bind:value={mon.mark} empty="None" label="Mark" groups={MARK_GROUPS.map(([label, items]) => ({ label, items }))} /></div>
        <details class="fld rbx" open={hasBattle}><summary>Battle details <small>(optional: level, nature, IVs, ability, moves)</small></summary>
          <div class="two">
            <label class="fld">Level<input type="number" inputmode="numeric" min="1" max="100" placeholder="1–100" value={mon.level ?? ''} oninput={(e) => { const t = e.currentTarget.value; mon.level = t === '' ? null : Math.max(1, Math.min(100, Math.round(+t))); }} /></label>
            <div class="fld">Nature{#if mon.nature}<small> ({natureHint(mon.nature)})</small>{/if}<Combo bind:value={mon.nature} groups={[{ items: NATURE_LIST }]} label="Nature" empty="—" /></div>
          </div>
          <div class="fld">Ability<Combo bind:value={mon.ability} groups={[{ items: battle.abilities }]} label="Ability" empty="—" /></div>
          <div class="fld">IVs <small>(0–31)</small> <button type="button" class="lnk" onclick={() => ivSet(31)}>all 31</button> <button type="button" class="lnk" onclick={() => ivSet(null)}>clear</button>
            <div class="ivs">{#each IV_LABELS as l, i (l)}<label>{l}<input type="number" inputmode="numeric" min="0" max="31" value={mon.ivs![i] ?? ''} oninput={(e) => ivNum(i, e)} /></label>{/each}</div>
          </div>
          <div class="fld">Moves
            <div class="two">{#each [0, 1, 2, 3] as i (i)}<Combo bind:value={mon.moves![i]} groups={[{ items: battle.moves }]} label="Move {i + 1}" empty="Move {i + 1}" />{/each}</div>
          </div>
        </details>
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
        {#if !mon.id && onsaveadd}<button class="chip" disabled={!mon.dex} onclick={() => mon.dex && onsaveadd(keep(mon))} title="Save this one, then start another with the same game, place and ball">Save + add another</button>{/if}
        <button class="chip prim" disabled={!mon.dex} onclick={() => mon.dex && onsave(keep(mon))}>Save</button>
      </div>
</Dialog>

<style>
  .ivs { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; margin-top: 6px; }
  .ivs label { font-size: 11px; text-align: center; color: var(--mut); }
  .ivs input { text-align: center; padding: 8px 2px; }
  .fld :global(.ic) { width: 24px; height: 24px; flex: none; }
  .rbx summary { cursor: pointer; color: var(--txt); font-size: 13px; }
  .rg { margin: 10px 0 4px; font-weight: 700; color: var(--txt); }
  .rl { display: flex; flex-wrap: wrap; gap: 4px; }
  .rbt { padding: 3px 8px; border-radius: 99px; border: 1px solid var(--line); background: var(--panel2); color: var(--txt); font-size: 11px; cursor: pointer; }
  .rbt.on { background: var(--gold); border-color: var(--gold); color: #1a1a1a; font-weight: 700; }
  .fld { display: block; margin: 10px 0; font-size: 12px; color: var(--mut); }
  .fld input { display: block; width: 100%; margin-top: 4px; padding: 8px; border-radius: 8px; border: 1px solid var(--line); background: var(--panel2); color: var(--txt); font: inherit; }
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
  .lockr { display: block; margin-top: 4px; color: var(--mut); }
  .seg button:disabled { cursor: default; }
</style>
