import { loadJSON } from '#lib/data';
import { MAX_OUT, linkAllowed } from './letters';
import { Advisor, RECHARGE, ppCostVs, TWO_TURN, type Plan } from './advisor';
import { basePP } from './calc';
import {
  FORKS, ROW_SIZES, HP_FRAC, LIVES, emptyRoute, freshMeter, passEnergy,
  type DexData, type DynamaxMeter, type HpState, type Member, type Mon, type NextInfo, type RouteEvent, type RouteOption, type RouteStage, type Stages, type Status
} from './types';

const KEY = 'dmax.run.v2';
const OLD_KEY = 'dmax.run.v1';
type Tab = 'start' | 'fight' | 'after' | 'route';
export type DynState = 'available' | 'active' | 'unavailable';

/** A Dynamax Adventure always has four Pokémon: empty slots are filled by CPU trainers. */
export const TEAM = 4;
const blank = (i: number): Member => ({ id: `m${i}`, kind: i === 0 ? 'me' : 'cpu', mon: null, hp: 'full', pp: null, turns: 0 });
const clampStage = (v: number) => Math.max(-6, Math.min(6, v));
function addStages(a: Stages, b: Stages): Stages {
  const o: Stages = { ...a };
  for (const k of Object.keys(b) as (keyof Stages)[]) o[k] = clampStage((o[k] ?? 0) + (b[k] ?? 0));
  return o;
}

/** Everything about the run in progress. It is kept in this browser so a refresh does not lose it. */
export class Run {
  advisor = $state.raw<Advisor | null>(null);
  error = $state('');
  target = $state('');
  members = $state<Member[]>(Array.from({ length: TEAM }, (_, i) => blank(i)));
  tab = $state<Tab>('start');
  battle = $state(1);            // 1-3 regular fights, 4 = the final boss
  startOptions = $state<(string | null)[]>([null, null, null]);
  next = $state<NextInfo>({});
  foe = $state<string | null>(null);
  turn = $state(1);
  /** the team's Dynamax energy: who holds it, how full the meter is, and whether someone is Dynamaxed. Carries over between fights. */
  dmx = $state<DynamaxMeter>(freshMeter());
  /** hearts left for the whole run: every faint costs one, and they never come back */
  hearts = $state(LIVES);
  /** your stat stages, and the foe's drops, in the current fight (the boss's shockwave wipes them) */
  stages = $state<Stages>({});
  foeStages = $state<Stages>({});
  /** the shockwave also switches off most abilities for the rest of the fight */
  abilitiesOff = $state(false);
  lastFoe = $state<string | null>(null);
  scientist = $state<string | null>(null);
  /** the four forks of the map: before fight 1, after fight 1, after fight 2, after fight 3 (which leads to the boss) */
  route = $state<RouteStage[]>(emptyRoute());
  /** true once the current fight is won, until the next one starts */
  fightDone = $state(false);
  offeredItems = $state<string[]>([]);
  /** the items each person was offered at the Backpacker, by team slot: every player gets their own five, so one person's offer says nothing about another's */
  offers = $state<Record<number, string[]>>({});
  /** the fight number whose foe was fixed by hand: the screen may no longer overwrite it */
  foeLocked = $state(0);
  /** what happened at the last path's encounter: 'done' hides the card once you've dealt with it */
  eventDone = $state(false);
  /** an encounter that came right after the fight, before the next path was picked */
  preEvent = $state<RouteEvent | null>(null);
  /** whether someone took the Pokémon just beaten (null = not decided yet) */
  claimed = $state<string | null>(null);
  /** the foe's status condition */
  foeStatus = $state<Status | null>(null);
  /** the foe is acting twice a turn (bosses do once their HP is low; Klang and Klinklang always do) */
  twice = $state(false);
  /** weather and terrain on the field this fight (Max Moves set them; some abilities too): damage, Speed abilities and priority use them */
  weather = $state<string | null>(null);
  terrain = $state<string | null>(null);
  /** every Pokémon beaten this run, in order (the boss last), for the shiny check at the end */
  battled = $state<string[]>([]);
  /** the run ended early: all hearts gone, or blown out of the den */
  lost = $state(false);
  /** a two-turn move in progress: `finish` = it charged last turn and hits now (no PP), `recharge` = it hit last turn and you must rest now */
  pending = $state<{ k: number; kind: 'finish' | 'recharge' } | null>(null);
  private history: string[] = [];
  canUndo = $state(false);

  me = $derived(this.members[0]);
  allies = $derived(this.members.length - 1);
  humans = $derived(this.members.slice(1).filter((m) => m.kind === 'human').length);
  boss = $derived(this.advisor?.mon(this.target) ?? null);
  /** the lowest HP among teammates, 0 to 1 */
  lowestAlly = $derived(this.members.slice(1).filter((m) => m.mon).reduce((a, m) => Math.min(a, HP_FRAC[m.hp]), 1));
  ctx = $derived({ allies: this.allies, humans: this.humans });
  /** your Dynamax state, as the battle advice wants it */
  dyn = $derived<DynState>(this.dmx.active && this.dmx.holder === 0 ? 'active' : !this.dmx.active && this.dmx.holder === 0 && this.dmx.meter >= 3 ? 'available' : 'unavailable');
  dynTurn = $derived(this.dmx.active ? 4 - this.dmx.left : 1);
  /** turns until the energy reaches you (0 = now), assuming CPUs pass it on and people use it */
  dmaxIn = $derived(this.turnsUntilMine());
  /** the fork that leads into the next fight */
  nextFork = $derived(this.fightDone ? Math.min(FORKS - 1, this.battle) : this.battle - 1);

  name(i: number) { return i === 0 ? 'You' : this.members[i]?.kind === 'human' ? `Player ${i + 1}` : `CPU ${i + 1}`; }

  private turnsUntilMine(): number | null {
    const n = this.members.length;
    let { holder, meter, active, left } = this.dmx;
    const used = [...(this.dmx.used ?? [])];
    if (used.includes(0) && !(active && holder === 0)) return null; // you have had your Dynamax this fight
    for (let t = 0; t <= 12; t++) {
      if (!active && holder === 0 && meter >= 3) return t;
      // simulate one turn
      if (active) { left -= 1; if (left <= 0) { active = false; meter = 0; holder = passEnergy(holder, n, used); } }
      else if (meter >= 3) { if (this.members[holder]?.kind === 'human') { active = true; left = 2; used.push(holder); } else holder = passEnergy(holder, n, used); }
      else meter += 1;
    }
    return null;
  }

  /** The outlook from the point of view of `tab`: before a fight we look at the next regular opponent, after a fight at whatever follows it. */
  plan(): Plan | null {
    if (!this.boss) return null;
    const legendNext = this.tab === 'after' ? this.battle >= 3 : this.battle >= 4;
    // After a fight `this.next` still holds the foe just beaten (it is only replaced once the next path is taken), so look at the path to the next fight instead
    let next = this.next;
    if (this.tab === 'after') {
      const st = this.route[Math.min(FORKS - 1, this.battle)];
      const o = this.battle < FORKS - 1 && st?.chosen != null ? st.options[st.chosen] : null;
      next = o ? { mon: o.mon ?? null, type: o.mon ? null : o.type ?? null } : {};
    }
    return { boss: this.boss, next, legendNext, allies: this.allies, humans: this.humans, hearts: this.hearts, fightsLeft: Math.max(0, 3 - this.battle) };
  }

  async init() {
    try {
      const d = await loadJSON<DexData>('data/dynamax_adventures.json');
      this.advisor = new Advisor(d);
      this.load();
    } catch {
      this.error = 'The Pokémon data could not be loaded. Check your connection and refresh.';
    }
  }
  private load() {
    try { this.loadInner(); } finally { this.route[1]?.options.forEach((o) => { o.cross = true; }); }
  }
  private loadInner() {
    try {
      let s = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (!s) {
        // keep the team and target from the previous version; the route had three forks then (after fights 1-3)
        const o = JSON.parse(localStorage.getItem(OLD_KEY) || 'null');
        if (o && o.v === 1) s = { ...o, v: 2, route: Array.isArray(o.route) ? [{ options: [], chosen: null }, ...o.route] : undefined };
      }
      this.apply(s);
    } catch { /* storage blocked */ }
  }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  private apply(s: any) {
    try {
      if (!s || s.v !== 2) return;
      const a = this.advisor!;
      if (s.target && a.mon(s.target)) this.target = s.target;
      if (Array.isArray(s.members) && s.members.length) {
        // older saves could hold fewer than four; the rest were always CPUs
        const ms: Member[] = s.members.slice(0, TEAM).map((m: Member, i: number) => ({ ...blank(i), ...m, mon: m.mon && a.mon(m.mon) ? m.mon : null }));
        while (ms.length < TEAM) ms.push(blank(ms.length));
        this.members = ms;
      }
      this.tab = s.tab ?? 'start';
      this.battle = Math.min(4, Math.max(1, s.battle ?? 1));
      this.startOptions = (s.startOptions ?? [null, null, null]).map((x: string | null) => (x && a.mon(x) ? x : null));
      this.next = s.next ?? {};
      this.foe = s.foe && a.mon(s.foe) ? s.foe : null;
      this.turn = s.turn ?? 1;
      if (s.dmx && typeof s.dmx.holder === 'number') this.dmx = { ...freshMeter(), ...s.dmx, holder: Math.min(s.dmx.holder, this.members.length - 1) };
      this.hearts = typeof s.hearts === 'number' ? Math.max(0, Math.min(LIVES, s.hearts)) : LIVES;
      this.stages = s.stages ?? {}; this.foeStages = s.foeStages ?? {}; this.abilitiesOff = !!s.abilitiesOff;
      this.lastFoe = s.lastFoe && a.mon(s.lastFoe) ? s.lastFoe : null;
      this.scientist = s.scientist && a.mon(s.scientist) ? s.scientist : null;
      this.fightDone = !!s.fightDone;
      this.eventDone = !!s.eventDone;
      this.preEvent = s.preEvent === 'berries' || s.preEvent === 'scientist' || s.preEvent === 'backpacker' ? s.preEvent : null;
      this.claimed = s.claimed ?? null;
      this.foeStatus = s.foeStatus ?? null; this.twice = !!s.twice; this.weather = s.weather ?? null; this.terrain = s.terrain ?? null;
      this.battled = Array.isArray(s.battled) ? s.battled.filter((x: string) => a.mon(x)) : [];
      this.lost = !!s.lost;
      this.pending = s.pending && typeof s.pending.k === 'number' && (s.pending.kind === 'finish' || s.pending.kind === 'recharge') ? s.pending : null;
      if (Array.isArray(s.route) && s.route.length === FORKS) {
        this.route = s.route.map((st: RouteStage) => ({ options: (st.options ?? []).slice(0, 4).map((o) => ({ mon: o.mon && a.mon(o.mon) ? o.mon : null, type: o.type ?? null, event: o.event ?? null, links: Array.isArray(o.links) ? o.links.filter((x) => Number.isInteger(x) && x >= 0 && x < 4) : [], linksGuess: !!o.linksGuess, linkEvents: Object.fromEntries(Object.entries(o.linkEvents ?? {}).filter(([, v]) => v === 'berries' || v === 'scientist' || v === 'backpacker')), cross: !!o.cross, xr: o.xr === 0 || o.xr === 1 ? o.xr : undefined, post: o.post === 'berries' || o.post === 'scientist' || o.post === 'backpacker' ? o.post : null })), chosen: typeof st.chosen === 'number' && st.options?.[st.chosen] ? st.chosen : null, pre: st.pre === 'berries' || st.pre === 'scientist' || st.pre === 'backpacker' ? st.pre : null }));
      }
      this.offeredItems = s.offeredItems ?? [];
      this.offers = s.offers && typeof s.offers === 'object' ? s.offers : {};
      this.foeLocked = typeof s.foeLocked === 'number' ? s.foeLocked : 0;
    } catch { /* a damaged save is ignored */ }
  }
  private snapshot() {
    return JSON.stringify({
      v: 2, target: this.target, members: this.members, tab: this.tab, battle: this.battle, startOptions: this.startOptions,
      next: this.next, foe: this.foe, turn: this.turn, dmx: this.dmx, hearts: this.hearts, stages: this.stages, foeStages: this.foeStages, abilitiesOff: this.abilitiesOff,
      lastFoe: this.lastFoe, scientist: this.scientist, route: this.route, fightDone: this.fightDone, offeredItems: this.offeredItems, offers: this.offers, foeLocked: this.foeLocked, eventDone: this.eventDone, preEvent: this.preEvent, claimed: this.claimed,
      foeStatus: this.foeStatus, twice: this.twice, weather: this.weather, terrain: this.terrain, battled: this.battled, lost: this.lost, pending: this.pending
    });
  }
  save() {
    if (!this.advisor) return;
    try { localStorage.setItem(KEY, this.snapshot()); } catch { /* storage full or blocked */ }
  }
  /** Remember the state before an action, so one tap on Undo puts it back. */
  private mark() {
    this.history.push(this.snapshot());
    if (this.history.length > 40) this.history.shift();
    this.canUndo = true;
  }
  undo() {
    const s = this.history.pop();
    this.canUndo = this.history.length > 0;
    if (!s) return;
    this.apply(JSON.parse(s));
  }

  /** How many of your three teammates are people (the rest are CPUs): they fill slots 2, 3, 4 in order. */
  setPeople(n: number) { this.members.forEach((m, i) => { if (i > 0) m.kind = i <= n ? 'human' : 'cpu'; }); }
  /** Change an HP bar. Marking a faint costs a heart (and un-marking it gives the heart back). */
  setHp(i: number, hp: HpState) {
    const m = this.members[i];
    if (m.hp === hp) return;
    this.mark();
    if (hp === 'fainted' && m.hp !== 'fainted') this.hearts = Math.max(0, this.hearts - 1);
    else if (m.hp === 'fainted' && hp !== 'fainted') this.hearts = Math.min(LIVES, this.hearts + 1);
    m.hp = hp;
  }
  /** An HP bar read off the screen (the party panel): no heart is charged, hearts come from their own count. */
  setHearts(n: number) { this.mark(); this.hearts = Math.max(0, Math.min(LIVES, n)); }
  /** A teammate takes `monId`: it arrives with full HP and full PP, without the old held item. */
  swapIn(i: number, monId: string) {
    this.mark();
    const m = this.members[i];
    m.mon = monId; m.hp = 'full'; m.item = null; m.pp = null; m.turns = 0; m.status = null;
    if (i === 0) { this.stages = {}; this.pending = null; }
  }
  /** Berries restore 50% of max HP (and cure status): step each bar up. */
  berry() {
    const up: Record<HpState, HpState> = { fainted: 'full', red: 'yellow', yellow: 'green', green: 'full', full: 'full' };
    for (const m of this.members) { m.hp = up[m.hp]; m.status = null; }
  }
  /** An encounter right after the fight, before the path choice. Tapping it again clears it. Berries heal at once. */
  setPreEvent(ev: RouteEvent | null) {
    this.mark();
    if (this.preEvent === ev) ev = null;
    this.preEvent = ev;
    this.route[this.nextFork].pre = ev;
    this.scientist = null; this.offeredItems = []; this.offers = {}; this.eventDone = false;
    if (ev === 'berries') { this.berry(); this.eventDone = true; }
  }
  /** Plan an encounter for right after a fight, before the path is chosen (fork `f` follows fight `f`). Tapping it again clears it. */
  setPre(f: number, ev: RouteEvent | null) {
    this.mark();
    const st = this.route[f];
    st.pre = st.pre === ev ? null : ev;
  }
  setStatus(i: number, st: Status | null) { this.mark(); this.members[i].status = st; }
  /** A status condition read off the battle text: no undo step. */
  setStatusQuiet(i: number, st: Status | null) { const m = this.members[i]; if (m && (m.status ?? null) !== st) m.status = st; }
  setFoeStatus(st: Status | null) { this.mark(); this.foeStatus = st; }
  setTwice(v: boolean) { this.mark(); this.twice = v; }
  setWeather(w: string | null) { this.mark(); this.weather = w; }
  setTerrain(t: string | null) { this.mark(); this.terrain = t; }
  /** Klang and Klinklang attack twice from the start. */
  private startsTwice(id: string | null) { const m = this.advisor?.mon(id); return !!m && (m.name === 'Klang' || m.name === 'Klinklang'); }
  /** PP a move costs against this foe: Pressure makes every move aimed at it cost 2 (your own setup and Max Guard still cost 1). */
  ppCost(mon: Mon, k: number, asMax: boolean) {
    const foe = this.advisor?.mon(this.foe);
    const mv = this.advisor?.move(mon.moves[k]);
    if (!foe || !mv) return 1;
    if (mv.cat === 'status' && asMax) return 1; // Max Guard
    return ppCostVs(foe, mv);
  }
  /** Who would normally Dynamax this turn: a person holding a full meter. Your own call follows the advice, so it is left to the screen. */
  defaultDynamaxer(): number | null {
    const d = this.dmx;
    if (d.active || d.meter < 3) return null;
    return d.holder !== 0 && this.members[d.holder]?.kind === 'human' ? d.holder : null;
  }
  giveItem(i: number, item: string | null) { this.mark(); this.members[i].item = item; }

  // ---- one tap per turn
  /**
   * You used move `k` this turn (as a Max Move if Dynamaxed, or if `dynamax` is set and the energy is yours).
   * Spends its PP, applies stat changes, and moves the turn and the Dynamax meter on.
   */
  useMove(k: number, dynamax = false) { this.takeTurn(k, dynamax ? 0 : this.defaultDynamaxer()); }
  /**
   * Commit the turn: you used move `k` (null if you couldn't move), and `who` Dynamaxed this turn (null = nobody new).
   * Naming someone overrides the meter, for when the app lost track of whose turn it was.
   */
  takeTurn(k: number | null, who: number | null, last = false) {
    const a = this.advisor, me = this.members[0];
    const mon = a?.mon(me.mon);
    if (!a) return;
    this.mark();
    if (who != null && !(this.dmx.active && this.dmx.holder === who)) this.dmx = { holder: who, meter: 3, active: true, left: 3, used: [...new Set([...(this.dmx.used ?? []), who])] };
    if (!mon || k == null) this.pending = null; else this.spendMove(k);
    this.tick(last);
  }
  /**
   * Your move `k` really ran: spend its PP (a Max Move spends the PP of the move it replaces), apply its stat changes, and note a
   * two-turn move in progress. `asMax` says it ran as a Max Move (default: you are Dynamaxed).
   */
  spendMove(k: number, asMax?: boolean) {
    const a = this.advisor, me = this.members[0];
    const mon = a?.mon(me.mon);
    if (!a || !mon) return;
    const pend = this.pending;
    this.pending = null;
    asMax ??= this.dmx.active && this.dmx.holder === 0;
    const pp = me.pp ?? basePP(mon, a.d.moves);
    const left = pp.slice();
    const n = mon.moves[k];
    // the second turn of a charge move (Solar Beam, Dig...) costs no PP: only the turn it starts does
    const finishing = !asMax && pend?.kind === 'finish' && pend.k === k;
    if (!finishing && left[k] > 0) {
      left[k] = Math.max(0, left[k] - this.ppCost(mon, k, asMax));
      // a Leppa Berry gives 10 PP back to the first move that runs out (this turn), then it is gone
      if (left[k] === 0 && me.item === 'Leppa Berry') { left[k] = 10; me.item = null; }
    }
    me.pp = left;
    if (!asMax && !finishing && n && TWO_TURN.has(n)) this.pending = { k, kind: RECHARGE.has(n) ? 'recharge' : 'finish' };
    if (n) {
      const fx = a.stageEffects(mon, n, asMax);
      this.stages = addStages(this.stages, fx.mine);
      this.foeStages = addStages(this.foeStages, fx.foe);
    }
  }
  /** Just move to the next turn (you fainted, cheered, or did something the app doesn't track). */
  skipTurn() { this.mark(); this.tick(); }
  /** `last`: the winning turn. The fight is over, so the energy is not passed on here (defeated() settles a running Dynamax). */
  private tick(last = false) {
    this.turn += 1;
    // against Pressure every attack costs 2 PP, which is what the guess of a teammate's PP counts
    const pressureTurn = this.advisor?.mon(this.foe)?.ability === 'Pressure' ? 2 : 1;
    for (const m of this.members) {
      if (m.mon) m.turns = (m.turns ?? 0) + pressureTurn;
      if (m.hp === 'fainted') m.hp = 'full'; // a fainted Pokémon is back at full HP the turn after the cheer
    }
    if (last) { if (!this.dmx.active && this.dmx.meter < 3) this.dmx = { ...this.dmx, meter: this.dmx.meter + 1 }; return; }
    const d = { ...this.dmx };
    const n = this.members.length;
    if (d.active) {
      d.left -= 1;
      if (d.left <= 0) { d.active = false; d.left = 0; d.meter = 0; d.holder = passEnergy(d.holder, n, d.used); }
    } else if (d.meter >= 3) {
      // the holder could have Dynamaxed this turn and didn't (that is set before the tick), so the energy passes on; CPUs never use it
      d.holder = passEnergy(d.holder, n, d.used);
    } else d.meter += 1;
    this.dmx = d;
  }
  /** Correct the meter by hand: tap a holder or a fill level. */
  setMeter(p: Partial<DynamaxMeter>) { this.mark(); this.dmx = { ...this.dmx, ...p }; }
  /** The foe's shockwave: your stat changes and its drops are gone, and most abilities are switched off. */
  shockwave() {
    this.mark();
    this.stages = {};
    const f: Stages = {};
    for (const k of Object.keys(this.foeStages) as (keyof Stages)[]) if ((this.foeStages[k] ?? 0) > 0) f[k] = this.foeStages[k];
    this.foeStages = f;
    this.abilitiesOff = true;
    this.foeStatus = null;
  }
  /** The foe was fixed by hand (the screen read it wrong): keep it for this fight even if the screen keeps saying otherwise. */
  correctFoe(id: string) { this.mark(); this.setFoe(id); this.foeLocked = this.battle; }
  setFoe(id: string | null) { this.foe = id; this.twice = this.startsTwice(id); this.foeStatus = null; if (id) this.inferTaken(); }
  /**
   * Work out which path you took into the fight now starting, from the foe: the paths on offer whose type (or species) it matches
   * and that the path before could lead to. If exactly one fits it counts as taken, so the next fork only offers what that path reaches.
   */
  inferTaken() {
    if (this.fightDone || this.battle > 3) return;
    const f = this.battle - 1, st = this.route[f], foe = this.advisor?.mon(this.foe);
    if (!st || st.chosen != null || !foe) return;
    const fit = st.options.map((o, k) => ({ o, k })).filter(({ o, k }) => this.reachable(f, k) && (o.mon ? o.mon === foe.id : o.type ? foe.types.includes(o.type) : false));
    if (fit.length !== 1) return;
    st.chosen = fit[0].k;
    this.guessLinks(f, fit[0].k);
  }
  /**
   * When it is not known which paths of the next row path `k` leads to, guess the (up to) three nearest by position, so the map never
   * recommends a path that is clearly out of reach (from the right side you can only take the right-hand ones). Marked as a guess.
   */
  guessLinks(f: number, k: number) {
    if (f >= FORKS - 2) return;
    const o = this.route[f]?.options[k];
    if (!o || (o.links && o.links.length)) return;
    const n = ROW_SIZES[f], m = ROW_SIZES[f + 1], x = (k + 0.5) / n;
    o.links = Array.from({ length: m }, (_, j) => j).sort((a, b) => Math.abs((a + 0.5) / m - x) - Math.abs((b + 0.5) / m - x) || a - b).slice(0, 3).sort();
    o.linksGuess = true;
  }
  // ---- the opening rental draft: whoever picks leaves the other two on offer, plus one new one
  /** the next teammate (after you) who has no rental yet, or null when everyone has one */
  draftNext(): number | null { const i = this.members.findIndex((m, k) => k > 0 && !m.mon); return i < 0 ? null : i; }
  /** member `who` takes the rental in slot `slot`: it leaves the offer and that slot waits for the new one */
  draftTake(slot: number, who: number) {
    const id = this.startOptions[slot];
    const m = this.members[who];
    if (!id || !m) return;
    m.mon = id; m.hp = 'full'; m.pp = null; m.turns = 0; m.status = null;
    this.startOptions[slot] = null;
  }
  /** a teammate takes `id` (typed or tapped from the quick list): if it was on offer its slot empties, otherwise it is just set */
  draftGive(who: number, id: string) {
    const slot = this.startOptions.indexOf(id);
    if (slot >= 0) this.draftTake(slot, who);
    else { const m = this.members[who]; if (m) { m.mon = id; m.hp = 'full'; m.pp = null; m.turns = 0; m.status = null; } }
  }
  /** you take a rental, from the offer or not; if it was on offer, its slot empties for the next person */
  draftMine(id: string) {
    const slot = this.startOptions.indexOf(id);
    if (slot >= 0) this.draftTake(slot, 0);
    else { const m = this.members[0]; m.mon = id; m.hp = 'full'; m.pp = null; m.turns = 0; m.status = null; }
  }

  /** undo your pick: the rental goes back on offer in an empty slot */
  draftUnpick() {
    const id = this.members[0].mon;
    this.members[0].mon = null;
    const slot = this.startOptions.indexOf(null);
    if (id && slot >= 0 && !this.startOptions.includes(id)) this.startOptions[slot] = id;
  }

  claimBy(i: number) { if (this.lastFoe) { this.swapIn(i, this.lastFoe); this.claimed = this.members[i].id; } }

  // ---- the route map
  addOption(f: number) { const st = this.route[f]; if (st.options.length < 4) st.options.push({ mon: null, type: null, event: null }); }
  removeOption(f: number, k: number) {
    const st = this.route[f];
    st.options.splice(k, 1);
    if (st.chosen === k) st.chosen = null; else if (st.chosen != null && st.chosen > k) st.chosen -= 1;
  }
  setOption(f: number, k: number, patch: Partial<RouteOption>) {
    const st = this.route[f];
    while (st.options.length <= k) st.options.push({ mon: null, type: null, event: null });
    Object.assign(st.options[k], patch);
    if (f === 1) st.options[k].cross = true;     // every path out of fight 2 goes through a crossroads
  }
  /**
   * The crossroads after fight 2: there are always two, and every fight-2 path enters one of them. A crossroads leads to some of the
   * fight-3 paths; those are kept as the `links` of every fight-2 path that enters it.
   */
  xrOf(k: number): number { return this.route[1]?.options[k]?.xr ?? (k < 2 ? 0 : 1); }
  xrTargets(g: number): number[] {
    const k = [0, 1, 2, 3].find((q) => this.xrOf(q) === g && this.route[1]?.options[q]);
    return k == null ? [] : [...(this.route[1].options[k].links ?? [])];
  }
  /** Fight-2 path `k` enters crossroads `g` (it takes over that crossroads' fight-3 paths and encounters). */
  setXr(k: number, g: number) {
    if (this.xrOf(k) === g) return;
    this.mark();
    const to = this.xrTargets(g).filter((j) => linkAllowed(k, j)), other = [0, 1, 2, 3].find((q) => q !== k && this.xrOf(q) === g && this.route[1]?.options[q]);
    const ev = other != null ? this.route[1].options[other].linkEvents ?? {} : {};
    this.setOption(1, k, { xr: g, links: to.slice(), linkEvents: { ...ev } });
    for (let q = 0; q < 4; q++) if (q !== k && this.xrOf(q) === g && this.route[1]?.options[q]) this.setOption(1, q, { links: to.slice() });
  }
  /** Whether crossroads `g` may lead to fight-3 path `j`: no A-to-D, and at most 3 paths out. */
  xrTargetOk(g: number, j: number): boolean {
    const to = this.xrTargets(g);
    return to.includes(j) || (to.length < MAX_OUT && [0, 1, 2, 3].every((k) => this.xrOf(k) !== g || !this.route[1]?.options[k] || linkAllowed(k, j)));
  }
  /** Whether path `k` of fork `f` may lead to path `j` of the next row. */
  linkOk(f: number, k: number, j: number): boolean {
    const l = this.route[f]?.options[k]?.links ?? [];
    return l.includes(j) || (l.length < MAX_OUT && linkAllowed(k, j));
  }
  /** Crossroads `g` leads to fight-3 path `j` (or no longer does), for every fight-2 path that enters it. */
  toggleXrTarget(g: number, j: number) {
    if (!this.xrTargetOk(g, j) && !this.xrTargets(g).includes(j)) return;
    this.mark();
    const to = this.xrTargets(g), next = (to.includes(j) ? to.filter((x) => x !== j) : [...to, j]).sort();
    for (let k = 0; k < 4; k++) if (this.xrOf(k) === g) this.setOption(1, k, { links: next.slice(), xr: g });
  }
  /** Toggle whether path `k` of fork `f` leads to path `j` of the next row (a path leads to at most 3). */
  toggleLink(f: number, k: number, j: number) {
    const st = this.route[f];
    while (st.options.length <= k) st.options.push({ mon: null, type: null, event: null });
    const o = st.options[k];
    const l = o.links ?? [];
    o.links = l.includes(j) ? l.filter((x) => x !== j) : this.linkOk(f, k, j) ? [...l, j].sort() : l;
    o.linksGuess = false;
  }
  /** Whether path `k` of fork `f` can be reached from the path already taken in the previous row (true when that is unknown). */
  reachable(f: number, k: number): boolean {
    const prev = f > 0 ? this.route[f - 1] : null;
    if (!prev || prev.chosen == null) return true;
    const l = prev.options[prev.chosen]?.links;
    return !l || !l.length || l.includes(k);
  }
  /** Wipe one path back to blank (the others keep their letters). */
  clearOption(f: number, k: number) {
    const st = this.route[f];
    if (!st.options[k]) return;
    st.options[k] = { mon: null, type: null, event: null, links: [] };
    if (st.chosen === k) st.chosen = null;
  }
  /** Commit to a path: remember it, carry what it says into the next fight, and handle berries at once (they are automatic). */
  take(f: number, k: number) {
    this.mark();
    const st = this.route[f];
    const ev = this.edgeEv(f, k);
    st.chosen = k;
    this.guessLinks(f, k);
    const o = st.options[k] ?? { mon: null, type: null };
    this.next = f < FORKS - 1 ? { mon: o.mon ?? null, type: o.mon ? null : o.type ?? null } : {};
    this.eventDone = false;
    this.scientist = null; this.offeredItems = []; this.offers = {};
    if (ev === 'berries') { this.berry(); this.eventDone = true; }
  }
  /**
   * Take a path from the Map tab and carry on: to the next fight, or to the After tab when the path has a scientist or backpacker
   * to deal with first (berries are automatic).
   */
  takeOnMap(f: number, k: number) {
    this.take(f, k);
    const ev = this.edgeEv(f, k);
    if (this.fightDone) { if (ev === 'scientist' || ev === 'backpacker') this.tab = 'after'; else this.nextBattle(); }
    else if (this.battle === 1 && f === 0 && this.tab !== 'fight') this.startFight();
  }
  untake(f: number) {
    this.mark();
    this.route[f].chosen = null;
    this.eventDone = false;
  }
  /** The encounter on the path just taken. */
  pathEvent(): RouteOption['event'] {
    const f = this.nextFork;
    const st = this.route[f];
    return st?.chosen != null ? this.edgeEv(f, st.chosen) : null;
  }
  /**
   * The encounter on the connection leading into path `k` of row `f`. Into the first row it hangs on that path itself (the only way in
   * is from the start); after that it belongs to the connection from the path taken in the row before (the boss row is path 0).
   */
  edgeEv(f: number, k: number): RouteEvent | null {
    const o = this.route[f]?.options[k];
    if (f === 0) return o?.event ?? null;
    const prev = this.route[f - 1];
    const src = prev && prev.chosen != null ? prev.options[prev.chosen] : null;
    return src?.linkEvents?.[f === FORKS - 1 ? 0 : k] ?? o?.event ?? null;
  }
  /** Set the encounter on one connection: `f` = the row it leaves (-1 = the start), `k` = that path, `j` = the path it enters. */
  setEdge(f: number, k: number, j: number, ev: RouteEvent | null) {
    this.mark();
    if (f < 0) { this.setOption(0, j, { event: ev }); return; }
    const st = this.route[f];
    while (st.options.length <= k) st.options.push({ mon: null, type: null, event: null });
    if (f === 1) {   // the line out of a crossroads is one line, shared by every fight that enters it
      const g = this.xrOf(k);
      for (let q = 0; q < 4; q++) if (this.xrOf(q) === g) this.setOption(1, q, { linkEvents: { ...(st.options[q]?.linkEvents ?? {}), [j]: ev }, xr: g });
      return;
    }
    const o = st.options[k];
    o.linkEvents = { ...(o.linkEvents ?? {}), [j]: ev };
  }
  /** A crossroads follows this fight (or not): you choose again there instead of going straight to a battle. */
  setCross(f: number, k: number, on: boolean) {
    this.mark();
    this.setOption(f, k, { cross: on });
  }
  /** Set the encounter on the line from fight `k` of row `f` to its crossroads. */
  setPost(f: number, k: number, ev: RouteEvent | null) {
    this.mark();
    this.setOption(f, k, { post: ev, cross: true });
  }
  /** Tap on the line into a crossroads: none, berries, scientist, backpacker, and round again. */
  cyclePost(f: number, k: number) {
    const order: (RouteEvent | null)[] = [null, 'berries', 'scientist', 'backpacker'];
    this.setPost(f, k, order[(order.indexOf(this.route[f].options[k]?.post ?? null) + 1) % order.length]);
  }
  /**
   * The encounter planned between the fight just won and the next path choice: the one picked for "right after the fight",
   * or the one on the line from the fight you took into its crossroads.
   */
  plannedPre(): RouteEvent | null {
    const f = this.nextFork;
    const own = this.route[f]?.pre ?? null;
    if (own) return own;
    const prev = this.route[f - 1];
    const src = prev && prev.chosen != null ? prev.options[prev.chosen] : null;
    return src?.cross ? src.post ?? null : null;
  }
  /** Tap on a connection: none, berries, scientist, backpacker, and round again. */
  cycleEdge(f: number, k: number, j: number) {
    const order: (RouteEvent | null)[] = [null, 'berries', 'scientist', 'backpacker'];
    const cur = f < 0 ? this.route[0].options[j]?.event ?? null : this.route[f].options[k]?.linkEvents?.[j] ?? null;
    this.setEdge(f, k, j, order[(order.indexOf(cur) + 1) % order.length]);
  }

  /**
   * The run is over without beating this foe: all hearts gone, or blown out of the den. The foe you lost to is not
   * caught, but everything beaten before it was, and you can still keep one of those.
   */
  loseRun() {
    this.mark();
    this.lost = true;
    this.foeStatus = null; this.twice = false;
    if (this.dmx.active) this.dmx = { ...this.dmx, active: false, left: 0 };
    this.tab = 'after'; this.fightDone = true;
  }

  /** The Pokémon actually fought this run, in order (the boss last), each once. Your team's rentals are not included. */
  fought(): string[] {
    const l = [...new Set(this.battled)];
    // a finished run always ends with the boss, even if the screen never named it (the shiny check must list it)
    if (this.target && this.battle >= 4 && this.fightDone && !this.lost && !l.includes(this.target)) l.push(this.target);
    return l;
  }
  /** The boss is down (the catch screen with Premier Balls shows only after that): record it even if the fight never reached the app. */
  bossBeaten() {
    if (!this.target || this.lost || (this.battle >= 4 && this.fightDone)) return;
    this.mark();
    if (this.battle < 4) {
      if (!this.fightDone && this.foe && this.foe !== this.target) this.battled = [...this.battled, this.foe];
      this.battle = 4;
    }
    this.foe = this.target; this.foeLocked = 0;
    this.defeated();
  }

  /** The foe is down: move to the after-fight step. A Dynamax still going ends with the fight. */
  defeated() {
    this.mark();
    // beating the target boss ends the run even if the app was never told the boss fight began (the screen can show it before you tap on)
    if (this.foe && this.foe === this.target && this.battle < 4) this.battle = 4;
    if (this.battle >= 4 && this.target) this.foe = this.target; // the last fight is always the boss
    this.lastFoe = this.foe;
    if (this.foe) this.battled = [...this.battled, this.foe];
    this.foeStatus = null; this.twice = false;
    this.tab = 'after'; this.fightDone = true;
    // a new fight: everyone may Dynamax again, and the order carries on from where it stopped
    // the Dynamax ends with the fight even with turns left: the meter empties and the energy goes to the next person
    if (this.dmx.active) this.dmx = { ...this.dmx, active: false, left: 0, meter: 0, holder: passEnergy(this.dmx.holder, this.members.length, []) };
    this.dmx = { ...this.dmx, used: [] };
    this.turn = 1; this.pending = null;
    this.stages = {}; this.foeStages = {}; this.abilitiesOff = false; this.weather = null; this.terrain = null;
    this.scientist = null; this.offeredItems = []; this.offers = {}; this.claimed = null; this.eventDone = false; this.preEvent = null;
    for (const m of this.members) if (m.hp === 'fainted') m.hp = 'full';
  }
  /**
   * The winning turn: record your move, then end the fight. Unlike an ordinary turn, nobody is *assumed* to have Dynamaxed
   * on it (`who` is only set when it was picked by hand), because the fight ended before anyone may have used the energy.
   */
  finishFight(k: number | null, who: number | null) {
    this.takeTurn(k, who, true);
    this.defeated();
  }
  /** On to the next fight. The Dynamax meter carries over and charges a third on the way. */
  nextBattle() {
    this.mark();
    this.battle = Math.min(4, this.battle + 1);
    this.foeLocked = 0;
    const st = this.route[this.battle - 1];
    const o = st?.chosen != null ? st.options[st.chosen] : null;
    this.foe = this.battle >= 4 ? this.target : o?.mon ?? null;
    this.twice = this.startsTwice(this.foe); this.foeStatus = null;
    this.next = this.battle >= 4 ? {} : { mon: o?.mon ?? null, type: o?.mon ? null : o?.type ?? null };
    this.fightDone = false;
    this.turn = 1; this.pending = null;
    if (!this.dmx.active && this.dmx.meter < 3) this.dmx = { ...this.dmx, meter: this.dmx.meter + 1 };
    this.stages = {}; this.foeStages = {}; this.abilitiesOff = false; this.weather = null; this.terrain = null;
   
    this.tab = 'fight';
  }
  /** After the start pick and the first path: go to fight 1. */
  startFight() {
    this.mark();
    const st = this.route[0];
    const o = st.chosen != null ? st.options[st.chosen] : null;
    if (o?.mon) this.setFoe(o.mon);
    this.tab = 'fight';
  }
  reset() {
    this.members = this.members.map((m, i) => ({ ...blank(i), kind: m.kind, id: m.id, item: null }));
    this.battle = 1; this.tab = 'start'; this.startOptions = [null, null, null]; this.next = {}; this.foe = null;
    this.turn = 1; this.dmx = freshMeter(); this.hearts = LIVES; this.stages = {}; this.foeStages = {}; this.abilitiesOff = false; this.weather = null; this.terrain = null;
    this.lastFoe = null; this.scientist = null; this.route = emptyRoute(); this.fightDone = false; this.offeredItems = []; this.offers = {}; this.foeLocked = 0;
    this.eventDone = false; this.preEvent = null; this.claimed = null; this.foeStatus = null; this.twice = false; this.battled = []; this.lost = false; this.pending = null;
    this.history = []; this.canUndo = false;
  }
}
