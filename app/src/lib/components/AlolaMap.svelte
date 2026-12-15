<script lang="ts">
  import { asset } from '#lib/config';
  import { ALOLA_ISLANDS, ALOLA_WHOLE } from '#lib/regional/alolaMap';
  /**
   * The Alola map for Sun / Moon and Ultra Sun / Ultra Moon: the game's own map art (Bulbagarden Archives) with one clickable
   * region per area, traced from the yellow outline the game draws round that area. The whole map picks an island; an island shows its areas.
   * Several places share one outline (Route 2 holds the Cemetery and the Berry Fields); tapping that region again steps through them.
   */
  let { game, selected = null, lit = new Set<string>(), active, names, onpick }: {
    game: 'sm' | 'usum'; selected?: string | null; lit?: Set<string>; active: Set<string>; names: Record<string, string>; onpick: (id: string) => void;
  } = $props();
  const ISLES = [['melemele', 'Melemele'], ['akala', 'Akala'], ['ulaula', "Ula'ula"], ['poni', 'Poni']] as const;
  const islandOf = (id: string | null) => ISLES.find(([k]) => id && ALOLA_ISLANDS[k].some((r) => r.ids.includes(id)))?.[0] ?? null;
  let isl = $state<string | null>(null);
  // open the island of the picked place (from the list or the search); an island-less place (Aether Paradise) goes back to the whole map
  $effect(() => { if (selected) isl = islandOf(selected); });
  const regions = $derived(isl ? ALOLA_ISLANDS[isl] : []);
  const anyLit = (ids: string[]) => ids.some((i) => lit.has(i));
  const islandLit = (k: string) => ALOLA_ISLANDS[k].some((r) => anyLit(r.ids));
  function pickRegion(ids: string[]) {
    const ok = ids.filter((i) => active.has(i));
    if (!ok.length) return;
    const at = selected ? ok.indexOf(selected) : -1;
    onpick(ok[(at + 1) % ok.length]);
  }
  const keys = (e: KeyboardEvent, f: () => void) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); f(); } };
  const label = (ids: string[]) => ids.map((i) => names[i] ?? i).join(' · ');
  const img = $derived(isl ? `assets/maps/alola-${isl}.png` : `assets/maps/alola-${game}.png`);
  const size = $derived(isl ? [320, 240] : [400, 240]);
  /** an island view is cropped to its areas (the rest of the frame is sea), kept at 4:3 */
  const view = $derived.by(() => {
    if (!isl) return `0 0 ${size[0]} ${size[1]}`;
    const xs: number[] = [], ys: number[] = [];
    for (const r of regions) for (const q of r.pts.split(' ')) { const [x, y] = q.split(',').map(Number); xs.push(x); ys.push(y); }
    let w = Math.max(...xs) - Math.min(...xs) + 24, h = Math.max(...ys) - Math.min(...ys) + 24;
    if (w / h > 4 / 3) h = (w * 3) / 4; else w = (h * 4) / 3;
    const cx = (Math.max(...xs) + Math.min(...xs)) / 2, cy = (Math.max(...ys) + Math.min(...ys)) / 2;
    const x = Math.min(320 - w, Math.max(0, cx - w / 2)), y = Math.min(240 - h, Math.max(0, cy - h / 2));
    return `${x.toFixed(1)} ${y.toFixed(1)} ${w.toFixed(1)} ${h.toFixed(1)}`;
  });
</script>

{#if isl}<div class="bar"><button class="chip" type="button" onclick={() => (isl = null)}>← Whole map</button>
  {#each ISLES as [k, n] (k)}<button class="chip" class:on={k === isl} class:lit={islandLit(k)} type="button" onclick={() => (isl = k)}>{n}</button>{/each}</div>{/if}
<div class="wrap">
  <svg viewBox={view} role="group" aria-label="Alola map">
    <image href={asset(img)} x="0" y="0" width={size[0]} height={size[1]} />
    {#if isl}
      {#each regions as r, i (i)}
        {@const on = r.ids.some((x) => active.has(x))}
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <polygon points={r.pts} class="reg" class:off={!on} class:sel={!!selected && r.ids.includes(selected)} class:hl={on && anyLit(r.ids)} role="button" tabindex={on ? 0 : -1} aria-label={label(r.ids)}
          onclick={() => pickRegion(r.ids)} onkeydown={(e) => keys(e, () => pickRegion(r.ids))}><title>{label(r.ids)}{on ? '' : ' (no wild Pokémon)'}</title></polygon>
      {/each}
    {:else}
      {#each ISLES as [k, n] (k)}
        <!-- svelte-ignore a11y_click_events_have_key_events -->
        <polygon points={ALOLA_WHOLE[k]} class="reg" class:hl={islandLit(k)} role="button" tabindex="0" aria-label="{n} island" onclick={() => (isl = k)} onkeydown={(e) => keys(e, () => (isl = k))}><title>{n}</title></polygon>
      {/each}
      {#each [['aether', 'aetherparadise', 'Aether Paradise'], ['pelago', 'pokepelago', 'Poké Pelago']] as [k, id, n] (k)}
        {#if ALOLA_WHOLE[k]}
          <!-- svelte-ignore a11y_click_events_have_key_events -->
          <polygon points={ALOLA_WHOLE[k]} class="reg" class:off={!active.has(id)} class:sel={selected === id} class:hl={lit.has(id)} role="button" tabindex={active.has(id) ? 0 : -1} aria-label={n}
            onclick={() => active.has(id) && onpick(id)} onkeydown={(e) => keys(e, () => active.has(id) && onpick(id))}><title>{n}</title></polygon>
        {/if}
      {/each}
      {#each ISLES as [k, n], i (k)}<text x={[145, 258, 342, 48][i]} y={[16, 8, 232, 160][i]} text-anchor="middle">{n}</text>{/each}
    {/if}
  </svg>
</div>

<style>
  .bar { display: flex; flex-wrap: wrap; gap: 4px; margin-bottom: 6px; }
  .wrap { max-width: 640px; line-height: 0; }
  svg { width: 100%; height: auto; display: block; border-radius: 10px; }
  .reg { fill: rgba(255, 255, 255, 0.04); stroke: rgba(255, 255, 255, 0.7); stroke-width: 1.5; stroke-dasharray: 5 3; cursor: pointer; vector-effect: non-scaling-stroke; }
  .reg:hover { fill: rgba(124, 156, 255, 0.4); }
  .reg:focus { outline: none; }
  .reg:focus-visible { stroke: #fff; stroke-dasharray: none; }
  .reg.off { fill: rgba(150, 150, 150, 0.12); stroke: rgba(255, 255, 255, 0.3); cursor: default; }
  .reg.hl { fill: rgba(255, 213, 74, 0.55); stroke: var(--gold); stroke-dasharray: none; }
  .reg.sel { stroke: var(--acc); stroke-width: 3; stroke-dasharray: none; fill: rgba(124, 156, 255, 0.3); }
  .reg.sel.hl { stroke: var(--gold); fill: rgba(255, 213, 74, 0.55); }
  text { font: 700 13px sans-serif; fill: #fff; stroke: #0b1020; stroke-width: 3px; paint-order: stroke; pointer-events: none; }
</style>
