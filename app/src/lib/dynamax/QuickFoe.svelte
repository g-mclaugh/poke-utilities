<script lang="ts">
  import { ownsMon } from '#lib/dex/stores';
  import Sprite from './Sprite.svelte';
  import MonPicker from './MonPicker.svelte';
  import TypeChip from '#lib/components/TypeChip.svelte';
  import { displayName } from './calc';
  import { spriteFile } from './types';
  import type { Advisor } from './advisor';
  let { advisor, type, onpick }: { advisor: Advisor; type: string | null; onpick: (id: string) => void } = $props();
  const list = $derived(type ? advisor.typePool(type).slice().sort((a, b) => displayName(a).localeCompare(displayName(b))) : []);
</script>

{#if list.length}
  <div class="dm-row" style="gap:6px;margin-bottom:6px"><span class="dm-note">Tap it:</span><TypeChip t={type!} icon /><span class="dm-note">{list.length} possible</span></div>
  <div class="grid" role="listbox" aria-label="Possible opponents">
    {#each list as m (m.id)}
      <button type="button" role="option" aria-selected="false" onclick={() => onpick(m.id)} title={displayName(m)}>
        <Sprite file={spriteFile(m)} size={44} shiny={false} />
        <span>{displayName(m).replace(' (G-Max)', ' G')}{#if $ownsMon(m.dex, m.form)} <span class="ownmk" title="You have this shiny">✓</span>{/if}</span>
      </button>
    {/each}
  </div>
  <div style="margin-top:8px"><MonPicker {advisor} value={null} onpick={(id) => id && onpick(id)} placeholder="Not there? Search…" /></div>
{:else}
  <MonPicker {advisor} value={null} onpick={(id) => id && onpick(id)} placeholder="Opponent… (first letters)" />
  <p class="dm-note" style="margin:6px 0 0">Choose the path’s type on the map step and this becomes a one-tap grid.</p>
{/if}

<style>
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(70px, 1fr)); gap: 4px; max-height: 260px; overflow: auto; }
  button { all: unset; cursor: pointer; display: flex; flex-direction: column; align-items: center; padding: 4px 2px; border-radius: 10px; border: 1px solid var(--line); background: var(--deep); }
  button:active { background: var(--hover); }
  span { font-size: 10px; text-align: center; line-height: 1.1; color: var(--txt); overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
</style>
