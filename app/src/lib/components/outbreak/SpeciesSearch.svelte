<script lang="ts">
  import { norm } from '#lib/types';
  import type { ListEntry } from '#lib/outbreak/types';
  import type { Species } from '#lib/outbreak/types';
  import { isOwned } from '#lib/dex/stores';
  import Sprite from '../Sprite.svelte';

  let { list, species, value = '', onpick }: { list: ListEntry[]; species: Record<string, Species>; value?: string; onpick: (n: string) => void } = $props();
  let q = $state('');
  let open = $state(false);
  $effect(() => { q = value; });
  const rows = $derived.by(() => { const v = norm(q); return list.filter((e) => !v || e.n.includes(v)).slice(0, 80); });
</script>

<div class="sugg">
  <input type="text" bind:value={q} placeholder="Search e.g. Feebas, Gible, Dratini…" autocomplete="off" onfocus={() => (open = true)} oninput={() => (open = true)} onblur={() => setTimeout(() => (open = false), 150)} />
  {#if open}
    <div class="list">
      {#each rows as e (e.n)}
        <div class="sug" role="option" tabindex="-1" aria-selected="false" onmousedown={(ev) => { ev.preventDefault(); onpick(e.n); open = false; }}>
          <Sprite file={e.k ? species[e.k].shiny : null} /><span>{e.label}{#if e.k && $isOwned(e.dex, species[e.k].form)} <b style="color:var(--gold)">✓</b>{/if}</span><small>{e.k ? '#' + e.dex : ''}</small>
        </div>
      {:else}<div class="note" style="padding:8px">No outbreak species match.</div>{/each}
    </div>
  {/if}
</div>

<style>
  .sugg { position: relative; }
  input { width: 100%; padding: 9px 10px; border-radius: 8px; border: 1px solid var(--line); background: var(--panel2); color: var(--txt); }
  .list { position: absolute; z-index: 1000; left: 0; right: 0; background: var(--panel2); border: 1px solid var(--line); border-radius: 8px; max-height: 380px; overflow: auto; }
  .sug { display: flex; align-items: center; gap: 8px; padding: 4px 8px; cursor: pointer; }
  .sug:hover { background: var(--hover); }
  small { color: var(--mut); margin-left: auto; }
</style>
