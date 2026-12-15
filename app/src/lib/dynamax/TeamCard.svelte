<script lang="ts">
  import MonPicker from './MonPicker.svelte';
  import HpChips from './HpChips.svelte';
  import type { Run } from './run.svelte';
  let { run }: { run: Run } = $props();
  const name = (i: number) => run.name(i);
  const ppLine = (i: number) => {
    const m = run.members[i];
    const mon = run.advisor?.mon(m.mon);
    if (!mon || !run.advisor) return '';
    const pp = run.advisor.memberPP(m);
    return mon.moves.map((n, k) => `${n} ${pp[k]}`).join(' · ') + (i > 0 && !m.pp ? ' (guessed)' : '');
  };
</script>

<section class="dm-card" aria-label="Your team">
  <h3>Your team</h3>
  <p class="dm-sub">Each person’s Pokémon, HP bar and PP. Order matters: the Dynamax energy goes round the team in this order. PP never comes back between fights; yours is counted from the moves you tap, teammates’ is guessed from turns fought.</p>
  <div class="dm-grid">
    {#each run.members as m, i (m.id)}
      <div class="mem">
        <div class="dm-row" style="justify-content:space-between;margin-bottom:6px">
          <b>{name(i)}</b>
          {#if i > 0}
            <span class="dm-row" style="gap:4px" role="group" aria-label="Who controls this player">
              <button type="button" class="dm-btn sm" class:on={m.kind === 'human'} aria-pressed={m.kind === 'human'} onclick={() => (m.kind = 'human')}>Person</button>
              <button type="button" class="dm-btn sm" class:on={m.kind === 'cpu'} aria-pressed={m.kind === 'cpu'} onclick={() => (m.kind = 'cpu')}>CPU</button>
            </span>
          {/if}
        </div>
        <MonPicker advisor={run.advisor!} value={m.mon} onpick={(id) => { m.mon = id; m.pp = null; m.turns = 0; if (id) m.hp = 'full'; }} placeholder={i === 0 ? 'Your Pokémon…' : 'Their Pokémon…'} />
        {#if m.mon}
          <div style="margin-top:8px"><HpChips value={m.hp} onchange={(h) => run.setHp(i, h)} /></div>
          <div class="dm-note" style="margin-top:6px">PP: {ppLine(i)}</div>
          {#if m.item}<div class="dm-note" style="margin-top:6px">Holding <b>{m.item}</b> <button type="button" class="dm-btn sm" onclick={() => (m.item = null)}>Remove</button></div>{/if}
        {/if}
      </div>
    {/each}
  </div>
  <p class="dm-note" style="margin:10px 0 0">The team is always four: CPUs fill any slot without a person. A CPU’s Pokémon is optional, but entering it helps the route planner. CPUs pick moves almost at random and never Dynamax, so the advisor only suggests claims and trades for people.</p>
</section>

<style>
  .mem { background: var(--deep); border: 1px solid var(--line); border-radius: 12px; padding: 10px; }
</style>
