<script lang="ts">
  import { lineMid, points, routeShort, pixelTerrain, type SchematicSpec, type SchemPlace } from '#lib/regional/schematic';
  /**
   * A region map drawn by the site in the style of the games' pixel town maps (no copied map art): sea and a land mass
   * around the places, routes as road bands, towns as red squares, caves and other places as green squares.
   * `active` places have spawns and can be picked; `lit` ones match the search (gold); `selected` is the open place.
   * Zoom with the buttons or Ctrl + scroll, drag to move once zoomed. Place names show when zoomed in, or for lit and selected places.
   */
  let { spec, selected = null, lit = new Set<string>(), active, absent = new Set<string>(), onpick }: {
    spec: SchematicSpec; selected?: string | null; lit?: Set<string>; active: Set<string>; /** places on the map that do not exist in this game: drawn as gray ghosts, not clickable */ absent?: Set<string>; onpick: (id: string) => void;
  } = $props();

  type Box = [number, number, number, number];
  let vb = $state<Box | null>(null);
  let svgEl = $state<SVGSVGElement>();
  const base = $derived<Box>([0, 0, spec.w, spec.h]);
  const shown = $derived(vb ?? base);
  const zoomedIn = $derived(!!vb && vb[2] < spec.w * 0.75);
  const MAXZOOM = 5;
  function zoomBy(f: number, fx = 0.5, fy = 0.5) {
    const b = vb ?? base;
    const w = Math.min(spec.w, Math.max(spec.w / MAXZOOM, b[2] / f)), h = w * (spec.h / spec.w);
    const x = Math.min(spec.w - w, Math.max(0, b[0] + (b[2] - w) * fx)), y = Math.min(spec.h - h, Math.max(0, b[1] + (b[3] - h) * fy));
    vb = w >= spec.w - 0.01 ? null : [x, y, w, h];
  }
  /** zoom onto one place (used when a place is picked from the list or the search while zoomed in) */
  function center(p: SchemPlace) {
    if (!vb) return;
    const [cx, cy] = p.at ?? lineMid(p.line!);
    vb = [Math.min(spec.w - vb[2], Math.max(0, cx - vb[2] / 2)), Math.min(spec.h - vb[3], Math.max(0, cy - vb[3] / 2)), vb[2], vb[3]];
  }
  $effect(() => { const p = spec.places.find((x) => x.id === selected); if (p) center(p); });

  let drag: { x: number; y: number; vb: Box; moved: boolean } | null = null;
  function down(e: PointerEvent) { if (vb && e.button === 0) drag = { x: e.clientX, y: e.clientY, vb: [...vb], moved: false }; }
  function move(e: PointerEvent) {
    if (!drag || !svgEl) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true;
    const r = svgEl.getBoundingClientRect(), b = drag.vb;
    vb = [Math.min(spec.w - b[2], Math.max(0, b[0] - (dx / r.width) * b[2])), Math.min(spec.h - b[3], Math.max(0, b[1] - (dy / r.height) * b[3])), b[2], b[3]];
  }
  function up() { if (drag?.moved) setTimeout(() => (drag = null)); else drag = null; }
  const swallow = (e: Event) => { if (drag?.moved) { e.stopPropagation(); e.preventDefault(); } };
  function onwheel(e: WheelEvent) {
    if (!svgEl || (!vb && !e.ctrlKey && !e.metaKey)) return;
    e.preventDefault();
    const r = svgEl.getBoundingClientRect();
    zoomBy(e.deltaY < 0 ? 1.25 : 0.8, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  }
  $effect(() => { const el = svgEl; if (!el) return; el.addEventListener('wheel', onwheel, { passive: false }); return () => el.removeEventListener('wheel', onwheel); });

  const lines = $derived(spec.places.filter((p) => p.line));
  const terrain = $derived(Object.entries(pixelTerrain(spec, undefined, absent)));
  const dots = $derived(spec.places.filter((p) => p.at));
  const gone = (p: SchemPlace) => absent.has(p.id);
  const can = (p: SchemPlace) => active.has(p.id) && !gone(p);
  const pick = (p: SchemPlace) => { if (can(p)) onpick(p.id); };
  const keys = (e: KeyboardEvent, p: SchemPlace) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(p); } };
  const OFF: Record<string, [number, number, 'start' | 'middle' | 'end']> = { n: [0, -3.4, 'middle'], s: [0, 5.2, 'middle'], e: [3.6, 1, 'start'], w: [-3.6, 1, 'end'], ne: [2.8, -2.6, 'start'], nw: [-2.8, -2.6, 'end'], se: [2.8, 4.4, 'start'], sw: [-2.8, 4.4, 'end'] };
  const tip = (p: SchemPlace) => (gone(p) ? `${p.name} (not in this game)` : can(p) ? p.name : `${p.name} (no wild Pokémon)`);
</script>

<div class="bar">
  <button class="chip" type="button" onclick={() => zoomBy(1.6)} aria-label="Zoom in">+</button>
  <button class="chip" type="button" onclick={() => zoomBy(1 / 1.6)} aria-label="Zoom out" disabled={!vb}>−</button>
  <button class="chip" type="button" onclick={() => (vb = null)} disabled={!vb}>Whole map</button>
  <span class="mut hint">Zoom in to see every place name{vb ? '; drag to move' : ''}.</span>
</div>
<div class="wrap" class:city={spec.city}>
  <svg bind:this={svgEl} viewBox={shown.join(' ')} role="group" aria-label={spec.name} class:grab={!!vb} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} onclickcapture={swallow}>
    <rect x="0" y="0" width={spec.w} height={spec.h} class="bg" />
    <g class="px" shape-rendering="crispEdges" pointer-events="none">
      {#each terrain as [cls, runs] (cls)}<path class={cls} d={runs.map(([x, y, n]) => `M${x} ${y}h${n}v1h${-n}z`).join('')} />{/each}
    </g>
    {#each spec.decor?.circles ?? [] as c, i (i)}<circle cx={c.c[0]} cy={c.c[1]} r={c.r} class="dc {c.cls ?? 'ring'}" />{/each}
    {#each spec.decor?.links ?? [] as l, i (i)}<polyline points={points(l)} class="tun" pointer-events="none" />{/each}
    {#each spec.decor?.labels ?? [] as l, i (i)}<text x={l.at[0]} y={l.at[1]} class="dl" text-anchor="middle" pointer-events="none">{l.text}</text>{/each}
    {#each lines as p (p.id)}
      {@const [mx, my] = p.numAt ?? lineMid(p.line!)}
      <g class="rt {p.kind}" class:gone={gone(p)} class:on={can(p)} class:sel={selected === p.id} class:hl={lit.has(p.id)}>
        <polyline points={points(p.line!)} class="ln" />
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <polyline points={points(p.line!)} class="hit" role="button" tabindex={can(p) ? 0 : -1} aria-label={tip(p)} aria-disabled={!can(p)} onclick={() => pick(p)} onkeydown={(e) => keys(e, p)}><title>{tip(p)}</title></polyline>
        <text x={mx} y={my + 0.9} class="rn" pointer-events="none">{routeShort(p)}</text>
      </g>
    {/each}
    {#each dots as p (p.id)}
      {@const [x, y] = p.at!}
      {@const [dx, dy, anchor] = OFF[p.lab ?? 's']}
      <g class="pt {p.kind}" class:gone={gone(p)} class:on={can(p)} class:sel={selected === p.id} class:hl={lit.has(p.id)}>
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        {#if p.kind === 'town'}
          <rect x={x - 2.2} y={y - 2.2} width="4.4" height="4.4" class="smk" role="button" tabindex={can(p) ? 0 : -1} aria-label={tip(p)} aria-disabled={!can(p)} onclick={() => pick(p)} onkeydown={(e) => keys(e, p)}><title>{tip(p)}</title></rect>
        {:else if p.badge}
          <circle cx={x} cy={y} r="4" class="smk" role="button" tabindex={can(p) ? 0 : -1} aria-label={tip(p)} aria-disabled={!can(p)} onclick={() => pick(p)} onkeydown={(e) => keys(e, p)}><title>{tip(p)}</title></circle>
          <text x={x} y={y + 1.3} class="bd" text-anchor="middle" pointer-events="none">{p.badge}</text>
        {:else}
          <rect x={x - 1.6} y={y - 1.6} width="3.2" height="3.2" class="smk" role="button" tabindex={can(p) ? 0 : -1} aria-label={tip(p)} aria-disabled={!can(p)} onclick={() => pick(p)} onkeydown={(e) => keys(e, p)}><title>{tip(p)}</title></rect>
        {/if}
        {#if !p.nolab && ((p.kind === 'town' && !p.badge) || zoomedIn || selected === p.id || lit.has(p.id))}
          <text x={x + dx} y={y + dy} text-anchor={anchor} class="lb" pointer-events="none">{p.lbl ?? p.name}</text>
        {/if}
      </g>
    {/each}
  </svg>
</div>

<style>
  .bar { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; margin-bottom: 6px; }
  .bar .chip { min-width: 36px; }
  .hint { font-size: 12px; }
  .wrap { border: 1px solid var(--line); border-radius: 10px; overflow: hidden; background: #1c8fb5; }
  .wrap.city { background: #78c850; }
  svg { display: block; width: 100%; height: auto; touch-action: manipulation; user-select: none; -webkit-user-select: none; }
  svg.grab { cursor: grab; touch-action: none; }
  /* the town-map palette (after the Let's Go Kanto map) */
  .bg, .px .deep { fill: #1f97c4; }
  .px .shallow { fill: #3fb9d8; }
  .px .lane { fill: #7fd6ea; }
  .px .coast { fill: #a8e070; }
  .px .grass { fill: #78c850; }
  .px .field { fill: #98d860; }
  .px .forest { fill: #4f9e3e; }
  .px .road { fill: #f8c060; }
  .px .roadedge { fill: #e09840; }
  /* places that are not in the game being shown: gray ghosts */
  .px .gland { fill: #8f9aa0; }
  .px .groad { fill: #c3cbd0; }
  .px .groadedge { fill: #aab3b8; }
  .ln { fill: none; stroke: transparent; stroke-width: 2; stroke-linecap: square; stroke-linejoin: miter; }
  .sea .ln { stroke: transparent; }
  .hit { fill: none; stroke: transparent; stroke-width: 5; stroke-linecap: round; stroke-linejoin: round; }
  .rt.on .hit { cursor: pointer; }
  .rt.on:hover .ln { stroke: #fff4; }
  .rt.hl .ln { stroke: #ffd84a; stroke-width: 2.2; }
  .rt.sel .ln { stroke: #5b7cff; stroke-width: 2.6; }
  .rn { font-size: 2.6px; font-weight: 800; fill: #fff; text-anchor: middle; paint-order: stroke; stroke: #7a4a10; stroke-width: 0.7px; }
  .sea .rn { stroke: #11577a; }
  .rt:not(.on) .rn { fill: #ffffffaa; }
  .smk { fill: #a8b0a0; stroke: #fff; stroke-width: 0.45; }
  .town .smk { fill: #c86060; stroke: #f6c8c8; }
  .place .smk { fill: #7aa070; stroke: #d8ecd0; }
  .town.on .smk { fill: #e83838; stroke: #ffd0d0; cursor: pointer; }
  .place.on .smk { fill: #30b040; stroke: #c8ffc8; cursor: pointer; }
  .pt.gone .smk, .town.gone .smk, .place.gone .smk { fill: #6f7a80; stroke: #cfd6da; stroke-dasharray: 0.9 0.7; cursor: not-allowed; }
  .pt.gone .lb { fill: #d3dadd; stroke: #3b4549; }
  .rt.gone .rn { fill: #e5eaec; stroke: #5d686d; }
  .pt.hl .smk { fill: #ffd84a; stroke: #fff6c8; }
  .pt.sel .smk { fill: #5b7cff; stroke: #fff; stroke-width: 0.7; }
  .lb { font-size: 2.6px; font-weight: 700; fill: #fff; paint-order: stroke; stroke: #173a1a; stroke-width: 0.8px; }
  .town .lb { font-size: 3.1px; font-weight: 800; }
  .pt.hl .lb { fill: #ffe680; }
  .pt.sel .lb { fill: #dfe6ff; }
  .tun { fill: none; stroke: #30b040; stroke-width: 0.8; stroke-linejoin: round; }
  .dc { fill: none; stroke: #2f6e2a; stroke-width: 0.8; }
  .dc.wall { fill: #78c85066; stroke: #c9a46a; stroke-width: 1.2; }
  .dc.water { fill: #3fb9d8; stroke: #1f97c4; stroke-width: 0.6; }
  .dl { font-size: 2.8px; fill: #fff; font-weight: 800; letter-spacing: 0.05em; paint-order: stroke; stroke: #11577a; stroke-width: 0.8px; }
  .bd { font-size: 3.8px; font-weight: 800; fill: #fff; }
  .pt.hl .bd, .pt.sel .bd { fill: #0b1020; }
  [role='button']:focus-visible { outline: none; stroke: #fff; stroke-width: 0.8; }
</style>
