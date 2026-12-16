import type { Run } from './run.svelte';
import type { HpState, TypeName } from './types';
import { ROW_SIZES } from './types';

/** What the rooms service holds (server/rooms): facts the console reads from the screen, shared by the party, plus one slice per player. */
export interface RoomSnapshot {
  code: string; rev: number;
  shared: { map?: { type?: string | null }[][]; bosses?: string[]; fightNo?: number; results?: unknown; taken?: (number | null)[]; hearts?: number };
  players: Record<string, { me?: string | null; hp?: number | null; hpmax?: number | null; moves?: unknown; party?: unknown } | undefined>;
}

const hpState = (hp?: number | null, max?: number | null): HpState => {
  if (hp == null || !max) return 'full';
  const f = hp / max;
  return f <= 0.02 ? 'fainted' : f >= 0.97 ? 'full' : f > 0.5 ? 'green' : f > 0.2 ? 'yellow' : 'red';
};

/**
 * Puts a room snapshot into a Run. The room is the source of truth for what it carries (the lair map, the path taken, the fight
 * number, hearts, the boss, and each capturing player's Pokémon and HP); everything else stays manual.
 * `mySlot` is which player (0-3) this viewer is, or null for a pure watcher: your own slot is never written over your team card.
 */
export function applySnapshot(run: Run, s: RoomSnapshot, mySlot: number | null = null) {
  const adv = run.advisor; if (!adv) return;
  const sh = s.shared ?? {};
  // the lair map: types per path
  if (Array.isArray(sh.map)) {
    for (let f = 0; f < ROW_SIZES.length; f++) {
      const row = sh.map[f]; if (!Array.isArray(row) || row.length !== ROW_SIZES[f]) continue;
      row.forEach((c, k) => { const t = (c?.type || '').toLowerCase() as TypeName; if (t && run.route[f].options[k]?.type !== t) run.setOption(f, k, { type: t }); });
    }
  }
  if (Array.isArray(sh.taken)) {
    sh.taken.forEach((k, f) => { if (k != null && f < 3 && run.route[f].chosen !== k) run.take(f, k); });
  }
  if (typeof sh.hearts === 'number' && sh.hearts >= 0 && sh.hearts <= 4) run.hearts = sh.hearts;
  if (Array.isArray(sh.bosses) && sh.bosses.length === 1 && adv.mon(sh.bosses[0])) run.target = sh.bosses[0];
  // fights: the console counts 1-3 and 4 for the boss; move the page along only when the number changes
  if (typeof sh.fightNo === 'number' && sh.fightNo >= 1 && sh.fightNo <= 4 && sh.fightNo !== run.battle) {
    run.battle = sh.fightNo;
    const st = run.route[sh.fightNo - 1], o = st?.chosen != null ? st.options[st.chosen] : null;
    run.foe = sh.fightNo >= 4 ? run.target || null : o?.mon ?? null;
    run.turn = 1; run.fightDone = false; run.stages = {}; run.foeStages = {}; run.abilitiesOff = false;
    run.tab = 'fight';
  }
  // the other players' Pokémon and health (the console reads the whole party bar, so even a player who is not capturing shows up there)
  for (let p = 0; p < 4; p++) {
    if (p === mySlot) continue;
    const v = s.players?.[String(p)]; if (!v?.me || !adv.mon(v.me)) continue;
    const i = mySlot === null ? p : p < mySlot ? p + 1 : p;
    const m = run.members[i]; if (!m) continue;
    const hp = hpState(v.hp, v.hpmax);
    if (m.mon !== v.me) { m.mon = v.me; m.pp = null; m.turns = 0; }
    if (m.hp !== hp) m.hp = hp;
    if (i > 0 && m.kind === 'cpu') m.kind = 'human';
  }
}

/** A live link to one room: a server-sent event stream, reconnecting by itself. */
export class RoomLink {
  code = $state('');
  status = $state<'off' | 'connecting' | 'live' | 'lost'>('off');
  error = $state('');
  slot = $state<number | null>(null);
  private es: EventSource | null = null;
  constructor(private run: Run, private base = '') {}
  join(code: string, slot: number | null) {
    this.leave();
    this.code = code.trim().toUpperCase(); this.slot = slot; this.error = '';
    if (!/^[A-Z0-9]{5}$/.test(this.code)) { this.error = 'A room code is 5 letters and numbers.'; this.code = ''; return; }
    this.status = 'connecting';
    const es = new EventSource(`${this.base}/api/rooms/${this.code}/events`);
    this.es = es;
    es.onopen = () => { this.status = 'live'; };
    es.onmessage = (e) => { this.status = 'live'; try { applySnapshot(this.run, JSON.parse(e.data), this.slot); } catch { /* a bad update is skipped */ } };
    es.onerror = async () => {
      // EventSource retries by itself, but a room that is gone (expired) answers 404 and then never works: say so
      this.status = 'lost';
      try { const r = await fetch(`${this.base}/api/rooms/${this.code}`); if (r.status === 404) { this.error = 'That room does not exist (rooms close after 4 idle hours).'; es.close(); } } catch { /* offline: keep retrying */ }
    };
  }
  leave() { this.es?.close(); this.es = null; this.status = 'off'; this.code = ''; this.error = ''; }
}
