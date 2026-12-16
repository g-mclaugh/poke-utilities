import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Advisor } from './advisor';
import { Run } from './run.svelte';
import type { DexData } from './types';

const d = JSON.parse(readFileSync(new URL('../../../../data/dynamax_adventures.json', import.meta.url), 'utf8')) as DexData;
const A = new Advisor(d);
const find = (name: string) => d.rentals.find((m) => m.name === name && !m.form)!;

function solo(mon = 'Jolteon') {
  const r = new Run();
  r.advisor = A;
  r.target = d.bosses.find((m) => m.name === 'Kyogre')!.id;
  r.members[0].mon = find(mon).id;
  r.tab = 'fight';
  return r;
}

describe('one tap per turn', () => {
  it('spends PP and moves the turn on', () => {
    const r = solo();
    const full = A.ppOf(find('Jolteon'));
    r.useMove(0);
    expect(r.turn).toBe(2);
    expect(r.me.pp![0]).toBe(full[0] - 1);
    expect(r.me.pp!.slice(1)).toEqual(full.slice(1));
  });
  it('PP carries over to the next fight', () => {
    const r = solo();
    r.useMove(0); r.useMove(0);
    r.defeated(); r.nextBattle();
    expect(r.me.pp![0]).toBe(A.ppOf(find('Jolteon'))[0] - 2);
  });
  it('undo puts the last turn back', () => {
    const r = solo();
    r.useMove(0);
    r.undo();
    expect(r.turn).toBe(1);
    expect(r.me.pp).toBeNull();
  });
});

describe('Dynamax meter', () => {
  it('lasts three turns, then recharges a third per turn', () => {
    const r = solo();
    expect(r.dyn).toBe('available');
    r.useMove(0, true);
    expect(r.dyn).toBe('active');
    r.useMove(0); r.useMove(0);
    expect(r.dyn).toBe('unavailable');
    expect(r.dmx.meter).toBe(0);
    r.useMove(0);
    expect(r.dmx.meter).toBe(1);
  });
  it('carries over: a Dynamax that just ended starts the next fight a third charged', () => {
    const r = solo();
    r.useMove(0, true); r.useMove(0); r.useMove(0);
    r.defeated(); r.nextBattle();
    expect(r.dmx.active).toBe(false);
    expect(r.dmx.meter).toBe(1);
    expect(r.dmaxIn).toBe(5); // two more thirds, then three CPUs let it pass
  });
  it('a Dynamax still going when the foe falls ends with the fight', () => {
    const r = solo();
    r.useMove(0, true);
    r.defeated(); r.nextBattle();
    expect(r.dmx.active).toBe(false);
    expect(r.dmx.meter).toBe(1);
  });
  it('the team is always four, with CPUs filling the empty slots', () => {
    const r = solo();
    expect(r.members).toHaveLength(4);
    expect(r.members.slice(1).every((m) => m.kind === 'cpu')).toBe(true);
    expect(r.allies).toBe(3);
    r.setPeople(1);
    expect(r.members.map((m) => m.kind)).toEqual(['me', 'human', 'cpu', 'cpu']);
  });
  it('CPUs never Dynamax, so the energy passes each of them by', () => {
    const r = solo();
    r.useMove(0, true); r.useMove(0); r.useMove(0); // you: Dynamax over, CPU 2 holds the energy at 0/3
    expect(r.dmx.holder).toBe(1);
    r.useMove(0); r.useMove(0); r.useMove(0); // meter full on CPU 2's turn
    expect(r.dmx.meter).toBe(3);
    r.useMove(0); r.useMove(0); // CPU 2 and CPU 3 let it pass
    expect(r.dmx.holder).toBe(3);
    r.useMove(0); // CPU 4 too; you have had yours this fight, so it skips you and goes round the CPUs again
    expect(r.dmx.holder).toBe(1);
    expect(r.dyn).toBe('unavailable');
    expect(r.dmaxIn).toBeNull();
  });
  it('the next fight, you can Dynamax again and the order carries on', () => {
    const r = solo();
    r.setFoe(find('Vaporeon').id);
    r.useMove(0, true);
    expect(r.dmx.used).toEqual([0]);
    r.defeated();
    expect(r.dmx.used).toEqual([]);
    expect(r.dmx.holder).toBe(1);
  });
  it('a CPU is never pre-picked to Dynamax', () => {
    const r = solo();
    r.dmx = { holder: 2, meter: 3, active: false, left: 0, used: [] };
    expect(r.defaultDynamaxer()).toBeNull();
  });
  it('a person in the lobby is assumed to use the energy', () => {
    const r = solo();
    r.setPeople(1);
    r.useMove(0, true); r.useMove(0); r.useMove(0);
    r.useMove(0); r.useMove(0); r.useMove(0);
    r.useMove(0); // Player 2 Dynamaxes
    expect(r.dmx.active).toBe(true);
    expect(r.dmx.holder).toBe(1);
  });
});

describe('hearts', () => {
  it('a faint costs a heart and the Pokémon is back at full HP next turn', () => {
    const r = solo();
    r.setHp(0, 'fainted');
    expect(r.hearts).toBe(3);
    r.skipTurn();
    expect(r.me.hp).toBe('full');
    expect(r.hearts).toBe(3);
  });
  it('un-marking a faint gives the heart back', () => {
    const r = solo();
    r.setHp(0, 'fainted'); r.setHp(0, 'red');
    expect(r.hearts).toBe(4);
  });
});

describe('route', () => {
  it('has a fork before fight 1, and taking it sets the first foe', () => {
    const r = solo();
    expect(r.route.length).toBe(4);
    r.setOption(0, 0, { type: 'water', mon: find('Vaporeon').id });
    r.setOption(0, 1, { type: 'fire' });
    r.take(0, 0);
    r.startFight();
    expect(r.foe).toBe(find('Vaporeon').id);
  });
  it('berries on the path taken heal at once', () => {
    const r = solo();
    r.members[0].hp = 'red';
    r.fightDone = true;
    r.setOption(1, 0, { type: 'water', event: 'berries' });
    r.take(1, 0);
    expect(r.me.hp).toBe('yellow');
  });
});

describe('round 3', () => {
  const boss = (n: string) => d.bosses.find((m) => m.name === n)!;
  it('Pressure makes attacks cost 2 PP, but not your own setup', () => {
    const r = solo();
    r.setFoe(boss('Lugia').id);
    const full = A.ppOf(find('Jolteon'));
    const atk = find('Jolteon').moves.findIndex((n) => A.move(n).cat !== 'status');
    r.takeTurn(atk, null);
    expect(r.me.pp![atk]).toBe(full[atk] - 2);
    const self = find('Jolteon').moves.findIndex((n) => A.move(n).target === 'user');
    if (self >= 0) { r.takeTurn(self, null); expect(r.me.pp![self]).toBe(full[self] - 1); }
  });
  it('Take turn with a Dynamax override fixes whose turn it was', () => {
    const r = solo();
    r.setPeople(1);
    r.dmx = { holder: 2, meter: 1, active: false, left: 0 };
    r.takeTurn(0, 1); // Player 2 Dynamaxed although the app thought CPU 3 was charging
    expect(r.dmx.active).toBe(true);
    expect(r.dmx.holder).toBe(1);
    expect(r.dmx.left).toBe(2);
  });
  it('couldn’t move: no PP spent, the turn still moves on', () => {
    const r = solo();
    r.takeTurn(null, null);
    expect(r.turn).toBe(2);
    expect(r.me.pp).toBeNull();
  });
  it('a CPU can take the beaten Pokémon', () => {
    const r = solo();
    r.setFoe(find('Vaporeon').id);
    r.defeated();
    r.claimBy(2);
    expect(r.members[2].mon).toBe(find('Vaporeon').id);
    expect(r.battled).toEqual([find('Vaporeon').id]);
  });
  it('the shiny check lists only the Pokémon fought, not the team', () => {
    const r = solo();
    r.members[1].mon = find('Ivysaur').id;
    r.setFoe(find('Vaporeon').id);
    r.defeated();
    r.claimBy(0);
    r.setFoe(r.target!);
    r.defeated();
    expect(r.fought()).toEqual([find('Vaporeon').id, r.target]);
    expect(r.fought()).not.toContain(find('Ivysaur').id);
    expect(r.fought()).not.toContain(find('Jolteon').id);
  });
  it('statuses are cured by berries and Klinklang acts twice from the start', () => {
    const r = solo();
    r.setStatus(0, 'par');
    r.berry();
    expect(r.me.status).toBeNull();
    r.setFoe(find('Klinklang').id);
    expect(r.twice).toBe(true);
  });
});

describe('opening draft', () => {
  it('a teammate taking one leaves the other two on offer with one slot for the new one', () => {
    const r = new Run();
    r.advisor = A;
    r.setPeople(1);
    const [a, b, c] = ['Jolteon', 'Ivysaur', 'Linoone'].map((n) => find(n).id);
    r.startOptions = [a, b, c];
    expect(r.draftNext()).toBe(1);
    r.draftTake(1, r.draftNext()!);
    expect(r.members[1].mon).toBe(b);
    expect(r.startOptions).toEqual([a, null, c]);
    r.draftMine(c);
    expect(r.me.mon).toBe(c);
    expect(r.startOptions).toEqual([a, null, null]);
    expect(r.draftNext()).toBe(2);
    r.draftUnpick();
    expect(r.me.mon).toBeNull();
    expect(r.startOptions).toContain(c);
  });
});

describe('losing the run', () => {
  it('ends on the shiny check with only the Pokémon beaten before, not the one you lost to', () => {
    const r = solo();
    r.setFoe(find('Vaporeon').id);
    r.defeated();
    r.nextBattle?.();
    r.setFoe(find('Ivysaur').id);
    r.tab = 'fight';
    r.loseRun();
    expect(r.lost).toBe(true);
    expect(r.tab).toBe('after');
    expect(r.fought()).toEqual([find('Vaporeon').id]);
    r.undo();
    expect(r.lost).toBe(false);
  });
});

describe('encounter right after a fight', () => {
  it('berries heal once, toggle off on a second tap, and clear on the next fight', () => {
    const r = solo();
    r.members[0].hp = 'yellow';
    r.setPreEvent('berries');
    expect(r.members[0].hp).toBe('green');
    expect(r.preEvent).toBe('berries');
    expect(r.eventDone).toBe(true);
    r.setPreEvent('berries');
    expect(r.preEvent).toBeNull();
    r.setPreEvent('scientist');
    expect(r.preEvent).toBe('scientist');
    expect(r.eventDone).toBe(false);
    r.defeated();
    expect(r.preEvent).toBeNull();
  });
});

describe('winning turn and planned encounters', () => {
  it('a winning turn does not assume a person with a full meter Dynamaxed', () => {
    const r = solo();
    r.setPeople(1);
    r.dmx = { holder: 1, meter: 3, active: false, left: 0, used: [] };
    r.setFoe(find('Vaporeon').id);
    r.finishFight(0, null);
    expect(r.dmx.active).toBe(false);
    expect(r.dmx.holder).toBe(1); // still theirs for the next fight
    r.nextBattle();
    expect(r.dmx.meter).toBe(3);
  });
  it('a Dynamax with turns left ends with the fight and the next person is next', () => {
    const r = solo();
    r.setFoe(find('Vaporeon').id);
    r.useMove(0, true);
    expect(r.dmx.left).toBe(2);
    r.finishFight(0, null);
    r.nextBattle();
    expect(r.dmx.active).toBe(false);
    expect(r.dmx.holder).toBe(1);
    expect(r.dmx.meter).toBe(1);
    expect(r.turn).toBe(1);
  });
  it('an encounter planned right after a fight is remembered on the map and survives a reload', () => {
    const r = solo();
    r.setPre(1, 'scientist');
    expect(r.route[1].pre).toBe('scientist');
    r.setPre(1, 'scientist');
    expect(r.route[1].pre).toBeNull();
    r.fightDone = true; r.battle = 1; r.setPreEvent('backpacker');
    expect(r.route[1].pre).toBe('backpacker');
    r.clearOption(1, 0);
  });
});

describe('2-4-4-1 lair links', () => {
  it('only paths linked from the path taken are reachable, and the best route respects the links', () => {
    const r = solo();
    r.setOption(0, 0, { type: 'water' as never, links: [0, 1] });
    r.setOption(0, 1, { type: 'fire' as never, links: [2] });
    for (let k = 0; k < 4; k++) r.setOption(1, k, { type: (['grass', 'ice', 'fire', 'ghost'] as never[])[k] });
    r.route[0].chosen = 1;
    expect(r.reachable(1, 2)).toBe(true);
    expect(r.reachable(1, 0)).toBe(false);
    r.toggleLink(1, 0, 0); r.toggleLink(1, 0, 1); r.toggleLink(1, 0, 2); r.toggleLink(1, 0, 3);
    expect(r.route[1].options[0].links).toEqual([0, 1, 2]);
    const m = A.adviseMap({ stages: r.route, battle: 1, fightDone: false, team: r.members, plan: r.plan()!, hearts: r.hearts })!;
    expect(m.best.pick[1]).toBe(2);
  });
});

describe('encounters on paths', () => {
  it('an encounter belongs to the connection, so the same node can differ by where you came from', () => {
    const r = solo();
    r.setOption(0, 0, { type: 'water' as never, links: [0] });
    r.setOption(0, 1, { type: 'fire' as never, links: [0] });
    r.setOption(1, 0, { type: 'grass' as never });
    r.cycleEdge(0, 0, 0); // berries on A -> A
    expect(r.route[0].options[0].linkEvents?.[0]).toBe('berries');
    expect(r.route[0].options[1].linkEvents?.[0] ?? null).toBeNull();
    r.cycleEdge(0, 0, 0); expect(r.route[0].options[0].linkEvents?.[0]).toBe('scientist');
    r.cycleEdge(0, 0, 0); r.cycleEdge(0, 0, 0); expect(r.route[0].options[0].linkEvents?.[0] ?? null).toBeNull();
    r.cycleEdge(-1, 0, 1); expect(r.route[0].options[1].event).toBe('berries');
    r.cycleEdge(0, 1, 0);
    r.route[0].chosen = 1;
    expect(r.edgeEv(1, 0)).toBe('berries');
    r.route[0].chosen = 0;
    expect(r.edgeEv(1, 0)).toBeNull();
    r.cycleEdge(2, 0, 0);
    r.route[2].chosen = 0;
    expect(r.edgeEv(3, 0)).toBe('berries');
  });
});

describe('taking a path on the map', () => {
  it('goes straight to the fight', () => {
    const r = solo();
    r.tab = 'route';
    r.setOption(0, 0, { mon: find('Vaporeon').id, type: 'water' as never });
    r.takeOnMap(0, 0);
    expect(r.tab).toBe('fight');
    expect(r.foe).toBe(find('Vaporeon').id);
  });
  it('after a fight it starts the next one, unless a scientist is waiting', () => {
    const r = solo();
    r.setFoe(find('Vaporeon').id); r.defeated();
    r.tab = 'route';
    r.setOption(1, 0, { type: 'grass' as never });
    r.takeOnMap(1, 0);
    expect(r.tab).toBe('fight'); expect(r.battle).toBe(2);
    r.setFoe(find('Ivysaur').id); r.defeated(); r.tab = 'route';
    r.setOption(2, 0, { type: 'ice' as never });
    r.route[1].options[0].linkEvents = { 0: 'scientist' };
    r.takeOnMap(2, 0);
    expect(r.edgeEv(2, 0)).toBe('scientist');
    expect(r.tab).toBe('after'); expect(r.battle).toBe(2);
  });
});

describe('PP accuracy', () => {
  const press = () => d.bosses.find((m) => m.name === 'Articuno')!.id;
  it('Pressure: moves aimed at the foe cost 2 PP, your own setup and Max Guard cost 1', () => {
    const r = solo('Ivysaur');
    r.setFoe(press());
    const full = A.ppOf(find('Ivysaur'));
    const mv = find('Ivysaur').moves;
    const att = mv.indexOf('Sludge Bomb'), syn = mv.indexOf('Synthesis');
    r.takeTurn(att, null);
    r.takeTurn(syn, null);
    expect(r.me.pp![att]).toBe(full[att] - 2);
    expect(r.me.pp![syn]).toBe(full[syn] - 1);
  });
  it('Max Moves spend the PP of the move they replaced (2 against Pressure)', () => {
    const r = solo('Ivysaur');
    r.setFoe(press());
    const k = find('Ivysaur').moves.indexOf('Sludge Bomb');
    const full = A.ppOf(find('Ivysaur'))[k];
    r.takeTurn(k, 0); // Dynamax: Sludge Bomb becomes Max Ooze
    expect(r.dmx.active && r.dmx.holder === 0).toBe(true);
    expect(r.me.pp![k]).toBe(full - 2);
    r.takeTurn(k, null);
    expect(r.me.pp![k]).toBe(full - 4);
  });
  it('no Pressure on the foe: 1 PP', () => {
    const r = solo('Ivysaur');
    r.setFoe(d.bosses.find((m) => m.name === 'Kyogre')!.id);
    const k = find('Ivysaur').moves.indexOf('Sludge Bomb');
    r.takeTurn(k, null);
    expect(r.me.pp![k]).toBe(A.ppOf(find('Ivysaur'))[k] - 1);
  });
  it('a charge move (Solar Beam) costs PP on the first turn only', () => {
    const r = solo('Ivysaur');
    const k = find('Ivysaur').moves.indexOf('Solar Beam');
    const full = A.ppOf(find('Ivysaur'))[k];
    r.takeTurn(k, null);
    expect(r.me.pp![k]).toBe(full - 1);
    expect(r.pending).toEqual({ k, kind: 'finish' });
    r.takeTurn(k, null);
    expect(r.me.pp![k]).toBe(full - 1);
    expect(r.pending).toBeNull();
    r.takeTurn(k, null);
    expect(r.me.pp![k]).toBe(full - 2);
  });
  it('Hyper Beam: PP once, then a rest turn that costs nothing', () => {
    const r = solo('Porygon');
    const k = find('Porygon').moves.indexOf('Hyper Beam');
    if (k < 0) return;
    const full = A.ppOf(find('Porygon'))[k];
    r.takeTurn(k, null);
    expect(r.pending?.kind).toBe('recharge');
    r.takeTurn(null, null);
    expect(r.pending).toBeNull();
    expect(r.me.pp![k]).toBe(full - 1);
  });
  it('the advisor says a charge move finishes for free', () => {
    const adv = A.adviseBattle({ me: find('Ivysaur'), hp: 'full', foe: find('Jolteon'), turn: 2, dyn: 'unavailable', allies: 3, humans: 0, pending: { k: 2, kind: 'finish' } });
    expect(adv.rows[2].pick).toBe(true);
    expect(adv.rows[2].tags[0]).toMatch(/no PP/);
  });
  it('undo restores PP and the charge', () => {
    const r = solo('Ivysaur');
    const k = find('Ivysaur').moves.indexOf('Solar Beam');
    r.takeTurn(k, null);
    r.undo();
    expect(r.pending).toBeNull();
    expect(r.me.pp).toBeNull();
  });
  it('Dynamax is exactly three turns, on any turn it starts', () => {
    const r = solo();
    r.takeTurn(0, null);
    r.takeTurn(0, 0); // Dynamax on turn 2
    expect(r.dmx.active).toBe(true);
    r.takeTurn(0, null); expect(r.dmx.active).toBe(true);
    r.takeTurn(0, null); expect(r.dmx.active).toBe(false);
  });
});

describe('crossroads', () => {
  it('stores a crossroads and the encounter on the line into it', () => {
    const r = solo();
    r.setCross(0, 0, true);
    r.setPost(0, 0, 'scientist');
    expect(r.route[0].options[0].cross).toBe(true);
    expect(r.route[0].options[0].post).toBe('scientist');
    r.cyclePost(0, 0);
    expect(r.route[0].options[0].post).toBe('backpacker');
  });
  it('the planned encounter after a fight is the one on the line into the crossroads', () => {
    const r = solo();
    r.setOption(0, 0, { type: 'water' });
    r.setPost(0, 0, 'berries');
    r.route[0].chosen = 0;
    r.fightDone = true; r.battle = 1;
    expect(r.plannedPre()).toBe('berries');
  });
});

describe('paths you can reach', () => {
  it('infers the path taken from the foe and offers only the paths it leads to', () => {
    const r = solo();
    r.battle = 1;
    r.setOption(0, 0, { type: 'water' }); r.setOption(0, 1, { type: 'ground' });
    ['flying', 'dark', 'normal', 'steel'].forEach((t, k) => r.setOption(1, k, { type: t }));
    r.setFoe(d.rentals.find((m) => m.types.includes('ground') && !m.types.includes('water'))!.id);
    expect(r.route[0].chosen).toBe(1); // the right-hand path
    expect([0, 1, 2, 3].filter((k) => r.reachable(1, k))).toEqual([1, 2, 3]); // B, C, D: never A
    expect(r.route[0].options[1].linksGuess).toBe(true);
    r.toggleLink(0, 1, 0); // correcting by hand clears the guess
    expect(r.route[0].options[1].linksGuess).toBe(false);
  });
});


describe('after a fight', () => {
  it('the next foe is the next path, never the foe just beaten', () => {
    const other = find('Flareon').id;
    const b = solo();
    b.next = { mon: find('Vespiquen')?.id ?? find('Flareon').id, type: null }; // the foe being fought
    b.defeated();
    b.tab = 'after';
    expect(b.plan()!.next).toEqual({}); // path to the next fight not picked yet
    b.route[1].options[0] = { mon: other, type: null };
    b.route[1].chosen = 0;
    expect(b.plan()!.next).toEqual({ mon: other, type: null });
    b.battle = 3;
    expect(b.plan()!.next).toEqual({}); // boss path
  });
});

describe('a crossroads after fight 2', () => {
  it('walks fight, encounter, crossroads, path, encounter, next fight', () => {
    const r = solo();
    for (let k = 0; k < 4; k++) r.setOption(1, k, { type: 'water' }), r.setOption(2, k, { type: 'grass' });
    r.setOption(0, 0, { type: 'fire' }); r.setOption(0, 1, { type: 'ice' });
    r.toggleLink(0, 0, 1); r.toggleLink(0, 1, 2);
    // fight 2's path 1 leads through a crossroads to fights 3B and 3C, with a scientist on the way into the crossroads and a backpacker on the line to 3C
    r.setXr(1, 0); r.toggleXrTarget(0, 1); r.toggleXrTarget(0, 2); r.setPost(1, 1, 'scientist'); r.setEdge(1, 1, 2, 'backpacker');
    r.take(0, 0); r.nextBattle(); r.battle = 2; r.fightDone = false;      // fight 1 done, now in fight 2 via path B of row 2
    r.take(1, 1);
    r.defeated();
    expect(r.fightDone).toBe(true); expect(r.tab).toBe('after');
    expect(r.plannedPre()).toBe('scientist');                              // the encounter on the way into the crossroads
    expect(r.nextFork).toBe(2);
    r.takeOnMap(2, 2);                                                     // choose path C at the crossroads
    expect(r.route[2].chosen).toBe(2);
    expect(r.pathEvent()).toBe('backpacker');                              // the encounter on that line
    expect(r.tab).toBe('after');                                           // it has to be dealt with before the fight
    r.eventDone = true; r.nextBattle();
    expect(r.battle).toBe(3); expect(r.fightDone).toBe(false); expect(r.tab).toBe('fight');
  });
});

describe('the two crossroads after fight 2', () => {
  it('every fight-2 path enters one, and a crossroads shares its way on with all its paths', () => {
    const r = solo();
    expect([0, 1, 2, 3].map((k) => r.xrOf(k))).toEqual([0, 0, 1, 1]);
    r.toggleXrTarget(0, 0); r.toggleXrTarget(0, 1); r.toggleXrTarget(1, 2); r.toggleXrTarget(1, 3);
    expect(r.route[1].options.map((o) => o.links)).toEqual([[0, 1], [0, 1], [2, 3], [2, 3]]);
    r.setXr(1, 1);                                              // path B now enters crossroads 2 and takes over its fight-3 paths
    expect(r.route[1].options[1].links).toEqual([2, 3]); expect(r.xrTargets(0)).toEqual([0, 1]);
    r.setEdge(1, 2, 3, 'backpacker');                           // the line out of crossroads 2 is one line for every path that enters it
    expect([1, 2, 3].map((k) => r.route[1].options[k].linkEvents?.[3])).toEqual(['backpacker', 'backpacker', 'backpacker']);
    expect(r.route[1].options.every((o) => o.cross)).toBe(true);
  });
});

describe('link rules', () => {
  it('no path leads to the opposite end of the next row, or to more than 3 paths', () => {
    const r = solo();
    for (let k = 0; k < 4; k++) r.setOption(1, k, { type: 'water' }), r.setOption(2, k, { type: 'grass' });
    r.setOption(0, 0, { type: 'fire' }); r.setOption(0, 1, { type: 'ice' });
    r.toggleLink(0, 0, 3);                                      // A to D
    expect(r.route[0].options[0].links ?? []).toEqual([]);
    for (const j of [0, 1, 2]) r.toggleLink(0, 1, j);
    r.toggleLink(0, 1, 3);                                      // a 4th path out
    expect(r.route[0].options[1].links).toEqual([0, 1, 2]);
    r.setXr(0, 0); r.setXr(1, 0);                               // crossroads 1 takes fight-2 paths C and D
    r.toggleXrTarget(0, 3);                                     // C to J
    expect(r.xrTargets(0)).toEqual([]);
    r.toggleXrTarget(0, 0); r.toggleXrTarget(0, 1);
    expect(r.xrTargets(0)).toEqual([0, 1]);
    r.setXr(3, 0);                                              // F joins: G is now not allowed
    expect(r.xrTargets(0)).toEqual([1]);
  });
});
