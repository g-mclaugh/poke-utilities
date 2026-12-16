import { passEnergy, type DynamaxMeter } from './types';

/**
 * Looks ahead to the final boss: on which turn of the boss fight could YOU Dynamax, given where the energy is now?
 * The meter carries over between fights, so a Dynamax late in the last regular fight can leave you waiting in the boss fight,
 * while holding it back (or using it early) can leave it ready on turn 1.
 * `turnsLeft` is how many more turns this fight is expected to last, counting the current one. Returns 0 for "ready on turn 1", or null if not within 12 turns.
 */
export function bossDynamaxTurn(dmx: DynamaxMeter, kinds: string[], turnsLeft: number, useNow: boolean): number | null {
  const n = kinds.length;
  let { holder, meter, active, left } = dmx;
  const used = [...(dmx.used ?? [])];
  if (useNow) { holder = 0; meter = 3; active = true; left = 3; if (!used.includes(0)) used.push(0); }
  // the rest of this fight, turn by turn (the same steps the app takes each turn)
  for (let t = 0; t < Math.max(1, turnsLeft); t++) {
    if (active) { left -= 1; if (left <= 0) { active = false; meter = 0; holder = passEnergy(holder, n, used); } }
    else if (meter >= 3) holder = passEnergy(holder, n, used);
    else meter += 1;
  }
  // the fight ends: a running Dynamax stops, everyone may Dynamax again, and the next fight charges a third on the way in
  if (active) { active = false; meter = 0; holder = passEnergy(holder, n, []); }
  used.length = 0;
  if (meter < 3) meter += 1;
  for (let t = 0; t <= 12; t++) {
    if (!active && holder === 0 && meter >= 3) return t;
    if (active) { left -= 1; if (left <= 0) { active = false; meter = 0; holder = passEnergy(holder, n, used); } }
    else if (meter >= 3) { if (kinds[holder] === 'human') { active = true; left = 2; used.push(holder); } else holder = passEnergy(holder, n, used); }
    else meter += 1;
  }
  return null;
}

/** One Dynamax verdict for the screen: the call (what the headline and the "who Dynamaxes" default follow) and one consistent note. */
export interface DmaxVerdict { call: 'now' | 'first' | 'hold' | 'na' | 'using' | 'soon' | 'skip'; text: string; note: string | null }
const at = (t: number | null) => (t == null ? 'not for a long time' : t === 0 ? 'on turn 1' : `around turn ${t + 1}`);
/**
 * Combines this turn's Dynamax call with the look-ahead to the boss, so the two can never disagree.
 * Only fight 3 (the boss is next) changes anything: Dynamaxing there delays your next Dynamax in the boss fight, so with a safe fight
 * the call becomes "hold". Once you are Dynamaxed (or choose to Dynamax), the call is never "hold": the note just says when the next one comes.
 * `use` / `hold` are bossDynamaxTurn() for using it now / not using it.
 */
export function resolveDynamax(a: { call: DmaxVerdict['call']; text: string }, o: {
  battle: number; dyn: 'available' | 'active' | 'unavailable'; choosing: boolean; worst: number; hpFrac: number; turn: number;
  use: number | null; hold: number | null; left: number; boss: string;
}): DmaxVerdict {
  if (o.battle !== 3) return { ...a, note: null };
  if (o.dyn === 'active') return { ...a, note: `This Dynamax ends after ${o.left} more turn${o.left === 1 ? '' : 's'} (3 in all). In the ${o.boss} fight your next one should be ready ${at(o.hold)}.` };
  if (o.dyn === 'unavailable') return { ...a, note: o.hold != null && o.hold > 0 ? `In the ${o.boss} fight your Dynamax should be ready ${at(o.hold)}.` : null };
  const delays = o.hold != null && (o.use == null || o.use > o.hold + 1);
  const safe = o.worst < 0.6 && o.hpFrac >= 0.7 && o.turn <= 4;
  if (a.call === 'now' && !o.choosing && delays && safe) {
    const text = `Hold your Dynamax: ${o.boss} is next. Using it here leaves your next Dynamax ${at(o.use)} of that fight; holding keeps it ready ${at(o.hold)}. Dynamax anyway if this fight turns dangerous (a hit that could knock you out, or low HP).`;
    return { call: 'hold', text, note: text };
  }
  if (delays && (a.call === 'now' || o.choosing)) return { call: a.call === 'now' ? 'now' : a.call, text: a.text, note: `Dynamaxing here is worth it${o.worst >= 0.6 || o.hpFrac < 0.7 ? ' (this fight is dangerous)' : ''}; your next Dynamax in the ${o.boss} fight will then be ready ${at(o.use)}.` };
  return { ...a, note: null };
}
