<script lang="ts">
  import MonBadge from './MonBadge.svelte';
  import type { Advisor } from './advisor';
  import type { RoomSnapshot } from './room.svelte';
  import { ROW_SIZES, HP_FRAC, type HpState, type Mon } from './types';

  /** The whole raid on one screen, read-only: it only shows what the consoles in the room send. */
  let { snap, advisor, slot }: { snap: RoomSnapshot; advisor: Advisor; slot: number | null } = $props();

  const sh = $derived(snap.shared ?? {});
  const mon = (id?: string | null): Mon | null => (id ? advisor.mon(id) ?? null : null);
  const hpState = (hp?: number | null, max?: number | null): HpState => {
    if (hp == null || !max) return 'full';
    const f = hp / max; return f <= 0.02 ? 'fainted' : f >= 0.97 ? 'full' : f > 0.5 ? 'green' : f > 0.2 ? 'yellow' : 'red';
  };
  const HPCOL: Record<HpState, string> = { full: '#34d399', green: '#86efac', yellow: '#facc15', red: '#f87171', fainted: '#64748b' };
  const TCOL: Record<string, string> = { normal: '#9fa19f', fire: '#e62829', water: '#2980ef', grass: '#3fa129', electric: '#fac000', ice: '#3dcef3', fighting: '#ff8000', poison: '#9141cb', ground: '#915121', flying: '#81b9ef', psychic: '#ef4179', bug: '#91a119', rock: '#afa981', ghost: '#704170', dragon: '#5060e1', dark: '#624d4e', steel: '#60a1b8', fairy: '#ef70ef' };
  const EV: Record<string, string> = { berries: '🍓', scientist: '🔬', backpacker: '🎒' };

  const boss = $derived(sh.bosses?.length === 1 ? mon(sh.bosses[0]) : null);
  const fightNo = $derived(sh.fightNo ?? 0);
  const foe = $derived(mon(sh.foe));
  const hearts = $derived(sh.hearts ?? 4);
  // each slot: who it is, what they play, how healthy. A slot with a console feeding it also has moves and PP (and so advice).
  const team = $derived([0, 1, 2, 3].map((p) => {
    const v = snap.players?.[String(p)];
    const pm = mon(v?.me);
    // the party bar is read by every console, so health shows even for a player nobody is capturing: take it from any console's slice
    let bar: number | null = null;
    for (const w of Object.values(snap.players ?? {})) { const e = w?.party?.[p]; if (e && e.hp != null) { bar = e.down ? 0 : e.hp; break; } }
    const own = v?.hp != null && v.hpmax ? v.hp / v.hpmax : null;
    const f = own ?? bar;
    return { p, name: sh.names?.[p] ?? `Player ${p + 1}`, mon: pm, feeding: !!v?.me, hp: f == null ? ('full' as HpState) : hpState(f, 1), known: f != null, v };
  }));

  // the map, drawn bottom to top as in the console: fights 1-3 then the boss
  const W = 560, H = 330;
  const px = (f: number, k: number) => ((k + 1) / (ROW_SIZES[f] + 1)) * W;
  const py = (f: number) => H - 30 - f * ((H - 60) / 3);
  const types = (f: number, k: number) => ((sh.map?.[f]?.[k]?.type ?? '') as string).toLowerCase();
  const links = $derived.by(() => {
    const out: { f: number; k: number; j: number }[] = [];
    for (let f = 0; f < 3; f++) (sh.lair?.links?.[f] ?? []).forEach((js, k) => js.forEach((j) => out.push({ f, k, j })));
    return out;
  });
  const evOn = (f: number, k: number, j: number) => (sh.lair?.events ?? []).find((e) => e.f === f && (e.k === k || e.ks?.includes(k)) && e.j === j)?.kind;
  const crossAt = (f: number, k: number) => (sh.lair?.cross ?? []).some((c) => c.sources.some(([ff, kk]) => ff === f && kk === k));
  const haveMap = $derived(Array.isArray(sh.map) && sh.map.length >= 3);

  // advice for the player the viewer chose, from that player's own console feed
  const mine = $derived(slot == null ? null : team[slot]);
  const advice = $derived.by(() => {
    if (!mine?.v?.me || !mine.mon || !foe) return null;
    try {
      const v = mine.v, d = v.dyn;
      const pp = mine.mon.moves.map((n) => v.moves?.find((m) => m.name === n)?.pp ?? null);
      const allies = team.filter((t) => t.p !== mine.p && t.mon).length;
      return advisor.adviseBattle({
        me: mine.mon, hp: mine.hp, foe, turn: Math.max(1, sh.turn ?? 1), dyn: d?.me_active ? 'active' : d?.ready ? 'available' : 'unavailable',
        allies, humans: team.filter((t) => t.p !== mine.p && t.feeding).length, hearts, pp: pp.some((x) => x == null) ? null : (pp as number[]),
        foeHp: sh.foeHp ?? null, weather: sh.weather ?? null, terrain: sh.terrain ?? null, fightsLeft: Math.max(0, 3 - fightNo), boss: fightNo >= 4 ? null : boss
      });
    } catch { return null; }
  });
</script>

<div class="raid">
  <header class="dm-card top">
    <div class="dm-row">
      {#if boss}<MonBadge mon={boss} size={40} sub="final boss" />{:else}<b>Final boss unknown</b>{/if}
      <span class="dm-pill">{fightNo >= 1 ? (fightNo >= 4 ? 'Boss fight' : `Fight ${fightNo} of 3`) : 'Before the first fight'}</span>
      <span class="hearts" aria-label="{hearts} hearts left">{#each [0, 1, 2, 3] as h}<i class:off={h >= hearts}>♥</i>{/each}</span>
      {#if sh.weather}<span class="dm-pill">{sh.weather}</span>{/if}
      {#if sh.terrain}<span class="dm-pill">{sh.terrain} terrain</span>{/if}
    </div>
  </header>

  <div class="cols">
    <section class="dm-card">
      <h3>Lair map</h3>
      {#if !haveMap}<p class="dm-note">Waiting for a console to read the map.</p>{:else}
        <svg viewBox="0 0 {W} {H}" role="img" aria-label="Lair map">
          {#each links as l}
            <line x1={px(l.f, l.k)} y1={py(l.f)} x2={px(l.f + 1, l.j)} y2={py(l.f + 1)} class="ln" class:taken={sh.taken?.[l.f] === l.k && (sh.taken?.[l.f + 1] ?? l.j) === l.j} />
            {#if evOn(l.f, l.k, l.j)}<text x={(px(l.f, l.k) + px(l.f + 1, l.j)) / 2} y={(py(l.f) + py(l.f + 1)) / 2 + 5} text-anchor="middle" font-size="15">{EV[evOn(l.f, l.k, l.j)!] ?? '•'}</text>{/if}
          {/each}
          {#each [0, 1, 2, 3] as f}
            {#each Array(ROW_SIZES[f]) as _, k}
              {@const t = types(f, k)}
              <g class:now={fightNo === f + 1 && sh.taken?.[f] === k} class:took={f < 3 && sh.taken?.[f] === k}>
                {#if crossAt(f, k)}<rect x={px(f, k) - 19} y={py(f) - 19} width="38" height="38" transform="rotate(45 {px(f, k)} {py(f)})" class="cross" />{/if}
                <circle cx={px(f, k)} cy={py(f)} r={f === 3 ? 20 : 16} fill={TCOL[t] ?? '#33405f'} class="nd" />
                <text x={px(f, k)} y={py(f) + 4} text-anchor="middle" font-size="10" font-weight="800" fill="#0b1020">{f === 3 ? 'BOSS' : t ? t.slice(0, 3).toUpperCase() : '?'}</text>
              </g>
            {/each}
          {/each}
        </svg>
      {/if}
    </section>

    <section class="dm-card">
      <h3>Right now</h3>
      {#if foe}
        <MonBadge mon={foe} size={52} sub={sh.foeStatus ? `status: ${sh.foeStatus}` : ''} />
        {#if sh.foeHp != null}<div class="dm-bar" style="margin-top:8px" aria-label="Foe HP"><i style="width:{Math.round(sh.foeHp * 100)}%;background:#f87171"></i></div>{/if}
        <p class="dm-note">Turn {sh.turn ?? 1}</p>
      {:else}<p class="dm-note">No fight in progress.</p>{/if}

      {#if slot != null}
        <h3 style="margin-top:14px">For player {slot + 1}{mine?.mon ? ` · ${mine.name}` : ''}</h3>
        {#if advice}
          <div class="dm-banner go"><b class="big">{advice.headline}</b>{advice.dyn.text}</div>
          {#each advice.rows.filter((r) => !r.out).slice(0, 4) as r (r.move)}
            <div class="row"><b>{r.label}</b> <span class="dm-note">{r.tags.slice(0, 2).join(' · ')}</span></div>
          {/each}
          {#if advice.notes.length}<p class="dm-note">{advice.notes.join(' ')}</p>{/if}
        {:else if !mine?.feeding}
          <p class="dm-note">Nobody is running the console for player {slot + 1}, so there is no move advice yet. Their health and Pokémon still show in the team.</p>
        {:else}<p class="dm-note">Advice appears once a fight starts.</p>{/if}
      {/if}
    </section>

    <section class="dm-card">
      <h3>Team</h3>
      {#each team as t (t.p)}
        <div class="mem" class:me={slot === t.p}>
          <div class="dm-row" style="justify-content:space-between"><b>{t.name}</b><span class="dm-note">{t.feeding ? 'console' : t.mon ? '' : 'not seen'}</span></div>
          {#if t.mon}<MonBadge mon={t.mon} size={40} />{/if}
          {#if t.known}<div class="dm-bar" style="margin-top:6px"><i style="width:{Math.round(HP_FRAC[t.hp] * 100)}%;background:{HPCOL[t.hp]}"></i></div>{/if}
        </div>
      {/each}
    </section>
  </div>
</div>

<style>
  .cols { display: grid; gap: 12px; grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr) minmax(0, 1fr); align-items: start; }
  @media (max-width: 900px) { .cols { grid-template-columns: 1fr; } }
  .top .hearts i { font-style: normal; color: #f43f5e; font-size: 20px; margin-right: 2px; }
  .top .hearts i.off { opacity: .2; filter: grayscale(1); }
  svg { width: 100%; height: auto; display: block; }
  .ln { stroke: #3b4a73; stroke-width: 2; }
  .ln.taken { stroke: #facc15; stroke-width: 3.5; }
  .nd { stroke: #0b1020; stroke-width: 2; }
  .took .nd { stroke: #facc15; stroke-width: 3.5; }
  .now .nd { stroke: #fff; stroke-width: 4; }
  .cross { fill: none; stroke: #94a3b8; stroke-width: 2; stroke-dasharray: 4 3; }
  .mem { padding: 8px 0; border-top: 1px solid var(--line); }
  .mem:first-of-type { border-top: 0; }
  .mem.me { background: #1b2540; margin: 0 -8px; padding: 8px; border-radius: 10px; }
  .row { padding: 4px 0; }
</style>
