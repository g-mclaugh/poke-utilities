<script lang="ts">
  import { norm, cap } from '#lib/types';
  import { SV_ORDER } from '#lib/isolation/static';
  import { missNames } from '#lib/isolation/extras';
  import type { IsoController } from '#lib/isolation/controller.svelte';
  import { isOwned } from '#lib/dex/stores';
  import Sprite from '../Sprite.svelte';

  let { ctl }: { ctl: IsoController } = $props();
  let q = $state('');
  let open = $state(false);
  const order = new Map(SV_ORDER.map((d, i) => [d, i]));
  const all = $derived([...ctl.idx.names.map((x) => ({ ...x, miss: false as const, img: '' })), ...missNames.map((m) => ({ n: m.n, label: m.label, dex: m.dex, k: '', miss: true as const, img: m.img }))]
    .sort((a, b) => (order.get(a.dex) ?? 1e4 + a.dex) - (order.get(b.dex) ?? 1e4 + b.dex)));
  const rows = $derived.by(() => { const v = norm(q); return v ? all.filter((x) => norm(x.label).includes(v)).slice(0, 12) : all; });

  // keep the box in step with the active target (e.g. picked from the evolution line or "browse by type")
  $effect(() => { const t = ctl.target, m = ctl.noSpawn; q = t ? cap(ctl.app.species[t.keys[0]].name) : (m?.label ?? q); });

  function pick(x: (typeof all)[number]) {
    open = false;
    if (x.miss) ctl.showNoSpawn(x.dex); else ctl.setTarget(x.n);
  }
</script>

<div class="sugg">
  <input type="text" bind:value={q} placeholder="Search e.g. Mankey, Gible, Frigibax…" autocomplete="off" onfocus={(e) => { if (!q) e.currentTarget.select(); open = true; }} onclick={() => (open = true)} oninput={() => (open = true)} onblur={() => setTimeout(() => (open = false), 120)} />
  {#if open && rows.length}
    <div class="list">
      {#each rows as x (x.n)}
        <div class="sug" role="option" tabindex="-1" aria-selected="false" onmousedown={(ev) => { ev.preventDefault(); pick(x); }}>
          {#if x.miss}<Sprite file="{x.dex}.png" size={36} />{:else}<Sprite file={ctl.app.species[x.k].shiny} />{/if}
          <span>{x.label}{#if !x.miss && $isOwned(x.dex, ctl.app.species[x.k].form)} <b class="own">✓</b>{/if}</span><small>{x.miss ? 'no wild spawns · ' : ''}#{x.dex}</small>
        </div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .sugg { position: relative; }
  input { width: 100%; padding: 9px 10px; border-radius: 8px; border: 1px solid var(--line); background: var(--panel2); color: var(--txt); }
  .list { position: absolute; z-index: 1000; left: 0; right: 0; background: var(--panel2); border: 1px solid var(--line); border-radius: 8px; max-height: 380px; overflow: auto; }
  .sug { display: flex; align-items: center; gap: 8px; padding: 4px 8px; cursor: pointer; }
  .sug:hover { background: var(--hover); }
  .sug :global(img) { width: 36px; height: 36px; }
  .own { color: var(--gold); }
  small { color: var(--mut); margin-left: auto; }
</style>
