<script lang="ts">
  import { ownsMon } from '#lib/dex/stores';
  import Sprite from './Sprite.svelte';
  import { displayName } from './calc';
  import { femaleFile, spriteFile } from './types';
  import type { Run } from './run.svelte';
  import type { Mon } from './types';
  /** the solo run (`run`), or a room's raid: the Pokémon it caught (`mons`) and whether it was lost */
  let { run = null, mons = null, lostRun = false, room = false }: { run?: Run | null; mons?: Mon[] | null; lostRun?: boolean; room?: boolean } = $props();
  // only the Pokémon you actually fought this run (the boss last): those are the ones you can catch and keep
  const list = $derived(mons ?? (run ? run.fought().map((id) => run!.advisor!.mon(id)).filter((m): m is Mon => !!m) : []));
  const lost = $derived(run ? run.lost : lostRun);
</script>

<section class="dm-card">
  {#if lost}
    <h3>Run over. Any shinies?</h3>
    <p class="dm-sub">You can still keep one of the Pokémon you beat before this fight. The one that beat you isn’t caught.</p>
  {:else}
    <h3>Run complete 🎉 Any shinies?</h3>
  {/if}
  <p class="dm-sub">Shininess is only decided now, on the keep screen. Compare each one with its normal and shiny look; color differences can be subtle, so check the summary if unsure.</p>
  <div class="sc">
    {#if list.length}<span class="h"></span><span class="h">Normal</span><span class="h">Shiny ✨</span>{/if}
    {#if !list.length}<span class="dm-note" style="grid-column:1/-1">{lost ? 'No Pokémon were beaten before the run ended, so there is nothing to keep.' : 'No fights were logged in this run.'}</span>{/if}
    {#each list as m (m.id)}
      <span class="nm">{displayName(m).replace(' (G-Max)', '')}{#if femaleFile(m)} <span class="sx">♂</span>{/if}{#if $ownsMon(m.dex, m.form)} <span class="ownmk" title="You have this shiny">✓ yours</span>{/if}{#if m.boss}<br /><span class="dm-note">boss</span>{/if}</span>
      <span class="im"><Sprite file={spriteFile(m)} size={72} shiny={false} /></span>
      <span class="im sh"><Sprite file={spriteFile(m)} size={72} shiny={true} /></span>
      {#if femaleFile(m)}
        <span class="nm sub">♀ looks different<br /><span class="dm-note">male above</span></span>
        <span class="im"><Sprite file={femaleFile(m)} size={72} shiny={false} /></span>
        <span class="im sh"><Sprite file={femaleFile(m)} size={72} shiny={true} /></span>
      {/if}
    {/each}
  </div>
  {#if !room}<p class="dm-note">Tap “New run” at the top to start again.</p>{/if}
</section>

<style>
  .sc { display: grid; grid-template-columns: 1fr auto auto; gap: 6px 10px; align-items: center; }
  .h { font-size: 12px; color: var(--mut); text-align: center; }
  .nm { font-weight: 700; font-size: 14px; }
  .nm.sub { font-size: 12px; color: #f9a8d4; }
  .sx { color: #7dd3fc; }
  .im { background: var(--deep); border: 1px solid var(--line); border-radius: 12px; padding: 4px; display: flex; justify-content: center; }
  .im.sh { border-color: #b8860b; }
</style>
