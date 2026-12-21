<script lang="ts">
  import { resolve } from '$app/paths';
  let { data } = $props();
</script>

<svelte:head>
  <title>Every Pokémon and where to find it · PokéUtilities</title>
  <meta name="description" content="Pick a Pokémon to see every game, route and area where it can be found in the wild." />
  <link rel="canonical" href="https://pokeutilities.com/locator/pokemon" />
</svelte:head>

<div class="page">
  <p class="crumb"><a href={resolve('/locator', {})}>Locator</a></p>
  <h1>Where to find every Pokémon</h1>
  <p class="lead">{data.list.length} Pokémon that spawn in the wild in at least one game. Pick one to see where.</p>
  <ul class="grid">{#each data.list as p (p.slug)}<li><a href={resolve('/locator/pokemon/[slug]', { slug: p.slug })}>#{p.d} {p.name}</a></li>{/each}</ul>
</div>

<style>
  .page { padding: 18px; max-width: 1100px; margin: 0 auto; }
  .crumb a { color: var(--mut); font-size: 13px; }
  .lead { color: var(--mut); }
  .grid { list-style: none; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 6px 14px; }
  .grid a { color: var(--acc); text-decoration: none; }
</style>
