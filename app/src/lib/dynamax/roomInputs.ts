import type { RoomSnapshot } from './room.svelte';

const nrm = (x?: string | null) => (x || '').toLowerCase().replace(/[^a-z0-9]/g, '');
type Player = NonNullable<RoomSnapshot['players'][string]>;

/** One player slot of a room as the site sees it: who, with what, how healthy, and whether a console is sharing it. */
export interface Seat {
  slot: number;
  name: string | null;
  /** their Pokémon now (their own console's read, else the draft and swaps as another console saw them) */
  mon: string | null;
  /** a console is sharing this player's own screen */
  feeding: boolean;
  /** HP as a share of the bar, when anyone has read it */
  hp: number | null;
  down: boolean;
  /** someone on the site is viewing as this player */
  viewer: boolean;
}

/** The slots whose console is sharing, the lowest first: the first is the "donor" whose reads stand in for players with no console. */
export function feeders(snap: RoomSnapshot): number[] {
  const live = (p: number) => snap.seats ? snap.seats[p]?.console !== false : true;
  return [0, 1, 2, 3].filter((p) => !!snap.players?.[String(p)]?.view?.state && live(p));
}

/**
 * Who is in which slot. Every console lists the party starting with itself, then the draft order after it, so all those lists are
 * turns of one circle: a slot with a console is that console's player; the others follow the first console's list round from its slot.
 */
export function roster(snap: RoomSnapshot): Seat[] {
  const P = (p: number) => snap.players?.[String(p)] as Player | undefined;
  const feed = [0, 1, 2, 3].filter((p) => !!P(p) && (snap.seats ? snap.seats[p]?.console !== false : true));
  const ref = feed.find((p) => (P(p)?.names?.length ?? 0) >= 2);
  const names: (string | null)[] = [null, null, null, null];
  for (const p of feed) names[p] = P(p)?.name ?? null;
  if (ref != null) {
    const circle = P(ref)!.names!;
    const used = new Set(names.filter(Boolean).map(nrm));
    const free = circle.filter((n) => !used.has(nrm(n)));
    for (let i = 1; i < 4; i++) {
      const q = (ref + i) % 4;
      if (names[q]) continue;
      const want = circle[i];
      const pick = want && !used.has(nrm(want)) ? want : free.find((n) => !used.has(nrm(n))) ?? null;
      if (pick) { names[q] = pick; used.add(nrm(pick)); }
    }
  } else if (Array.isArray(snap.shared?.names)) {
    snap.shared.names.forEach((n, i) => { if (i < 4 && !names[i]) names[i] = n ?? null; });
  }
  // what the consoles saw: each one's picks (swaps and trades update them) and party bar, in its own order
  const others = feed.map((p) => P(p)!);
  const pickOf = (name: string | null) => {
    if (!name) return null;
    for (const v of others) { const k = Object.keys(v.picks ?? {}).find((x) => nrm(x) === nrm(name)); if (k) return v.picks![k]; }
    return null;
  };
  const barOf = (name: string | null) => {
    if (!name) return null;
    for (const v of others) {
      const i = (v.names ?? []).findIndex((x) => nrm(x) === nrm(name)), e = i >= 0 ? v.party?.[i] : null;
      if (e && (e.hp != null || e.down)) return e;
    }
    return null;
  };
  return [0, 1, 2, 3].map((slot) => {
    const v = feed.includes(slot) ? P(slot) : undefined, name = names[slot];
    const own = v?.hp != null && v.hpmax ? v.hp / v.hpmax : null, bar = barOf(name);
    return {
      slot, name, mon: v?.me ?? v?.view?.ctl?.me ?? pickOf(name), feeding: !!v?.view?.state,
      hp: own ?? (bar ? (bar.down ? 0 : bar.hp ?? null) : null), down: !!bar?.down, viewer: !!snap.seats?.[slot]?.viewer
    };
  });
}

/** A console's state with the facts another console read (map, lines, boss, path taken) filled in where it has not read them. */
function fillShared(snap: RoomSnapshot, state: any) {
  const sh = snap.shared ?? {};
  const s = JSON.parse(JSON.stringify(state));
  if (!s.map?.rows?.some((r: unknown) => Array.isArray(r) && r.length) && Array.isArray(sh.map)) s.map = { rows: sh.map };
  if (!s.lair?.links && sh.lair) s.lair = { ...sh.lair };
  if (!s.bosses?.length && sh.bosses?.length) s.bosses = sh.bosses;
  if (!s.taken?.some((x: unknown) => x != null) && sh.taken) s.taken = sh.taken;
  if (!(s.fight_no > 0) && sh.fightNo) s.fight_no = sh.fightNo;
  if (!s.pick?.players?.length && sh.names) s.pick = { ...(s.pick ?? {}), players: sh.names };
  s.route = { ...(s.route ?? {}), hearts: s.route?.hearts ?? sh.hearts };
  if (s.lair_status == null) s.lair_status = { ok: true, final: true };
  return s;
}

/**
 * What the console page's advice code needs for one player of a room: that player's own console state when they share one,
 * else (`derived`) another console's state turned round to their seat: their name first, their Pokémon, the party in their order.
 * Their own move menu, PP and Dynamax energy are not visible, so the fight advice assumes full PP and lists their moves as ranked,
 * and the Backpacker advice ranks the whole item pool (which 5 they were offered is not known).
 */
export function playerInputs(snap: RoomSnapshot, slot: number) {
  const v = snap.players?.[String(slot)]?.view;
  const live = snap.seats ? snap.seats[slot]?.console !== false : true;
  if (v?.state && live) {
    const s = fillShared(snap, v.state);
    return { s, ctl: { ...(v.ctl ?? {}), site: true }, foes: { ...(v.foes ?? {}) }, memo: v.memo ?? {}, derived: false, from: slot };
  }
  return derivedInputs(snap, slot);
}

function derivedInputs(snap: RoomSnapshot, slot: number) {
  const donor = feeders(snap).find((p) => p !== slot);
  if (donor == null) return null;
  const seats = roster(snap), me = seats[slot];
  const dv = snap.players[String(donor)]!.view!;
  const s = fillShared(snap, dv.state);
  const circle: string[] = s.pick?.players ?? [];
  const at = me.name ? circle.findIndex((n) => nrm(n) === nrm(me.name)) : -1;
  if (at < 0 && !me.mon) return null;
  const turn = <T,>(a: T[] | null | undefined) => (Array.isArray(a) && at > 0 ? [...a.slice(at), ...a.slice(0, at)] : a ?? []);
  s.pick = { ...(s.pick ?? {}), players: turn(circle) };
  s.party = turn(s.party);
  const donorName = circle[0] ?? null, myName = me.name;
  const bar = s.party?.[0];
  const hpF = me.hp ?? (bar?.hp != null ? bar.hp : null);
  if (s.battle) s.battle = { ...s.battle, me: me.mon, hp: hpF == null ? null : Math.round(hpF * 100), hpmax: hpF == null ? null : 100, moves: [], move_menu: false, cmd_menu: false, max_moves: false };
  const f = s.fight ?? {}, dy = f.dynamax ?? {};
  // Dynamax: this player's is seen only in the battle log ("Kit's ... used Max ..."); the donor's own is its me_active
  const mateIsMe = !!myName && nrm(dy.mate) === nrm(myName);
  s.fight = { ...f, me_down: (f.down ?? []).some((n: string) => nrm(n) === nrm(myName)),
    dynamax: { ready: false, me_active: mateIsMe, turn: null, mate: dy.me_active ? donorName : mateIsMe ? null : dy.mate ?? null } };
  // everyone with a console, or on the site as a player, is a real person
  const real: Record<string, boolean> = { ...(dv.ctl?.real ?? {}) };
  for (const x of seats) if (x.name && (x.feeding || x.viewer)) real[x.name] = true;
  const ctl = { ...(dv.ctl ?? {}), me: me.mon, real, allies: [null, null, null], site: true, derived: true, allItems: true };
  return { s, ctl, foes: { ...(dv.foes ?? {}) }, memo: { cards: dv.memo?.cards ?? {}, moves: [], me: me.mon, cal: dv.memo?.cal ?? null }, derived: true, from: donor };
}
