<script lang="ts">
  import { resolve } from '$app/paths';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { NAV, GROUP_COLOR } from '#lib/nav';
  // old bookmarks: the isolation hunter used to live at the site root (/?mon=gible)
  $effect(() => { const m = page.url.searchParams.get('mon'); if (m) goto(resolve('/isolation', {}) + '?mon=' + encodeURIComponent(m), { replaceState: true }); });
</script>

<svelte:head><title>PokéUtilities</title></svelte:head>
<div class="page">
  <section class="hero">
    <h1>✨ PokéUtilities</h1>
    <p>Your collection first, plus shiny-hunting tools for every game. Your data stays in this browser.</p>
  </section>
  {#each NAV as g (g.id)}
    <h2 class="hgrp" style="--g:{GROUP_COLOR[g.id]}">{g.name}</h2>
    <div class="tiles" style="--g:{GROUP_COLOR[g.id]}">
      {#each g.links as l (l.path)}<a class="tile" href={resolve(l.path as '/dex', {})}><b>{l.label}</b>{#if l.game} <span class="tag">{l.game}</span>{/if}<div class="note">{l.note}</div></a>{/each}
    </div>
  {/each}
</div>

<style>
  .hero { padding: 26px 22px; border-radius: 24px; background: linear-gradient(135deg, rgba(139,123,255,.35), rgba(255,95,162,.28) 60%, rgba(255,176,60,.25)); border: 1px solid rgba(255,255,255,.12); box-shadow: 0 14px 40px rgba(8,5,30,.4); }
  .hero h1 { font-size: 32px; margin: 0 0 6px; letter-spacing: -.02em; }
  .hero p { margin: 0; color: #e7e2ff; font-size: 15px; max-width: 560px; }
  .hgrp { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 800; text-transform: uppercase; letter-spacing: .08em; color: var(--g); margin: 26px 0 0; }
  .hgrp::before { content: ""; width: 10px; height: 10px; border-radius: 50%; background: var(--g); box-shadow: 0 0 12px var(--g); }
  .tiles { margin-top: 8px; }
  @media (max-width: 760px) { .tile { padding: 12px 14px; } }
</style>
