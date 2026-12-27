<script lang="ts">
  import { layoutLair, type LairInput, type LairMark } from './lair';
  import { TCOL } from '#lib/types';
  import { asset } from '#lib/config';
  import type { RouteEvent } from './types';
  import { nodeLetter } from './letters';
  import Sprite from './Sprite.svelte';

  /**
   * Paints the shared lair layout (lair.ts: the same code that draws the console's map). Read-only for a room; for a solo run `onselect`
   * and `onmark` make the paths and the encounter badges tappable. `startEvents` are the encounters on the two lines out of the start.
   */
  let { input, selected = null, selectedCross = null, startEvents = null, onselect, onmark, onstart, oncross, spriteOf }: {
    /** the sprite file of the species set on a path, if any (shown instead of the type icon) */
    spriteOf?: (f: number, k: number) => string | null;
    input: LairInput;
    selected?: [number, number] | null;
    selectedCross?: number | null;
    oncross?: (id: number) => void;
    startEvents?: (RouteEvent | null)[] | null;
    onselect?: (f: number, k: number) => void;
    onmark?: (m: LairMark) => void;
    onstart?: (j: number) => void;
  } = $props();

  const W = 400, H = 560;
  const edit = $derived(!!onmark);
  const lay = $derived(layoutLair(input, { W, H, pad: 30, slots: edit }));
  const EV: Record<string, string> = { berries: '🍓', scientist: '🧪', backpacker: '🎒' };
  const node = (f: number, k: number) => lay.nodes.find((n) => n.f === f && n.k === k)!;
  const xguides = $derived(!edit ? [] : lay.crosses.filter((c) => !c.to.length).flatMap((c) => lay.nodes.filter((m) => m.f === 2).map((m) => ({ x1: c.x, y1: c.y, x2: m.x, y2: m.y }))));
  const boss = $derived(lay.nodes.find((n) => n.f === 3)!);
  // a path whose way on is not known yet gets a faint guide line, so the editor never shows loose dots
  const guides = $derived(!edit ? [] : [
    ...lay.nodes.filter((n) => n.f === 0 && !(input.links?.[0]?.[n.k]?.length)).flatMap((n) => lay.nodes.filter((m) => m.f === 1).map((m) => ({ x1: n.x, y1: n.y, x2: m.x, y2: m.y }))),
    ...lay.nodes.filter((n) => n.f === 2 && !(input.links?.[2]?.[n.k]?.length)).map((n) => ({ x1: n.x, y1: n.y, x2: boss.x, y2: boss.y }))
  ]);
  const startY = H - 12, startX = (W + 30 - 10) / 2 + 0;
  const label = (f: number, t: string | null) => (f === 3 ? 'BOSS' : t ? t.slice(0, 3).toUpperCase() : '?');
</script>

<svg viewBox="0 0 {W} {H}" role="img" aria-label="Lair map, drawn from the bottom up" class:edit>
  {#each guides as g}<line {...g} class="ln guess" />{/each}
  {#each xguides as g}<line {...g} class="ln guess" />{/each}
  {#each lay.segments as s}<line x1={s.x1} y1={s.y1} x2={s.x2} y2={s.y2} class="ln" class:lit={s.lit} class:walked={s.walked} />{/each}
  {#each [0, 1] as j}<line x1={startX} y1={startY - 14} x2={node(0, j).x} y2={node(0, j).y} class="ln" class:walked={input.chosen?.[0] === j} />{/each}
  {#each lay.crosses as c}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <g class="xg" class:sel={selectedCross === c.id} onclick={() => oncross?.(c.id)} onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && oncross?.(c.id)} role={oncross ? 'button' : undefined} tabindex={oncross ? 0 : undefined} aria-label={`Crossroads ${c.id + 1}`}>
      <rect x={c.x - 14} y={c.y - 14} width="28" height="28" transform="rotate(45 {c.x} {c.y})" class="xr"><title>Crossroads {c.id + 1}: you choose a path again here</title></rect>
      <text x={c.x} y={c.y + 4} text-anchor="middle" font-size="12" font-weight="800" class="xn">{c.id + 1}</text>
    </g>
  {/each}
  {#each lay.marks as m}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <g class="bd" class:set={!!m.kind} class:tappable={edit} onclick={() => onmark?.(m)} onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && onmark?.(m)} role={edit ? 'button' : undefined} tabindex={edit ? 0 : undefined} aria-label={edit ? 'Encounter on this connection: tap to change' : undefined}>
      <circle cx={m.x} cy={m.y} r="11" />
      <text x={m.x} y={m.y + 5} text-anchor="middle" font-size="13">{m.kind ? EV[m.kind] ?? '•' : '+'}</text>
    </g>
  {/each}
  {#if edit}
    {#each [0, 1] as j}
      {@const sx = (startX + node(0, j).x) / 2}
      {@const sy = (startY - 14 + node(0, j).y) / 2}
      <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
      <g class="bd tappable" class:set={!!startEvents?.[j]} onclick={() => onstart?.(j)} onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && onstart?.(j)} role="button" tabindex="0" aria-label="Encounter on the way to path {nodeLetter(0, j)}: tap to change">
        <circle cx={sx} cy={sy} r="11" /><text x={sx} y={sy + 5} text-anchor="middle" font-size="13">{startEvents?.[j] ? EV[startEvents[j]!] : '+'}</text>
      </g>
    {/each}
  {/if}
  <rect x={startX - 30} y={startY - 12} width="60" height="22" rx="11" class="startn" />
  <text x={startX} y={startY + 3} text-anchor="middle" class="start">START</text>
  {#each lay.nodes as n (n.f + '-' + n.k)}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <g class="nd" class:took={n.taken} class:bestn={n.best && !n.taken} class:gone={n.gone} class:sel={selected?.[0] === n.f && selected?.[1] === n.k}
       onclick={() => onselect?.(n.f, n.k)} onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && onselect?.(n.f, n.k)} role={onselect ? 'button' : undefined} tabindex={onselect ? 0 : undefined}
       aria-label={`${n.f === 3 ? 'Boss' : `Fight ${n.f + 1} path ${nodeLetter(n.f, n.k)}`}${n.type ? ', ' + n.type : ', not set'}`}>
      <circle cx={n.x} cy={n.y} r={n.f === 3 ? 28 : 24} fill={n.type ? TCOL[n.type] ?? '#33405f' : '#33405f'} />
      {#if n.f < 3 && spriteOf?.(n.f, n.k)}
        <foreignObject x={n.x - 22} y={n.y - 22} width="44" height="44" style="pointer-events:none"><Sprite file={spriteOf(n.f, n.k)} size={44} shiny={false} /></foreignObject>
      {:else if n.f < 3 && n.type}
        <image href={asset(`types/${n.type}.png`)} x={n.x - 15} y={n.y - 15} width="30" height="30" />
      {:else}
        <text x={n.x} y={n.y + 4} text-anchor="middle" font-size={n.f === 3 ? 13 : 16} font-weight="800" fill="#0b1020">{label(n.f, n.type)}</text>
      {/if}
      {#if n.f < 3}<circle cx={n.x + 19} cy={n.y + 19} r="9" class="lt" /><text x={n.x + 19} y={n.y + 23} text-anchor="middle" font-size="11" font-weight="800" class="ltx">{nodeLetter(n.f, n.k)}</text>{/if}
    </g>
  {/each}
  {#each lay.ys as y, f}<text x="2" y={y + 4} class="rl">{['Fight 1', 'Fight 2', 'Fight 3', 'Boss'][f]}</text>{/each}
</svg>

<style>
  svg { width: 100%; max-width: 600px; height: auto; display: block; margin: 0 auto; touch-action: manipulation; user-select: none; -webkit-user-select: none; }
  .ln { stroke: #39405c; stroke-width: 3; opacity: .8; }
  .ln.guess { stroke: #2a3555; stroke-dasharray: 4 5; opacity: 1; stroke-width: 2; }
  .ln.lit { stroke: #22e06b; stroke-width: 6; stroke-dasharray: 2 11; stroke-linecap: round; opacity: 1; }
  .ln.walked { stroke: #fff; stroke-width: 5; opacity: 1; }
  .xr { fill: #2b3150; stroke: #8b93b8; stroke-width: 2; }
  .xn { fill: #e2e8f0; }
  .xg[role='button'] { cursor: pointer; }
  .xg.sel .xr { stroke: #facc15; stroke-width: 4; }
  .nd .lt { fill: #0b1020; stroke: #94a3b8; stroke-width: 1.5; }
  .nd .ltx { fill: #e2e8f0; stroke: none; }
  .nd circle { stroke: #0b1020; stroke-width: 3; }
  .nd.took circle { stroke: #fff; stroke-width: 5; }
  .nd.bestn circle { stroke: #22e06b; stroke-width: 5; }
  .nd.gone { opacity: .4; }
  .nd.sel circle { stroke: #facc15; stroke-width: 5; }
  .nd[role='button'] { cursor: pointer; }
  .bd circle { fill: #0b1020; stroke: #3b4a73; stroke-width: 2; }
  .bd.set circle { stroke: #94a3b8; }
  .bd text { fill: #94a3b8; }
  .bd.tappable { cursor: pointer; }
  .bd.tappable:hover circle { stroke: #fff; }
  .start, .rl { fill: #94a3b8; font-size: 11px; font-weight: 700; }
  .start { fill: #e2e8f0; letter-spacing: .08em; }
  .startn { fill: #26324f; stroke: #44537e; stroke-width: 1.5; }
</style>
