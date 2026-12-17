<script lang="ts">
  import MonBadge from './MonBadge.svelte';
  import FightChips from './FightChips.svelte';
  import TurnOrder from './TurnOrder.svelte';
  import TypeChip from '#lib/components/TypeChip.svelte';
  import type { Advisor } from './advisor';
  import type { RoomSnapshot } from './room.svelte';
  import { playerInputs } from './roomInputs';
  import { makeConsoleLogic } from './consoleLogic';
  import { displayName } from './calc';

  /**
   * "Right now" for one player of a room, from the console page's own advice code (core/logic.js) run on that player's console state:
   * the same draft pick, move scores, Dynamax call, swap, path, backpacker and scientist advice the console shows, read-only.
   */
  // mode 'route': only the suggested route (under the map, for everyone in the room, watchers included); 'now': the screen that is up
  let { snap, slot, advisor, mode = 'now', out = $bindable({}) }: { snap: RoomSnapshot; slot: number; advisor: Advisor; mode?: 'now' | 'route'; out?: { best?: number[] | null; chosen?: (number | null)[] | null; cur?: number | null; mates?: any[] } } = $props();

  const L = makeConsoleLogic();
  const data = $derived(advisor.d);
  const inp = $derived(playerInputs(snap, slot));
  const mon = (id?: string | null) => (id ? advisor.mon(id) ?? null : null);
  const pct = (x: number | null | undefined) => (x == null ? null : Math.round(Math.max(0, Math.min(1, x)) * 100));
  const standing = (p: number) => (p >= 50 ? `top ${Math.max(1, 100 - p)}%` : `bottom ${Math.max(1, p)}%`);
  const dep = (_: unknown) => 0;     // reads a derived value so this one recomputes after it
  const guard = <T,>(f: () => T): T | null => { try { return f(); } catch { return null; } };

  // the phase sticks through animations (the screen reads 'other' while the battle UI is hidden)
  const scr = $derived.by(() => { const s = inp?.s; return !s ? '' : s.phase && s.phase !== 'start' ? s.phase : s.screen; });
  // the console plans the route on every refresh, and its swap and trade advice is judged against that route: do the same
  const route = $derived(inp ? guard(() => L.compute(inp.s, inp.ctl, data, inp.foes)) : null);
  const now = $derived(mode === 'now');
  const team = $derived(inp && now ? (dep(route), guard(() => L.computeTeam(inp.s, inp.ctl, data, inp.foes, inp.memo))) : null);
  $effect(() => {
    const r = route;
    out = { best: r?.ok && r.source === 'map' ? r.path : null, chosen: r?.ok && r.source === 'map' ? r.chosen ?? null : null, cur: r?.ok && r.source === 'map' ? r.row : null, mates: team?.mates ?? [] };
  });
  const fight = $derived(inp && now && scr === 'battle' ? (dep(route), guard(() => L.computeFight(inp.s, inp.ctl, data, inp.memo))) : null);
  // stat changes, status, screens and the turn order, from the console's battle log (the same as its own page shows)
  const fs = $derived(inp && now && scr === 'battle' ? guard(() => L.fightState(inp.s, inp.ctl, data)) : null);
  const pick = $derived(inp && now && scr === 'pick' ? guard(() => L.computePick(inp.s, inp.ctl, data, inp.memo)) : null);
  const f2 = $derived.by(() => { const o = { ...(inp?.foes ?? {}) }; const s = inp?.s; if (s?.swap?.new) o[String(s.fight_no || 0)] = s.swap.new; return o; });
  const swap = $derived(inp && now && (scr === 'swap' || scr === 'catch') ? (dep(route), guard(() => L.computeSwap(inp.s, inp.ctl, data, f2))) : null);
  // a player with no console: which 5 items they were offered is not known, so the whole pool is ranked for their Pokémon
  const items = $derived(inp && now && scr === 'items' && (inp.derived || inp.s.encounter?.offer) ? (dep(route), guard(() => L.computeItems(inp.derived ? inp.s : { ...inp.s, encounter: { offer: inp.s.encounter.offer.filter(Boolean) } }, inp.ctl, data, inp.memo))) : null);
  const sci = $derived(inp && now && scr === 'scientist' ? (dep(route), guard(() => L.computeScientist(inp.s, inp.ctl, data))) : null);
  const fromName = $derived(inp?.derived ? (snap.players?.[String(inp.from)]?.name || `player ${inp.from + 1}`) : '');
  const ranks = (id: string) => (inp ? guard(() => L.ranksOf(inp.s, inp.ctl, id)) : null);
  const grade = (p: number | null | undefined) => (p == null ? '' : p >= 90 ? 'Excellent' : p >= 75 ? 'Great' : p >= 55 ? 'Good' : p >= 35 ? 'Fair' : 'Weak');

  const tn = $derived(inp?.s.fight?.turn || 0);
  const tag = $derived.by(() => {
    const s = inp?.s; if (!s) return '';
    if (scr === 'pick') return s.pick?.decider ? `${s.pick.decider} is picking` : 'Draft';
    if (scr === 'battle') return `Fight ${s.fight_no || '?'} · ${!tn ? 'starting' : s.fight?.choosing ? `choose turn ${tn}/10` : `turn ${tn}/10 playing`}${s.fight?.weak ? ' · acts twice' : ''}`;
    if (scr === 'swap') return 'Swap?';
    if (scr === 'catch') return 'Catch it';
    if (scr === 'items') return 'Backpacker';
    if (scr === 'scientist') return 'Scientist';
    if (scr === 'route') return 'Choose a path';
    if (scr === 'lost' || scr === 'end') return 'Run over';
    return '';
  });
  const dynCall = $derived.by(() => {
    const ft = fight, s = inp?.s; if (!ft?.ok) return null;
    const call = ft.dyn?.call;
    if (!ft.maxed && call === 'now' && s.fight?.dynamax?.ready) return { t: 'DYNAMAX NOW', now: true };
    if (call === 'first') return { t: 'Dynamax next turn', now: false };
    if (call === 'hold') return { t: 'Hold Dynamax for the boss', now: false };
    if (call === 'skip') return { t: 'No Dynamax: finish it', now: false };
    if (call === 'pass' && ft.dmaxBy) return { t: `Let ${ft.dmaxBy.name} Dynamax`, now: false };
    return ft.maxed ? { t: 'DYNAMAXED', now: true } : null;
  });
  const dmg = (m: any) => {
    if (m.out || m.score == null) return ['', ''];
    if (m.cat === 'status' || m.dmg == null) return [m.cat === 'status' ? 'SUPPORT' : '', ''];
    const p = Math.round(m.dmg * 100);
    return [m.dmg <= 0 ? '0%' : p < 1 ? '<1%' : '≈' + Math.min(p, 100) + '%', 'of its HP'];
  };
  const hpColor = (f: number) => (f > 0.5 ? '#22e06b' : f > 0.2 ? '#f2c14e' : '#ff4d6d');
  const meHp = $derived.by(() => { const s = inp?.s, b = s?.battle; return s?.fight?.me_down ? 0 : b?.hp != null && b?.hpmax ? b.hp / b.hpmax : null; });
</script>

{#snippet rank(id: string)}
  {@const r = ranks(id)}
  {#if r}
    <div class="rl"><span>this run</span><b class="g{grade(r.run).toLowerCase()}">{grade(r.run)}</b><i>{r.run == null ? '' : standing(r.run)}</i></div>
    <div class="rl"><span>in general</span><b class="g{grade(r.general).toLowerCase()}">{grade(r.general)}</b><i>{standing(r.general)}</i></div>
  {/if}
{/snippet}
{#snippet routeCards(head: boolean)}
  {#if route?.ok && route.source === 'map'}
    {@const o = route.stages?.[route.row]?.[route.path[route.row]]}
    {#if head}<div class="dm-row"><div class="hero">Take the {o ? (o.guess || (o.type ? o.type.toUpperCase() : 'UNREAD')) : '?'} path</div>{#if o?.type}<TypeChip t={o.type} icon />{/if}</div>{/if}
    <p class="dm-note">{route.consoleRoute ? 'The route the console shows, from here' : 'Best route from here'}</p>
    <div class="cards">
          {#each [route.row, route.row + 1, route.row + 2, 3].filter((f, i, a) => f <= 3 && a.indexOf(f) === i) as f (f)}
            {@const oo = f < 3 && route.stages[f] ? route.stages[f][route.path[f]] : null}
            {@const si = (route.stepInfo || {})[f]}
            {@const bossId = (inp!.s.bosses || []).length > 1 ? null : (inp!.s.bosses || [])[0] || inp!.ctl.boss}
            {@const gm = oo?.guess ? [...data.rentals, ...data.bosses].find((m) => displayName(m).toLowerCase() === oo.guess.toLowerCase() || m.name.toLowerCase() === oo.guess.toLowerCase()) : null}
            <div class="card" class:best={f === route.row}>
              <b class="rk">{f === 3 ? 'BOSS' : 'FIGHT ' + (f + 1)}{#if si}<small>team {si.strength}</small>{/if}</b>
              {#if f === 3}{#if mon(bossId)}<MonBadge mon={mon(bossId)!} size={40} />{:else}<span class="dm-note">mystery boss ({(inp!.s.bosses || []).length} possible)</span>{/if}
              {:else if gm}<MonBadge mon={gm} size={40} />
              {:else}{#if oo?.type}<TypeChip t={oo.type} icon />{/if}<span class="dm-note">species unknown</span>{/if}
            </div>
          {/each}
        </div>
        {#if route.routeWhy?.length}<p class="dm-note"><b>Why:</b> {route.routeWhy.join(' · ')}</p>{/if}
        {#if route.bossNote}<p class="dm-note">{route.bossNote}</p>{/if}
      {:else if route?.ok && route.source === 'types'}
        {@const mx = Math.max(1, ...route.ranks.map((x: any) => x.score))}
        <div class="hero">Take the {route.ranks[0].type.toUpperCase()} path</div>
        {#each route.ranks as x, i (x.type)}
          <div class="row" class:best={i === 0}><div><TypeChip t={x.type} icon /></div><div class="bar"><i style="width:{x.score / mx * 100}%"></i></div><div class="sc">{Math.round(x.score)}</div></div>
        {/each}
        <p class="dm-note">{route.why}</p>
      {:else}{@render wait(route ? route.why : 'Reading the map…')}{/if}
{/snippet}
{#snippet wait(why: string)}<p class="dm-note">{why || 'Waiting…'}</p>{/snippet}

<div class="ca">
  {#if !inp}
    <p class="dm-note">{mode === 'route' ? 'The route appears once a console in the room has read the map.' : `No console in the room has sent its state yet (or player ${slot + 1} is not known). A console sends one every couple of seconds while it runs.`}</p>
  {:else if mode === 'route'}
    {@render routeCards(false)}
  {:else}
    {#if inp.derived}<p class="dm-note derived">Player {slot + 1} has no console sharing: this advice uses {fromName}'s console reads. Your own PP and Dynamax energy aren't visible, so it assumes full PP.</p>{/if}
    <div class="tg"><span class="dm-pill">{tag || 'Waiting for a screen'}</span></div>

    {#if scr === 'pick'}
      {#if pick?.ok}
        {@const best = pick.cards[0]}
        <div class="hero">Take {mon(best.id) ? displayName(mon(best.id)!) : '?'}</div>
        {#each pick.cards as c (c.id)}
          <div class="card" class:best={c.rank === 1}>
            <b class="rk">{c.rank}</b>
            {#if mon(c.id)}<MonBadge mon={mon(c.id)!} size={48} />{/if}
            {#if c.reasons?.length}<ul class="why">{#each c.reasons.slice(0, c.rank === 1 ? 3 : 2) as x}<li>{x}</li>{/each}</ul>{/if}
            <div class="rl"><span>{pick.boss ? `vs ${pick.boss} run` : 'this run'}</span><b class="g{grade(c.pct).toLowerCase()}">{grade(c.pct)}</b><i>{c.pct == null ? '' : standing(c.pct)}</i></div>
            <div class="rl"><span>in general</span><b class="g{grade(c.general).toLowerCase()}">{grade(c.general)}</b><i>{standing(c.general)}</i></div>
          </div>
        {/each}
        {#if pick.why}<p class="dm-note">{pick.why}</p>{/if}
      {:else}{@render wait(pick?.why)}{/if}

    {:else if scr === 'battle'}
      <div class="vs">
        <div class="fc"><span class="dm-note">YOU</span>{#if mon(inp.s.battle?.me || inp.ctl.me)}<MonBadge mon={mon(inp.s.battle?.me || inp.ctl.me)!} size={44} />{/if}
          {#if meHp != null}<div class="dm-bar"><i style="width:{pct(meHp)}%;background:{hpColor(meHp)}"></i></div>{/if}<FightChips chips={fs?.me} /></div>
        <div class="fc"><span class="dm-note">FOE</span>{#if mon(inp.s.battle?.foe)}<MonBadge mon={mon(inp.s.battle.foe)!} size={44} />{/if}
          {#if inp.s.battle?.foe_hp != null}<div class="dm-bar"><i style="width:{pct(inp.s.battle.foe_hp)}%;background:{hpColor(inp.s.battle.foe_hp)}"></i></div>{/if}<FightChips chips={fs?.foe} /></div>
      </div>
      <TurnOrder {fs} {advisor} />
      {#if fight?.ok && fight.cheer}
        <div class="hero">📣 Cheer</div><p class="dm-note">{fight.notes[0]}</p>
      {:else if fight?.ok}
        <div class="dm-row"><div class="hero">{fight.headline}</div>{#if dynCall}<span class="call" class:now={dynCall.now}>{dynCall.t}</span>{/if}</div>
        {#if fight.turnNote}<p class:bad={fight.race} class="dm-note">⏱ {fight.turnNote}</p>{/if}
        {#each fight.menu.filter((m: any) => m.label) as m, i (i)}
          {@const d = dmg(m)}
          <div class="row" class:best={m.pick} class:out={m.out}>
            <div><div class="n">{m.label}{#if m.from} <span class="dm-note">({m.from})</span>{/if}</div><div class="dm-note" title={m.out ? 'no PP left' : m.tag}>{m.out ? 'no PP left' : m.tag}</div></div>
            <div class="bar"><i style="width:{Math.round((m.score || 0) * 100)}%"></i></div>
            <div class="sc">{d[0]}<small>{d[1]}</small></div>
          </div>
        {:else}<p class="dm-note">Waiting for this player's move menu to be open.</p>{/each}
        {#if fight.dmaxBy}<p class="dm-note">⭐ {fight.dyn?.call === 'pass' ? fight.dyn.text : fight.notes[0]}</p>{/if}
      {:else}{@render wait(fight?.why)}{/if}

    {:else if scr === 'swap' || scr === 'catch'}
      {#if swap?.boss}
        <div class="hero">{scr === 'catch' ? 'Catch it!' : 'Boss beaten'}</div><p class="dm-note">The legendary was the last fight: nothing to swap.</p>
      {:else if swap?.ok && swap.taken}
        <div class="hero">{swap.taken.me ? `This player took ${swap.name}` : `${swap.taken.name} took ${swap.name}`}</div><p class="dm-note">The choice is made.</p>
      {:else if swap?.ok}
        {@const who = swap.who}
        <div class="hero">{who ? (who.me ? (who.close ? 'Maybe swap to ' : 'Swap to ') + swap.name : `${who.name} takes ${swap.name}`) : 'Nobody takes it'}</div>
        <p class="dm-note">{who ? (swap.people.find((p: any) => p.name === who.name)?.word ?? '') : swap.skip || 'Nobody gains enough to swap'}</p>
        {#if swap.whyList?.length}<ul class="why">{#each swap.whyList as x}<li>{x}</li>{/each}</ul>{/if}
        <div class="card best">{#if mon(swap.candId)}<MonBadge mon={mon(swap.candId)!} size={48} />{/if}{@render rank(swap.candId)}</div>
        {#each swap.people as p (p.name)}
          {@const r = ranks(p.id)}
          <div class="row swp" class:best={who && p.name === who.name}>
            <div><div class="n">{p.name}{p.me ? ' (this player)' : ''}</div>
              <div class="dm-note">{#if r}their {p.mon}: {grade(r.run).toLowerCase()} this run ({r.run == null ? '' : standing(r.run)}), {grade(r.general).toLowerCase()} in general{/if}{#if p.why?.length} · {p.why.join(' · ')}{/if}</div></div>
            <b class="verdict">{p.word}</b>
          </div>
        {/each}
      {:else}{@render wait(swap?.why)}{/if}

    {:else if scr === 'items' && items}
      {#if items.ok}
        {@const mx = Math.max(1, ...items.rows.map((r: any) => r.gain))}
        {#if items.all}
          <div class="hero">Take the highest one offered</div>
          <p class="dm-note">Your 5 items aren't visible, so here is every item ranked for your Pokémon: take the highest of yours, or quit if none is on the list.</p>
        {:else}<div class="hero">{items.best ? `Take ${items.best}` : 'Quit: nothing beats yours'}</div>{/if}
        {#each items.all ? items.rows.filter((r: any) => r.gain >= 1).slice(0, 10) : items.rows as r (r.item)}
          <div class="row" class:best={r.item === items.best}>
            <div><div class="n">{r.item}</div><div class="dm-note">{r.text || ''}</div></div>
            <div class="bar"><i style="width:{Math.max(0, r.gain / mx * 100)}%"></i></div>
            <div class="sc">{r.gain >= 1 ? '+' + Math.round(r.gain) : '–'}</div>
          </div>
        {/each}
      {:else}{@render wait(items.why)}{/if}

    {:else if scr === 'scientist'}
      {#if sci?.ok}
        <div class="hero">{sci.mineVerdict === 'take' ? 'Trade' : sci.mineVerdict === 'maybe' ? 'Your call' : 'Keep yours'}</div>
        <p class="dm-note">The scientist's Pokémon is a random rental: {sci.better}% of rentals beat yours.</p>
        {#each sci.people as p (p.name)}
          <div class="row" class:best={p.verdict === 'take'}>
            <div><div class="n">{p.name}: {p.verdict === 'take' ? 'trade' : p.verdict === 'maybe' ? 'your call' : 'keep'}</div><div class="dm-note">has {p.mon}</div></div>
            <div class="bar"><i style="width:{p.better}%"></i></div><div class="sc">{p.better}%</div>
          </div>
        {/each}
      {:else}{@render wait(sci?.why)}{/if}

    {:else if scr === 'route'}
      {@render routeCards(true)}

    {:else if scr === 'lost'}

      <div class="hero">Blown out of the den</div><p class="dm-note">in {inp.s.fight_no >= 4 ? 'the boss fight' : 'fight ' + inp.s.fight_no}. Keep one of the Pokémon you caught.</p>
    {:else if scr === 'end'}
      <div class="hero">{inp.s.results?.['4']?.state === 'won' ? 'Boss caught!' : 'Choose one to keep'}</div>
    {:else}{@render wait('Waiting for a screen to advise on…')}{/if}
  {/if}
</div>

<style>
  .tg { margin-bottom: 8px; }
  .hero { font-size: 26px; font-weight: 800; line-height: 1.15; margin: 4px 0; }
  .call { font-weight: 800; font-size: 13px; padding: 4px 10px; border-radius: 8px; background: var(--panel2); color: var(--txt); }
  .call.now { background: var(--acc); color: #fff; }
  .vs { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 8px; }
  .fc { background: var(--deep); border: 1px solid var(--line); border-radius: 10px; padding: 6px 8px; }
  .card { background: var(--deep); border: 1px solid var(--line); border-radius: 10px; padding: 8px; margin: 6px 0; }
  .card.best { border-color: #2f7d4f; }
  .cards { display: grid; gap: 6px; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); }
  .rk { display: block; font-size: 12px; color: var(--mut); }
  .rk small { display: block; font-weight: 600; }
  .why { margin: 4px 0 0; padding-left: 18px; font-size: 12px; color: var(--mut); }
  .rl { display: flex; gap: 8px; align-items: baseline; font-size: 12px; margin-top: 2px; }
  .rl span { color: var(--mut); min-width: 78px; } .rl i { color: var(--mut); font-style: normal; }
  .gexcellent, .ggreat { color: #22e06b; } .ggood { color: #9be07a; } .gfair { color: #ffd54a; } .gweak { color: #ff6b6b; }
  .row { display: grid; grid-template-columns: minmax(0, 1fr) 90px 70px; gap: 8px; align-items: center; padding: 6px 8px; border: 1px solid var(--line); border-radius: 9px; margin: 4px 0; background: var(--deep); }
  .row.swp { grid-template-columns: minmax(0, 1fr) auto; }
  .row.best { border-color: #2f7d4f; background: #12261d; }
  .row.out { opacity: .45; }
  .n { font-weight: 700; font-size: 14px; }
  .bar { height: 8px; background: #0b1020; border-radius: 4px; overflow: hidden; } .bar i { display: block; height: 100%; background: var(--acc); }
  .sc { text-align: right; font-weight: 700; font-size: 14px; } .sc small { display: block; font-size: 9px; font-weight: 600; color: var(--mut); text-transform: uppercase; }
  .verdict { font-size: 13px; padding: 4px 8px; border-radius: 8px; background: var(--panel2); white-space: nowrap; }
  .bad { color: #ff8a8a; font-weight: 700; }
  .derived { border-left: 3px solid var(--acc); padding-left: 8px; margin: 0 0 8px; }
</style>
