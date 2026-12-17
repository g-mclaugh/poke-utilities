import type { Run } from './run.svelte';
import type { HpState, TypeName } from './types';
import { ROW_SIZES } from './types';

/** One console's own state, as the console page's advice code reads it (see v2/room.py player_view). */
export interface PlayerView { state: any; ctl: any; foes?: Record<string, string> | null; memo?: any }

/** What the rooms service holds (server/rooms): facts the console reads from the screen, shared by the party, plus one slice per player. */
export interface RoomSnapshot {
  code: string; rev: number;
  shared: {
    map?: { type?: string | null }[][]; bosses?: string[]; fightNo?: number; results?: unknown; taken?: (number | null)[]; hearts?: number;
    lair?: { links?: number[][][]; cross?: { sources: [number, number][]; id?: number }[]; events?: { f: number; k?: number; ks?: number[]; j: number | null; kind: string }[] };
    names?: (string | null)[]; foe?: string | null; foeHp?: number | null; turn?: number; weather?: string | null; terrain?: string | null; foeStatus?: string | null;
    phase?: string;
  };
  players: Record<string, { me?: string | null; hp?: number | null; hpmax?: number | null; moves?: { name?: string; pp?: number | null; max?: number | null }[] | null; party?: ({ hp?: number | null; down?: boolean } | null)[] | null; dyn?: { ready?: boolean; me_active?: boolean; turn?: number | null } | null;
    /** this console's player, the party as it sees it (itself first), and who has which Pokémon */
    name?: string | null; names?: string[] | null; picks?: Record<string, string> | null; view?: PlayerView } | undefined>;
  /** per slot: a console is sharing it, someone on the site is viewing as it (rooms service, Dec 16) */
  seats?: { console: boolean; viewer: boolean }[];
}

/** This browser, for the room's seats: the same id after a reload keeps your player slot. */
export function viewerId(): string {
  try {
    let v = localStorage.getItem('dmax.viewer');
    if (!v) { v = Math.random().toString(36).slice(2, 12); localStorage.setItem('dmax.viewer', v); }
    return v;
  } catch { return 'anon' + Math.random().toString(36).slice(2, 8); }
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
  /** the latest state of the room; the page shows it read-only and never writes it into the solo run */
  snap = $state.raw<RoomSnapshot | null>(null);
  private es: EventSource | null = null;
  constructor(private base = '') {}
  async join(code: string, slot: number | null) {
    this.leave();
    this.code = code.trim().toUpperCase(); this.slot = slot; this.error = '';
    if (!/^[A-Z0-9]{5}$/.test(this.code)) { this.error = 'A room code is 5 letters and numbers.'; this.code = ''; return; }
    this.status = 'connecting';
    // one person per player: ask first, so a taken slot says so instead of failing as a dropped connection
    const vid = viewerId(), q = slot == null ? '' : `?slot=${slot}&viewer=${encodeURIComponent(vid)}`;
    if (slot != null) {
      try {
        const r = await fetch(`${this.base}/api/rooms/${this.code}/seat${q}`);
        if (r.status === 409 || r.status === 404) { const why = (await r.json().catch(() => ({}))).error; this.leave(); this.error = r.status === 404 ? 'That room does not exist (rooms close after 4 idle hours).' : `${why || 'That player is taken'}. Pick another player, or Just watching.`; return; }
      } catch { /* offline: the stream retries */ }
      if (this.status !== 'connecting') return;   // left while asking
    }
    const es = new EventSource(`${this.base}/api/rooms/${this.code}/events${q}`);
    this.es = es;
    es.onopen = () => { this.status = 'live'; };
    es.onmessage = (e) => { this.status = 'live'; try { this.snap = JSON.parse(e.data); } catch { /* a bad update is skipped */ } };
    es.onerror = async () => {
      // EventSource retries by itself, but a room that is gone (expired) answers 404 and then never works: say so
      this.status = 'lost';
      try {
        const r = await fetch(`${this.base}/api/rooms/${this.code}`); if (r.status === 404) { this.error = 'That room does not exist (rooms close after 4 idle hours).'; es.close(); return; }
        if (slot != null) { const c = await fetch(`${this.base}/api/rooms/${this.code}/seat${q}`); if (c.status === 409) { this.error = 'Someone else took your player slot while you were away. Leave and join as another player.'; es.close(); } }
      } catch { /* offline: keep retrying */ }
    };
  }
  leave() { this.es?.close(); this.es = null; this.status = 'off'; this.code = ''; this.error = ''; this.snap = null; }
}
