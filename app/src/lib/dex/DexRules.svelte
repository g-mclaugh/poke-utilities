<script lang="ts">
  import Dialog from '#lib/components/Dialog.svelte';
  import { GAMES, gameLabel } from './model';
  import type { Dex } from './dex.svelte';
  import type { Where } from './fill';
  let { dex, onclose }: { dex: Dex; onclose: () => void } = $props();
  const home = $derived(dex.scope === 'home');
  const opts = $derived<[Where, string][]>([['any', 'Anywhere (Home or a game)'], ['home', 'Only in Pokémon Home'], ['game', home ? 'Only inside a game' : `Only inside ${gameLabel(dex.scope)}`]]);
  const presets = [
    { id: 'home' as const, name: 'Everything in Home', text: 'Every dex reads Pokémon Home. One copy can count in the national dex and in each game dex at once.' },
    { id: 'homegames' as const, name: 'Game dexes in Home, separate from the national dex', text: 'Every dex reads Home, but each copy counts only once. The national dex comes first; spare copies fill the game dexes.' },
    { id: 'games' as const, name: 'Game dexes inside the games', text: 'The national dex reads Home. Each game dex reads only Pokémon kept inside that game.' }
  ];
</script>

<Dialog title="Where do you keep your dex?" {onclose} width={620}>
  <h2 class="t">Where do you keep your dex?</h2>
  <p class="note">Your collection says where each Pokémon is kept (the <b>Currently stored in</b> field). These settings decide which of them each dex counts.</p>

  <div class="lab">Quick setup (all dexes)</div>
  <div class="pre">
    {#each presets as p (p.id)}
      <button type="button" class="pcard" onclick={() => dex.preset(p.id)}><b>{p.name}</b><small>{p.text}</small></button>
    {/each}
  </div>

  <div class="lab">Just this dex: {dex.kind === 'shiny' ? 'Shiny' : ''} {home ? 'Living Dex (Home)' : gameLabel(dex.scope)}</div>
  <div class="row">
    <label>Fill from
      <select value={dex.where} onchange={(e) => dex.setWhere(e.currentTarget.value as Where)}>{#each opts as [v, l] (v)}<option value={v}>{l}</option>{/each}</select>
    </label>
    <button type="button" class="chip tgl" role="switch" aria-checked={dex.claim} onclick={() => dex.toggleClaim()} title="When on, a copy this dex uses is not available to the dexes below it in the priority order">Each copy counts once: <b>{dex.claim ? 'On' : 'Off'}</b></button>
    <button type="button" class="chip tgl" role="switch" aria-checked={dex.evtOn(dex.scope)} onclick={() => dex.toggleEvt()} title="Turn off to leave event and traded Pokémon out of this dex">Count event / Not-OT: <b>{dex.evtOn(dex.scope) ? 'On' : 'Off'}</b></button>
  </div>

  <div class="lab">How slots are filled</div>
  <div class="seg" role="group" aria-label="How slots are filled">
    <button type="button" class:on={dex.fill !== 'manual'} onclick={() => (dex.fill = 'auto')}>Automatically</button>
    <button type="button" class:on={dex.fill === 'manual'} onclick={() => (dex.fill = 'manual')}>Only the ones I choose</button>
  </div>
  <small>{dex.fill === 'manual' ? 'A slot stays empty until you pick a Pokémon for it with "Use this".' : 'A slot uses your favorite, otherwise your oldest, and you can still pick a different one.'}</small>

  <div class="lab">Priority when dexes share copies {#if !dex.anyClaim}<small>(used once a dex has "Each copy counts once" on)</small>{/if}</div>
  <ol class="ord">
    {#each dex.ids as id, i (id)}
      <li><span>{id === 'home' ? 'Home (all Pokémon)' : gameLabel(id)}</span><button type="button" class="chip" disabled={i === 0} aria-label="Move up" onclick={() => dex.moveOrder(id, -1)}>↑</button><button type="button" class="chip" disabled={i === dex.ids.length - 1} aria-label="Move down" onclick={() => dex.moveOrder(id, 1)}>↓</button></li>
    {/each}
  </ol>
  <div class="act"><button type="button" class="chip prim" onclick={onclose}>Done</button></div>
</Dialog>

<style>
  .t { margin: 0 0 4px; font-size: 18px; text-transform: none; letter-spacing: 0; color: var(--txt); }
  .lab { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--mut); margin: 16px 0 6px; font-weight: 700; }
  .pre { display: grid; gap: 8px; }
  .pcard { text-align: left; padding: 10px 12px; border-radius: 10px; border: 1px solid var(--line); background: var(--panel2); color: var(--txt); cursor: pointer; display: grid; gap: 2px; font: inherit; }
  .pcard:hover { border-color: var(--acc); }
  .pcard small { color: var(--mut); }
  .row { display: flex; gap: 10px; flex-wrap: wrap; align-items: end; }
  label { display: grid; gap: 3px; font-size: 12px; color: var(--mut); }
  select { padding: 8px; border-radius: 8px; border: 1px solid var(--line); background: var(--panel2); color: var(--txt); }
  .tgl[aria-checked='true'] { background: var(--acc); color: #fff; border-color: transparent; }
  .ord { list-style: none; margin: 0; padding: 0; display: grid; gap: 4px; max-width: 380px; }
  .ord li { display: flex; align-items: center; gap: 6px; }
  .ord li span { flex: 1; }
  .ord .chip { padding: 2px 9px; }
  .chip:disabled { opacity: 0.4; cursor: default; }
  .act { display: flex; justify-content: flex-end; margin-top: 16px; }
  .prim { background: var(--line2); border-color: var(--acc); }
</style>
