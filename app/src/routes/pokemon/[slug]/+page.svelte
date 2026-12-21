<script lang="ts">
  import { resolve } from '$app/paths';
  import Sprite from '#lib/components/Sprite.svelte';
  import { TCOL, typeInk } from '#lib/dex/model';
  import Evo from './Evo.svelte';
  import { searchTerm } from '#lib/locator/games';
  let { data } = $props();
  const m = $derived(data.mon);
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const STAT = ['HP', 'Attack', 'Defense', 'Sp. Atk', 'Sp. Def', 'Speed'];
  const total = $derived(m.s.reduce((a: number, b: number) => a + b, 0));
  const no = $derived(String(data.d).padStart(4, '0'));
  const gender = $derived(m.gr < 0 ? 'Genderless' : `${100 - (m.gr / 8) * 100}% male, ${(m.gr / 8) * 100}% female`);
  // the Pokédex number in each game's own dex (the dexes that PokeAPI lists)
  const DEXES: [string, string][] = [['kanto', 'Red / Blue / Yellow'], ['original-johto', 'Gold / Silver / Crystal'], ['hoenn', 'Ruby / Sapphire / Emerald'], ['original-sinnoh', 'Diamond / Pearl'], ['extended-sinnoh', 'Platinum'], ['updated-johto', 'HeartGold / SoulSilver'], ['updated-hoenn', 'Omega Ruby / Alpha Sapphire'], ['original-alola', 'Sun / Moon'], ['updated-alola', 'Ultra Sun / Ultra Moon'], ['letsgo-kanto', "Let's Go Pikachu / Eevee"], ['galar', 'Sword / Shield'], ['isle-of-armor', 'Isle of Armor'], ['crown-tundra', 'Crown Tundra'], ['hisui', 'Legends: Arceus'], ['paldea', 'Scarlet / Violet'], ['kitakami', 'The Teal Mask'], ['blueberry', 'The Indigo Disk'], ['lumiose-city', 'Legends: Z-A']];
  const dexes = $derived(DEXES.filter(([k]) => m.dex[k]).map(([k, l]) => ({ l, n: m.dex[k] })));
  const games = $derived([...new Set(data.wild.map((e: { title: string }) => e.title.split(' · ')[0]))] as string[]);
  const desc = $derived(`${m.n}, the ${m.g}: ${m.t.map(cap).join('/')} type, abilities ${m.a.map((a: [string, boolean]) => a[0]).join(', ')}, base stats and evolution line` + (games.length ? `, and where to find it in ${games.slice(0, 4).join(', ')}.` : '.'));
  const open = (e: { game: string; mode: string }) => `${resolve('/locator', {})}?game=${e.game}&mode=${e.mode}&q=${encodeURIComponent(searchTerm(m.n, data.d))}`;
  const hasEvo = $derived(data.evo.to.length > 0);
</script>

<svelte:head>
  <title>{m.n} (#{no}): types, stats, evolutions and locations · PokéUtilities</title>
  <meta name="description" content={desc} />
  <link rel="canonical" href="https://pokeutilities.com/pokemon/{data.slug}" />
</svelte:head>

<div class="page">
  <p class="crumb"><a href={resolve('/pokemon', {})}>National Pokédex</a> › #{no}</p>
  <header class="top">
    <Sprite file="{data.d}.png" size={160} shiny={false} />
    <div>
      <h1>{m.n} <span class="no">#{no}</span></h1>
      <p class="mut">{m.g}{m.cat ? ` · ${cap(m.cat)} Pokémon` : ''} · Generation {m.gen}</p>
      <div class="types">{#each m.t as t (t)}<span class="tp" style="--tcol:{TCOL[cap(t)] ?? '#888'};--tink:{typeInk(cap(t))}">{cap(t)}</span>{/each}</div>
    </div>
  </header>

  <section class="card">
    <h2>Pokédex data</h2>
    <dl>
      <dt>Abilities</dt><dd>{#each m.a as a, i (a[0])}{i ? ', ' : ''}{a[0]}{a[1] ? ' (hidden)' : ''}{/each}</dd>
      <dt>Height / weight</dt><dd>{(m.h / 10).toFixed(1)} m · {(m.w / 10).toFixed(1)} kg</dd>
      <dt>Gender</dt><dd>{gender}</dd>
      <dt>Egg groups</dt><dd>{m.egg.join(', ') || 'None'}{m.hatch ? ` · hatches in about ${(m.hatch + 1) * 255} steps` : ''}</dd>
      <dt>Catch rate</dt><dd>{m.cr} of 255</dd>
      <dt>Growth rate</dt><dd>{m.grow}</dd>
    </dl>
  </section>

  <section class="card">
    <h2>Base stats</h2>
    <div class="stats">
      {#each STAT as s, i (s)}<div class="row"><span>{s}</span><b>{m.s[i]}</b><i style="width:{Math.min(100, (m.s[i] / 255) * 100)}%"></i></div>{/each}
      <div class="row tot"><span>Total</span><b>{total}</b></div>
    </div>
  </section>

  {#if hasEvo}
    <section class="card">
      <h2>Evolution line</h2>
      <ul class="evo"><Evo node={data.evo} here={data.d} /></ul>
    </section>
  {/if}

  <section class="card">
    <h2>Where to find {m.n}</h2>
    {#if data.wild.length}
      <p class="mut">Found in the wild in {games.join(', ')}.</p>
      {#each data.wild as e (e.game + e.mode)}
        <h3>{e.title}</h3>
        <ul>{#each e.spots as s (s.name + s.detail + (s.tag ?? ''))}<li>{s.name} <span class="mut">· {s.detail}</span></li>{/each}</ul>
        <a class="go" href={open(e)}>Open the {e.title.split(' · ')[0]} map for {m.n} →</a>
      {/each}
    {:else}
      <p class="mut">{m.n} has no wild spawns in the games the Locator covers.{hasEvo ? ' It is usually obtained by evolving, breeding, trading or a gift or event, as the evolution line above shows.' : ' It is usually a gift, a trade, a special encounter or an event Pokémon.'}</p>
    {/if}
  </section>

  {#if dexes.length}
    <section class="card">
      <h2>Pokédex numbers</h2>
      <p class="mut">{m.n} is #{data.d} in the National Pokédex. In each game's own Pokédex:</p>
      <div class="dx">{#each dexes as x (x.l)}<div><span>{x.l}</span><b>#{x.n}</b></div>{/each}</div>
    </section>
  {/if}

  <nav class="pn">
    {#if data.prev}<a href={resolve('/pokemon/[slug]', { slug: data.prev.slug })}>‹ #{String(data.prev.d).padStart(4, '0')} {data.prev.name}</a>{:else}<span></span>{/if}
    {#if data.next}<a href={resolve('/pokemon/[slug]', { slug: data.next.slug })}>#{String(data.next.d).padStart(4, '0')} {data.next.name} ›</a>{/if}
  </nav>
</div>

<style>
  .page { padding: 18px; max-width: 900px; margin: 0 auto; }
  .crumb, .mut { color: var(--mut); font-size: 13px; }
  .crumb a { color: var(--mut); }
  .top { display: flex; gap: 18px; align-items: center; margin: 8px 0; flex-wrap: wrap; }
  h1 { margin: 0; }
  .no { color: var(--mut); font-size: 18px; font-weight: 600; }
  .types { display: flex; gap: 6px; margin-top: 8px; }
  .tp { padding: 3px 12px; border-radius: 99px; font-size: 12px; font-weight: 700; background: var(--tcol); color: var(--tink); }
  .card { margin-top: 14px; }
  h2 { font-size: 16px; margin: 0 0 8px; }
  h3 { font-size: 14px; margin: 10px 0 4px; }
  ul { margin: 0 0 8px; padding-left: 18px; }
  dl { display: grid; grid-template-columns: max-content 1fr; gap: 6px 16px; margin: 0; }
  dt { color: var(--mut); font-size: 13px; }
  dd { margin: 0; }
  .stats { display: grid; gap: 6px; }
  .row { display: grid; grid-template-columns: 70px 36px 1fr; align-items: center; gap: 8px; font-size: 13px; }
  .row span { color: var(--mut); }
  .row b { text-align: right; font-variant-numeric: tabular-nums; }
  .row i { display: block; height: 8px; border-radius: 4px; background: var(--acc); }
  .tot { border-top: 1px solid var(--line); padding-top: 6px; }
  .evo { list-style: none; padding: 0; margin: 0; }
  .dx { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 6px; }
  .dx div { display: flex; justify-content: space-between; gap: 8px; background: var(--panel2); border-radius: 10px; padding: 6px 10px; font-size: 13px; }
  .dx span { color: var(--mut); }
  .go { font-weight: 700; font-size: 13px; color: var(--acc); text-decoration: none; }
  .pn { display: flex; justify-content: space-between; margin-top: 18px; font-weight: 700; }
  .pn a { color: var(--acc); text-decoration: none; }
</style>
