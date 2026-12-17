<script lang="ts">
  import { VIEWS, VIEW_ORDER } from './model';
  import type { Dex } from './dex.svelte';
  import { resolve } from '$app/paths';
  let { dex }: { dex: Dex } = $props();
  const fmt = (n: number) => n.toLocaleString('en-US');
  const strip = (s: string) => (dex.kind === 'reg' ? s.replace(/^Shiny /, '') : s);
</script>

<div class="views" role="tablist" aria-label="Dex views">
  {#each VIEW_ORDER as id (id)}
    {@const v = VIEWS.find((x) => x.id === id)!}
    {@const c = dex.viewCounts(id)}
    <button type="button" class="vt" role="tab" aria-selected={id === dex.view} onclick={() => dex.setView(id)}>
      <div class="n">{strip(v.label)}</div>
      <div class="c">{c ? `${fmt(c.caught)} / ${fmt(c.total)}` : '…'}</div>
      <div class="m">{#if c}{#each [[c.have / (c.total || 1), 'var(--gold)'], [c.game / (c.total || 1), 'var(--teal)'], [c.evo / (c.total || 1), 'var(--evo)']] as [w, col]}<i style="width:{(w as number) * 100}%;background:{col}"></i>{/each}{/if}</div>
    </button>
  {/each}
</div>
<p class="vdesc">{VIEWS.find((v) => v.id === dex.view)!.desc}</p>
{#if dex.view === 'lf' && dex.noGender.length}
  {@const n = dex.noGender.length}
  <p class="nog" role="status">{n} Pokémon in your collection {n === 1 ? 'has' : 'have'} no gender set, so {n === 1 ? 'it fills' : 'they fill'} neither {n === 1 ? 'its' : 'their'} ♂ nor ♀ slot here (the other dexes still count {n === 1 ? 'it' : 'them'}). <a href={resolve('/collection', {}) + '?gender=missing'}>Set {n === 1 ? 'its' : 'their'} gender in My collection →</a></p>
{/if}

<style>
  .views { position: sticky; top: var(--topbar-h, 52px); z-index: 20; display: flex; gap: 8px; overflow-x: auto; padding: 8px 0; margin: 0 0 4px; background: color-mix(in srgb, var(--bg) 92%, transparent); backdrop-filter: blur(8px); scrollbar-width: thin; }
  .vt { flex: 0 0 auto; min-width: 150px; text-align: left; padding: 11px 16px 12px; border-radius: 16px; border: 0; background: rgba(255,255,255,.06); color: var(--txt); font: inherit; cursor: pointer; transition: background .15s; }
  .vt:hover { background: rgba(255,255,255,.1); }
  .n { font-weight: 700; font-size: 14px; line-height: 1.2; }
  .c { font-size: 12px; color: var(--mut); margin-top: 2px; font-variant-numeric: tabular-nums; }
  .m { height: 4px; border-radius: 9px; background: var(--panel2); margin-top: 8px; overflow: hidden; display: flex; }
  .m i { display: block; height: 100%; }
  .vt[aria-selected='true'] { background: var(--acc); color: #fff; }
  .vt[aria-selected='true'] .c { color: #ece8ff; }
  .vt[aria-selected='true'] .m { background: rgba(255,255,255,.25); }
  @media (max-width: 800px) { .views { position: static; } }
  .vdesc { color: var(--mut); font-size: 13px; margin: 2px 0 12px; }
  .nog { font-size: 13px; margin: -4px 0 12px; padding: 8px 12px; border-radius: 12px; background: color-mix(in srgb, var(--gold, #ffc83d) 14%, var(--panel)); }
</style>
