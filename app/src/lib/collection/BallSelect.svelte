<script lang="ts">
  import { asset } from '#lib/config';
  /** A ball picker that shows each ball's icon in the list (a normal dropdown cannot show pictures). Icons: PokeAPI item sprites; a few newer balls have no sprite and show a plain ball. */
  let { value = $bindable(''), options }: { value: string; options: string[] } = $props();
  const NOICON = new Set(['Feather Ball', 'Wing Ball', 'Jet Ball', 'Leaden Ball', 'Gigaton Ball', 'Origin Ball']);
  const src = (b: string) => asset(`balls/${b.toLowerCase().replace(/é/g, 'e').replace(/ /g, '-')}.png`);
  const list = $derived(value && !options.includes(value) ? [...options, value] : options);
  let open = $state(false), at = $state(0), root: HTMLElement, ul = $state<HTMLElement>();
  const items = $derived(['', ...list]);
  function show() { open = true; at = Math.max(0, items.indexOf(value)); queueMicrotask(() => ul?.querySelector<HTMLElement>('[data-at="' + at + '"]')?.scrollIntoView({ block: 'nearest' })); }
  function pick(v: string) { value = v; open = false; (root.querySelector('button.cur') as HTMLElement)?.focus(); }
  function key(e: KeyboardEvent) {
    if (!open) { if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); show(); } return; }
    if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); open = false; }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); at = Math.min(items.length - 1, Math.max(0, at + (e.key === 'ArrowDown' ? 1 : -1))); ul?.querySelector<HTMLElement>('[data-at="' + at + '"]')?.scrollIntoView({ block: 'nearest' }); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(items[at]); }
    else if (e.key === 'Tab') open = false;
  }
</script>

<svelte:window onmousedown={(e) => { if (open && !root.contains(e.target as Node)) open = false; }} />
<div class="bs" bind:this={root}>
  <button type="button" class="cur" aria-haspopup="listbox" aria-expanded={open} onclick={() => (open ? (open = false) : show())} onkeydown={key}>
    {#if value}{@render icon(value)}<span>{value}</span>{:else}<span class="none">—</span>{/if}<i aria-hidden="true">▾</i>
  </button>
  {#if open}
    <ul role="listbox" bind:this={ul} aria-label="Ball">
      {#each items as b, i (b)}
        <li role="option" aria-selected={b === value} class:hi={i === at} data-at={i} onmousedown={(e) => { e.preventDefault(); pick(b); }} onmousemove={() => (at = i)}>
          {#if b}{@render icon(b)}<span>{b}</span>{:else}<span class="none">— (none)</span>{/if}
        </li>
      {/each}
    </ul>
  {/if}
</div>

{#snippet icon(b: string)}
  {#if NOICON.has(b) || !options.includes(b)}<svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.5" fill="#f4f6ff" stroke="#1b1f33" stroke-width="1.5" /><path d="M1.5 10a8.5 8.5 0 0 1 17 0z" fill="#8a93b8" /><path d="M1.5 10h17" stroke="#1b1f33" stroke-width="1.5" /><circle cx="10" cy="10" r="2.4" fill="#f4f6ff" stroke="#1b1f33" stroke-width="1.5" /></svg>
  {:else}<img class="ic" src={src(b)} alt="" width="24" height="24" loading="lazy" />{/if}
{/snippet}

<style>
  .bs { position: relative; margin-top: 4px; }
  .cur { display: flex; align-items: center; gap: 8px; width: 100%; padding: 6px 8px; border-radius: 8px; border: 1px solid var(--line); background: var(--panel2); color: var(--txt); font: inherit; text-align: left; cursor: pointer; min-height: 38px; }
  .cur span { flex: 1; }
  .cur i { font-style: normal; color: var(--mut); }
  .none { color: var(--mut); }
  .ic { width: 24px; height: 24px; flex: none; image-rendering: auto; }
  ul { position: absolute; z-index: 10; left: 0; right: 0; top: calc(100% + 4px); max-height: 260px; overflow-y: auto; margin: 0; padding: 4px; list-style: none; background: var(--panel); border: 1px solid var(--line2, var(--line)); border-radius: 10px; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5); }
  li { display: flex; align-items: center; gap: 8px; padding: 5px 8px; border-radius: 7px; cursor: pointer; color: var(--txt); font-size: 14px; }
  li.hi { background: var(--line2, var(--panel2)); }
  li[aria-selected='true'] { font-weight: 700; }
</style>
