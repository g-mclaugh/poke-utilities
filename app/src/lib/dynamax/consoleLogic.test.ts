import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { makeConsoleLogic } from './consoleLogic';
import type { DexData } from './types';

const d = JSON.parse(readFileSync(new URL('../../../../data/dynamax_adventures.json', import.meta.url), 'utf8')) as DexData;
const find = (name: string, form = '') => [...d.rentals, ...d.bosses].find((m) => m.name === name && m.form === form)!;

describe("the console's own advice code, run by the site", () => {
  it('advises a fight from a console state like the console page does', () => {
    const L = makeConsoleLogic();
    const me = find('Weezing'), foe = find('Heatran'), boss = find('Giratina');
    const s = {
      screen: 'battle', phase: 'battle', fight_no: 2, bosses: [boss.id], pick: { players: ['Ridley'] }, route: { hearts: 3 },
      battle: { me: me.id, foe: foe.id, hp: 60, hpmax: 100, foe_hp: 0.9, move_menu: true, moves: me.moves.map((n, i) => ({ name: n, pp: 10, y: 700 + i * 100, shown: n })) },
      fight: { turn: 2, dynamax: { ready: true, me_active: false } }, party: []
    };
    const r = L.computeFight(s, { me: me.id, humans: 0 }, d, {});
    expect(r.ok).toBe(true);
    expect(r.menu.length).toBe(4);
    expect(r.menu.some((m: any) => m.pick)).toBe(true);
    expect(typeof r.headline).toBe('string');
  });
});
