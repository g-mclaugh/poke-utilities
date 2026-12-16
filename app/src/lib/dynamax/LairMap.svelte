<script lang="ts">
  import { ROW_SIZES, FORKS, isFilled, type RouteEvent, type RouteStage } from './types';
  import { TCOL } from '#lib/types';

  /**
   * The lair as the game and the console draw it: bottom to top, 2 paths into fight 1, then 4, then 4, then the boss; a line for every
   * connection with the encounter on it, and a diamond where a crossroads makes you choose again. The same picture is used read-only for a
   * room and as the editor for a solo run (tap a path to edit it, tap a line's badge to change its encounter).
   */
  let { stages, best = null, selected = null, onselect, onedge, onpost }: {
    stages: RouteStage[];
    /** the advised path per row (index into the row), if any */
    best?: number[] | null;
    selected?: [number, number] | null;
    onselect?: (f: number, k: number) => void;
    /** tap on a connection's badge: from row f (-1 = start), path k, to path j */
    onedge?: (f: number, k: number, j: number) => void;
    onpost?: (f: number, k: number) => void;
  } = $props();

  const W = 400, H = 560, TOP = 46, BOT = 520;
  const rowY = (f: number) => BOT - 36 - f * ((BOT - 36 - TOP) / 3);
  const x = (f: number, k: number) => ((k + 0.5) / ROW_SIZES[f]) * W;
  const EV: Record<string, string> = { berries: '🍓', scientist: '🧪', backpacker: '🎒' };
  const edit = $derived(!!onedge);

  type Line = { id: string; x1: number; y1: number; x2: number; y2: number; ev: RouteEvent | null; tap: () => void; state: string };
  const lines = $derived.by((): Line[] => {
    const out: Line[] = [];
    const chosen = (f: number) => stages[f]?.chosen ?? null;
    // start -> fight 1
    for (let j = 0; j < 2; j++) out.push({ id: `s${j}`, x1: W / 2, y1: BOT, x2: x(0, j), y2: rowY(0), ev: stages[0]?.options[j]?.event ?? null, tap: () => onedge?.(-1, 0, j), state: chosen(0) === j ? 'taken' : chosen(0) != null ? 'off' : '' });
    for (let f = 0; f < 3; f++) {
      for (let k = 0; k < ROW_SIZES[f]; k++) {
        const o = stages[f]?.options[k];
        const known = (o?.links ?? []).length > 0;
        const js = known ? o!.links! : Array.from({ length: ROW_SIZES[f + 1] }, (_, j) => j);
        const x1 = x(f, k), y1 = rowY(f), cy = (rowY(f) + rowY(f + 1)) / 2;
        const took = chosen(f) === k, bestHere = best?.[f] === k;
        const base = took ? 'open' : chosen(f) != null ? 'off' : bestHere ? 'best' : '';
        if (o?.cross && f < 2) {
          out.push({ id: `p${f}-${k}`, x1, y1, x2: x1, y2: cy, ev: o.post ?? null, tap: () => onpost?.(f, k), state: took ? 'taken' : base });
          for (const j of js) out.push({ id: `l${f}-${k}-${j}`, x1, y1: cy, x2: x(f + 1, j), y2: rowY(f + 1), ev: o.linkEvents?.[j] ?? null, tap: () => onedge?.(f, k, j), state: took && chosen(f + 1) === j ? 'taken' : base });
        } else for (const j of js) {
          const state = took && chosen(f + 1) === j ? 'taken' : known ? base : base || 'guess';
          out.push({ id: `l${f}-${k}-${j}`, x1, y1, x2: x(f + 1, j), y2: rowY(f + 1), ev: f === 2 ? (o?.linkEvents?.[0] ?? null) : o?.linkEvents?.[j] ?? null, tap: () => onedge?.(f, k, f === 2 ? 0 : j), state });
        }
      }
    }
    return out;
  });
  const crosses = $derived(stages.flatMap((st, f) => (f < 2 ? st.options.map((o, k) => (o?.cross ? { f, k } : null)).filter((c) => c) as { f: number; k: number }[] : [])));
  const label = (f: number, k: number) => {
    const o = stages[f]?.options[k];
    return f === FORKS - 1 ? 'BOSS' : o?.type ? o.type.slice(0, 3).toUpperCase() : '?';
  };
</script>

<svg viewBox="0 0 {W} {H}" role="img" aria-label="Lair map, drawn from the bottom up" class:edit>
  {#each lines as l (l.id)}
    <line x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} class="ln {l.state}" />
  {/each}
  {#each crosses as c (c.f + '-' + c.k)}
    {@const cy = (rowY(c.f) + rowY(c.f + 1)) / 2}
    <rect x={x(c.f, c.k) - 9} y={cy - 9} width="18" height="18" transform="rotate(45 {x(c.f, c.k)} {cy})" class="xr"><title>Crossroads: you choose a path again here</title></rect>
  {/each}
  {#each lines as l (l.id + 'e')}
    {#if l.ev || edit}
      {@const mx = (l.x1 + l.x2) / 2}
      {@const my = (l.y1 + l.y2) / 2}
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <g class="bd" class:set={!!l.ev} class:tappable={edit} onclick={() => l.tap()} onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && l.tap()} role={edit ? 'button' : undefined} tabindex={edit ? 0 : undefined} aria-label={edit ? 'Encounter on this path: tap to change' : undefined}>
        <circle cx={mx} cy={my} r="11" />
        <text x={mx} y={my + 5} text-anchor="middle" font-size={l.ev ? 13 : 12}>{l.ev ? EV[l.ev] : '+'}</text>
      </g>
    {/if}
  {/each}
  <text x={W / 2} y={H - 4} text-anchor="middle" class="start">▲ START</text>
  {#each [0, 1, 2, 3] as f}
    {#each Array(ROW_SIZES[f]) as _, k}
      {@const o = stages[f]?.options[k]}
      {@const tk = f < 3 && stages[f]?.chosen === k}
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <g class="nd" class:took={tk} class:bestn={best?.[f] === k && stages[f]?.chosen == null} class:sel={selected?.[0] === f && selected?.[1] === k}
         onclick={() => onselect?.(f, k)} onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && onselect?.(f, k)} role={onselect ? 'button' : undefined} tabindex={onselect ? 0 : undefined}
         aria-label={`${f === 3 ? 'Boss' : `Fight ${f + 1} path ${'ABCD'[k]}`}${o?.type ? ', ' + o.type : ', not set'}`}>
        <circle cx={x(f, k)} cy={rowY(f)} r={f === 3 ? 30 : 26} fill={o && isFilled(o) && o.type ? TCOL[o.type] : '#33405f'} />
        <text x={x(f, k)} y={rowY(f) + 4} text-anchor="middle" font-size={f === 3 ? 13 : 12} font-weight="800" fill="#0b1020">{label(f, k)}</text>
        {#if f < 3}<text x={x(f, k)} y={rowY(f) - 31} text-anchor="middle" font-size="10" fill="#94a3b8">{'ABCD'[k]}</text>{/if}
      </g>
    {/each}
  {/each}
</svg>

<style>
  svg { width: 100%; max-width: 460px; height: auto; display: block; margin: 0 auto; touch-action: manipulation; }
  .ln { stroke: #3b4a73; stroke-width: 3; }
  .ln.guess { stroke: #2a3555; stroke-dasharray: 4 5; }
  .ln.best { stroke: #34d399; }
  .ln.open { stroke: #818cf8; }
  .ln.taken { stroke: #facc15; stroke-width: 5; }
  .ln.off { stroke: #222c47; stroke-dasharray: 3 4; }
  .xr { fill: #0b1020; stroke: #94a3b8; stroke-width: 2; }
  .nd circle { stroke: #0b1020; stroke-width: 3; }
  .nd.took circle { stroke: #facc15; stroke-width: 5; }
  .nd.bestn circle { stroke: #34d399; stroke-width: 5; }
  .nd.sel circle { stroke: #fff; stroke-width: 5; }
  .nd[role='button'] { cursor: pointer; }
  .nd[role='button']:focus-visible circle { stroke: #fff; }
  .bd circle { fill: #0b1020; stroke: #3b4a73; stroke-width: 2; }
  .bd.set circle { stroke: #94a3b8; }
  .bd text { fill: #94a3b8; }
  .bd.tappable { cursor: pointer; }
  .bd.tappable:hover circle { stroke: #fff; }
  .start { fill: #94a3b8; font-size: 12px; font-weight: 700; }
</style>
