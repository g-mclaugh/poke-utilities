<script lang="ts">
  import { GAME_LIST } from '#lib/gameTools';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import { LOCATOR_GAMES, LOCATOR_ERAS, locatorChoice, validChoice, handOffQuery } from '#lib/locator/games';
  import SwshWild from '#lib/locator/SwshWild.svelte';
  import SwshDens from '#lib/locator/SwshDens.svelte';
  import LgpeView from '#lib/locator/LgpeView.svelte';
  import PlaView from '#lib/locator/PlaView.svelte';
  import BdspView from '#lib/locator/BdspView.svelte';
  import BdspWild from '#lib/locator/BdspWild.svelte';
  import ZaWild from '#lib/locator/ZaWild.svelte';
  import HgssWild from '#lib/locator/HgssWild.svelte';
  import DpptWild from '#lib/locator/DpptWild.svelte';
  import RegionGame from '#lib/locator/RegionGame.svelte';
  import { POKEAPI_GAMES } from '#lib/regional/games';
  import SvWild from '#lib/locator/SvWild.svelte';
  import PlaWild from '#lib/locator/PlaWild.svelte';
  import AllGamesView from '#lib/locator/AllGamesView.svelte';

  // ?game=swsh&mode=dens picks the view (old /galar and /galar-wild links land here); with no params the last choice is used
  const choice = $derived(validChoice(page.url.searchParams.get('game'), page.url.searchParams.get('mode'), $locatorChoice));
  const game = $derived(LOCATOR_GAMES.find((g) => g.id === choice.game)!);
  $effect(() => { if ($locatorChoice.game !== choice.game || $locatorChoice.mode !== choice.mode) locatorChoice.set(choice); });
  const hasGuide = $derived(GAME_LIST.some((e) => e.games.some((x) => x.id === choice.game)));
  function go(g: string, m: string | null, q = '') {
    const c = validChoice(g, m, { game: g, mode: '' });
    goto(`${resolve('/locator', {})}?game=${c.game}&mode=${c.mode}${q ? `&q=${encodeURIComponent(q)}` : ''}`, { replaceState: true, reset: false });
  }
</script>

<svelte:head><title>Locator · PokéUtilities</title></svelte:head>

<div class="page" class:wide={choice.game === 'sv'}>
  <h1>Locator <span class="tag">where each Pokémon can be found, on the map</span></h1>
  <a class="guide" href={resolve('/pokemon', {})}>Browse every Pokémon (National Pokédex) →</a>
  <div class="pick">
    <label class="pickgame"><span>Game</span>
      <select value={choice.game} onchange={(e) => go(e.currentTarget.value, null)}>
        {#each LOCATOR_ERAS as e (e.era)}<optgroup label={e.era}>{#each e.games as g (g.id)}<option value={g.id}>{g.name}</option>{/each}</optgroup>{/each}
      </select>
    </label>
    {#if hasGuide}<a class="guide" href={resolve(`/games/${choice.game}` as '/games', {})}>Shiny hunting methods for {game.name} →</a>{/if}
    {#if game.modes.length > 1}<div class="modes" role="tablist" aria-label="View">
      {#each game.modes as m (m.id)}<button role="tab" aria-selected={choice.mode === m.id} class:on={choice.mode === m.id} onclick={() => go(game.id, m.id)}>{m.name}</button>{/each}
    </div>{/if}
  </div>

  {#if choice.game === 'all'}<AllGamesView onopen={(g, m, q) => { handOffQuery(q); go(g, m, q); }} />
  {:else if choice.game === 'swsh'}
    {#if choice.mode === 'dens'}<SwshDens />{:else}<SwshWild />{/if}
  {:else if choice.game === 'lgpe'}<LgpeView />
  {:else if choice.game === 'bdsp'}{#if choice.mode === 'gu'}<BdspView />{:else}<BdspWild />{/if}
  {:else if choice.game === 'sv'}<SvWild />
  {:else if choice.game === 'pla'}{#if choice.mode === 'outbreaks'}<PlaView />{:else}<PlaWild />{/if}
  {:else if choice.game === 'plza'}<ZaWild />
  {:else if choice.game === 'hgss'}<HgssWild />
  {:else if choice.game === 'dppt'}<DpptWild />
  {:else if POKEAPI_GAMES[choice.game]}<RegionGame id={choice.game} />
  {/if}
</div>

<style>
  .guide { align-self: center; font-size: 13px; font-weight: 700; color: var(--acc); text-decoration: none; }
  .guide:hover { text-decoration: underline; }
  .page { padding: 18px; max-width: 1440px; margin: 0 auto; }
  .page.wide { max-width: 1860px; }
  .tag { font-size: 12px; font-weight: 600; color: var(--mut); margin-left: 6px; }
  .pick { display: flex; gap: 10px; align-items: flex-end; flex-wrap: wrap; margin-top: 12px; }
  .pickgame { display: flex; flex-direction: column; gap: 4px; font-size: 12px; font-weight: 600; color: var(--mut); }
  .pickgame select { font: inherit; font-size: 15px; font-weight: 700; color: var(--txt); background: var(--panel2); border: 1px solid var(--line); border-radius: 10px; padding: 8px 10px; min-width: 300px; cursor: pointer; }
  .modes { display: inline-flex; gap: 2px; padding: 3px; background: var(--panel2); border: 1px solid var(--line); border-radius: 10px; }
  .modes button { border: 0; background: transparent; color: var(--mut); border-radius: 8px; padding: 6px 12px; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; }
  .modes button:hover { color: var(--txt); }
  .modes button.on { background: var(--acc); color: #fff; }
  @media (max-width: 700px) {
    .pickgame { flex: 1 1 100%; }
    .pickgame select { min-width: 0; width: 100%; font-size: 16px; padding: 9px 10px; }
  }
</style>
