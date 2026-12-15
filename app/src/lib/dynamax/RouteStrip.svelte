<script lang="ts">
  import { TCOL } from '#lib/types';
  import { asset } from '#lib/config';
  import { isFilled } from './types';
  import type { Run } from './run.svelte';
  let { run }: { run: Run } = $props();
  const labels = ['Start', 'After 1', 'After 2', 'After 3'];
  const EV = { berries: '🍓', scientist: '🧪', backpacker: '🎒' } as const;
  const any = $derived(run.route.some((s) => s.pre || s.options.some(isFilled)));
</script>

<!-- the whole map at a glance; tap it to open the map and fill it in -->
<button type="button" class="rs" onclick={() => (run.tab = 'route')} aria-label="Route map overview: tap to open the map">
  {#each run.route as st, f (f)}
    {@const taken = f < run.nextFork || (f === run.nextFork && st.chosen != null)}
    <span class="fk" class:now={f === run.nextFork}>
      <span class="lb">{labels[f]}{st.pre ? ' ' + EV[st.pre] : ''}</span>
      <span class="ps">
        {#each [0, 1, 2] as k}
          {@const o = st.options[k]}
          {#if o && isFilled(o) && (st.chosen == null || st.chosen === k)}
            <span class="p" class:ch={st.chosen === k} style={o.type ? `background:${TCOL[o.type]}` : ''}>{#if o.type}<img src={asset(`types/${o.type.toLowerCase()}.png`)} alt={o.type} width="16" height="16" />{:else}?{/if}{#if o.event ?? Object.values(o.linkEvents ?? {}).find(Boolean)}<sup>{EV[(o.event ?? Object.values(o.linkEvents ?? {}).find(Boolean))!]}</sup>{/if}</span>
          {/if}
        {/each}
        {#if !st.options.some(isFilled)}<span class="dm-note">{taken ? '' : '–'}</span>{/if}
      </span>
    </span>
  {/each}
  {#if !any}<span class="hint">Tap to plan the route</span>{/if}
</button>

<style>
  .rs { all: unset; cursor: pointer; box-sizing: border-box; display: flex; align-items: stretch; gap: 4px; width: 100%; margin: 8px 0 0; padding: 6px; border: 1px solid var(--line); border-radius: 12px; background: var(--panel); position: relative; }
  .fk { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; padding: 2px 4px; border-radius: 8px; }
  .fk.now { background: #1b2540; }
  .lb { font-size: 10px; font-weight: 700; color: var(--mut); white-space: nowrap; }
  .ps { display: flex; gap: 2px; flex-wrap: wrap; min-height: 22px; align-items: center; }
  .p { position: relative; display: inline-flex; align-items: center; justify-content: center; min-width: 22px; height: 22px; border-radius: 99px; font-size: 11px; font-weight: 700; color: #fff; background: var(--line); opacity: 0.8; }
  .p.ch { opacity: 1; outline: 2px solid #fff; }
  .p img { max-width: none; }
  .p sup { position: absolute; right: -4px; top: -7px; font-size: 10px; }
  .hint { position: absolute; right: 10px; top: 6px; font-size: 11px; color: var(--mut); }
</style>
