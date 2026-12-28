<script lang="ts">
  import MonBadge from './MonBadge.svelte';
  import LairMap from './LairMap.svelte';
  import ConsoleAdvice from './ConsoleAdvice.svelte';
  import ShinyCheck from './ShinyCheck.svelte';
  import { roster, feeders, playerInputs } from './roomInputs';
  import { makeConsoleLogic } from './consoleLogic';
  import type { Advisor } from './advisor';
  import type { RoomSnapshot } from './room.svelte';
  import { lairFromRoom } from './lairStages';
  import { HP_FRAC, type HpState, type Mon } from './types';

  /** The whole raid on one screen, read-only: it only shows what the consoles in the room send. */
  let { snap, advisor, slot }: { snap: RoomSnapshot; advisor: Advisor; slot: number | null } = $props();

  const sh = $derived(snap.shared ?? {});
  const mon = (id?: string | null): Mon | null => (id ? advisor.mon(id) ?? null : null);
  const hpState = (hp?: number | null, max?: number | null): HpState => {
    if (hp == null || !max) return 'full';
    const f = hp / max; return f <= 0.02 ? 'fainted' : f >= 0.97 ? 'full' : f > 0.5 ? 'green' : f > 0.2 ? 'yellow' : 'red';
  };
  const HPCOL: Record<HpState, string> = { full: '#34d399', green: '#86efac', yellow: '#facc15', red: '#f87171', fainted: '#64748b' };

  const boss = $derived(sh.bosses?.length === 1 ? mon(sh.bosses[0]) : null);
  const fightNo = $derived(sh.fightNo ?? 0);
  const foe = $derived(mon(sh.foe));
  const hearts = $derived(sh.hearts ?? 4);
  // each slot: who it is, what they play, how healthy. Every console reads the whole party (names from the draft, Pokémon from the
  // draft and swaps, the party HP bar), so a player with no console still shows; a slot with its own console also has moves and PP.
  const seats = $derived(roster(snap));
  const team = $derived(seats.map((x) => {
    const v = x.feeding ? snap.players?.[String(x.slot)] : undefined;
    return { p: x.slot, name: x.name ?? `Player ${x.slot + 1}`, mon: mon(x.mon), feeding: x.feeding, viewer: x.viewer, hp: x.hp == null ? ('full' as HpState) : hpState(x.hp, 1), known: x.hp != null, v };
  }));
  // the console whose reads stand in for everyone without one (the lowest player number that is sharing)
  const donor = $derived(feeders(snap)[0] ?? null);
  // the route is the same for everyone: worked out for your seat, or (watching) for the first console's
  const routeSlot = $derived(slot ?? donor);
  let routeOut = $state<{ best?: number[] | null; chosen?: (number | null)[] | null; cur?: number | null }>({});
  const canAdvise = $derived(slot != null && !!playerInputs(snap, slot));
  // the end of the raid: everyone gets the normal / shiny comparison of what was caught
  const endView = $derived.by(() => {
    const ins = donor == null ? null : playerInputs(snap, donor);
    const st = ins?.s; if (!st) return null;
    const ph = st.phase && st.phase !== 'start' ? st.phase : st.screen;
    const over = ph === 'end' || ph === 'lost' || sh.phase === 'end' || sh.phase === 'lost';
    if (!over) return null;
    const res = st.results ?? {}, foes = ins!.foes ?? {}, lost = ph === 'lost' || sh.phase === 'lost' || Object.values(res).some((r: any) => r?.state === 'lost');
    const ids: string[] = [];
    for (let n = 1; n <= 4; n++) {
      const r = res[String(n)], id = foes[String(n)] ?? (n === 4 && sh.bosses?.length === 1 ? sh.bosses[0] : null);
      if (id && (r ? r.state === 'won' || r.caught : !lost && n <= (st.fight_no || 0))) ids.push(id);
    }
    return { mons: ids.map((id) => mon(id)).filter((m): m is Mon => !!m), lost };
  });

  // every Pokémon's moves with the PP left: a player with a console sends the game's own numbers; the others are counted by the consoles from the
  // battle text (Pressure doubles a move aimed at the foe). A swap starts a fresh Pokémon, so the count belongs to the Pokémon it was made for.
  const teamPP = $derived(donor == null ? {} : ((snap.players?.[String(donor)]?.view?.state as any)?.team_pp ?? {}) as Record<string, { mon: string; spent: Record<string, number> }>);
  function ppRows(t: (typeof team)[number]) {
    const m = t.mon; if (!m) return [];
    const tp = teamPP[String(t.name).toLowerCase()];
    const spent = tp && tp.mon === m.id ? tp.spent : {};
    return m.moves.map((n) => {
      const base = advisor.d.moves[n]?.pp ?? null;
      const own = t.v?.moves?.find((x: { name?: string; pp?: number | null; max?: number | null }) => x.name === n);
      const left = own?.pp ?? (base == null ? null : Math.max(0, base - (spent[n] ?? 0)));
      return { n, left, max: own?.max ?? base };
    }).filter((r) => r.left != null);
  }
  // what the console's advice code works out for the chosen player: what each real teammate should do
  let adviceOut = $state<{ best?: number[] | null; chosen?: (number | null)[] | null; cur?: number | null; mates?: { name: string; mon?: string | null; label?: string | null; move?: string | null; tag?: string; why?: string }[] }>({});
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
  // what the weather or terrain does, on hover (the same text as the fight chips)
  const LH = makeConsoleLogic();
  const fieldHelp = (t: string) => LH.chipHelp({ t: t[0].toUpperCase() + t.slice(1) });
</script>

<div class="raid">
  <header class="dm-card top">
    <div class="dm-row">
      {#if boss}<MonBadge mon={boss} size={40} sub="final boss" />{:else}<b>Final boss unknown</b>{/if}
      <span class="dm-pill">{fightNo >= 1 ? (fightNo >= 4 ? 'Boss fight' : `Fight ${fightNo} of 3`) : 'Before the first fight'}</span>
      <span class="hearts" aria-label="{hearts} hearts left">{#each [0, 1, 2, 3] as h}<i class:off={h >= hearts}>♥</i>{/each}</span>
      {#if sh.weather}<span class="dm-pill help" title={fieldHelp(sh.weather)}>{sh.weather}</span>{/if}
      {#if sh.terrain}<span class="dm-pill help" title={fieldHelp(sh.terrain + ' Terrain')}>{sh.terrain} terrain</span>{/if}
    </div>
  </header>

  <div class="cols">
    <section class="dm-card">
      <h3>Lair map</h3>
      {#if !haveMap}<p class="dm-note">Waiting for a console to read the map.</p>{:else}
        <LairMap input={lairFromRoom(sh, routeSlot != null ? { best: routeOut.best, chosen: routeOut.chosen, cur: routeOut.cur } : {})} />
      {/if}
      {#if routeSlot != null}
        <h3 style="margin-top:12px">Suggested route</h3>
        <ConsoleAdvice {snap} slot={routeSlot} {advisor} mode="route" bind:out={routeOut} />
      {/if}
    </section>

    <div class="rcol">
    <section class="dm-card">
      <h3>Right now</h3>
      {#if foe}
        <MonBadge mon={foe} size={52} sub={sh.foeStatus ? `status: ${sh.foeStatus}` : ''} />
        {#if sh.foeHp != null}<div class="dm-bar" style="margin-top:8px" aria-label="Foe HP"><i style="width:{Math.round(sh.foeHp * 100)}%;background:#f87171"></i></div>{/if}
        <p class="dm-note">Turn {sh.turn ?? 1}</p>
      {:else}<p class="dm-note">No fight in progress.</p>{/if}

      {#if slot != null}
        <h3 style="margin-top:14px">For player {slot + 1}{mine?.mon ? ` · ${mine.name}` : ''}</h3>
        {#if canAdvise}
          <ConsoleAdvice {snap} {slot} {advisor} bind:out={adviceOut} />
        {:else if advice}
          <div class="dm-banner go"><b class="big">{advice.headline}</b>{advice.dyn.text}</div>
          {#each advice.rows.filter((r) => !r.out).slice(0, 4) as r (r.move)}
            <div class="row"><b>{r.label}</b> <span class="dm-note">{r.tags.slice(0, 2).join(' · ')}</span></div>
          {/each}
          {#if advice.notes.length}<p class="dm-note">{advice.notes.join(' ')}</p>{/if}
        {:else if !mine?.feeding}
          <p class="dm-note">No console in the room has read player {slot + 1}'s Pokémon yet. Advice starts once one has (the draft or a fight).</p>
        {:else}<p class="dm-note">Advice appears once a fight starts.</p>{/if}
      {/if}
    </section>

    <section class="dm-card">
      <h3>Team</h3>
      <div class="tgrid">
      {#each team as t (t.p)}
        <div class="mem" class:me={slot === t.p}>
          <div class="dm-row" style="justify-content:space-between"><b>{t.name}</b><span class="dm-note">{t.feeding ? 'console' : t.mon ? 'no console' : 'not seen'}{t.viewer ? ' · on the site' : ''}</span></div>
          {#if t.mon}<MonBadge mon={t.mon} size={40} />{/if}
          {#if canAdvise && t.p !== slot}
            {@const m = adviceOut.mates?.find((x) => x.name === t.name)}
            {#if m?.label}<p class="dm-note mate">→ {m.label}{#if m.tag} <span>· {m.tag}</span>{/if}</p>{:else if m?.why}<p class="dm-note mate">{m.why}</p>{/if}
          {/if}
          {#if ppRows(t).length}<div class="pps">{#each ppRows(t) as r (r.n)}<span class:low={r.max && r.left! / r.max <= 0.25} class:zero={r.left === 0}>{r.n} <b>{r.left}{r.max ? '/' + r.max : ''}</b></span>{/each}</div>{/if}
          {#if t.known}<div class="dm-bar" style="margin-top:6px"><i style="width:{Math.round(HP_FRAC[t.hp] * 100)}%;background:{HPCOL[t.hp]}"></i></div>{/if}
        </div>
      {/each}
      </div>
    </section>
    </div>
  </div>
  {#if endView}<div style="margin-top:12px"><ShinyCheck mons={endView.mons} lostRun={endView.lost} room /></div>{/if}
</div>

<style>
  .help { cursor: help; }
  .cols { display: grid; gap: 12px; grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr); align-items: start; }
  .rcol { min-width: 0; display: flex; flex-direction: column; gap: 12px; } .rcol :global(.dm-card) { margin: 0; }
  .tgrid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 0 12px; }
  @media (max-width: 900px) { .cols { grid-template-columns: 1fr; } }
  .top .hearts i { font-style: normal; color: #f43f5e; font-size: 20px; margin-right: 2px; }
  .top .hearts i.off { opacity: .2; filter: grayscale(1); }
  .mem { padding: 8px 0; border-top: 1px solid var(--line); }
  .mem:first-of-type { border-top: 0; }
  .mem.me { background: #1b2540; margin: 0 -8px; padding: 8px; border-radius: 10px; }
  .row { padding: 4px 0; }
  .pps { display: grid; grid-template-columns: 1fr 1fr; gap: 1px 10px; font-size: 12px; color: var(--mut); margin-top: 6px; }
  .pps b { color: var(--txt); } .pps .low b { color: #fbbf24; } .pps .zero { opacity: .5; } .pps .zero b { color: #f87171; }
  .mate { margin: 4px 0 0; color: var(--txt); } .mate span { color: var(--mut); }
</style>
