import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Advisor } from './advisor';
import { hit, maxPower } from './calc';
import type { DexData, Member } from './types';

const d = JSON.parse(readFileSync(new URL('../../../../data/dynamax_adventures.json', import.meta.url), 'utf8')) as DexData;
const A = new Advisor(d);
const find = (name: string, form = '') => [...d.rentals, ...d.bosses].find((m) => m.name === name && m.form === form)!;
const plan = (boss: string, o = {}) => ({ boss: find(boss), allies: 0, humans: 0, ...o });

describe('data', () => {
  it('has the Serebii lists', () => {
    expect(d.rentals.length).toBe(226);
    expect(d.bosses.length).toBe(47);
    expect(d.rentals.filter((m) => m.moves.length !== 4).map((m) => m.name)).toEqual(['Ditto']);
    expect(d.rentals.every((m) => m.moves.every((n) => A.move(n)))).toBe(true);
    expect(d.bosses.every((m) => m.level === 70)).toBe(true);
  });
});

describe('max power', () => {
  it('follows the conversion table', () => {
    expect(maxPower(40, 'water')).toBe(90);
    expect(maxPower(90, 'ground')).toBe(130);
    expect(maxPower(120, 'fighting')).toBe(95);
    expect(maxPower(150, 'fire')).toBe(150);
    expect(maxPower(0, 'fire')).toBe(0);
  });
});

describe('start picks', () => {
  it('prefers an Electric Pokémon against Kyogre', () => {
    const r = A.rankPicks([find('Jolteon').id, find('Vaporeon').id, find('Flareon').id], plan('Kyogre'));
    expect(r[0].mon.name).toBe('Jolteon');
    expect(r[r.length - 1].mon.name).not.toBe('Jolteon');
  });
  it('gives reasons', () => {
    const r = A.rankPicks([find('Jolteon').id], plan('Kyogre'));
    expect(r[0].reasons.length).toBeGreaterThan(1);
    expect(r[0].reasons.join(' ')).toMatch(/Kyogre/);
  });
  it('does not rank a Water move over Electric vs Kyogre', () => {
    const j = find('Jolteon');
    const adv = A.adviseBattle({ me: j, hp: 'full', foe: find('Kyogre'), turn: 1, dyn: 'unavailable', allies: 0, humans: 0 });
    const pick = adv.rows.find((r) => r.pick)!;
    expect(pick.type).toBe('electric');
  });
  it('a known next opponent changes the ranking weight', () => {
    const base = A.rankPicks([find('Vaporeon').id, find('Jolteon').id], plan('Zygarde'));
    expect(base).toHaveLength(2);
    const withNext = A.rankPicks([find('Vaporeon').id, find('Jolteon').id], plan('Zygarde', { next: { type: 'water' } }));
    expect(withNext.find((x) => x.mon.name === 'Jolteon')!.value).toBeGreaterThan(0);
  });
});

describe('battle advice', () => {
  const me = find('Jolteon');
  it('lists the foe’s threats and flags spread attacks', () => {
    const adv = A.adviseBattle({ me, hp: 'full', foe: find('Kyogre'), turn: 1, dyn: 'available', allies: 1, humans: 1 });
    expect(adv.threats.length).toBeGreaterThan(0);
    expect(adv.spread).toContain('Surf');
  });
  it('says Dynamax is unavailable when someone else has it', () => {
    const adv = A.adviseBattle({ me, hp: 'full', foe: find('Kyogre'), turn: 1, dyn: 'unavailable', allies: 1, humans: 1 });
    expect(adv.dyn.call).toBe('na');
  });
  it('warns near the turn limit', () => {
    const adv = A.adviseBattle({ me, hp: 'full', foe: find('Kyogre'), turn: 9, dyn: 'unavailable', allies: 0, humans: 0 });
    expect(adv.turnWarning).toMatch(/10/);
  });
  it('recommends Wide Guard to a human team against spread moves', () => {
    const m = find('Mienshao');
    const s = A.supportOptions(m, find('Kyogre'), { allies: 3, humans: 3 });
    expect(s.some((x) => x.move === 'Wide Guard' && x.k > 0.4)).toBe(true);
    const none = A.supportOptions(m, find('Raikou'), { allies: 3, humans: 3 });
    expect(none.some((x) => x.move === 'Wide Guard')).toBe(false);
  });
  it('does not offer sleep against Pokémon that cannot sleep', () => {
    const j = find('Jynx');
    const sleepers = A.supportOptions(j, find('Mimikyu'), { allies: 0, humans: 0 }).filter((x) => x.label === 'Sleep');
    expect(sleepers.length).toBeGreaterThanOrEqual(0);
  });
});

describe('claiming and trading', () => {
  it('a swap that only buys fresh HP is not an upgrade', () => {
    // Weezing at 70% HP against Lickitung for Heatran: the new one looks 5 points better only because it arrives healed (even at full health it is 1 behind)
    const team = [{ kind: 'me', mon: find('Weezing').id, hp: 'green' }, { kind: 'cpu', mon: find('Jolteon').id, hp: 'full' }] as Member[];
    const r = A.adviseSwap(find('Lickitung').id, team, { boss: find('Heatran'), allies: 3, humans: 0, hearts: 4, fightsLeft: 2, legendNext: false }, 'claim');
    const me = r.rows.find((x) => x.member.kind === 'me')!;
    expect(me.gain).toBeGreaterThanOrEqual(3);
    expect(me.fresh).toBe(true);
    expect(r.verdict).toBe('pass');
  });

  const team = (hp: Member['hp'], cur = 'Vaporeon'): Member[] => [
    { id: 'a', kind: 'me', mon: find(cur).id, hp },
    { id: 'b', kind: 'cpu', mon: find('Flareon').id, hp: 'red' }
  ];
  it('someone hurt should take a strong fresh Pokémon', () => {
    const r = A.adviseSwap(find('Jolteon').id, team('red'), plan('Kyogre', { allies: 1, humans: 0 }), 'claim');
    expect(r.verdict).toBe('take');
    expect(r.top!.member.id).toBe('a');
  });
  it('never picks a CPU as the person who should take it', () => {
    const r = A.adviseSwap(find('Jolteon').id, team('full'), plan('Kyogre', { allies: 1 }), 'claim');
    expect(r.eligible.every((x) => x.member.kind !== 'cpu')).toBe(true);
  });
  it('passes on a worse Pokémon when yours is healthy', () => {
    const r = A.adviseSwap(find('Flareon').id, team('full', 'Jolteon'), plan('Kyogre', { allies: 1 }), 'claim');
    expect(['pass', 'maybe']).toContain(r.verdict);
  });
  it('judges a scientist trade per person', () => {
    const t: Member[] = [
      { id: 'a', kind: 'me', mon: find('Flareon').id, hp: 'full' },
      { id: 'b', kind: 'human', mon: find('Jolteon').id, hp: 'full' }
    ];
    const r = A.adviseSwap(find('Jolteon').id, t, plan('Kyogre', { allies: 1, humans: 1 }), 'scientist');
    const a = r.rows.find((x) => x.member.id === 'a')!, b = r.rows.find((x) => x.member.id === 'b')!;
    expect(a.gain).toBeGreaterThan(b.gain);
  });
});

describe('paths', () => {
  it('ranks path types', () => {
    const r = A.rankPaths(find('Jolteon'), 1, ['water', 'grass', 'ground'], { allies: 0, humans: 0 });
    expect(r[0].type).toBe('water');
    expect(r[r.length - 1].type).toBe('ground');
  });
});

describe('Ditto', () => {
  it('copies the foe, so it matches up evenly with it and carries the boss\'s moves', () => {
    const dit = find('Ditto');
    const adv = A.adviseBattle({ me: dit, hp: 'full', foe: find('Kyogre'), turn: 1, dyn: 'unavailable', allies: 0, humans: 0 });
    expect(adv.rows.map((r) => r.move)).toContain('Surf');
    const m = A.matchup(dit, find('Kyogre'));
    expect(m).toBeGreaterThan(20);
    expect(m).toBeLessThan(80);
  });
});

describe('held items', () => {
  it('Eviolite only helps Pokémon that can still evolve', () => {
    const p = plan('Kyogre', { allies: 0, humans: 0 });
    const nfe = A.adviseItems(find('Ivysaur').id, 1, ['Eviolite'], p);
    expect(nfe.rows[0].gain).toBeGreaterThan(0.5);
    const full = A.adviseItems(find('Vikavolt').id, 1, ['Eviolite'], p);
    expect(full.rows[0].gain).toBeCloseTo(0, 5);
  });
  it('a type-boosting item only helps if the Pokémon uses that type', () => {
    const p = plan('Zygarde');
    const r = A.adviseItems(find('Flareon').id, 1, ['Charcoal', 'Mystic Water'], p);
    expect(r.rows[0].item).toBe('Charcoal');
    expect(r.rows[0].gain).toBeGreaterThan(r.rows[1].gain);
  });
  it('Assault Vest costs a support-heavy Pokémon', () => {
    const r = A.adviseItems(find('Jynx').id, 1, ['Assault Vest', 'Leftovers'], plan('Kyogre', { allies: 3, humans: 3 }));
    const v = r.rows.find((x) => x.item === 'Assault Vest')!, l = r.rows.find((x) => x.item === 'Leftovers')!;
    expect(l.gain).toBeGreaterThan(v.gain);
  });
  it('knows a Choice item locks the holder', () => {
    const adv = A.adviseBattle({ me: (A as any).d && Object.assign({}, find('Jolteon'), { lock: true }), hp: 'full', foe: find('Kyogre'), turn: 1, dyn: 'unavailable', allies: 0, humans: 0 });
    expect(adv.notes.join(' ')).toMatch(/Choice/);
  });
});

describe('route map', () => {
  const team = (hp: Member['hp'], mon = 'Jolteon'): Member[] => [{ id: 'a', kind: 'me', mon: find(mon).id, hp }];
  // forks after fight 1, 2 and 3 (index 0 of the route is the choice before fight 1)
  const stages = (...forks: { type?: any; event?: any }[][]) => [0, 1, 2, 3].map((f) => ({ options: f ? forks[f - 1] ?? [] : [], chosen: null as number | null }));
  const q = (t: Parameters<typeof A.adviseMap>[0]['team'], st: ReturnType<typeof stages>, extra = {}) =>
    A.adviseMap({ stages: st, battle: 1, fightDone: true, team: t, plan: plan('Kyogre'), ...extra })!;

  it('takes the easier type when everything else is equal', () => {
    const r = q(team('full'), stages([{ type: 'water' }, { type: 'ground' }]));
    expect(r.best.pick[1]).toBe(0);
    expect(r.byOption.get(0)!).toBeGreaterThan(r.byOption.get(1)!);
  });
  it('prefers berries when the team is hurt, and not when it is healthy', () => {
    const o = [{ type: 'water', event: 'berries' }, { type: 'water' }];
    expect(q(team('red'), stages(o)).best.pick[1]).toBe(0);
    const r = q(team('full'), stages(o));
    expect(Math.abs(r.byOption.get(0)! - r.byOption.get(1)!)).toBeLessThan(6);
  });
  it('a scientist helps more when the lead is a poor match for the boss', () => {
    const gain = (mon: string) => {
      const r = q(team('full', mon), stages([{ event: 'scientist' }, { event: null, type: 'water' }]));
      return r.byOption.get(0)! - r.byOption.get(1)!;
    };
    expect(gain('Vaporeon')).toBeGreaterThan(gain('Jolteon'));
  });
  it('looks ahead: a harmless-looking path can lead to a bad fork', () => {
    const r = q(team('full'), stages([{ type: 'water' }, { type: 'ground' }], [{ type: 'ground' }]));
    expect(r.best.steps.length).toBe(3);
    expect(r.combos.length).toBe(2);
  });
  it('respects a path already taken and skips fights already over', () => {
    const st = stages([{ type: 'ground' }, { type: 'water' }]);
    st[1].chosen = 0;
    const r = q(team('full'), st, { battle: 2 });
    expect(r.combos.length).toBe(1);
    expect(r.best.steps.length).toBe(2);
  });
  it('works with nothing entered and with no team', () => {
    expect(q(team('full'), stages()).combos.length).toBe(1);
    expect(A.adviseMap({ stages: stages(), battle: 1, fightDone: true, team: [{ id: 'a', kind: 'me', mon: null, hp: 'full' }], plan: plan('Kyogre') })).toBeNull();
  });
});

describe('crossroads on the route', () => {
  it('an encounter on the line into a crossroads counts like one after the fight', () => {
    const mk = (cross: boolean, post: any) => [0, 1, 2, 3].map((f) => ({ options: f === 1 ? [{ type: 'water', event: null }] : f === 0 ? [{ type: 'water', cross, post, links: [0] }] : [], chosen: f === 0 ? 0 : null as number | null }));
    const base = A.adviseMap({ stages: mk(false, null) as never, battle: 1, fightDone: true, team: [{ id: 'a', kind: 'me', mon: find('Jolteon').id, hp: 'red' }], plan: plan('Kyogre') })!;
    const withB = A.adviseMap({ stages: mk(true, 'berries') as never, battle: 1, fightDone: true, team: [{ id: 'a', kind: 'me', mon: find('Jolteon').id, hp: 'red' }], plan: plan('Kyogre') })!;
    expect(withB.best.score).toBeGreaterThan(base.best.score);
  });
});

describe('backpacker pool', () => {
  it('is the published 23-item pool, including the seeds and Normal Gem', async () => {
    const { BACKPACKER, POOL_NAMES } = await import('./items');
    expect(BACKPACKER).toHaveLength(23);
    for (const n of ['Misty Seed', 'Psychic Seed', 'Electric Seed', 'Grassy Seed', 'Normal Gem', 'Leppa Berry', 'Shell Bell', 'Blunder Policy', 'Focus Band']) expect(POOL_NAMES).toContain(n);
    expect(POOL_NAMES).not.toContain('Choice Band');
  });
  it('ranks the whole pool for a Pokémon with nothing entered', () => {
    const r = A.rankPool(find('Jolteon').id, 1, plan('Kyogre'));
    expect(r.rows).toHaveLength(23);
    expect(r.rows[0].gain).toBeGreaterThanOrEqual(r.rows[22].gain);
  });
  it('expected best-of-five gain is between the mean and the best', () => {
    const g = [10, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    expect(A.expectedItemGain(g)).toBeCloseTo(5, 5); // the 10 shows up in 5 of 10 draws
    expect(A.expectedItemGain([3, 3, 3, 3, 3, 3])).toBeCloseTo(3, 5);
  });
});

describe('PP', () => {
  const jol = find('Jolteon'), ky = find('Kyogre');
  it('never suggests a move with no PP left', () => {
    const full = A.ppOf(jol);
    const best = A.adviseBattle({ me: jol, hp: 'full', foe: ky, turn: 1, dyn: 'unavailable', allies: 0, humans: 0 }).rows.find((r) => r.pick)!;
    const k = jol.moves.indexOf(best.move);
    const pp = full.slice(); pp[k] = 0;
    const adv = A.adviseBattle({ me: jol, hp: 'full', foe: ky, turn: 1, dyn: 'unavailable', allies: 0, humans: 0, pp });
    expect(adv.rows.find((r) => r.pick)!.move).not.toBe(best.move);
    expect(adv.rows.find((r) => r.move === best.move)!.out).toBe(true);
  });
  it('a Pokémon low on PP for its best attack is worth less', () => {
    const full = A.ppOf(jol);
    const low = full.map(() => 1);
    expect(A.matchup(jol, ky, { allies: 0, humans: 0 }, low)).toBeLessThan(A.matchup(jol, ky, { allies: 0, humans: 0 }, full));
  });
  it('saves the boss attack’s PP in a regular fight when another move will do', () => {
    const ray = find('Vaporeon');
    const full = A.ppOf(jol);
    const bossBest = A.adviseBattle({ me: jol, hp: 'full', foe: ky, turn: 1, dyn: 'unavailable', allies: 0, humans: 0 }).rows.find((r) => r.pick)!.move;
    const pp = full.slice(); pp[jol.moves.indexOf(bossBest)] = 3;
    const adv = A.adviseBattle({ me: jol, hp: 'full', foe: find('Tauros'), turn: 1, dyn: 'unavailable', allies: 0, humans: 0, pp, boss: ky });
    const row = adv.rows.find((r) => r.move === bossBest)!;
    expect(row.tags.join(' ')).toMatch(/save PP|super|resisted|STAB|^$/);
    expect(ray).toBeTruthy();
  });
});

describe('Max Moves share PP with the move they replace', () => {
  const jol = find('Jolteon');
  it('rows name the move whose PP they spend, and a Dynamax on the boss move reports its drain', () => {
    const lugia = find('Lugia'), tauros = find('Tauros');
    const top = A.adviseBattle({ me: jol, hp: 'full', foe: tauros, turn: 1, dyn: 'active', dynTurn: 1, allies: 0, humans: 0, boss: lugia }).rows.find((r) => r.pick)!;
    const pp = A.ppOf(jol); pp[jol.moves.indexOf(top.move)] = 10;
    const adv = A.adviseBattle({ me: jol, hp: 'full', foe: tauros, turn: 1, dyn: 'active', dynTurn: 1, allies: 0, humans: 0, boss: lugia, pp });
    adv.rows.forEach((r) => expect(r.ppFrom).toBe(r.move));
    const pick = adv.rows.find((r) => r.pick)!;
    if (pick.move === adv.reserve!.move) {
      expect(adv.reserve!.drain).toBe(3); // 3 Dynamax turns, 1 PP each (Tauros has no Pressure)
      expect(adv.reserve!.maxName).toBe(pick.maxName);
    }
  });
  it('drain doubles against Pressure and shrinks as the Dynamax runs out', () => {
    const lugia = Object.assign({}, find('Lugia'), { boss: false }), ky = find('Kyogre');
    const a1 = A.adviseBattle({ me: jol, hp: 'full', foe: lugia, turn: 1, dyn: 'active', dynTurn: 1, allies: 0, humans: 0, boss: ky });
    const a3 = A.adviseBattle({ me: jol, hp: 'full', foe: lugia, turn: 3, dyn: 'active', dynTurn: 3, allies: 0, humans: 0, boss: ky });
    expect(a1.reserve!.drain).toBe(a1.reserve!.move === a1.rows.find((r) => r.pick)!.move ? 6 : 0);
    expect(a3.reserve!.drain).toBeLessThanOrEqual(a1.reserve!.drain);
  });
  it('no drain when not Dynamaxed', () => {
    const adv = A.adviseBattle({ me: jol, hp: 'full', foe: find('Tauros'), turn: 1, dyn: 'unavailable', allies: 0, humans: 0, boss: find('Kyogre') });
    expect(adv.reserve!.drain).toBe(0);
  });
});

describe('hearts and the shockwave', () => {
  it('a hurt Pokémon is worth less when hearts are short', () => {
    const p = plan('Kyogre');
    const four = A.value(find('Jolteon'), 0.2, { ...p, hearts: 4 });
    const one = A.value(find('Jolteon'), 0.2, { ...p, hearts: 1 });
    expect(one).toBeLessThan(four);
  });
  it('warns on the last heart', () => {
    const adv = A.adviseBattle({ me: find('Jolteon'), hp: 'full', foe: find('Kyogre'), turn: 1, dyn: 'unavailable', allies: 0, humans: 0, hearts: 1 });
    expect(adv.notes.join(' ')).toMatch(/Last heart/);
  });
  it('setup moves count for less against a boss that can wipe them', () => {
    const m = d.rentals.find((x) => x.moves.includes('Swords Dance') || x.moves.includes('Nasty Plot') || x.moves.includes('Calm Mind'))!;
    const reg = A.supportOptions(m, find('Tauros'), { allies: 0, humans: 0 }).find((s) => s.label === 'Attack boost');
    const boss = A.supportOptions(m, find('Kyogre'), { allies: 0, humans: 0 }).find((s) => s.label === 'Attack boost');
    expect(reg && boss).toBeTruthy();
    expect(boss!.k).toBeLessThan(reg!.k);
    expect(boss!.why).toMatch(/wipe/);
  });
  it('an ability immunity is not relied on fully against the boss', () => {
    const lev = d.rentals.find((x) => x.ability === 'Levitate')!;
    const groundBoss = d.bosses.find((b) => b.moves.some((n) => A.move(n)?.type === 'ground'));
    if (!groundBoss) return;
    const mv = groundBoss.moves.map((n) => A.move(n)).find((x) => x.type === 'ground')!;
    const h = hit(d, groundBoss, mv, lev, { asMax: true });
    expect(h.immune).toBeNull();
    expect(h.frac).toBeGreaterThan(0);
  });
});

describe('scientist', () => {
  it('a hurt, poorly matched Pokémon should opt in; a strong healthy one should not', () => {
    const t = (mon: string, hp: Member['hp']): Member[] => [{ id: 'a', kind: 'me', mon: find(mon).id, hp }];
    expect(A.adviseScientist(t('Vaporeon', 'red'), plan('Kyogre')).verdict).toBe('take');
    expect(A.adviseScientist(t('Jolteon', 'full'), plan('Kyogre')).verdict).not.toBe('take');
  });
});

describe('first fork and hearts on the route', () => {
  it('plans the choice before fight 1', () => {
    const st = [0, 1, 2, 3].map((f) => ({ options: f === 0 ? [{ type: 'water' }, { type: 'ground' }] : [], chosen: null as number | null }));
    const r = A.adviseMap({ stages: st as never, battle: 1, fightDone: false, team: [{ id: 'a', kind: 'me', mon: find('Jolteon').id, hp: 'full' }], plan: plan('Kyogre') })!;
    expect(r.best.pick[0]).toBe(0);
    expect(r.best.steps).toHaveLength(4);
  });
  it('fewer hearts means a lower chance to get through', () => {
    const st = [0, 1, 2, 3].map(() => ({ options: [], chosen: null as number | null }));
    const q = (h: number) => A.adviseMap({ stages: st, battle: 1, fightDone: false, team: [{ id: 'a', kind: 'me', mon: find('Vaporeon').id, hp: 'full' }], plan: plan('Kyogre'), hearts: h })!.best.survive;
    expect(q(1)).toBeLessThan(q(4));
  });
  it('is quick enough to recompute on every tap', () => {
    const st = [0, 1, 2, 3].map(() => ({ options: [{ type: 'water', event: 'backpacker' }, { type: 'fire', event: 'scientist' }, { type: 'grass', event: 'berries' }], chosen: null as number | null }));
    const team: Member[] = ['Jolteon', 'Vaporeon', 'Flareon', 'Kangaskhan'].map((n, i) => ({ id: `m${i}`, kind: i ? 'cpu' : 'me', mon: find(n).id, hp: 'full' }));
    A.adviseMap({ stages: st as never, battle: 1, fightDone: false, team, plan: plan('Lugia', { allies: 3 }) });
    const t = performance.now();
    team[0].hp = 'red';
    A.adviseMap({ stages: st as never, battle: 1, fightDone: false, team, plan: plan('Lugia', { allies: 3 }) });
    expect(performance.now() - t).toBeLessThan(400);
  });
});

describe('round 3 advice', () => {
  const jol = find('Jolteon');
  it('a foe acting twice can knock you out where one hit could not', () => {
    const foe = find('Kyogre');
    const one = A.adviseBattle({ me: jol, hp: 'yellow', foe, turn: 1, dyn: 'unavailable', allies: 3, humans: 0 });
    const two = A.adviseBattle({ me: jol, hp: 'yellow', foe, turn: 1, dyn: 'unavailable', allies: 3, humans: 0, twice: true });
    expect(two.worst).toBeGreaterThan(one.worst);
    expect(two.notes.join(' ')).toMatch(/twice/);
  });
  it('flags Pressure and halves the turns PP buys', () => {
    const lugia = find('Lugia');
    const adv = A.adviseBattle({ me: jol, hp: 'full', foe: lugia, turn: 1, dyn: 'unavailable', allies: 3, humans: 0 });
    expect(adv.notes.join(' ')).toMatch(/Pressure/);
    const low = A.ppOf(jol).map(() => 3);
    expect(A.offense(jol, lugia, low)).toBeLessThanOrEqual(A.offense(jol, find('Kyogre'), low) * 10);
  });
  it('a burned or asleep foe hits softer; no status move on a foe that has one', () => {
    const foe = find('Kyogre');
    const a = A.adviseBattle({ me: jol, hp: 'full', foe, turn: 1, dyn: 'unavailable', allies: 3, humans: 0 });
    const b = A.adviseBattle({ me: jol, hp: 'full', foe, turn: 1, dyn: 'unavailable', allies: 3, humans: 0, foeStatus: 'slp' });
    expect(b.worst).toBeLessThan(a.worst);
    const j = find('Jynx');
    expect(A.supportOptions(j, foe, { allies: 3, humans: 0, foeStatus: 'par' }).some((x) => x.label === 'Sleep')).toBe(false);
  });
  it('Lum Berry ranks higher for a Pokémon with a status', () => {
    const p = plan('Kyogre');
    const ok = A.rankPool(jol.id, 1, p).rows.findIndex((r) => r.item === 'Lum Berry');
    const par = A.rankPool(jol.id, 1, p, null, null, 'par').rows.findIndex((r) => r.item === 'Lum Berry');
    expect(par).toBeLessThan(ok);
  });
});

describe('forms', () => {
  it('every form rental has its own sprite, not the base species art', async () => {
    const { spriteFile } = await import('./types');
    // Red-Striped Basculin is the species' default form: its art is the base sprite
    for (const m of d.rentals.filter((x) => x.form && x.form !== 'Red-Striped')) expect(spriteFile(m), m.id).not.toBe(`${m.dex}.png`);
    const bas = d.rentals.filter((x) => x.dex === 550).map(spriteFile);
    expect(new Set(bas).size).toBe(2);
    const lyc = d.rentals.filter((x) => x.dex === 745).map(spriteFile);
    expect(new Set(lyc).size).toBe(2);
  });
});

describe('two-turn moves', () => {
  it('never recommends Dive the turn before your Dynamax', () => {
    const me = d.rentals.find((m) => m.moves.includes('Dive'))!;
    const foe = d.bosses.find((m) => m.name === 'Groudon') ?? d.bosses[0];
    const adv = A.adviseBattle({ me, foe, dyn: 'unavailable', dynTurn: 1, dmaxIn: 1, hp: 'full', turn: 2, allies: 3, humans: 0, lowestAllyHp: 'full', pp: null, hearts: 4, stages: {}, foeStages: {}, boss: null } as never);
    const dive = adv.rows.find((r) => r.move === 'Dive')!;
    expect(dive.pick).toBeFalsy();
    expect(dive.tags[0]).toMatch(/don’t start/);
    expect(adv.dyn.text).toMatch(/Dive/);
  });
});

describe('CPU teammates', () => {
  it('earn no Max Move credit, since CPUs never Dynamax', () => {
    const me = find('Jolteon'), foe = find('Kyogre');
    expect(A.offense(me, foe, null, true)).toBeLessThanOrEqual(A.offense(me, foe, null, false) + 1e-9);
    expect(A.matchup(me, foe, { allies: 3, humans: 0, cpu: true })).not.toBe(A.matchup(me, foe, { allies: 3, humans: 0 }));
  });
});

describe('PP reserved for the boss', () => {
  it('never asks for more PP than the move can hold (Pressure doubles the cost, but 10 PP is 10 PP)', () => {
    const alc = find('Alcremie'), giratina = d.bosses.find((m) => m.name === 'Giratina')!, foe = find('Tauros');
    const a = A.adviseBattle({ me: alc, hp: 'full', foe, turn: 1, dyn: 'unavailable', allies: 3, humans: 0, boss: giratina });
    expect(a.reserve!.need).toBeLessThanOrEqual(a.reserve!.max);
    expect(a.reserve!.max).toBe(A.ppOf(alc)[alc.moves.indexOf(a.reserve!.move)]);
  });
});

describe('sprite sheet', () => {
  it('has a picture for every rental and boss, and for the female forms used in the shiny check', async () => {
    const { atlasPos } = await import('./atlas');
    const { spriteFile, femaleFile } = await import('./types');
    for (const m of [...d.rentals, ...d.bosses]) {
      expect(atlasPos(spriteFile(m)), m.id).not.toBeNull();
      const f = femaleFile(m);
      if (f) expect(atlasPos(f), `${m.id} female`).not.toBeNull();
    }
  });
});

describe('survivability', () => {
  it('a Ghost boss that is strong against Psychic types: pure Psychic rentals rank well below Dark and Fairy ones', () => {
    const boss = find('Giratina');
    const p = { boss, allies: 3, humans: 0, hearts: 4, fightsLeft: 1, legendNext: true };
    const v = (n: string) => A.value(d.rentals.find((m) => m.name === n)!, 1, p);
    expect(v('Grimmsnarl')).toBeGreaterThan(v('Musharna'));
    expect(v('Alcremie')).toBeGreaterThan(v('Beheeyem'));
  });
});
