<script lang="ts">
  import { resolve } from '$app/paths';
  let { data } = $props();
</script>

<svelte:head>
  <title>National Pokédex: every Pokémon, #1 to #{data.list.length} · PokéUtilities</title>
  <meta name="description" content="All {data.list.length} Pokémon with types, abilities, base stats, evolutions and where to find them in each game." />
  <link rel="canonical" href="https://pokeutilities.com/pokemon" />
</svelte:head>

<div class="page">
  <h1>National Pokédex</h1>
  <p class="lead">{data.list.length} Pokémon. Pick one for its types, abilities, base stats, evolution line, Pokédex numbers and where it can be found.</p>
  <ul class="grid">{#each data.list as p (p.slug)}<li><a href={resolve('/pokemon/[slug]', { slug: p.slug })}><span class="no">#{String(p.d).padStart(4, '0')}</span> {p.name}</a></li>{/each}</ul>
</div>

<style>
  .page { padding: 18px; max-width: 1100px; margin: 0 auto; }
  .lead, .no { color: var(--mut); }
  .no { font-size: 12px; font-variant-numeric: tabular-nums; }
  .grid { list-style: none; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 6px 14px; }
  .grid a { color: var(--txt); text-decoration: none; }
  .grid a:hover { color: var(--acc); }
</style>
