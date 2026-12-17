<script lang="ts">
  /** A side's state in a fight, from the battle log (console) or set by hand: stat stages, status, screens and Tailwind with turns left. */
  let { chips = [], empty = '' }: { chips?: { t: string; good?: boolean; title?: string }[]; empty?: string } = $props();
</script>

<div class="mods">
  {#each chips as c (c.t)}<span class="mc" class:good={c.good === true} class:bad={c.good === false} title={c.title ?? ''}>{c.t}</span>{:else}{#if empty}<span class="dm-note">{empty}</span>{/if}{/each}
</div>

<style>
  .mods { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 5px; }
  .mc { font-size: 11px; font-weight: 800; padding: 1px 7px; border-radius: 999px; background: var(--panel2); color: var(--txt); white-space: nowrap; }
  .mc[title]:not([title='']) { cursor: help; }
  .mc.good { background: rgba(34, 224, 107, .16); color: #7ff0a8; }
  .mc.bad { background: rgba(255, 77, 109, .16); color: #ff9fb1; }
</style>
