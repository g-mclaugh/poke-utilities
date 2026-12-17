<script lang="ts">
  import MonBadge from './MonBadge.svelte';
  import MonPicker from './MonPicker.svelte';
  import HpDots from './HpDots.svelte';
  import QuickFoe from './QuickFoe.svelte';
  import FoeFix from './FoeFix.svelte';
  import StatusPick from './StatusPick.svelte';
  import Sprite from './Sprite.svelte';
  import TypeChip from '#lib/components/TypeChip.svelte';
  import { withItem } from './items';
  import { displayName } from './calc';
  import { spriteFile } from './types';
  import { bossDynamaxTurn, resolveDynamax } from './dmaxPlan';
  import { HP_FRAC } from './types';
  import { FIGHT_TURNS } from './advisor';
  import type { Run } from './run.svelte';
  import TurnOrder from './TurnOrder.svelte';
  import { makeConsoleLogic } from './consoleLogic';
  let { run }: { run: Run } = $props();
  const adv = $derived(run.advisor!);
  const base = $derived(adv.mon(run.me.mon));
  const me = $derived(base ? (run.abilitiesOff ? { ...withItem(base, run.me.item), ability: base.ability === 'Imposter' ? 'Imposter' : '' } : withItem(base, run.me.item)) : undefined);
  const foe = $derived(adv.mon(run.foe));
  const final = $derived(run.battle >= 4);
  $effect(() => { if (final && run.target && run.foe !== run.target) run.setFoe(run.target); });
  // the turn order, by the console's own code (core/logic.js fightState) on what is set here: Speed with your stat stages, burns
  // and paralysis, the weather and terrain (Swift Swim, Surge Surfer...), abilities switched off by the shockwave
  const L = makeConsoleLogic();
  const names = $derived(run.members.map((_, i) => run.name(i)));
  const fs = $derived.by(() => {
    if (!run.me.mon || !run.foe) return null;
    const n = names, by = (st: string) => n.filter((_, i) => run.members[i].status === st);
    const s = {
      pick: { players: n, picks: Object.fromEntries(n.map((x, i) => [x, run.members[i].mon]).filter(([, v]) => v)) }, party: [],
      battle: { me: run.me.mon, foe: run.foe },
      fight: { turn: run.turn, weak: run.twice, foe_status: run.foeStatus, weather: run.weather, terrain: run.terrain, used: [],
        down: n.filter((_, i) => run.members[i].hp === 'fainted'),
        mods: { stages: { [n[0]]: run.stages, foe: run.foeStages }, burned: by('brn'), para: by('par'), helped: [], screens: {},
          nullified: run.abilitiesOff, abil_back: n.slice(1) } }
    };
    try { return L.fightState(s, { me: run.me.mon }, adv.d); } catch { return null; }
  });
  const beforeFoe = (i: number) => {
    const o = fs?.order ?? [], me = o.findIndex((x: any) => !x.foe && x.name === names[i]), f = o.findIndex((x: any) => x.foe);
    return me < 0 || f < 0 || o[me].spe == null || o[me].spe === o[f].spe ? null : me < f;
  };
  const common = $derived({
    hp: run.me.hp, turn: run.turn, allies: run.allies, humans: run.humans, lowestAllyHp: run.lowestAlly,
    pp: run.me.pp, hearts: run.hearts, fightsLeft: Math.max(0, 3 - run.battle), stages: run.stages, foeStages: run.foeStages, boss: final ? null : run.boss,
    status: run.me.status, foeStatus: run.foeStatus, twice: run.twice, pending: run.pending,
    weather: run.weather, terrain: run.terrain, beforeFoe: beforeFoe(0)
  });
  const advice = $derived(me && foe ? adv.adviseBattle({ me, foe, dyn: run.dyn, dynTurn: run.dynTurn, dmaxIn: run.dmaxIn, dmaxUsed: (run.dmx.used ?? []).includes(0) && run.dyn !== 'active', holder: run.name(run.dmx.holder), ...common }) : null);
  // the last regular fight: the Dynamax meter carries into the boss fight, so the call below also looks ahead to it
  let whoPick = $state<number | null | undefined>(undefined);
  const lookahead = $derived.by(() => {
    if (run.battle !== 3 || final) return { use: null, hold: null };
    const kinds = run.members.map((m) => m.kind), left = Math.max(1, FIGHT_TURNS - run.turn + 1);
    return { hold: bossDynamaxTurn(run.dmx, kinds, left, false), use: run.dyn === 'available' ? bossDynamaxTurn(run.dmx, kinds, left, true) : null };
  });
  const verdict = $derived(advice ? resolveDynamax(advice.dyn, {
    battle: run.battle, dyn: run.dyn, choosing: whoPick === 0, worst: advice.worst, hpFrac: HP_FRAC[run.me.hp], turn: run.turn,
    use: lookahead.use, hold: lookahead.hold, left: run.dmx.left, boss: run.boss?.name ?? 'the boss'
  }) : null);
  const call = $derived(verdict?.call);

  // ---- this turn's draft: filled in with the advice, changed with a tap, committed with "Take turn"
  /** who Dynamaxes this turn: undefined = the default below */
  /** the move you used: undefined = the best one; null = you couldn't move */
  let movePick = $state<number | null | undefined>(undefined);
  let setFor = $state<number | null>(null);
  $effect(() => { run.turn; run.battle; whoPick = undefined; movePick = undefined; });
  const whoDefault = $derived(run.dmx.active ? null : run.dyn === 'available' ? (call === 'now' ? 0 : null) : run.defaultDynamaxer());
  const who = $derived(whoPick === undefined ? whoDefault : whoPick);
  const iMax = $derived(run.dyn === 'active' || who === 0);
  // about to Dynamax: rank the moves as the Max Moves they will become
  const maxAdvice = $derived(me && foe && who === 0 && run.dyn !== 'active' ? adv.adviseBattle({ me, foe, dyn: 'active', dynTurn: 1, ...common }) : null);
  const rows = $derived(maxAdvice?.rows ?? advice?.rows ?? []);
  const best = $derived(rows.findIndex((r) => r.pick));
  const move = $derived(movePick === undefined ? (run.pending?.kind === 'recharge' ? null : best >= 0 ? best : null) : movePick);
  const pickRow = $derived(best >= 0 ? rows[best] : undefined);
  const headline = $derived(!advice ? '' : who === 0 && run.dyn !== 'active' && pickRow ? `Dynamax → ${pickRow.cat === 'status' ? 'Max Guard' : pickRow.maxName ?? pickRow.move}` : advice.headline.replace(/^Use /, ''));
  // fights 1-3: win them while keeping something for the boss (PP of its best counter, hearts); the Dynamax side is in `verdict`
  const reserveNote = $derived.by(() => {
    const r = (maxAdvice ?? advice)?.reserve;
    if (final || !r) return '';
    const out: string[] = [];
    const using = move != null && rows[move]?.ppFrom === r.move;
    if (r.pp - r.drain < r.need) {
      // one call: the note follows the move that is selected, so it never says "keep" while the move is being used
      if (using && best >= 0 && rows[best]?.ppFrom === r.move) out.push(`${r.move} is also your best attack on ${r.boss} (${r.pp} PP left; it holds ${r.max} at most). Nothing else is close, so use it here.`);
      else if (using) out.push(`${r.move} is your best attack on ${r.boss} too: using it here leaves less for that fight (${r.pp} of ${r.max} PP now).`);
      else out.push(`Keep ${r.move} for ${r.boss}: ${r.pp} of ${r.max} PP left, ${r.need} would be ideal there.`);
    }
    // a Max Move spends the PP of the move it replaced
    if (r.drain > 0) out.push(`${r.maxName ?? 'Max Move'} runs on ${r.move}’s PP: this Dynamax spends about ${r.drain} of it, leaving ${r.pp - r.drain}.`);
    if (r.hearts <= 2) out.push(`${r.hearts} heart${r.hearts === 1 ? '' : 's'} left: avoid faints now, ${r.boss} needs them.`);
    return out.join(' ');
  });
  const plan = $derived(run.plan());
  const claim = $derived(plan && foe && !final ? adv.adviseSwap(foe.id, run.members, { ...plan, legendNext: run.battle >= 3, next: {} }, 'claim') : null);
  // what each real teammate should do this turn (a glance; their stat changes aren't tracked, PP is the guess from turns fought)
  const mates = $derived.by(() => {
    if (!foe) return [];
    const out: { i: number; text: string; why: string }[] = [];
    run.members.forEach((m, i) => {
      if (m.kind !== 'human' || !m.mon || m.hp === 'fainted') return;
      const mon = adv.mon(m.mon);
      if (!mon) return;
      const active = run.dmx.active && run.dmx.holder === i;
      const maxNow = active || who === i;
      const a = adv.adviseBattle({
        me: withItem(mon, m.item), hp: m.hp, foe, turn: run.turn, dyn: maxNow ? 'active' : 'unavailable', dynTurn: active ? Math.max(1, 3 - run.dmx.left) : 1,
        allies: run.allies, humans: run.humans, lowestAllyHp: run.lowestAlly, pp: adv.memberPP(m), hearts: run.hearts,
        foeStages: run.foeStages, boss: final ? null : run.boss, fightsLeft: Math.max(0, 3 - run.battle), status: m.status, foeStatus: run.foeStatus, twice: run.twice,
        weather: run.weather, terrain: run.terrain, beforeFoe: beforeFoe(i)
      });
      const pick = a.rows.find((r) => r.pick);
      const nm = pick ? (maxNow ? (pick.cat === 'status' ? 'Max Guard' : pick.maxName ?? pick.move) : pick.move) : null;
      out.push({ i, text: nm ? `${maxNow ? 'Dynamax → ' : ''}${nm}` : a.headline.replace(/^Use /, ''), why: pick ? short(pick.tags) : '' });
    });
    return out;
  });
  const pct = (n: number) => (n >= 1 ? 'KO' : `${Math.round(n * 100)}%`);
  const stageText = $derived(Object.entries(run.stages).filter(([, v]) => v).map(([k, v]) => `${k} ${v! > 0 ? '+' : ''}${v}`).join(' · '));
  const foeStageText = $derived(Object.entries(run.foeStages).filter(([, v]) => v).map(([k, v]) => `${k} ${v! > 0 ? '+' : ''}${v}`).join(' · '));
  const moveName = (k: number | null) => (k == null ? 'nothing (couldn’t move)' : rows[k] ? (iMax ? (rows[k].cat === 'status' ? 'Max Guard' : rows[k].maxName ?? rows[k].move) : rows[k].move) : '');
  function short(tags: string[]) {
    return tags.find((x) => x.startsWith('don’t start')) ?? tags.find((x) => x.startsWith('save PP')) ?? tags.find((x) => x.startsWith('super') || x.startsWith('resisted') || x.startsWith('immune') || x === 'no effect' || x === 'no PP left') ?? tags.find((x) => x.startsWith('you get Dynamax')) ?? '';
  }
  function take() { run.takeTurn(move, who); }
  let fixing = $state(false);
  let confirmLose = $state(false);
  function lose() {
    if (!confirmLose) { confirmLose = true; setTimeout(() => (confirmLose = false), 4000); return; }
    confirmLose = false; run.loseRun();
  }
  // the winning turn only counts a Dynamax that was picked by hand: the fight may have ended before anyone used the energy
  function won() { run.finishFight(move, whoPick === undefined ? null : whoPick); }
</script>

<section class="dm-card fight">
  {#if !final && !foe}
    <h3>Fight {run.battle}: who is it?</h3>
    <QuickFoe advisor={adv} type={run.next.type ?? null} onpick={(id) => run.correctFoe(id)} />
  {:else if foe}
    <div class="dm-row" style="justify-content:space-between;flex-wrap:nowrap;align-items:flex-start">
      <MonBadge mon={foe} size={40} sub={final ? 'Final boss' : foeStageText ? `Foe: ${foeStageText}` : ''} />
      <button type="button" class="dm-btn sm fixb" class:on={fixing} aria-expanded={fixing} onclick={() => (fixing = !fixing)}>✎ Wrong foe?</button>
    </div>
    {#if fixing}<FoeFix {run} onclose={() => (fixing = false)} />{/if}
    <div class="dm-row" style="gap:6px;margin-top:6px">
      <StatusPick value={run.foeStatus} onchange={(s) => run.setFoeStatus(s)} label={`${foe.name} status`} />
      <button type="button" class="dm-btn sm" class:on={run.twice} aria-pressed={run.twice} onclick={() => run.setTwice(!run.twice)}>{run.twice ? '✓ Acting twice' : 'Acting twice?'}</button>
      <select class="fld" value={run.weather ?? ''} onchange={(e) => run.setWeather(e.currentTarget.value || null)} aria-label="Weather" title={run.weather ? L.chipHelp({ t: run.weather[0].toUpperCase() + run.weather.slice(1) }) : 'Weather on the field: water and fire damage, Speed abilities'}>
        <option value="">No weather</option><option value="sun">Sun</option><option value="rain">Rain</option><option value="sand">Sandstorm</option><option value="hail">Hail</option>
      </select>
      <select class="fld" value={run.terrain ?? ''} onchange={(e) => run.setTerrain(e.currentTarget.value || null)} aria-label="Terrain" title={run.terrain ? L.chipHelp({ t: run.terrain[0].toUpperCase() + run.terrain.slice(1) + ' Terrain' }) : 'Terrain on the field: boosts a type, blocks priority (Psychic), and more'}>
        <option value="">No terrain</option><option value="electric">Electric Terrain</option><option value="grassy">Grassy Terrain</option><option value="psychic">Psychic Terrain</option><option value="misty">Misty Terrain</option>
      </select>
    </div>
    <TurnOrder {fs} advisor={adv} field={false} />
  {/if}

  {#if !me}
    <p class="dm-note" style="margin-top:10px">Set your Pokémon in “Your team” (or take one in step 1) to get advice.</p>
  {:else if advice && foe}
    <button type="button" class="shock" class:hit={run.abilitiesOff} onclick={() => run.shockwave()} title="The foe sent out a shockwave that nullified stat changes and abilities">
      <span class="ic">⚡</span>
      <span class="tx"><b>{run.abilitiesOff ? 'Shockwave hit' : 'Shockwave hit you?'}</b><small>{run.abilitiesOff ? 'Stat changes wiped, abilities off. Tap again if it hit again.' : 'Tap when the foe’s shockwave clears stat changes and abilities.'}</small></span>
    </button>
    <div class="step"><span class="n">1</span> Check HP and status <span class="dm-note">(tap only what changed)</span></div>
    <div class="team">
      {#each run.members as m, i (m.id)}
        {@const mon = adv.mon(m.mon)}
        <div class="trow">
          <div class="who2">
            {#if mon}<Sprite file={spriteFile(mon)} size={30} shiny={false} />{/if}
            <span><b>{run.name(i)}</b><br /><span class="dm-note">{mon ? displayName(mon).replace(' (G-Max)', '') : '?'}</span></span>
          </div>
          {#if mon}
            <div class="ctl">
              <HpDots value={m.hp} onchange={(h) => run.setHp(i, h)} label={`${run.name(i)} HP`} />
              <StatusPick value={m.status} onchange={(s) => run.setStatus(i, s)} label={`${run.name(i)} status`} />
            </div>
          {:else}
            <button type="button" class="dm-btn sm" onclick={() => (setFor = setFor === i ? null : i)}>Set Pokémon</button>
          {/if}
        </div>
        {#if setFor === i}<MonPicker advisor={adv} value={null} onpick={(id) => { if (id) { run.members[i].mon = id; run.members[i].hp = 'full'; } setFor = null; }} placeholder={`${run.name(i)}’s Pokémon…`} />{/if}
      {/each}
      <p class="dm-note" style="margin:2px 0 0">Fainted (✕) costs a heart; the Pokémon comes back at full HP next turn.</p>
    </div>

    <div class="step"><span class="n">2</span> Who Dynamaxes this turn?</div>
    {#if run.dmx.active}
      <p class="dm-note" style="margin:2px 0 0">{run.name(run.dmx.holder)} {run.dmx.holder === 0 ? 'are' : 'is'} Dynamaxed, {run.dmx.left} turn{run.dmx.left === 1 ? '' : 's'} left.</p>
    {:else}
      <div class="dm-row who" role="group" aria-label="Who Dynamaxes this turn">
        {#each run.members as m, i (m.id)}
          {#if m.kind !== 'cpu'}<button type="button" class="dm-btn sm" class:on={who === i} aria-pressed={who === i} onclick={() => (whoPick = i)}>{run.name(i)}{i === run.dmx.holder && run.dmx.meter >= 3 ? ' ⚡' : ''}</button>{/if}
        {/each}
        <button type="button" class="dm-btn sm" class:on={who == null} aria-pressed={who == null} onclick={() => (whoPick = null)}>Nobody</button>
      </div>
      <p class="dm-note" style="margin:2px 0 0">{run.members[run.dmx.holder]?.kind === 'cpu' ? `${run.name(run.dmx.holder)} holds the energy; CPUs never Dynamax.` : '⚡ holds the energy.'} Pick someone else if the app lost track.</p>
    {/if}

    {#if mates.length}
      <div class="mates" aria-label="What your teammates should use">
        <b>Teammates should use</b>
        {#each mates as t (t.i)}<div><b>{run.name(t.i)}</b>: {t.text}{#if t.why}<span class="dm-note"> · {t.why}</span>{/if}</div>{/each}
      </div>
    {/if}

    <div class="step"><span class="n">3</span> Your move <span class="dm-note">(best is already picked)</span></div>
    <div class="head" style="margin-top:6px" class:max={iMax} aria-live="polite">
      <b>{headline}</b>
      {#if advice.notes.length || advice.turnWarning}<div class="dm-note warnline">{[...advice.notes, advice.turnWarning].filter(Boolean).join(' ')}</div>{/if}
      {#if call === 'soon' || call === 'first'}<div class="dm-note warnline">{verdict?.text}</div>{/if}
      {#if reserveNote}<div class="dm-note warnline">{reserveNote}</div>{/if}
      {#if verdict?.note}<div class="dm-note warnline">{verdict.note}</div>{/if}
    </div>

    <div class="moves" role="group" aria-label="The move you use">
      {#each rows as r, k (r.move)}
        <button type="button" class="mv" class:pick={r.pick} class:sel={move === k} class:out={r.out} aria-pressed={move === k} onclick={() => (movePick = k)}>
          <span class="top"><TypeChip t={r.type} icon />{#if !iMax && r.tags.some((x) => x.startsWith('two-turn'))}<span class="two">2-TURN</span>{/if}{#if r.pick}<span class="best">BEST</span>{/if}</span>
          <span class="nm">{iMax ? (r.cat === 'status' ? 'Max Guard' : r.maxName ?? r.move) : r.move}</span>
          <span class="sub" title={r.tags.join(" · ")}><span class:low={r.pp <= 2}>{#if iMax}{r.ppFrom}: {/if}{r.pp}/{r.ppMax} PP</span>{#if short(r.tags)} · {short(r.tags)}{/if}</span>
        </button>
      {/each}
    </div>
    <button type="button" class="dm-btn sm" style="margin-top:6px" class:on={move == null} onclick={() => (movePick = null)}>Couldn’t move (asleep, fainted, cheering…)</button>

    <!-- stays pinned to the bottom of the screen while you scroll, so committing the turn is always one thumb away -->
    <button type="button" class="dm-btn pri go" onclick={take}>Take turn {run.turn} ✓<span class="recap">{who != null ? `${run.name(who)} Dynamax${who === 0 ? '' : 'es'} · ` : ''}you use {moveName(move)}</span></button>

    <div class="dm-row acts">
      <button type="button" class="dm-btn won" onclick={won}>{final ? 'Boss defeated ✓' : 'Foe defeated ✓'}</button>
    </div>
    <!-- ends the run: needs a second tap so a mis-tap can't end it, and Undo brings it back -->
    <button type="button" class="dm-btn sm lose" class:arm={confirmLose} onclick={lose}>{confirmLose ? 'Tap again: the run is over' : run.hearts <= 0 ? 'Out of hearts: end the run' : 'Lost all hearts / blown out of the den'}</button>
    {#if stageText || run.abilitiesOff}<div class="dm-note">{stageText ? `You: ${stageText}` : ''}{run.abilitiesOff ? ' · abilities off' : ''}</div>{/if}

    {#if claim && claim.verdict !== 'none'}
      <div class="dm-note claim">If you win: {claim.verdict === 'take' ? `${run.name(run.members.findIndex((m) => m.id === claim.top!.member.id))} should claim ${displayName(foe)} (+${Math.round(claim.top!.gain)})` : `no need to claim ${displayName(foe)}`}.</div>
    {/if}

    <details class="more">
      <summary>Why, and what {foe.name} can do</summary>
      <div class="dm-banner" class:go={call === 'now' || call === 'first'}><b>Dynamax:</b> {verdict?.text ?? advice.dyn.text}</div>
      {#each rows as r (r.move)}
        <div class="dm-note" style="margin:3px 0"><b>{r.move}</b>{#if r.maxName && r.cat !== 'status'} ({r.maxName}: {r.maxText}){/if} · {r.support ? `${r.label}: ${r.support}` : r.tags.join(' · ')}</div>
      {/each}
      <h3 style="margin-top:10px">{foe.name}’s attacks on you</h3>
      {#each advice.threats as t (t.move)}
        <div class="dm-row th">
          <TypeChip t={t.type} icon /><b>{t.move}</b>
          <span class="dm-pill" class:bad={t.ofCurrent >= 1} class:warn={t.ofCurrent >= 0.6 && t.ofCurrent < 1}>{t.immune ? 'blocked' : pct(t.ofCurrent)}</span>
          {#if t.spread}<span class="dm-pill warn">whole team</span>{/if}
          {#if t.note?.length}<span class="dm-note">{t.note.join('; ')}</span>{/if}
        </div>
      {/each}
      <p class="dm-note">Opponents are Dynamaxed, so their attacks land as Max Moves. Percentages are of your current HP, per attack. {foe.boss ? 'The boss can send out a shockwave that wipes your stat changes and its own drops and switches off most abilities, and starts acting twice once its HP is low.' : ''}</p>
      {#if advice.support.length}
        <h3 style="margin-top:10px">Support worth using</h3>
        {#each advice.support as s (s.move)}<div class="th"><b>{s.move}</b> <span class="dm-note">· {s.why}</span></div>{/each}
      {/if}
    </details>
  {/if}
</section>

<style>
  .fld { font: inherit; font-size: 13px; padding: 4px 8px; border-radius: 8px; background: var(--deep); color: var(--txt); border: 1px solid var(--line); }
  .fixb { border-color: #f59e0b; min-height: 40px; }
  .head { margin-top: 10px; padding: 10px 12px; border-radius: 12px; border: 1px solid #2f7d4f; background: #12301f; }
  .head.max { border-color: #b4549b; background: #3a1533; }
  .head b { font-size: 20px; display: block; }
  .warnline { color: #fde68a; margin-top: 4px; }
  .shock { all: unset; cursor: pointer; box-sizing: border-box; width: 100%; display: flex; align-items: center; gap: 10px; margin-top: 10px; min-height: 52px; padding: 8px 12px; border-radius: 12px; border: 2px solid #f59e0b; background: #3b2a08; color: #fde68a; }
  .shock.hit { border-color: #b4549b; background: #3a1533; color: #f5d0fe; }
  .shock .ic { font-size: 26px; line-height: 1; }
  .shock .tx { display: flex; flex-direction: column; gap: 1px; }
  .shock b { font-size: 16px; }
  .shock small { font-size: 11px; opacity: 0.85; }
  .shock:active { filter: brightness(1.25); }
  .step { margin-top: 12px; font-weight: 700; font-size: 13px; display: flex; gap: 6px; align-items: center; }
  .step .n { display: inline-flex; width: 20px; height: 20px; border-radius: 50%; background: var(--acc); color: #fff; align-items: center; justify-content: center; font-size: 12px; }
  .who { margin-top: 6px; gap: 4px; }
  .moves { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 6px; }
  .mv { display: flex; flex-direction: column; align-items: flex-start; gap: 3px; min-height: 72px; padding: 8px 10px; border-radius: 12px; border: 1px solid var(--line); background: var(--deep); color: var(--txt); font: inherit; text-align: left; cursor: pointer; }
  .mv.pick { border-color: #2f7d4f; }
  .mv.sel { border-color: #34d399; background: #12301f; box-shadow: 0 0 0 2px #34d399 inset; }
  .mv.out { opacity: 0.45; }
  .mv .top { display: flex; gap: 6px; align-items: center; width: 100%; }
  .mv .two { font-size: 10px; font-weight: 800; padding: 1px 5px; border-radius: 5px; background: #4a3a12; color: #fde68a; }
  .mv .best { margin-left: auto; font-size: 11px; font-weight: 800; color: #bbf7d0; }
  .mv .nm { font-weight: 700; font-size: 15px; line-height: 1.2; }
  .mv .sub { font-size: 11px; color: var(--mut); }
  .mv .sub .low { color: #fca5a5; font-weight: 700; }
  .team { margin-top: 6px; }
  .trow { display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 6px 0; border-bottom: 1px solid var(--line); flex-wrap: wrap; }
  .who2 { display: flex; align-items: center; gap: 6px; min-width: 120px; font-size: 13px; line-height: 1.15; }
  .ctl { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
  .go { position: sticky; bottom: 10px; z-index: 15; width: 100%; margin-top: 12px; padding: 10px 14px; font-size: 17px; box-shadow: 0 6px 24px rgba(0, 0, 0, 0.55); display: flex; flex-direction: column; align-items: center; gap: 2px; }
  .recap { font-size: 12px; font-weight: 600; opacity: 0.8; }
  .acts { margin-top: 10px; }
  .won { flex: 1; }
  .lose { width: 100%; margin-top: 8px; color: #fca5a5; border-color: var(--bad-line); }
  .lose.arm { background: var(--bad-line); color: #fff; }
  .claim { margin-top: 10px; }
  .mates { margin-top: 10px; padding: 8px 10px; border-radius: 10px; border: 1px solid var(--line); background: var(--deep); font-size: 13px; line-height: 1.5; }
  .more { margin-top: 12px; }
  .more summary { cursor: pointer; color: var(--mut); font-size: 13px; }
  .th { margin: 5px 0; }
</style>
