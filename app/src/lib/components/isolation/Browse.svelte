<script lang="ts">
  import { cap, TCOL } from '#lib/types';
  import { browseByType, verName } from '#lib/isolation/engine';
  import type { IsoController } from '#lib/isolation/controller.svelte';
  import { TYPE_LIST } from '#lib/types';
  import { hideOwned, isOwned, useDex } from '#lib/dex/stores';
  import TypeChip from '../TypeChip.svelte';
  import Sprite from '../Sprite.svelte';
  import MonPeek from '#lib/components/MonPeek.svelte';
  import { svMon } from '#lib/peek';
  import type { RegionKey } from '#lib/outbreak/types';

  let { ctl }: { ctl: IsoController } = $props();
  const REGN: Record<RegionKey, string> = { paldea: 'Paldea', kitakami: 'Kitakami', terarium: 'Blueberry' };
  const LIM = 6;
  const T = $derived(ctl.browse);
  const rows = $derived((T ? browseByType(ctl.app, ctl.idx, ctl.ctxFor(), T) : []).filter((r) => !($useDex && $hideOwned && $isOwned(r.dex, ctl.app.species[r.k].form))));
  const iso = $derived(rows.filter((r) => r.iso));
  const near = $derived(rows.filter((r) => !r.iso));
  const all = $derived(ctl.browseAll === T);
  const shown = $derived(all ? rows.length : Math.min(LIM, rows.length));
  const isoS = $derived(iso.slice(0, shown));
  const nearS = $derived(near.slice(0, Math.max(0, shown - iso.length)));
</script>

<details style="margin-top:10px">
  <summary><b>Browse Pokémon by sandwich type</b></summary>
  <div class="note" style="margin:4px 0">Already have a sandwich effect running (e.g. after a shiny)? Pick its type to see what you can still hunt with it. Uses the version and time of day above.</div>
  {#if $useDex}<label class="ck"><input type="checkbox" checked={$hideOwned} onchange={(e) => hideOwned.set(e.currentTarget.checked)} /> Hide Pokémon I already have</label>{/if}
  <div>{#each TYPE_LIST as t (t)}<button class="tbtn" class:on={T === t} onclick={() => ctl.toggleBrowse(t)}><TypeChip {t} /></button>{/each}</div>
  {#if T}
    <h2>{cap(T)} sandwich · {verName(ctl.ver)}</h2>
    {#snippet row(r: (typeof rows)[number])}
      <div class="bt" role="button" tabindex="0" onclick={() => ctl.setTarget(r.n, T)} onkeydown={(e) => e.key === 'Enter' && ctl.setTarget(r.n, T)}>
        <MonPeek mark={false} mon={svMon(ctl.app.species[r.k])}><Sprite file={ctl.app.species[r.k].shiny} size={40} /></MonPeek>
        <div class="meta"><b>{cap(ctl.app.species[r.k].name)}</b>{#if $isOwned(r.dex, ctl.app.species[r.k].form)} <b style="color:var(--gold)">✓ owned</b>{/if} <small>#{r.dex}</small> {#each ctl.app.species[r.k].types.filter((x) => x !== T) as t}<TypeChip {t} />{' '}{/each}<br />
          {#if r.iso}<span style="color:var(--gold)">✔ Isolated · {r.iso} spot{r.iso > 1 ? 's' : ''}</span>{:else}<span style="color:#fb923c">⚠ Shares with {r.comps.join(', ') || r.mn + ' other'}</span>{/if}
          <small>· {r.regs.map((g) => REGN[g]).join(', ')}</small></div>
      </div>
    {/snippet}
    {#if iso.length}<div class="note">{iso.length} Pokémon you can fully isolate:</div>{#each isoS as r (r.n)}{@render row(r)}{/each}
    {:else}<div class="note">No fully isolatable Pokémon of this type in this version/time.</div>{/if}
    {#if nearS.length}<div class="note" style="margin-top:8px">{near.length} more share the spot with 1–2 others:</div>{#each nearS as r (r.n)}{@render row(r)}{/each}{/if}
    {#if rows.length > LIM}<button class="more" onclick={() => (ctl.browseAll = all ? null : T)}>{all ? 'Show fewer' : 'Show all ' + rows.length}</button>{/if}
  {/if}
</details>

<style>
  .tbtn { border: 0; background: none; padding: 0; margin: 2px; cursor: pointer; border-radius: 999px; }
  .tbtn.on { outline: 2px solid var(--gold); }
  .bt { display: flex; gap: 8px; align-items: center; padding: 5px 6px; border: 1px solid var(--line); border-radius: 8px; margin: 4px 0; background: var(--panel2); cursor: pointer; }
  .bt:hover { border-color: var(--gold); }
  .bt :global(img) { width: 40px; height: 40px; flex: none; }
  .meta { min-width: 0; flex: 1; font-size: 12px; }
  .more { width: 100%; margin: 6px 0; padding: 7px; border: 1px solid var(--line); background: var(--panel); color: var(--txt); border-radius: 8px; cursor: pointer; }
</style>
