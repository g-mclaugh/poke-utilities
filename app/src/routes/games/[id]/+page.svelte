<script lang="ts">
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import { gameOdds, resolveOdds, GAME_ODDS, type Method } from '#lib/oddsGames';
  import { oddsFor, fmtN } from '#lib/odds';
  import { TOOLS } from '#lib/gameTools';
  import { LOCATOR_GAMES } from '#lib/locator/games';

  const gid = $derived((page.params.id ?? '').replace(/\.html$/, ''));
  const g = $derived(gameOdds(gid));
  const known = $derived(GAME_ODDS.some((x) => x.id === gid && x.id !== 'other'));
  const loc = $derived(LOCATOR_GAMES.find((x) => x.id === g.id));
  const tools = $derived(TOOLS[g.id] ?? []);

  const BOOST: Record<string, string> = { charm: 'Shiny Charm', masuda: 'Masuda method', sparkling: 'Sparkling Power', outbreak: 'Outbreak', lure: 'Lure', research: 'Research level', donut: 'Shiny Power donut' };
  /** "1 in N" for a method level, with every boost the method allows switched off, then fully on */
  const one = (m: Method, i: number) => fmtN(oddsFor(resolveOdds({ method: m.id, level: i }, g.id).input).one);
  const best = (m: Method) => {
    const full = { method: m.id, charm: true, masuda: true, level: m.levels ? m.levels.length - 1 : undefined } as const;
    return fmtN(oddsFor(resolveOdds(full, g.id).input).one);
  };
</script>

<svelte:head><title>{g.label} shiny hunting · PokéUtilities</title></svelte:head>
<div class="page wide">
  <a class="back" href={resolve('/games', {})}>← All games</a>
  <p class="eyebrow">{g.era}</p>
  <h1>{g.label}</h1>
  {#if !known}<p class="lede">That game isn't in the list. <a href={resolve('/games', {})}>See all games</a>.</p>
  {:else}
  <div class="facts">
    <div><b>1 in {g.denom.toLocaleString('en-US')}</b><span>base odds{g.estimate ? ' (community estimate)' : ''}</span></div>
    {#if g.charm}<div><b>+{g.charm} rolls</b><span>Shiny Charm</span></div>{/if}
    {#if g.masuda}<div><b>+{g.masuda} rolls</b><span>Masuda method</span></div>{/if}
  </div>
  {#if g.note}<p class="note">{g.note}</p>{/if}

  <h2>Hunting methods</h2>
  <div class="meths">
    {#each g.methods as m (m.id)}
      <section class="meth">
        <h3>{m.label}</h3>
        {#if m.note}<p>{m.note}</p>{/if}
        {#if m.uses.length}<p class="uses">Boosted by: {m.uses.map((u) => BOOST[u] ?? u).join(', ')}</p>{:else}<p class="uses">No boosts apply.</p>{/if}
        {#if m.levels && m.levels.length > 1}
          <table><thead><tr><th>{m.levelLabel ?? 'Level'}</th><th class="r">Odds per encounter</th></tr></thead>
            <tbody>{#each m.levels as l, i (l.label)}<tr><td>{l.label}</td><td class="r">1 in {one(m, i)}</td></tr>{/each}</tbody></table>
        {:else}
          <p class="o1">Odds with everything it allows: <b>1 in {best(m)}</b></p>
        {/if}
      </section>
    {/each}
  </div>

  <h2>Tools for this game</h2>
  <div class="tools">
    {#each tools as t (t.path)}<a href={resolve(t.path as '/dex', {})}><b>{t.label}</b><span>{t.note}</span></a>{/each}
    {#if loc}<a href={resolve('/locator', {}) + '?game=' + g.id}><b>Locator</b><span>Where to find Pokémon in {loc.name}, on the map.</span></a>{/if}
    <a href={resolve('/odds', {})}><b>Odds calculator</b><span>How likely you were to have found one by now.</span></a>
    {#if g.methods.some((m) => m.uses.includes('masuda'))}<a href={resolve('/breeding', {})}><b>Breeding planner</b><span>Eggs needed for a shiny and how long that takes.</span></a>{/if}
    <a href={resolve('/hunts', {})}><b>Hunt tracker</b><span>Count encounters for a hunt in this game.</span></a>
  </div>
  {/if}
</div>

<style>
  .wide { max-width: 860px; padding-top: 40px; padding-bottom: 64px; }
  .back { color: var(--mut); text-decoration: none; font-size: 14px; font-weight: 600; } .back:hover { color: var(--txt); }
  .eyebrow { margin: 22px 0 8px; font-size: 13px; font-weight: 800; letter-spacing: .12em; text-transform: uppercase; color: var(--pink); }
  h1 { font-size: clamp(30px, 5vw, 48px); letter-spacing: -.03em; margin: 0; line-height: 1.05; }
  .facts { display: flex; flex-wrap: wrap; gap: 12px; margin-top: 22px; }
  .facts div { background: var(--panel); border-radius: 16px; padding: 14px 18px; display: flex; flex-direction: column; }
  .facts b { font-size: 22px; color: var(--teal); } .facts span { color: var(--mut); font-size: 13px; }
  .note { color: var(--mut); max-width: 640px; line-height: 1.5; margin-top: 16px; }
  h2 { margin: 40px 0 14px; font-size: 20px; text-transform: none; letter-spacing: 0; color: var(--txt); }
  .meths { display: grid; gap: 14px; }
  .meth { background: var(--panel); border-radius: 20px; padding: 20px; }
  .meth h3 { margin: 0 0 6px; font-size: 18px; } .meth p { margin: 6px 0; color: var(--mut); font-size: 14px; line-height: 1.5; }
  .meth .uses { color: var(--acc); font-weight: 600; font-size: 13px; } .meth .o1 { color: var(--txt); } .meth .o1 b { color: var(--teal); }
  table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 14px; }
  th { text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: .06em; color: var(--mut); padding: 4px 6px; border-bottom: 1px solid var(--line); }
  td { padding: 6px; border-bottom: 1px solid rgba(255,255,255,.05); } .r { text-align: right; }
  .tools { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 12px; }
  .tools a { display: flex; flex-direction: column; gap: 4px; padding: 16px; border-radius: 16px; background: var(--panel); color: var(--txt); text-decoration: none; }
  .tools a:hover { background: var(--panel2); } .tools span { color: var(--mut); font-size: 13px; line-height: 1.4; }
</style>
