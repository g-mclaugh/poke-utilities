<script lang="ts">
  let { on, label, sub, onclick }: { on: boolean; label: string; sub: string; onclick: () => void } = $props();
</script>

<button type="button" class="charm" class:on {onclick} aria-pressed={on}>
  <span class="sw2"></span><span><b>{label}</b><br /><small>{sub}</small></span>
</button>

<style>
  .charm { display: flex; align-items: center; gap: 10px; padding: 9px 11px; border: 1px solid var(--line); background: var(--panel2); border-radius: 12px; cursor: pointer; width: 100%; text-align: left; color: var(--txt); font: inherit; }
  .sw2 { width: 36px; height: 20px; border-radius: 999px; background: var(--line2); position: relative; flex: none; }
  .sw2:after { content: ''; position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%; background: #9aa7cc; transition: 0.15s; }
  .on { border-color: var(--gold); }
  .on .sw2 { background: var(--gold); }
  .on .sw2:after { left: 18px; background: #fff; }
  small { color: var(--mut); }
</style>
