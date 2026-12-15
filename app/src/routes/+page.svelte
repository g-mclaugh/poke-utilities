<script lang="ts">
  import { resolve } from '$app/paths';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { NAV } from '#lib/nav';
  // old bookmarks: the isolation hunter used to live at the site root (/?mon=gible)
  $effect(() => { const m = page.url.searchParams.get('mon'); if (m) goto(resolve('/isolation', {}) + '?mon=' + encodeURIComponent(m), { replaceState: true }); });
</script>

<svelte:head><title>PokéUtilities</title></svelte:head>
<div class="page">
  <h1 style="font-size:22px">PokéUtilities</h1>
  <div class="sub">Your collection first, plus shiny-hunting tools for every game. Your data stays in this browser.</div>
  {#each NAV as g (g.id)}
    <h2 class="hgrp">{g.name}</h2>
    <div class="tiles">
      {#each g.links as l (l.path)}<a class="tile" href={resolve(l.path as '/dex', {})}><b>{l.label}</b>{#if l.game} <span class="tag">{l.game}</span>{/if}<div class="note">{l.note}</div></a>{/each}
    </div>
  {/each}
</div>

<style>
  .hgrp { font-size: 13px; font-weight: 800; text-transform: uppercase; letter-spacing: .06em; color: var(--mut); margin: 22px 0 0; }
  .tiles { margin-top: 8px; }
  @media (max-width: 760px) { .tile { padding: 12px 14px; } }
</style>
