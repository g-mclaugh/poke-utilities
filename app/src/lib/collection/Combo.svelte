<script lang="ts">
  import type { Snippet } from 'svelte';
  /**
   * One dropdown for every pick-list in the add form: Enter, Space or the arrow keys open it, typing narrows it, Enter chooses.
   * (A plain <select> cannot show pictures or be filtered the same way on every browser.) `empty` is the text for the "nothing chosen" row.
   */
  export interface Group { label?: string; items: string[] }
  let { value = $bindable(''), groups, empty = '—', label = '', icon }: { value?: string; groups: Group[]; empty?: string; label?: string; icon?: Snippet<[string]> } = $props();
  const plain = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  let open = $state(false), q = $state(''), at = $state(0), root: HTMLElement, box = $state<HTMLElement>(), search = $state<HTMLInputElement>();
  const all = $derived(groups.flatMap((g) => g.items));
  const extra = $derived(value && !all.includes(value) ? [value] : []);
  /** what is shown: groups narrowed by the typed text, then flattened so the arrow keys know the order */
  const shown = $derived.by(() => {
    const n = plain(q.trim()), gs = [...groups, ...(extra.length ? [{ label: undefined, items: extra }] : [])];
    const out = gs.map((g) => ({ label: g.label, items: n ? g.items.filter((i) => plain(i).includes(n)) : g.items })).filter((g) => g.items.length);
    // names that start with the text come first
    if (n) for (const g of out) g.items = [...g.items.filter((i) => plain(i).startsWith(n)), ...g.items.filter((i) => !plain(i).startsWith(n))];
    return out;
  });
  const CAP = 120;
  const capped = $derived(shown.map((g) => ({ ...g })).reduce((a, g) => { const left = CAP - a.n; if (left > 0) { a.out.push({ ...g, items: g.items.slice(0, left) }); a.n += Math.min(left, g.items.length); } return a; }, { out: [] as typeof shown, n: 0 }).out);
  const total = $derived(shown.reduce((n, g) => n + g.items.length, 0));
  const flat = $derived([...(q.trim() ? [] : ['']), ...capped.flatMap((g) => g.items)]);
  const idx = (item: string) => flat.indexOf(item);
  const touch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
  function show(text = '') {
    open = true; q = text; at = text ? 0 : Math.max(0, flat.indexOf(value));
    queueMicrotask(() => { if (!touch) { search?.focus(); search?.setSelectionRange(q.length, q.length); } scroll(); });
  }
  const scroll = () => box?.querySelector<HTMLElement>('[data-at="' + at + '"]')?.scrollIntoView({ block: 'nearest' });
  function close(refocus = true) { open = false; q = ''; if (refocus) root.querySelector<HTMLElement>('button.cur')?.focus(); }
  function pick(v: string) { value = v; close(); }
  function move(d: number) { at = Math.min(flat.length - 1, Math.max(0, at + d)); queueMicrotask(scroll); }
  function key(e: KeyboardEvent) {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); show(); }
      else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); show(e.key); }
      return;
    }
    if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); close(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
    else if (e.key === 'Enter') { e.preventDefault(); if (flat.length) pick(flat[at]); }
    else if (e.key === ' ' && !q) { e.preventDefault(); if (flat.length) pick(flat[at]); }
    else if (e.key === 'Tab') close(false);
  }
</script>

<svelte:window onmousedown={(e) => { if (open && !root.contains(e.target as Node)) close(false); }} />
<div class="bs" bind:this={root}>
  <button type="button" class="cur" aria-haspopup="listbox" aria-expanded={open} aria-label={label || undefined} onclick={() => (open ? close() : show())} onkeydown={key}>
    {#if value}{#if icon}{@render icon(value)}{/if}<span>{value}</span>{:else}<span class="none">{empty}</span>{/if}<i aria-hidden="true">▾</i>
  </button>
  {#if open}
    <div class="pop">
      <input bind:this={search} bind:value={q} type="text" class="find" placeholder="Type to narrow the list" aria-label="Narrow the list" autocomplete="off" autocapitalize="off" spellcheck="false" oninput={() => (at = 0)} onkeydown={key} />
      <ul role="listbox" bind:this={box} aria-label={label || undefined}>
        {#if !q.trim()}<li role="option" aria-selected={!value} class:hi={at === 0} data-at={0} onmousedown={(e) => { e.preventDefault(); pick(''); }} onmousemove={() => (at = 0)}><span class="none">{empty}</span></li>{/if}
        {#each capped as g, gi (gi)}
          {#if g.label}<li class="gh" role="presentation">{g.label}</li>{/if}
          {#each g.items as b (b)}
            <li role="option" aria-selected={b === value} class:hi={idx(b) === at} data-at={idx(b)} onmousedown={(e) => { e.preventDefault(); pick(b); }} onmousemove={() => (at = idx(b))}>
              {#if icon}{@render icon(b)}{/if}<span>{b}</span>
            </li>
          {/each}
        {/each}
        {#if total > CAP}<li class="gh" role="presentation">Showing {CAP} of {total}. Keep typing to narrow it.</li>{/if}
        {#if !flat.length}<li class="gh" role="presentation">Nothing matches “{q}”</li>{/if}
      </ul>
    </div>
  {/if}
</div>

<style>
  .bs { position: relative; margin-top: 4px; }
  .cur { display: flex; align-items: center; gap: 8px; width: 100%; padding: 6px 8px; border-radius: 8px; border: 1px solid var(--line); background: var(--panel2); color: var(--txt); font: inherit; text-align: left; cursor: pointer; min-height: 38px; }
  .cur span { flex: 1; }
  .cur i { font-style: normal; color: var(--mut); }
  .none { color: var(--mut); }
  .pop { position: absolute; z-index: 10; left: 0; right: 0; top: calc(100% + 4px); background: var(--panel); border: 1px solid var(--line2, var(--line)); border-radius: 10px; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5); padding: 4px; }
  .find { display: block; width: 100%; box-sizing: border-box; margin: 0 0 4px; padding: 7px 9px; border-radius: 7px; border: 1px solid var(--line); background: var(--panel2); color: var(--txt); font: inherit; font-size: 16px; }
  ul { max-height: 240px; overflow-y: auto; margin: 0; padding: 0; list-style: none; }
  li { display: flex; align-items: center; gap: 8px; padding: 5px 8px; border-radius: 7px; cursor: pointer; color: var(--txt); font-size: 14px; }
  li.hi { background: var(--line2, var(--panel2)); }
  li[aria-selected='true'] { font-weight: 700; }
  li.gh { cursor: default; color: var(--mut); font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; font-weight: 700; padding: 8px 8px 3px; }
</style>
