<script lang="ts">
  import { asset } from '#lib/config';
  import type { MapSpec } from '#lib/locator/map';
  /**
   * The Locator's interactive map. The whole-map view is an overview image with clickable region shapes; the zoomed view is an in-game map
   * screenshot with one clickable marker per place. Places and regions that match the searched Pokémon are lit gold.
   */
  /** A small numbered badge drawn above a marker (e.g. a raid den's number); `tone` picks its colour. */
  type Badge = { text: string; tone: 'common' | 'rare' | 'plain' };
  let { map, region, selectedLoc = null, litRegions = [], litLocs = new Set<string>(), badges = {}, selected = new Set<string>(), current = null, pan = false, onregion, onloc }: {
    map: MapSpec; region: string; selectedLoc?: string | null; litRegions?: string[]; litLocs?: Set<string>; badges?: Record<string, Badge[]>; selected?: Set<string>; current?: string | null; pan?: boolean; onregion: (r: string) => void; onloc: (id: string) => void;
  } = $props();
  let zoom = $state(true);
  const ov = $derived(map.overview);
  /** maps with no zoomed views (Let's Go, Hisui) are always the overview */
  const zoomable = $derived(Object.keys(map.regions).length > 0);
  const zoomed = $derived(zoomable && zoom ? (map.regions[region] ?? null) : null);
  const whole = $derived(ov.view ?? `0 0 ${ov.w} ${ov.h}`);
  const view = $derived(zoomed ? zoomed.view : zoomable && zoom ? (map.zoomBoxes?.[region] ?? whole) : whole);
  /** Pan and zoom (opt-in): wheel or the buttons zoom, dragging pans. `vb` is the current view box, null for the default. */
  let vb = $state<[number, number, number, number] | null>(null);
  let svgEl = $state<SVGSVGElement>();
  let drag: { x: number; y: number; vb: [number, number, number, number]; moved: boolean } | null = null;
  const box = (v: string) => v.split(/\s+/).map(Number) as [number, number, number, number];
  const shown = $derived(pan && vb ? vb.join(' ') : view);
  const MAXZOOM = 8;
  function zoomBy(f: number, fx = 0.5, fy = 0.5) {
    const b = vb ?? box(view), base = box(whole);
    const w = Math.min(base[2], Math.max(base[2] / MAXZOOM, b[2] / f)), h = w * (base[3] / base[2]);
    const x = Math.min(base[0] + base[2] - w, Math.max(base[0], b[0] + (b[2] - w) * fx)), y = Math.min(base[1] + base[3] - h, Math.max(base[1], b[1] + (b[3] - h) * fy));
    vb = w >= base[2] - 0.01 ? null : [x, y, w, h];
  }
  function onwheel(e: WheelEvent) {
    if (!pan || !svgEl || (!vb && !e.ctrlKey && !e.metaKey)) return; // page scrolling is only taken over once zoomed in, or with Ctrl
    e.preventDefault();
    const r = svgEl.getBoundingClientRect();
    zoomBy(e.deltaY < 0 ? 1.25 : 0.8, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
  }
  function down(e: PointerEvent) { if (pan && vb && e.button === 0) drag = { x: e.clientX, y: e.clientY, vb: [...vb], moved: false }; }
  function move(e: PointerEvent) {
    if (!drag || !svgEl) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    drag.moved = true;
    const r = svgEl.getBoundingClientRect(), base = box(whole), b = drag.vb;
    const x = Math.min(base[0] + base[2] - b[2], Math.max(base[0], b[0] - (dx / r.width) * b[2])), y = Math.min(base[1] + base[3] - b[3], Math.max(base[1], b[1] - (dy / r.height) * b[3]));
    vb = [x, y, b[2], b[3]];
  }
  function up() { if (drag?.moved) setTimeout(() => (drag = null)); else drag = null; }
  $effect(() => { const el = svgEl; if (!el || !pan) return; el.addEventListener('wheel', onwheel, { passive: false }); return () => el.removeEventListener('wheel', onwheel); });
  const swallow = (e: Event) => { if (drag?.moved) { e.stopPropagation(); e.preventDefault(); } };
  const ls = $derived(ov.labelSize ?? 24);
  const keys = (e: KeyboardEvent, f: () => void) => (e.key === 'Enter' || e.key === ' ') && f();
  const note = $derived(zoomed ? (map.notes?.[region] ?? map.note ?? '') : '');
</script>

{#if pan}<div class="bar">
  <button class="chip" type="button" onclick={() => zoomBy(1.5)} aria-label="Zoom in">+</button>
  <button class="chip" type="button" onclick={() => zoomBy(1 / 1.5)} aria-label="Zoom out">−</button>
  <button class="chip" type="button" onclick={() => (vb = null)} disabled={!vb}>Reset</button>
  <span class="mut" style="margin-left:6px">Ctrl + scroll or the buttons zoom; drag to move.</span>
</div>{/if}
{#if zoomable}<div class="bar">
  <button class="chip" type="button" onclick={() => (zoom = !zoom)}>{zoom ? 'Show whole map' : 'Zoom to region'}</button>
</div>{/if}
<div class="wrap" class:whole={zoomable && !zoom} class:wide={!zoomable} class:big={pan}>
  <svg bind:this={svgEl} viewBox={shown} role="group" aria-label={map.name} class:tiles={ov.variant === 'tiles'} class:px={ov.pixelated} class:pan={pan} class:grab={pan && !!vb} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} onclickcapture={swallow}>
    <defs>
      <pattern id="hatch" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <path d="M0 0H12V12H0Z" fill="rgba(12, 18, 38, 0.78)" />
        <path d="M0 0H5V12H0Z" fill="rgba(160, 170, 195, 0.35)" />
      </pattern>
    </defs>
    {#if zoomed}
      <image href={asset(zoomed.image)} x="0" y="0" width={zoomed.w} height={zoomed.h} />
      {#each zoomed.markers as k (k.id)}
        {#if k.wild}
          <!-- svelte-ignore a11y_click_events_have_key_events -->
          <circle cx={k.x} cy={k.y} r={17 * zoomed.u} class="zone dot" class:sel={selectedLoc === k.id} class:hl={litLocs.has(k.id)} role="button" tabindex="0" aria-label={k.name} onclick={() => onloc(k.id)} onkeydown={(e) => keys(e, () => onloc(k.id))}><title>{k.name}</title></circle>
        {:else}
          <circle cx={k.x} cy={k.y} r={9 * zoomed.u} class="dot gone" role="img" aria-label="{k.name} has no wild spawns listed"><title>{k.name}: no wild spawns listed</title></circle>
        {/if}
        {#if badges[k.id]?.length}
          {@const u = zoomed.u}
          {@const w = (t: string) => (t.length * 9 + 10) * u}
          {@const total = badges[k.id].reduce((a, b) => a + w(b.text) + 3 * u, -3 * u)}
          {#each badges[k.id] as b, i (i)}
            {@const x0 = k.x - total / 2 + badges[k.id].slice(0, i).reduce((a, c) => a + w(c.text) + 3 * u, 0)}
            <g class="badge {b.tone}" pointer-events="none">
              <rect x={x0} y={k.y - 41 * u} width={w(b.text)} height={19 * u} rx={5 * u} />
              <text x={x0 + w(b.text) / 2} y={k.y - 27.5 * u} text-anchor="middle" style:font-size="{14 * u}px" style:stroke-width="0">{b.text}</text>
            </g>
          {/each}
        {/if}
        <text x={k.x + (k.a === 'end' ? -22 : k.a === 'start' ? 22 : 0) * zoomed.u} y={k.a ? k.y + 5 * zoomed.u : k.y + (k.wild ? 31 : 24) * zoomed.u} text-anchor={k.a ?? 'middle'} dominant-baseline={k.a ? 'central' : 'auto'} class="il" style:font-size="{16 * zoomed.u}px" style:stroke-width="{4.5 * zoomed.u}px" class:sel={selectedLoc === k.id} class:hl={litLocs.has(k.id)} class:dim={!k.wild}>{k.name}</text>
      {/each}
    {:else}
      <image href={asset(ov.image)} x="0" y="0" width={ov.w} height={ov.h} />
      {#each current ? [...ov.shapes.filter((x) => x.id !== current), ...ov.shapes.filter((x) => x.id === current)] : ov.shapes as sh, i (i)}
        {#if sh.state === 'gone'}
          <!-- hover only: the place is not in this game -->
          {#if sh.rect}<rect x={sh.rect[0]} y={sh.rect[1]} width={sh.rect[2] - sh.rect[0]} height={sh.rect[3] - sh.rect[1]} class="reg gone" role="img" aria-label={sh.title ?? sh.name}><title>{sh.title ?? sh.name}</title></rect>{/if}
        {:else}
          {@const on = () => onregion(sh.id)}
          {@const cls = { off: sh.state === 'off', sel: region === sh.id || selected.has(sh.id), cur: current === sh.id, hl: sh.state !== 'off' && litRegions.includes(sh.id) }}
          <!-- svelte-ignore a11y_click_events_have_key_events -->
          {#if sh.path}<path d={sh.path} class="reg" class:off={cls.off} class:sel={cls.sel} class:hl={cls.hl} role="button" tabindex="0" aria-label={sh.name} onclick={on} onkeydown={(e) => keys(e, on)}><title>{sh.title ?? sh.name}</title></path>
          {:else if sh.points}<polygon points={sh.points} class="reg" class:off={cls.off} class:sel={cls.sel} class:hl={cls.hl} role="button" tabindex="0" aria-label={sh.name} onclick={on} onkeydown={(e) => keys(e, on)}><title>{sh.title ?? sh.name}</title></polygon>
          {:else if sh.ellipse}<ellipse cx={sh.ellipse[0]} cy={sh.ellipse[1]} rx={sh.ellipse[2]} ry={sh.ellipse[3]} class="reg" class:off={cls.off} class:sel={cls.sel} class:hl={cls.hl} role="button" tabindex="0" aria-label={sh.name} onclick={on} onkeydown={(e) => keys(e, on)}><title>{sh.title ?? sh.name}</title></ellipse>
          {:else if sh.rect}<rect x={sh.rect[0]} y={sh.rect[1]} width={sh.rect[2] - sh.rect[0]} height={sh.rect[3] - sh.rect[1]} class="reg" class:off={cls.off} class:sel={cls.sel} class:hl={cls.hl} class:cur={cls.cur} role="button" tabindex={sh.tab === false ? -1 : 0} aria-label={sh.name} onclick={on} onkeydown={(e) => keys(e, on)}><title>{sh.title ?? sh.name}</title></rect>{/if}
        {/if}
      {/each}
      {#if !zoomable || !zoom}
        {#each ov.shapes as sh, i (i)}{#if sh.label}<text x={sh.label[0]} y={sh.label[1]} text-anchor="middle" style:font-size="{ls}px" style:stroke-width="{ls / 4}px" class:sel={region === sh.id}>{sh.name}</text>{/if}{/each}
      {/if}
    {/if}
  </svg>
</div>
{#if note}<div class="mut">{note}</div>{/if}

<style>
  .bar { margin-bottom: 6px; }
  .wrap { max-width: 420px; line-height: 0; }
  .wrap.whole { max-width: 300px; }
  .wrap.wide { max-width: 640px; }
  .wrap.big { max-width: none; }
  svg.pan { touch-action: pan-y; }
  svg.grab { cursor: grab; }
  .bar { display: flex; align-items: center; gap: 4px; }
  svg.px image { image-rendering: pixelated; }
  .reg.off { fill: rgba(150, 150, 150, 0.12); }
  .reg.off:hover { fill: rgba(150, 150, 150, 0.35); stroke: #9aa3b8; }
  .reg.gone { fill: url(#hatch); cursor: default; stroke: transparent; }
  .reg.gone:hover { stroke: #cbd5e1; fill: url(#hatch); }
  .tiles .reg { fill: rgba(255, 255, 255, 0.02); stroke: transparent; stroke-dasharray: none; stroke-width: 3; }
  .tiles .reg:hover { fill: rgba(124, 156, 255, 0.35); stroke: var(--acc); }
  .tiles .reg.off:hover { fill: rgba(150, 150, 150, 0.35); stroke: #9aa3b8; }
  .tiles .reg.hl { fill: rgba(255, 213, 74, 0.55); stroke: var(--gold); }
  .tiles .reg.sel { stroke: var(--acc); stroke-width: 5; fill: rgba(124, 156, 255, 0.3); }
  .tiles .reg.sel.hl { stroke: var(--gold); stroke-width: 5; fill: rgba(255, 213, 74, 0.55); }
  .tiles .reg.cur, .tiles .reg.cur.hl { stroke: #ff4fa3; stroke-width: 7; fill: rgba(255, 79, 163, 0.5); }
  .tiles .reg.off.sel { stroke: #9aa3b8; fill: rgba(150, 150, 150, 0.3); }
  svg { width: 100%; height: auto; display: block; border-radius: 10px; }
  .mut { color: var(--mut); font-size: 12px; margin-top: 6px; }
  .reg, .zone { fill: rgba(255, 255, 255, 0.03); stroke: rgba(255, 255, 255, 0.65); stroke-width: 2; stroke-dasharray: 6 4; cursor: pointer; vector-effect: non-scaling-stroke; }
  .reg:hover, .zone:hover { fill: rgba(124, 156, 255, 0.35); }
  .reg:focus, .zone:focus { outline: none; }
  .reg:focus-visible, .zone:focus-visible { stroke: #fff; stroke-dasharray: none; }
  .reg.hl, .zone.hl { fill: rgba(255, 213, 74, 0.5); stroke: var(--gold); stroke-dasharray: none; }
  .reg.sel, .zone.sel { stroke: var(--acc); stroke-width: 3; stroke-dasharray: none; }
  .zone.hl.sel { stroke: var(--acc); }
  text { font: 700 24px sans-serif; fill: #fff; stroke: #0b1020; stroke-width: 6px; paint-order: stroke; pointer-events: none; }
  text.sel { fill: #ffd54a; }
  .dot { fill: rgba(255, 255, 255, 0.12); stroke-dasharray: none; }
  .dot.hl { fill: rgba(255, 213, 74, 0.55); }
  .dot.sel { fill: rgba(124, 156, 255, 0.5); }
  .dot.gone { fill: rgba(60, 70, 90, 0.7); stroke: rgba(255, 255, 255, 0.5); stroke-width: 1.5; cursor: default; vector-effect: non-scaling-stroke; }
  text.il { font-size: 16px; stroke-width: 4.5px; }
  text.il.dim { fill: #cfd6e6; font-weight: 500; }
  text.il.hl { fill: #ffd54a; }
  .badge rect { stroke: #0b1020; stroke-width: 1.5px; vector-effect: non-scaling-stroke; }
  .badge.common rect { fill: #e5484d; }
  .badge.rare rect { fill: #8e4ec6; }
  .badge.plain rect { fill: #2b3a63; stroke: #fff; }
  .badge text { fill: #fff; paint-order: normal; }
</style>
