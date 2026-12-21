<script lang="ts">
  import { onMount, tick, type Snippet } from 'svelte';
  import SearchBox from './SearchBox.svelte';
  /**
   * One workbench for every game on the Locator. Controls and the search sit on top; below them two cards of the same height that fill the window
   * (so the page itself never scrolls): the LEFT card holds the map with the area picker under it, the RIGHT card is the list, with one scroll area.
   * The right card has two tabs: the details of what is picked, and the search results. Typing a search opens the results; picking anything on the
   * map or in the picker (a change of `selKey`) opens the details.
   */
  let { title, tag = '', blurb = '', loading = false, failed = false, query = $bindable(''), placeholder = 'Pokémon name or dex number', selKey = null, detailTitle = '', options, results, map, picker, detailTop, detail, more, credits, tail }: {
    title: string; tag?: string; blurb?: string; loading?: boolean; failed?: boolean; query?: string; placeholder?: string; selKey?: string | null; detailTitle?: string;
    options?: Snippet; results?: Snippet; map?: Snippet; picker?: Snippet; detailTop?: Snippet; detail?: Snippet; more?: Snippet; credits?: Snippet; tail?: Snippet;
  } = $props();

  let tab = $state<'detail' | 'results'>(query.trim() ? 'results' : 'detail');
  $effect(() => { if (query.trim()) tab = 'results'; });
  let last: string | null | undefined;
  $effect(() => { const k = selKey; if (last !== undefined && k !== last && k) tab = 'detail'; last = k; });

  /** picking something on the map, in the picker, or from a result link always opens the details, even when it was already the selection */
  const opens = (e: Event) => { if ((e.target as HTMLElement).closest('.lnk, .reg, .zone, .chip, polygon, rect, circle, path')) tab = 'detail'; };

  /** the workbench fills the rest of the window so the page itself does not scroll */
  let bench = $state<HTMLElement | null>(null);
  let benchH = $state(0);
  const fit = () => {
    if (!bench) return;
    benchH = window.innerWidth <= 900 ? 0 : Math.max(430, Math.floor(window.innerHeight - bench.getBoundingClientRect().top - 34));
  };
  $effect(() => { bench; loading; void tick().then(fit); });
  onMount(() => { addEventListener('resize', fit); const t = setTimeout(fit, 300); return () => { removeEventListener('resize', fit); clearTimeout(t); }; });
</script>

<div class="view wb">
  <h2 class="mh">{title}{#if tag} <span class="tag">{tag}</span>{/if}</h2>

  {#if failed}<div class="note gap">Could not load the data for this game. Reload the page to try again.</div>
  {:else if loading}<div class="note gap">Loading…</div>
  {:else}
    <div class="bar">
      {#if options}<div class="opts">{@render options()}</div>{/if}
      {#if results}<div class="find"><SearchBox bind:value={query} {placeholder} /></div>{/if}
      {#if blurb || credits}
        <details class="about"><summary title="About this view">ⓘ</summary>
          <div class="pop">{#if blurb}<p>{blurb}</p>{/if}{#if credits}<p class="mut">{@render credits()}</p>{/if}</div>
        </details>
      {/if}
    </div>

    <div class="bench" bind:this={bench} style={benchH ? `height:${benchH}px` : ''} class:solo={!map}>
      {#if map}
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
        <section class="left card" onclick={opens}>
          <div class="mapc">{@render map()}</div>
          {#if picker}<div class="pick">{@render picker()}</div>{/if}
        </section>
      {/if}

      <section class="panel card">
        <div class="tabs2" role="tablist">
          <button role="tab" aria-selected={tab === 'detail'} class:on={tab === 'detail'} onclick={() => (tab = 'detail')}>{detailTitle || 'Details'}</button>
          {#if results}<button role="tab" aria-selected={tab === 'results'} class:on={tab === 'results'} onclick={() => (tab = 'results')}>Search results{#if query.trim()} <span class="n">•</span>{/if}</button>{/if}
        </div>
        {#if tab === 'results' && results}
<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
          <div class="body" onclick={opens}>{@render results()}{#if !query.trim()}<div class="mut pad">Type a Pokémon above to see where it can be found. The matching places light up on the map.</div>{/if}</div>
        {:else}
          {#if detailTop}<div class="top">{@render detailTop()}</div>{/if}
          <div class="body">{@render detail?.()}{@render more?.()}</div>
        {/if}
      </section>
    </div>
    {@render tail?.()}
  {/if}
</div>

<style>
  .gap { margin-top: 12px; }
  .bar { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; margin: 10px 0; position: relative; }
  .opts { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .find { flex: 1; min-width: 220px; }
  .find :global(input.search) { width: 100%; }
  .about summary { list-style: none; cursor: pointer; width: 32px; height: 32px; border-radius: 50%; display: grid; place-items: center; background: var(--panel2); border: 1px solid var(--line); color: var(--mut); font-size: 16px; }
  .about summary::-webkit-details-marker { display: none; }
  .about[open] summary { color: var(--txt); border-color: var(--acc); }
  .pop { position: absolute; right: 0; top: 42px; z-index: 30; width: min(520px, 92vw); background: var(--panel); border: 1px solid var(--line); border-radius: 12px; padding: 10px 14px; font-size: 13px; box-shadow: 0 10px 30px rgba(0, 0, 0, .5); }
  .pop p { margin: 4px 0; }

  .bench { display: grid; grid-template-columns: minmax(340px, 1.15fr) minmax(380px, 1fr); gap: 14px; height: clamp(640px, calc(100vh - 230px), 1000px); }
  .bench.solo { grid-template-columns: 1fr; }
  .card { background: var(--panel); border: 1px solid var(--line); border-radius: 14px; min-width: 0; min-height: 0; }
  .left { padding: 10px; display: flex; flex-direction: column; gap: 8px; overflow: hidden; }
  .mapc { flex: 1 1 0; min-height: 0; overflow: hidden; display: flex; flex-direction: column; gap: 6px; }
  .mapc :global(.bar) { flex: none; margin: 0; }
  .mapc :global(.wrap) { flex: 1 1 0; min-height: 0; max-width: none; position: relative; overflow: hidden; }
  .mapc :global(.wrap svg) { position: absolute; inset: 0; width: 100%; height: 100%; }
  .mapc :global(> .mut) { flex: none; font-size: 11px; margin: 0 !important; line-height: 1.35; max-height: 4.2em; overflow: auto; }
  .pick { flex: none; max-height: 36%; overflow: hidden auto; scrollbar-width: thin; display: grid; gap: 6px; padding-top: 2px; }
  .pick :global(h3) { margin: 0; font-size: 13px; }

  .panel { display: flex; flex-direction: column; overflow: hidden; }
  .tabs2 { flex: none; display: flex; gap: 2px; padding: 8px 8px 0; border-bottom: 1px solid var(--line); }
  .tabs2 button { border: 0; background: transparent; color: var(--mut); font: inherit; font-weight: 800; font-size: 14px; padding: 9px 16px; border-radius: 10px 10px 0 0; cursor: pointer; border-bottom: 3px solid transparent; margin-bottom: -1px; }
  .tabs2 button.on { color: var(--txt); border-bottom-color: var(--acc); background: var(--panel2); }
  .n { color: var(--gold); }
  .top { flex: none; padding: 0 14px; }
  .body { flex: 1 1 0; min-height: 0; overflow-y: auto; padding: 10px 14px 12px; }
  .body :global(thead th) { position: sticky; top: -10px; background: var(--panel); z-index: 1; }
  .pad { padding: 14px 0; }
  .body:empty::before { content: 'Pick a place on the map, or an area under it, to see what is there.'; display: block; color: var(--mut); text-align: center; padding: 60px 24px; }

  /* buttons: color-themed, no glow */
  :global(.view.wb .seg) { gap: 4px; padding: 4px; background: var(--panel); border: 1px solid var(--line); border-radius: 16px; display: inline-flex; }
  :global(.view.wb .seg button) { border: 0; border-radius: 12px; padding: 8px 14px; font-weight: 800; box-shadow: none; }
  :global(.view.wb .seg button.on) { background: var(--acc); color: #fff; box-shadow: none; }
  :global(.view.wb .tabs) { gap: 5px; }
  :global(.view.wb .tabs .chip) { font-size: 11.5px; padding: 3px 9px; border-radius: 999px; }
  :global(.view.wb .tabs .chip b) { background: rgba(255, 255, 255, .09); color: var(--mut); border-radius: 999px; padding: 0 6px; font-size: 10px; line-height: 16px; margin-left: 6px; }
  :global(.view.wb .tabs .chip.lit) { border-color: var(--gold); }
  :global(.view.wb .tabs .chip.lit b) { background: var(--gold); color: #1a1405; }
  :global(.view.wb .tabs .chip.on) { background: var(--acc); color: #fff; border-color: transparent; }
  :global(.view.wb .tabs .chip.on b) { background: rgba(0, 0, 0, .18); color: #0b1020; }
  :global(.view .stack > .card h3), :global(.view .side .card h3) { margin: 0 0 8px; font-size: 15px; }
  :global(.view .hit) { display: flex; gap: 10px; align-items: flex-start; margin: 8px 0 12px; }
  :global(.view .hit ul) { margin: 4px 0 0; padding-left: 16px; font-size: 12px; display: grid; gap: 3px; }
  :global(.view .mons) { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 4px 8px; }
  :global(.view.wb .body h3) { margin: 0 0 8px; font-size: 15px; }
  :global(.view.wb .body h4) { margin: 12px 0 6px; font-size: 13px; }

  @media (max-width: 900px) {
    .bench { grid-template-columns: 1fr; height: auto !important; }
    .mapc { flex: none; height: 80vw; max-height: 520px; }
    .pick { max-height: none; }
    .panel { height: 70vh; }
  }
</style>
