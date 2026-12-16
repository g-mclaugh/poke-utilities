import { describe, expect, it } from 'vitest';
import { playerInputs } from './roomInputs';
import type { RoomSnapshot } from './room.svelte';

const snap = (view: unknown, shared: object = {}): RoomSnapshot => ({ code: 'ABCDE', rev: 1, shared, players: { '0': { me: 'x', view } as never } } as RoomSnapshot);

describe('a player of a room, as the console page sees them', () => {
  it('is null until that console sends its state', () => {
    expect(playerInputs(snap(undefined), 0)).toBeNull();
    expect(playerInputs(snap({ state: { screen: 'battle' } }), 1)).toBeNull();
  });
  it("fills in what another console read where this one has not", () => {
    const r = playerInputs(snap({ state: { screen: 'battle', fight_no: 0, map: {}, route: {} }, ctl: { me: 'a' } },
      { map: [[{ type: 'Fire' }]], bosses: ['b'], fightNo: 2, taken: [1, null, null], hearts: 3, names: ['A', 'B'] }), 0)!;
    expect(r.s.map.rows).toEqual([[{ type: 'Fire' }]]);
    expect(r.s.bosses).toEqual(['b']);
    expect(r.s.fight_no).toBe(2);
    expect(r.s.taken).toEqual([1, null, null]);
    expect(r.s.route.hearts).toBe(3);
    expect(r.s.pick.players).toEqual(['A', 'B']);
    expect(r.ctl.me).toBe('a');
  });
  it("keeps this console's own reads", () => {
    const r = playerInputs(snap({ state: { fight_no: 3, bosses: ['own'], route: { hearts: 2 } } }, { bosses: ['other'], fightNo: 1, hearts: 4 }), 0)!;
    expect(r.s.bosses).toEqual(['own']);
    expect(r.s.fight_no).toBe(3);
    expect(r.s.route.hearts).toBe(2);
  });
});
