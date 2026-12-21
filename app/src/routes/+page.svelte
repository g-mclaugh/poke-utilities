<script lang="ts">
  import { resolve } from '$app/paths';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { NAV, GROUP_COLOR } from '#lib/nav';
  // old bookmarks: the isolation hunter used to live at the site root (/?mon=gible)
  const FEATURED = ['/collection', '/locator', '/dex', '/hunts', '/odds'];
  const ALL = NAV.flatMap((g) => g.links);
  const ICON: Record<string, string> = { '/collection': '✨', '/locator': '🗺️', '/dex': '📘', '/hunts': '🎯', '/odds': '🎲', '/backup': '💾', '/breeding': '🥚', '/isolation': '🔍', '/outbreaks': '📡', '/sandwich': '🥪', '/dynamax': '🔴', '/combo': '🔗', '/radar': '🌿' };
  const COLOR: Record<string, string> = { '/collection': '#ff5fa2', '/locator': '#38bdf8', '/dex': '#8b7bff', '/hunts': '#ff9a3c', '/odds': '#2dd4bf' };
  $effect(() => { const m = page.url.searchParams.get('mon'); if (m) goto(resolve('/isolation', {}) + '?mon=' + encodeURIComponent(m), { replaceState: true }); });
</script>

<svelte:head><title>PokéUtilities</title></svelte:head>
<div class="home">
  <section class="hero">
    <p class="eyebrow">Collect · Track · Hunt</p>
    <h1>Every Pokémon.<br /><span>Every game.</span></h1>
    <p class="lede">Keep your collection and dex, find where Pokémon live, and hunt shinies with the odds on your side. Everything stays in this browser.</p>
    <div class="cta">
      <a class="primary" href={resolve('/collection', {})}>Open my collection</a>
      <a class="plain" href={resolve('/locator', {})}>Find a Pokémon →</a>
    </div>
  </section>

  <section class="bento">
    {#each FEATURED as path, i (path)}
      {@const l = ALL.find((x) => x.path === path)}
      {#if l}
        <a class="bt b{i}" style="--g:{COLOR[path]}" href={resolve(path as '/dex', {})}>
          <span class="ic" aria-hidden="true">{ICON[path]}</span>
          <span class="t">{l.label}</span>
          <span class="d">{l.note}</span>
        </a>
      {/if}
    {/each}
  </section>

  <section class="grp">
    <h2>More tools</h2>
    <div class="grid">
      {#each NAV as g (g.id)}
        {#each g.links.filter((l) => !FEATURED.includes(l.path)) as l (l.path)}
          <a class="mini" style="--g:{GROUP_COLOR[g.id]}" href={resolve(l.path as '/dex', {})}>
            <span class="ic" aria-hidden="true">{ICON[l.path] ?? '✨'}</span>
            <span class="t">{l.label}</span>
            <span class="d">{l.note}</span>
            <span class="tag">{l.game ?? g.name}</span>
          </a>
        {/each}
      {/each}
    </div>
  </section>
</div>

<style>
  .home { max-width: 1760px; margin: 0 auto; padding: 0 clamp(14px,2.6vw,44px) 64px; }
  .hero { padding: 72px 0 40px; }
  .eyebrow { margin: 0 0 14px; font-size: 13px; font-weight: 700; letter-spacing: .12em; text-transform: uppercase; color: var(--pink); }
  .hero h1 { margin: 0; font-size: clamp(40px, 8vw, 76px); line-height: 1.02; letter-spacing: -.035em; font-weight: 800; }
  .hero h1 span { color: var(--acc); }
  .lede { margin: 20px 0 0; max-width: 520px; font-size: 18px; line-height: 1.5; color: var(--mut); }
  .cta { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 22px; margin-top: 28px; }
  .primary { background: var(--acc); color: #fff; font-weight: 700; font-size: 16px; padding: 13px 22px; border-radius: 12px; text-decoration: none; }
  .primary:hover { filter: brightness(1.1); }
  .plain { color: var(--txt); font-weight: 700; text-decoration: none; }
  .plain:hover { color: var(--acc); }
  .bento { display: grid; grid-template-columns: repeat(6, 1fr); gap: 14px; margin-top: 8px; }
  .bt { text-align: left; align-items: flex-start; display: flex; flex-direction: column; gap: 6px; padding: 22px; border-radius: 24px; color: var(--txt); text-decoration: none; background: color-mix(in srgb, var(--g) 16%, var(--panel)); transition: transform .15s, background .15s; min-height: 170px; }
  .bt:hover { transform: translateY(-3px); background: color-mix(in srgb, var(--g) 26%, var(--panel)); }
  .bt .ic { font-size: 40px; line-height: 1; margin-bottom: auto; }
  .bt .t { font-size: 22px; font-weight: 800; letter-spacing: -.01em; margin-top: 18px; }
  .bt .d { color: color-mix(in srgb, var(--txt) 70%, transparent); font-size: 14px; line-height: 1.45; }
  .b0 { grid-column: span 4; background: var(--g); color: #fff; min-height: 230px; }
  .b0:hover { background: var(--g); filter: brightness(1.08); }
  .b0 .t { font-size: 30px; } .b0 .d { color: #fff; opacity: .9; font-size: 15px; max-width: 420px; } .b0 .ic { font-size: 56px; }
  .b1 { grid-column: span 2; }
  .b2, .b3, .b4 { grid-column: span 2; }
  .grp { margin-top: 44px; }
  .grp h2 { margin: 0 0 14px; font-size: 20px; letter-spacing: -.01em; text-transform: none; color: var(--txt); }
  .tag { align-self: flex-start; margin-top: 10px; font-size: 11px; font-weight: 700; padding: 2px 10px; border-radius: 999px; color: var(--g); background: color-mix(in srgb, var(--g) 16%, transparent); }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(260px, 1fr)); gap: 14px; }
  .mini { text-align: left; display: flex; flex-direction: column; gap: 4px; padding: 18px; border-radius: 20px; color: var(--txt); text-decoration: none; background: var(--panel); transition: transform .15s, background .15s; }
  .mini:hover { transform: translateY(-2px); background: color-mix(in srgb, var(--g) 18%, var(--panel)); }
  .mini .ic { font-size: 28px; margin-bottom: 8px; }
  .mini .t { font-size: 17px; font-weight: 700; }
  .mini .d { color: var(--mut); font-size: 13.5px; line-height: 1.45; }
  @media (max-width: 760px) {
    .hero { padding: 40px 0 24px; }
    .lede { font-size: 16px; }
    .bento { grid-template-columns: 1fr 1fr; gap: 10px; }
    .b0 { grid-column: span 2; min-height: 190px; } .b1, .b2, .b3, .b4 { grid-column: span 1; min-height: 150px; padding: 16px; }
    .b1 .d, .b2 .d, .b3 .d, .b4 .d { display: none; } .bt .t { font-size: 18px; margin-top: 10px; } .bt .ic { font-size: 32px; }
    .grp { margin-top: 32px; }
  }
  @media (prefers-reduced-motion: reduce) { .bt, .mini { transition: none; } }
</style>
