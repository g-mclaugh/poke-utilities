<script lang="ts">
  import { resolve } from '$app/paths';
  let { data } = $props();
  const games = $derived([...new Set(data.entries.map((e) => e.title.split(' · ')[0]))]);
  const desc = $derived(`Where to find ${data.name} in the wild: ${games.join(', ')}. Every spot, level range and encounter rate, with maps.`);
  const open = (e: { game: string; mode: string }) => `${resolve('/locator', {})}?game=${e.game}&mode=${e.mode}&q=${encodeURIComponent(data.name)}`;
</script>

<svelte:head>
  <title>Where to find {data.name} · Pokémon locations · PokéUtilities</title>
  <meta name="description" content={desc} />
  <link rel="canonical" href="https://pokeutilities.com/locator/pokemon/{data.slug}" />
</svelte:head>

<div class="page">
  <p class="crumb"><a href={resolve('/locator', {})}>Locator</a> › <a href={resolve('/locator/pokemon', {})}>All Pokémon</a></p>
  <h1>Where to find {data.name}</h1>
  <p class="lead">{data.name} (#{data.d}) can be found in the wild in {games.length} {games.length === 1 ? 'game' : 'games'}: {games.join(', ')}. Each list below shows the places, how it appears, its level range and, where known, the encounter rate.</p>
  {#each data.entries as e (e.game + e.mode)}
    <section class="card">
      <h2>{e.title}</h2>
      <ul>{#each e.spots as s (s.name + s.detail + (s.tag ?? ''))}<li>{s.name} <span class="mut">· {s.detail}</span></li>{/each}</ul>
      <a class="go" href={open(e)}>Open the {e.title.split(' · ')[0]} map for {data.name} →</a>
    </section>
  {/each}
  <nav class="pn">
    {#if data.prev}<a href={resolve('/locator/pokemon/[slug]', { slug: data.prev.slug })}>‹ #{data.prev.d} {data.prev.name}</a>{:else}<span></span>{/if}
    {#if data.next}<a href={resolve('/locator/pokemon/[slug]', { slug: data.next.slug })}>#{data.next.d} {data.next.name} ›</a>{/if}
  </nav>
</div>

<style>
  .page { padding: 18px; max-width: 900px; margin: 0 auto; }
  .crumb, .mut { color: var(--mut); font-size: 13px; }
  .lead { color: var(--mut); }
  .card { margin-top: 14px; }
  h2 { font-size: 16px; margin: 0 0 6px; }
  ul { margin: 0 0 8px; padding-left: 18px; }
  .go { font-weight: 700; font-size: 13px; color: var(--acc); text-decoration: none; }
  .pn { display: flex; justify-content: space-between; margin-top: 18px; font-weight: 700; }
  .pn a { color: var(--acc); text-decoration: none; }
</style>
