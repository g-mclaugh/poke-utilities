import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Advisor, noEffectNow } from './advisor';
import { makeConsoleLogic } from './consoleLogic';
import { playerInputs, roster } from './roomInputs';
import type { RoomSnapshot } from './room.svelte';
import type { DexData } from './types';

const d = JSON.parse(readFileSync(new URL('../../../../data/dynamax_adventures.json', import.meta.url), 'utf8')) as DexData;
const A = new Advisor(d);
const find = (name: string, form = '') => [...d.rentals, ...d.bosses].find((m) => m.name === name && m.form === form)!;

describe('moves that do nothing the second time (Dec 16: Future Sight and Reflect were advised every turn)', () => {
  it('a screen is up for 5 turns, whoever put it up', () => {
    expect(noEffectNow('Reflect', { turn: 3, used: [{ move: 'Reflect', turn: 1, mine: false }] })).toMatch(/already up: 3 more turns/);
    expect(noEffectNow('Reflect', { turn: 6, used: [{ move: 'Reflect', turn: 1, mine: true }] })).toBeNull();
  });
  it('Future Sight fails until yours has landed', () => {
    expect(noEffectNow('Future Sight', { turn: 2, used: [{ move: 'Future Sight', turn: 1, mine: true }] })).toMatch(/fails/);
    expect(noEffectNow('Future Sight', { turn: 3, used: [{ move: 'Future Sight', turn: 1, mine: true }] })).toMatch(/fails/);
    expect(noEffectNow('Future Sight', { turn: 4, used: [{ move: 'Future Sight', turn: 1, mine: true }] })).toBeNull();
    expect(noEffectNow('Future Sight', { turn: 2, used: [{ move: 'Future Sight', turn: 1, mine: false }] })).toBeNull();
  });
  it('the fight advice drops them', () => {
    const me = find('Slowking'), foe = find('Cinccino');
    const used = [{ move: 'Future Sight', turn: 1, mine: true }];
    const r = A.adviseBattle({ me, hp: 'full', foe, turn: 2, dyn: 'unavailable', allies: 3, humans: 0, used });
    const fs = r.rows.find((x) => x.move === 'Future Sight')!;
    expect(fs.score).toBe(0); expect(fs.pick).toBeFalsy(); expect(fs.tags[0]).toMatch(/fails/);
    const m2 = find('Metang'), u2 = [{ move: 'Reflect', turn: 1, mine: false }];
    const r2 = A.adviseBattle({ me: m2, hp: 'full', foe: find('Cinccino'), turn: 2, dyn: 'unavailable', allies: 3, humans: 0, used: u2 });
    expect(r2.rows.find((x) => x.move === 'Reflect')!.score).toBe(0);
  });
  it('measured damage factors scale the projected damage', () => {
    const me = find('Cinccino'), foe = find('Eldegoss');
    const a = A.adviseBattle({ me, hp: 'full', foe, turn: 1, dyn: 'unavailable', allies: 3, humans: 0 });
    const b = A.adviseBattle({ me, hp: 'full', foe, turn: 1, dyn: 'unavailable', allies: 3, humans: 0, cal: { normal: 1.5 } });
    const pa = a.rows.find((x) => x.pick)!, pb = b.rows.find((x) => x.move === pa.move)!;
    expect(pb.dmg! / pa.dmg!).toBeCloseTo(1.5, 5);
  });
});

describe('the fight state: stat changes and turn order from the battle log', () => {
  it('orders by Speed with stages, paralysis and Tailwind, and lists each side\'s changes', () => {
    const L = makeConsoleLogic(), me = find('Drednaw'), foe = find('Reshiram'), a = find('Thievul'), p = find('Bellossom'), i = find('Porygon');
    const s: any = {
      pick: { players: ['Ridley', 'Arthur', 'Peonia', 'Ivy'], picks: { Ridley: me.id, Arthur: a.id, Peonia: p.id, Ivy: i.id } }, party: [],
      battle: { me: me.id, foe: foe.id },
      fight: { turn: 4, weak: true, foe_status: 'par', weather: 'sun', used: [{ who: 'Peonia', move: 'Reflect', turn: 3 }],
        mods: { stages: { ridley: { atk: 2, spe: -1 }, foe: { def: -1 } }, burned: ['ridley'], para: [], helped: [], screens: { light: 3 } } },
    };
    const ctl = { me: me.id };
    const r = L.fightState(s, ctl, d);
    expect(r.me.map((c: any) => c.t)).toEqual(['+2 Atk', '-1 Speed', 'burned', 'Reflect 4']);
    expect(r.foe.map((c: any) => c.t)).toEqual(['-1 Def', 'paralyzed', 'Light Screen 3']);
    expect(r.field.map((c: any) => c.t)).toEqual(['Sun']);
    const spe = Object.fromEntries(r.order.map((o: any) => [o.name, o.spe]));
    const foeRow = r.order.find((o: any) => o.foe);
    expect(foeRow.twice).toBe(true);
    s.fight.foe_status = null;
    expect(Math.abs(L.fightState(s, ctl, d).order.find((o: any) => o.foe).spe - foeRow.spe * 2)).toBeLessThanOrEqual(1);   // paralysis halved it
    expect(spe.Ridley).toBeLessThan(spe.Arthur);                  // -1 Speed
    for (let k = 1; k < r.order.length; k++) expect(r.order[k - 1].spe).toBeGreaterThanOrEqual(r.order[k].spe);
    // Tailwind doubles our side; Trick Room turns the order round
    s.fight.used.push({ who: 'Arthur', move: 'Tailwind', turn: 4 });
    const tw = L.fightState(s, ctl, d);
    expect(Math.abs(tw.order.find((o: any) => o.name === 'Arthur').spe - spe.Arthur * 2)).toBeLessThanOrEqual(1);
    s.fight.used.push({ who: 'Ivy', move: 'Trick Room', turn: 4 });
    const trr = L.fightState(s, ctl, d);
    expect(trr.trickRoom).toBe(true);
    expect(trr.order[0].spe).toBeLessThanOrEqual(trr.order.at(-1).spe);
  });
});

describe('Speed abilities in the turn order', () => {
  const L = makeConsoleLogic();
  const room = (mods: any, weather: string | null) => {
    const me = find('Golduck'), mate = find('Thievul'), foe = find('Reshiram');
    return { pick: { players: ['Ridley', 'Arthur'], picks: { Ridley: me.id, Arthur: mate.id } }, party: [], battle: { me: me.id, foe: foe.id },
      fight: { turn: 2, weather, used: [], mods: { stages: {}, burned: [], para: [], helped: [], screens: {}, ...mods } } };
  };
  const speOf = (r: any, name: string) => r.order.find((o: any) => o.name === name);
  it('doubles Swift Swim in rain, unless the shockwave switched it off (back after a faint)', () => {
    const ctl = { me: find('Golduck').id };
    const dry = speOf(L.fightState(room({}, null), ctl, d), 'Ridley');
    const wet = speOf(L.fightState(room({}, 'rain'), ctl, d), 'Ridley');
    expect(Math.abs(wet.spe - dry.spe * 2)).toBeLessThanOrEqual(1);
    expect(wet.why).toContain('Swift Swim ×2');
    const off = speOf(L.fightState(room({ nullified: true, abil_back: [] }, 'rain'), ctl, d), 'Ridley');
    expect(off.spe).toBe(dry.spe);
    expect(off.why[0]).toMatch(/switched off by the shockwave/);
    expect(speOf(L.fightState(room({ nullified: true, abil_back: ['ridley'] }, 'rain'), ctl, d), 'Ridley').spe).toBe(wet.spe);
  });
  it('doubles Unburden once the item is used up', () => {
    const ctl = { me: find('Golduck').id };
    const a0 = speOf(L.fightState(room({}, null), ctl, d), 'Arthur'), a1 = speOf(L.fightState(room({ item_gone: ['arthur'] }, null), ctl, d), 'Arthur');
    expect(Math.abs(a1.spe - a0.spe * 2)).toBeLessThanOrEqual(1);
  });
});

describe('the move advice uses the turn order\'s Speed', () => {
  it('Avalanche hits harder when you move after the foe, by the turn order (Tailwind, Trick Room...), not plain Speed', () => {
    const me = find('Abomasnow'), foe = find('Reshiram');
    const base = { me, hp: 'full' as const, foe, turn: 2, dyn: 'unavailable' as const, allies: 3, humans: 0 };
    const val = (beforeFoe: boolean | null) => A.adviseBattle({ ...base, beforeFoe }).rows.find((r: any) => r.move === 'Avalanche')!;
    const after = val(false), before = val(true), plain = val(null);
    expect(after.dmg!).toBeGreaterThan(before.dmg! * 1.3);   // 1.35x: the foe may hit someone else
    // Abomasnow is slower than Reshiram: plain Speed says it moves after
    expect(plain.dmg!).toBeCloseTo(after.dmg!, 6);
  });
  it('the console passes it from the same order the page shows', () => {
    const L = makeConsoleLogic(), me = find('Abomasnow'), foe = find('Reshiram');
    const s: any = { phase: 'battle', screen: 'battle', fight_no: 1, pick: { players: ['Ridley'], picks: { Ridley: me.id } }, party: [],
      battle: { me: me.id, foe: foe.id, foe_hp: 1, hp: 1, hpmax: 1, moves: me.moves.map((n) => ({ name: n, shown: n, pp: 10 })) },
      fight: { turn: 2, dynamax: { ready: false }, used: [], mods: { stages: {}, burned: [], para: [], helped: [], screens: {} } } };
    const ctl = { me: me.id };
    const dmgOf = (r: any) => { const m = r.menu.find((x: any) => /Avalanche/.test(x.label || '')); if (!m) throw new Error(JSON.stringify(r.menu.map((x: any) => x.label)) + ' ' + r.why); return m.dmg; };
    const slow = dmgOf(L.computeFight(s, ctl, d, { moves: me.moves, me: me.id }));
    s.fight.used.push({ who: 'Ridley', move: 'Trick Room', turn: 2 });
    const tr = dmgOf(L.computeFight(s, ctl, d, { moves: me.moves, me: me.id }));
    expect(slow).toBeGreaterThan(tr * 1.3);
  });
});

describe('terrain in the damage and the move advice', () => {
  const withMove = (mv: string) => d.rentals.find((m) => m.moves.includes(mv) && !m.types.includes('flying') && m.ability !== 'Levitate')!;
  const ratio = (mon: any, mv: string, foe: any, terrain: string) => A.predictHit(mon.id, mv, foe.id, { terrain })!.frac / A.predictHit(mon.id, mv, foe.id)!.frac;
  it('powers up the terrain\'s type for a grounded attacker, and the moves that change with it', () => {
    const suicune = find('Suicune'), zapdos = find('Zapdos');
    const rv = withMove('Rising Voltage');
    const r2 = ratio(rv, 'Rising Voltage', suicune, 'electric');   // 1.3x the type, 2x on a grounded target (the formula's flat +2 is not doubled)
    expect(r2).toBeGreaterThan(2.45); expect(r2).toBeLessThan(2.61);
    expect(ratio(rv, 'Rising Voltage', zapdos, 'electric')).toBeCloseTo(1.3, 1);     // Zapdos flies: no 2x
    expect(ratio(rv, 'Rising Voltage', suicune, 'psychic')).toBeCloseTo(1, 5);
    const ef = ratio(withMove('Expanding Force'), 'Expanding Force', suicune, 'psychic');
    expect(ef).toBeGreaterThan(1.85); expect(ef).toBeLessThan(1.96);
    expect(ratio(find('Flygon'), 'Dragon Claw', suicune, 'misty')).toBeCloseTo(0.5, 2);   // the target is grounded (Flygon itself floats: no matter)
  });
  it('Psychic Terrain blocks priority moves on a grounded foe; Grassy Glide gains priority on Grassy Terrain', () => {
    const qa = withMove('Quick Attack'), foe = find('Suicune');
    const base = { hp: 'full' as const, foe, turn: 2, dyn: 'unavailable' as const, allies: 3, humans: 0 };
    const row = A.adviseBattle({ ...base, me: qa, terrain: 'psychic' }).rows.find((r: any) => r.move === 'Quick Attack')!;
    expect(row.tags[0]).toBe('fails: Psychic Terrain blocks priority moves');
    expect(row.score).toBe(0);
    const gg = withMove('Grassy Glide');
    const tagsOf = (terrain: string | null) => A.adviseBattle({ ...base, me: gg, terrain }).rows.find((r: any) => r.move === 'Grassy Glide')!.tags;
    expect(tagsOf('grassy').some((t: string) => t.startsWith('priority'))).toBe(true);
    expect(tagsOf(null).some((t: string) => t.startsWith('priority'))).toBe(false);
  });
});

describe('the battle log\'s stat changes and burns reach the move advice', () => {
  it('a +2 Attack raises the physical move\'s damage, a burn halves it', () => {
    const L = makeConsoleLogic(), me = find('Cinccino'), foe = find('Eldegoss');
    const mk = (mods: any) => ({ phase: 'battle', screen: 'battle', fight_no: 1, pick: { players: ['Kit'], picks: { Kit: me.id } }, party: [],
      battle: { me: me.id, foe: foe.id, foe_hp: 1, hp: 1, hpmax: 1, moves: me.moves.map((n) => ({ name: n, shown: n, pp: 10 })) },
      fight: { turn: 2, dynamax: { ready: false }, used: [], mods: { stages: {}, burned: [], para: [], helped: [], screens: {}, ...mods } } });
    const dmgOf = (mods: any) => L.computeFight(mk(mods), { me: me.id }, d, { moves: me.moves, me: me.id }).menu.find((m: any) => m.label === 'Tail Slap').dmg;
    const plain = dmgOf({});
    expect(dmgOf({ stages: { kit: { atk: 2 } } })).toBeGreaterThan(plain * 1.8);
    expect(dmgOf({ burned: ['kit'] })).toBeLessThan(plain * 0.6);
    expect(dmgOf({ stages: { foe: { def: -2 } } })).toBeGreaterThan(plain * 1.8);
  });
});

describe('Dec 17 feedback', () => {
  const L = makeConsoleLogic();
  const mk = (me: any, foe: any, extra: any = {}) => ({ phase: 'battle', screen: 'battle', fight_no: 1, pick: { players: ['Kit'], picks: { Kit: me.id } }, party: [],
    battle: { me: me.id, foe: foe.id, foe_hp: 1, hp: 1, hpmax: 1, moves: me.moves.map((n: string) => ({ name: n, shown: n, pp: 10 })) },
    fight: { turn: 1, dynamax: { ready: false }, used: [] }, ...extra });
  const tagsOf = (r: any) => JSON.stringify(r.menu.map((m: any) => m.tag ?? ''));
  it('a mystery boss does not ask to save PP for the first legendary of its type', () => {
    const me = find('Vileplume'), foe = find('Lycanroc', 'Midnight');
    const steel = d.bosses.filter((b) => b.types.includes('steel')).map((b) => b.id);
    const r = L.computeFight(mk(me, foe, { bosses: steel }), { me: me.id }, d, { moves: me.moves, me: me.id });
    expect(tagsOf(r)).not.toMatch(/save PP for/);
  });
  it('weather and terrain set by an ability as the fight opens count, though the message was not read', () => {
    const me = find('Politoed'), foe = find('Lycanroc', 'Midnight');
    const fs = L.fightState(mk(me, foe), { me: me.id }, d);
    expect(fs.field[0].t).toBe('Rain');
    expect(fs.field[0].title).toMatch(/Politoed's Drizzle/);
    const late = mk(me, foe); late.fight.turn = 7;
    expect(L.fightState(late, { me: me.id }, d).field).toEqual([]);
  });
  it('says why one of two moves that make the same Max Move is chosen', () => {
    for (const [name, form, pair] of [['Vileplume', '', ['Grassy Terrain', 'Toxic']], ['Lycanroc', '', ['Accelerock', 'Stone Edge']]] as const) {
      const me = find(name, form), foe = find('Eldegoss');
      const s = mk(me, foe); s.fight.dynamax = { ready: false, me_active: true } as any;
      const r = L.computeFight(s, { me: me.id }, d, { moves: me.moves, me: me.id });
      const t = tagsOf(r);
      expect(t).toMatch(new RegExp(`(${pair.join('|')})'s`));
    }
  });
  it('shows every status and confusion from the battle log', () => {
    const me = find('Politoed'), foe = find('Lycanroc', 'Midnight');
    const st = mk(me, foe); (st.fight as any).mods = { stages: {}, burned: [], para: [], helped: [], screens: {}, status: { kit: 'slp' }, confused: ['kit', 'foe'] };
    (st.fight as any).foe_status = 'brn';
    const fs = L.fightState(st, { me: me.id }, d);
    expect(fs.me.map((c: any) => c.t)).toEqual(['asleep', 'confused']);
    expect(fs.foe.map((c: any) => c.t)).toEqual(['confused', 'burned']);
    expect(fs.foe[0].title).toMatch(/hit itself/);
  });
  it('explains each chip on hover', () => {
    expect(L.chipHelp({ t: '+2 Atk' })).toMatch(/Attack ×2/);
    expect(L.chipHelp({ t: 'Psychic Terrain' })).toMatch(/priority/);
    expect(L.chipHelp({ t: 'paralyzed' })).toMatch(/Speed halved/);
  });
});

describe('the damage check', () => {
  it('compares each measured hit with the calc, under the conditions the battle log gave', () => {
    const L = makeConsoleLogic(), me = find('Cinccino'), foe = find('Eldegoss');
    const pr = A.predictHit(me.id, me.moves.find((n) => A.move(n).cat !== 'status')!, foe.id)!;
    const obs = Array.from({ length: 6 }, (_, i) => ({ who: 'Kit', mon: me.id, move: pr.move, foe: foe.id, hp0: 0.9, hp1: 0.9 - pr.frac * 1.2, t: i, atk_st: {}, foe_st: {} }));
    const crit = { ...obs[0], crit: true, hp1: 0.9 - pr.frac * 1.5 * 1.2 };
    const r = L.damageCheck([...obs, crit, { ...obs[0], ko: true, hp1: 0 }], d);
    expect(r.rows.length).toBe(8);
    expect(r.rows[6].skip).toBe('');                     // a crit is predicted (1.5x), not left out
    expect(r.rows[6].conds).toEqual(['crit']);
    expect(r.rows[6].predicted).toBeCloseTo(pr.frac * 1.5, 6);
    expect(r.rows[7].skip).toBe('finished the foe');
    expect(r.counts.normal).toBe(7);
    expect(r.factors.normal).toBeCloseTo(1.2, 2);
    expect(r.factors.max).toBe(1);
    expect(L.damageCheck(obs.slice(0, 3), d).factors.normal).toBe(1);
  });
  it('applies stat stages, burns, Helping Hand and screens', () => {
    const me = find('Cinccino'), foe = find('Eldegoss'), mv = 'Tail Slap';
    const base = A.predictHit(me.id, mv, foe.id)!.frac;
    expect(A.predictHit(me.id, mv, foe.id, { atkStages: { atk: 2 } })!.frac / base).toBeCloseTo(2, 1);
    expect(A.predictHit(me.id, mv, foe.id, { foeStages: { def: -1 } })!.frac / base).toBeCloseTo(1.5, 1);
    expect(A.predictHit(me.id, mv, foe.id, { burned: true, helped: true })!.frac / base).toBeCloseTo(0.75, 5);
    expect(A.predictHit(me.id, mv, foe.id, { screens: ['reflect'] })!.frac / base).toBeCloseTo(2732 / 4096, 5);
    // a crit ignores your drops and the foe's boosts and screens
    expect(A.predictHit(me.id, mv, foe.id, { crit: true, atkStages: { atk: -2 }, foeStages: { def: 2 }, screens: ['reflect'] })!.frac / base).toBeCloseTo(1.5, 5);
  });
  it('matches a Max Move to the move it came from', () => {
    const me = find('Raichu'), foe = find('Eldegoss');
    const r = A.predictHit(me.id, 'Max Lightning', foe.id);
    expect(r?.asMax).toBe(true);
  });
});

// a room with one console (player 1, Ridley) and three players without one
const ridley = find('Weezing', 'Galarian'), kit = find('Raichu'), boss = find('Giratina');
const view = {
  state: { screen: 'battle', phase: 'battle', fight_no: 2, bosses: [boss.id], pick: { players: ['Ridley', 'Kit', 'Ash', 'Nicki'], picks: { Ridley: ridley.id, Kit: kit.id } },
    party: [{ hp: 0.9 }, { hp: 0.4 }, {}, {}], route: { hearts: 3 },
    battle: { me: ridley.id, foe: find('Cinccino').id, hp: 90, hpmax: 100, foe_hp: 0.8, moves: ridley.moves.map((n) => ({ name: n, pp: 10 })), move_menu: true },
    fight: { turn: 2, dynamax: { ready: true, me_active: false }, used: [] }, encounter: null },
  ctl: { me: ridley.id, humans: 1 }, foes: { '2': find('Cinccino').id }, memo: { cards: {} }
};
const room = (seats = [true, false, false, false]): RoomSnapshot => ({ code: 'ABCDE', rev: 1, shared: {},
  players: { '0': { me: ridley.id, name: 'Ridley', names: ['Ridley', 'Kit', 'Ash', 'Nicki'], picks: { Ridley: ridley.id, Kit: kit.id }, party: view.state.party, view } as never },
  seats: seats.map((c) => ({ console: c, viewer: false })) });

describe('a room where only one player shares a console', () => {
  it('still knows every player and their Pokémon', () => {
    const r = roster(room());
    expect(r.map((x) => x.name)).toEqual(['Ridley', 'Kit', 'Ash', 'Nicki']);
    expect(r[1].mon).toBe(kit.id); expect(r[1].hp).toBe(0.4); expect(r[1].feeding).toBe(false);
    expect(r[0].feeding).toBe(true);
  });
  it('lines the others up after a console that is not player 1', () => {
    const s = room(); s.players = { '2': s.players['0'] }; s.seats = [false, false, true, false].map((c) => ({ console: c, viewer: false }));
    expect(roster(s).map((x) => x.name)).toEqual(['Ash', 'Nicki', 'Ridley', 'Kit']);
  });
  it('gives a player without a console their own move advice, the whole item pool, and their own swap', () => {
    const L = makeConsoleLogic();
    const inp = playerInputs(room(), 1)!;
    expect(inp.derived).toBe(true);
    expect(inp.s.pick.players[0]).toBe('Kit');
    expect(inp.s.battle.me).toBe(kit.id);
    const f = L.computeFight(inp.s, inp.ctl, d, inp.memo);
    expect(f.ok).toBe(true);
    expect(f.menu.length).toBe(4);
    expect(f.menu.map((m: any) => m.shown).sort()).toEqual([...kit.moves].sort());
    const items = L.computeItems({ ...inp.s, screen: 'items' }, inp.ctl, d, inp.memo);
    expect(items.ok).toBe(true); expect(items.all).toBe(true); expect(items.rows.length).toBeGreaterThan(5);
    const sw = L.computeSwap({ ...inp.s, screen: 'swap' }, inp.ctl, d, { '2': find('Cinccino').id });
    expect(sw.ok).toBe(true);
    expect(sw.people.find((p: any) => p.me)?.name).toBe('Kit');
  });
  it('drops a console that left', () => {
    const s = room([false, false, false, false]);
    expect(playerInputs(s, 0)).toBeNull();
    expect(roster(s)[0].feeding).toBe(false);
  });
});
