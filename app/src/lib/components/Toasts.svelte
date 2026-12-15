<script lang="ts">
  import { toasts, dismissToast } from '#lib/toast';
</script>

<div class="toasts" role="status" aria-live="polite">
  {#each $toasts as t (t.id)}
    <div class="t"><span>{t.msg}</span>{#if t.action}<button type="button" onclick={() => { dismissToast(t.id); t.action?.fn(); }}>{t.action.label}</button>{/if}<button type="button" class="x" aria-label="Dismiss" onclick={() => dismissToast(t.id)}>✕</button></div>
  {/each}
</div>

<style>
  .toasts { position: fixed; left: 50%; bottom: 18px; transform: translateX(-50%); z-index: 6000; display: grid; gap: 8px; width: min(440px, calc(100vw - 24px)); pointer-events: none; }
  .t { pointer-events: auto; display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 10px; background: #263152; border: 1px solid var(--line2); color: var(--txt); box-shadow: 0 6px 22px rgba(0, 0, 0, 0.5); font-size: 13px; }
  .t span { flex: 1; }
  .t button { background: none; border: 0; color: #9bb5ff; font-weight: 700; cursor: pointer; font: inherit; font-weight: 700; padding: 2px 6px; }
  .t .x { color: var(--mut); font-weight: 400; }
</style>
