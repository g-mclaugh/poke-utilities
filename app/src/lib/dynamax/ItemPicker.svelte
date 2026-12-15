<script lang="ts">
  import { ITEMS, ITEM_BY_NAME } from './items';
  import { norm } from '#lib/types';
  let { chosen, onchange, max = 5 }: { chosen: string[]; onchange: (n: string[]) => void; max?: number } = $props();
  let q = $state('');
  let open = $state(false);
  const hits = $derived.by(() => {
    const v = norm(q);
    return ITEMS.filter((i) => !chosen.includes(i.name) && (!v || norm(i.name).includes(v))).slice(0, v ? 8 : 0);
  });
  function add(n: string) { if (chosen.length < max) onchange([...chosen, n]); q = ''; open = false; }
</script>

<div class="ip">
  <div class="dm-row" style="margin-bottom:6px">
    {#each chosen as n}
      <button type="button" class="dm-btn sm on" title={ITEM_BY_NAME.get(n)?.text} onclick={() => onchange(chosen.filter((x) => x !== n))}>{n} ✕</button>
    {/each}
    {#if !chosen.length}<span class="dm-note">Add up to {max} items you are offered.</span>{/if}
  </div>
  {#if chosen.length < max}
    <input type="search" bind:value={q} placeholder="Search an item…" autocomplete="off" aria-label="Search a held item"
      onfocus={() => (open = true)} oninput={() => (open = true)} onblur={() => setTimeout(() => (open = false), 150)}
      onkeydown={(e) => e.key === 'Enter' && hits[0] && add(hits[0].name)} />
    {#if open && hits.length}
      <ul role="listbox">
        {#each hits as i (i.name)}
          <li role="option" aria-selected="false"><button type="button" onmousedown={(e) => { e.preventDefault(); add(i.name); }} onclick={() => add(i.name)}><b>{i.name}</b><span class="dm-note"> · {i.text}</span></button></li>
        {/each}
      </ul>
    {/if}
  {/if}
</div>

<style>
  .ip { position: relative; }
  input { width: 100%; box-sizing: border-box; padding: 9px 11px; border-radius: 10px; border: 1px solid var(--line); background: var(--deep); color: var(--txt); }
  ul { position: absolute; z-index: 30; left: 0; right: 0; top: calc(100% + 4px); margin: 0; padding: 4px; list-style: none; background: var(--panel); border: 1px solid var(--line); border-radius: 10px; box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5); max-height: 320px; overflow: auto; }
  li button { all: unset; display: block; width: 100%; box-sizing: border-box; padding: 7px 9px; border-radius: 8px; cursor: pointer; }
  li button:hover, li button:focus-visible { background: var(--hover); }
</style>
