<script lang="ts">
  import { resolve } from '$app/paths';
  import { TOOLS, GAME_LIST as eras } from '#lib/gameTools';
  import { GUIDE } from '#lib/gameMethods';
</script>

<svelte:head><title>Games · PokéUtilities</title></svelte:head>
<div class="page wide">
  <p class="eyebrow">Games</p>
  <h1>Shiny hunting, game by game</h1>
  <p class="lede">Every game with shiny hunting methods: the base odds, what boosts them, and the tools that help.</p>
  {#each eras as e (e.era)}
    <h2>{e.era}</h2>
    <div class="grid">
      {#each e.games as g (g.id)}
        <a class="card" href={resolve(`/games/${g.id}` as '/games', {})}>
          <b>{g.label}</b>
          <span class="o1">{g.odds ? `1 in ${g.odds.toLocaleString('en-US')}${g.estimate ? ' (estimate)' : ''}` : 'No shinies of its own'}</span>
          <span class="ml">{GUIDE[g.id] ? GUIDE[g.id].rows.length - 1 + ' hunting methods' : ''}</span>
          {#if TOOLS[g.id]?.length}<span class="has">{TOOLS[g.id].length} tool{TOOLS[g.id].length > 1 ? 's' : ''}</span>{/if}
        </a>
      {/each}
    </div>
  {/each}
</div>

<style>
  .wide { max-width: 1040px; padding-top: 48px; padding-bottom: 64px; }
  .eyebrow { margin: 0 0 8px; font-size: 13px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: var(--pink); }
  h1 { font-size: clamp(30px, 5vw, 48px); letter-spacing: -.03em; margin: 0; }
  .lede { color: var(--mut); font-size: 17px; max-width: 560px; margin: 12px 0 8px; }
  h2 { margin: 36px 0 12px; font-size: 18px; text-transform: none; letter-spacing: 0; color: var(--txt); }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 14px; }
  .card { display: flex; flex-direction: column; gap: 6px; padding: 18px; border-radius: 20px; background: var(--panel); color: var(--txt); text-decoration: none; transition: transform .15s, background .15s; }
  .card:hover { transform: translateY(-2px); background: var(--panel2); }
  .card b { font-size: 17px; }
  .o1 { color: var(--teal); font-weight: 700; font-size: 13px; }
  .ml { color: var(--mut); font-size: 13px; line-height: 1.45; }
  .has { align-self: flex-start; margin-top: 6px; font-size: 11px; font-weight: 700; padding: 2px 10px; border-radius: 999px; color: var(--acc); background: rgba(139,123,255,.16); }
  @media (prefers-reduced-motion: reduce) { .card { transition: none; } }
</style>
