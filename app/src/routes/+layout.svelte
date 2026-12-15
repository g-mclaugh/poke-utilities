<script lang="ts">
  import '#lib/global.css';
  import { page } from '$app/state';
  import { goto } from '$app/navigation';
  import { resolve } from '$app/paths';
  import Planner from '#lib/components/Planner.svelte';
  import Toasts from '#lib/components/Toasts.svelte';
  import { openPlanner } from '#lib/stores';
  import { NAV } from '#lib/nav';
  import { initDex, useDex } from '#lib/dex/stores';
  initDex();
  // Pages serves /outbreaks.html as a file, but the client router only knows /outbreaks
  $effect(() => { const p = page.url.pathname; if (page.status === 404 && p.endsWith('.html')) goto(p.replace(/\.html$/, '') + page.url.search, { replaceState: true }); });
  let { children } = $props();
  /** the sticky top bar's height, so sticky things below it (the Locator map) can sit under it */
  let barH = $state(52);
  $effect(() => { document.documentElement.style.setProperty('--topbar-h', `${barH}px`); });
  /** desktop: these stay visible as plain links, the rest of each group sits behind its dropdown */
  const PINNED = ['/collection', '/dex', '/hunts', '/locator'];
  const PIN_LABEL: Record<string, string> = { '/collection': 'Collection', '/dex': 'Dex', '/hunts': 'Tracker', '/locator': 'Locator' };
  /** the Games dropdown: everything that is not a pinned link or a data page */
  const GAMES = NAV.map((g) => ({ ...g, links: g.links.filter((l) => !PINNED.includes(l.path) && l.path !== '/backup') })).filter((g) => g.links.length);
  /** which desktop dropdown is open */
  let drop = $state<string | null>(null);
  /** on a phone the links sit behind a Menu button so the sticky bar stays one line tall */
  let menu = $state(false);
  $effect(() => { page.url.pathname; menu = false; drop = null; });
  const on = (p: string) => { const h = resolve(p as '/isolation', {}), u = page.url.pathname.replace(/\/$/, ''); return u === h || u.startsWith(h + '/'); };
</script>

<svelte:window onclick={(e) => { if (drop && !(e.target as Element).closest?.('.grp')) drop = null; }} onkeydown={(e) => { if (e.key === 'Escape') { drop = null; menu = false; } }} />

<div class="shell">
  <header class="topbar" bind:offsetHeight={barH}>
    <a class="brand" href={resolve('/', {})}>✨ PokéUtilities</a>
    <span class="sp mob"></span>
    <button type="button" class="chip menubtn" aria-expanded={menu} aria-controls="mainmenu" onclick={() => (menu = !menu)}>{menu ? '✕ Close' : '☰ Menu'}</button>
    <div class="menu" id="mainmenu" class:open={menu}>
      <nav class="pins">{#each PINNED as p}<a href={resolve(p as '/dex', {})} class:on={on(p)}>{PIN_LABEL[p]}</a>{/each}
        <div class="grp games">
          <button type="button" class="grpbtn" class:on={GAMES.some((g) => g.links.some((l) => on(l.path)))} aria-expanded={drop === 'games'} onclick={() => (drop = drop === 'games' ? null : 'games')}>Games <span class="car">▾</span></button>
          <div class="drop mega" class:open={drop === 'games'}>
            {#each GAMES as g (g.id)}
              <div class="col">
                <div class="gh">{g.name}</div>
                {#each g.links as l (l.path)}<a href={resolve(l.path as '/dex', {})} class:on={on(l.path)}>{l.label}{#if l.game}<small>{l.game}</small>{/if}</a>{/each}
                {#if g.id === 'sv'}<button type="button" class="plan" onclick={() => { drop = null; menu = false; openPlanner(); }}>🧮 Herba planner</button>{/if}
              </div>
            {/each}
          </div>
        </div>
      </nav>
      {#each NAV as g (g.id)}
        {@const here = g.links.some((l) => on(l.path))}
        <div class="grp mobonly" class:mine={g.id === 'mine'}>
          <button type="button" class="grpbtn" class:on={here} aria-expanded={drop === g.id} onclick={() => (drop = drop === g.id ? null : g.id)}>{g.name} ▾</button>
          <div class="grph">{g.name}</div>
          <div class="drop" class:open={drop === g.id}>
            <nav>{#each g.links as l (l.path)}<a href={resolve(l.path as '/dex', {})} class:on={on(l.path)} class:pinned={PINNED.includes(l.path)}>{l.label}{#if l.game}<small>{l.game}</small>{/if}</a>{/each}</nav>
            {#if g.id === 'sv'}
              <div class="tools">
                <button type="button" class="chip" onclick={() => { drop = null; menu = false; openPlanner(); }}>🧮 Herba planner</button>
              </div>
            {/if}
          </div>
        </div>
      {/each}
      <span class="sp"></span>
      <button type="button" class="dexsw" class:on={$useDex} role="switch" aria-checked={$useDex} onclick={() => useDex.update((v) => !v)} title="Mark the shinies you already have (from My dex and My collection) everywhere on the site"><span class="sw"></span>📘 Use my dex</button>
      <a class="backup" href={resolve('/backup', {})} class:on={on('/backup')}>💾 Backup</a>
    </div>
  </header>
  <main>{@render children()}</main>
</div>
<Planner />
<Toasts />
