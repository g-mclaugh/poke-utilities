import type { RoomSnapshot } from './room.svelte';

/**
 * What the console page's advice code needs for one player of a room: that player's own console state, with the facts another
 * console read (the map, the lair's lines, the boss, the path taken) filled in where this one has not read them yet.
 */
export function playerInputs(snap: RoomSnapshot, slot: number) {
  const v = snap.players?.[String(slot)]?.view;
  if (!v?.state) return null;
  const sh = snap.shared ?? {};
  const s = JSON.parse(JSON.stringify(v.state));
  if (!s.map?.rows?.some((r: unknown) => Array.isArray(r) && r.length) && Array.isArray(sh.map)) s.map = { rows: sh.map };
  if (!s.lair?.links && sh.lair) s.lair = { ...sh.lair };
  if (!s.bosses?.length && sh.bosses?.length) s.bosses = sh.bosses;
  if (!s.taken?.some((x: unknown) => x != null) && sh.taken) s.taken = sh.taken;
  if (!(s.fight_no > 0) && sh.fightNo) s.fight_no = sh.fightNo;
  if (!s.pick?.players?.length && sh.names) s.pick = { ...(s.pick ?? {}), players: sh.names };
  s.route = { ...(s.route ?? {}), hearts: s.route?.hearts ?? sh.hearts };
  if (s.lair_status == null) s.lair_status = { ok: true, final: true };
  return { s, ctl: { ...(v.ctl ?? {}) }, foes: { ...(v.foes ?? {}) }, memo: v.memo ?? {} };
}
