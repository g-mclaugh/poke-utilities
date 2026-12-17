<script lang="ts">
  import Sprite from './Sprite.svelte';
  import FightChips from './FightChips.svelte';
  import { spriteFile } from './types';
  import type { Advisor } from './advisor';
  /**
   * The projected turn order (core/logic.js fightState): Speed with stat stages, paralysis, Tailwind, Trick Room and Speed abilities.
   * Priority moves and Speed ties can change it; a foe acting twice moves again later in the turn. Then the field (weather, terrain).
   */
  let { fs, advisor, field = true }: { fs: { order: any[]; field: any[]; trickRoom: boolean } | null; advisor: Advisor; field?: boolean } = $props();
  const twice = $derived(fs?.order.some((o) => o.twice));
  const tip = (o: any) => `${o.name}${o.spe != null ? ` · Speed ${o.spe}` : ''}${o.why?.length ? ` (${o.why.join(', ')})` : ''}${o.down ? ' · fainted' : ''}`;
</script>

{#if fs?.order.length}
  <div class="order" title={`By Speed: priority moves and ties can change it${twice ? '. Acting twice, the foe moves again later in the turn (sometimes right after its first move, sometimes last)' : ''}`}>
    <span class="lab">{fs.trickRoom ? 'Order (Trick Room)' : 'Turn order'}</span>
    {#each fs.order as o, i (i)}
      {#if i}<span class="ar">›</span>{/if}
      {@const m = advisor.mon(o.mon)}
      <span class="oc" class:me={o.me} class:foe={o.foe} class:down={o.down} title={tip(o)}>
        {#if m}<Sprite file={spriteFile(m)} size={22} shiny={false} />{/if}<span class="nm">{o.me ? 'You' : o.name}</span>{#if o.twice}<b>×2</b>{/if}
      </span>
    {/each}
  </div>
  {#if field && fs.field.length}<div class="order"><span class="lab">Field</span><FightChips chips={fs.field} /></div>{/if}
{/if}

<style>
  .order { display: flex; align-items: center; gap: 4px; flex-wrap: wrap; margin: 2px 0 8px; font-size: 12px; }
  .lab { color: var(--mut); font-weight: 800; letter-spacing: .08em; text-transform: uppercase; font-size: 10px; margin-right: 2px; }
  .oc { display: inline-flex; align-items: center; gap: 3px; padding: 1px 6px 1px 1px; border-radius: 999px; background: var(--deep); border: 1px solid var(--line); max-width: 120px; }
  .oc .nm { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 700; }
  .oc, .order { cursor: help; }
  .oc.me { border-color: #6a3a8f; } .oc.foe { border-color: #7a2a48; } .oc.down { opacity: .4; }
  .oc b { color: var(--acc); font-size: 11px; }
  .ar { color: var(--mut); }
  .order :global(.mods) { margin-top: 0; }
</style>
