<script lang="ts">
  import { resolve } from '$app/paths';
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { NAV, GROUP_COLOR } from '#lib/nav';
  // old bookmarks: the isolation hunter used to live at the site root (/?mon=gible)
  $effect(() => { const m = page.url.searchParams.get('mon'); if (m) goto(resolve('/isolation', {}) + '?mon=' + encodeURIComponent(m), { replaceState: true }); });
</script>

<svelte:head><title>PokéUtilities</title></svelte:head>
<div class="home">
  <section class="hero">
    <p class="eyebrow">Shiny hunting toolkit</p>
    <h1>Every shiny.<br /><span>Every game.</span></h1>
    <p class="lede">Keep your collection, find where to hunt, and know your odds. Everything stays in this browser.</p>
    <div class="cta">
      <a class="primary" href={resolve('/collection', {})}>Open my collection</a>
      <a class="plain" href={resolve('/locator', {})}>Find a Pokémon →</a>
    </div>
  </section>

  {#each NAV as g (g.id)}
    <section class="grp" style="--g:{GROUP_COLOR[g.id]}">
      <h2>{g.name}</h2>
      <ul>
        {#each g.links as l (l.path)}
          <li><a href={resolve(l.path as '/dex', {})}>
            <span class="t">{l.label}{#if l.game} <em>{l.game}</em>{/if}</span>
            <span class="d">{l.note}</span>
            <span class="go" aria-hidden="true">→</span>
          </a></li>
        {/each}
      </ul>
    </section>
  {/each}
</div>

<style>
  .home { max-width: 1040px; margin: 0 auto; padding: 0 20px 64px; }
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
  .grp { display: grid; grid-template-columns: 220px 1fr; gap: 8px 40px; padding: 36px 0; border-top: 1px solid rgba(255,255,255,.08); }
  .grp h2 { margin: 0; font-size: 22px; letter-spacing: -.01em; text-transform: none; color: var(--g); }
  ul { list-style: none; margin: 0; padding: 0; }
  li + li { border-top: 1px solid rgba(255,255,255,.06); }
  li a { display: grid; grid-template-columns: 1fr auto; gap: 2px 16px; padding: 14px 4px; color: var(--txt); text-decoration: none; }
  .t { font-size: 18px; font-weight: 700; }
  .t em { font-style: normal; font-size: 12px; font-weight: 600; color: var(--mut); margin-left: 8px; }
  .d { grid-column: 1; color: var(--mut); font-size: 14px; line-height: 1.45; }
  .go { grid-row: 1 / span 2; grid-column: 2; align-self: center; font-size: 20px; color: var(--mut); transition: transform .15s, color .15s; }
  li a:hover .t { color: var(--g); }
  li a:hover .go { color: var(--g); transform: translateX(4px); }
  @media (max-width: 760px) {
    .hero { padding: 40px 0 24px; }
    .lede { font-size: 16px; }
    .grp { grid-template-columns: 1fr; padding: 26px 0; }
  }
  @media (prefers-reduced-motion: reduce) { .go { transition: none; } }
</style>
