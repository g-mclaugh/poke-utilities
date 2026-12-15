<script lang="ts">
  import { norm } from '#lib/types';
  import MonBadge from './MonBadge.svelte';
  import { displayName } from './calc';
  import type { Advisor } from './advisor';
  import type { Mon } from './types';

  let { advisor, value, onpick, placeholder = 'Search a Pokémon…', pool = 'rentals', autofocus = false }: {
    advisor: Advisor; value: string | null; onpick: (id: string | null) => void; placeholder?: string; pool?: 'rentals' | 'bosses' | 'all'; autofocus?: boolean;
  } = $props();
  let inp = $state<HTMLInputElement | undefined>();
  $effect(() => { if (autofocus && inp) { inp.focus(); open = true; } });
  let q = $state('');
  let open = $state(false);
  const list = $derived<Mon[]>(pool === 'bosses' ? advisor.d.bosses : pool === 'all' ? [...advisor.d.rentals, ...advisor.d.bosses] : advisor.d.rentals);
  const hits = $derived.by(() => {
    const v = norm(q);
    return (v ? list.filter((m) => norm(displayName(m)).includes(v) || String(m.dex) === q.trim()) : []).slice(0, 8);
  });
  const mon = $derived(advisor.mon(value));
  function pick(m: Mon) { onpick(m.id); q = ''; open = false; }
</script>

{#if mon}
  <div class="dm-row" style="justify-content:space-between;flex-wrap:nowrap">
    <MonBadge {mon} />
    <button class="dm-btn sm" type="button" aria-label="Change Pokémon" onclick={() => onpick(null)}>Change</button>
  </div>
{:else}
  <div class="pk">
    <input type="search" bind:this={inp} bind:value={q} {placeholder} autocomplete="off" aria-label={placeholder}
      onfocus={() => (open = true)} oninput={() => (open = true)} onblur={() => setTimeout(() => (open = false), 150)}
      onkeydown={(e) => e.key === 'Enter' && hits[0] && pick(hits[0])} />
    {#if open && hits.length}
      <ul role="listbox">
        {#each hits as m (m.id)}
          <li role="option" aria-selected="false"><button type="button" onmousedown={(e) => { e.preventDefault(); pick(m); }} ontouchstart={() => {}} onclick={() => pick(m)}><MonBadge mon={m} size={34} /></button></li>
        {/each}
      </ul>
    {/if}
  </div>
{/if}

<style>
  .pk { position: relative; }
  input { width: 100%; box-sizing: border-box; padding: 9px 11px; border-radius: 10px; border: 1px solid var(--line); background: var(--deep); color: var(--txt); }
  ul { position: absolute; z-index: 30; left: 0; right: 0; top: calc(100% + 4px); margin: 0; padding: 4px; list-style: none; background: var(--panel); border: 1px solid var(--line); border-radius: 10px; box-shadow: 0 12px 32px rgba(0, 0, 0, 0.5); max-height: 320px; overflow: auto; }
  li button { all: unset; display: block; width: 100%; box-sizing: border-box; padding: 5px 8px; border-radius: 8px; cursor: pointer; }
  li button:hover, li button:focus-visible { background: var(--hover); }
</style>
