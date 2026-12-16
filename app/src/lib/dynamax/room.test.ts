import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Advisor } from './advisor';
import { Run } from './run.svelte';
import { applySnapshot, type RoomSnapshot } from './room.svelte';
import type { DexData } from './types';

const d = JSON.parse(readFileSync(new URL('../../../../data/dynamax_adventures.json', import.meta.url), 'utf8')) as DexData;
const A = new Advisor(d);
const id = (n: string) => d.rentals.find((m) => m.name === n && !m.form)!.id;
const boss = d.bosses[0].id;
const rows = [[{ type: 'Fire' }, { type: 'water' }], ...[4, 4, 1].map((n) => Array.from({ length: n }, () => ({ type: 'grass' })))];
const snap = (over: Partial<RoomSnapshot> = {}): RoomSnapshot => ({ code: 'ABCDE', rev: 1, shared: { map: rows, bosses: [boss], fightNo: 2, hearts: 3, taken: [1, null, null] }, players: { '0': { me: id('Jolteon'), hp: 50, hpmax: 100 }, '2': { me: id('Tauros'), hp: 100, hpmax: 100 } }, ...over });
const fresh = () => { const r = new Run(); r.advisor = A; return r; };

describe('room snapshot -> run', () => {
  it('fills the map, path, hearts, boss and fight number', () => {
    const r = fresh(); applySnapshot(r, snap(), null);
    expect(r.route[0].options.map((o) => o.type)).toEqual(['fire', 'water']);
    expect(r.route[0].chosen).toBe(1);
    expect(r.hearts).toBe(3); expect(r.target).toBe(boss);
    expect(r.battle).toBe(2); expect(r.tab).toBe('fight');
  });
  it('a pure watcher sees every capturing player; a player keeps their own card', () => {
    const w = fresh(); applySnapshot(w, snap(), null);
    expect([w.members[0].mon, w.members[2].mon]).toEqual([id('Jolteon'), id('Tauros')]);
    expect(w.members[0].hp).toBe('yellow');
    const me = fresh(); me.members[0].mon = id('Tauros');
    applySnapshot(me, snap(), 2); // I am player 3: slot 0 becomes teammate 1, my own slot is left alone
    expect(me.members[0].mon).toBe(id('Tauros'));
    expect(me.members[1].mon).toBe(id('Jolteon')); expect(me.members[1].kind).toBe('human');
  });
  it('the same snapshot again changes nothing (the turn count is not reset)', () => {
    const r = fresh(); applySnapshot(r, snap(), null); r.turn = 3; applySnapshot(r, snap({ rev: 2 }), null);
    expect(r.turn).toBe(3);
  });
  it('unknown ids and bad data are ignored', () => {
    const r = fresh(); applySnapshot(r, snap({ shared: { map: [[]], bosses: ['nope'], fightNo: 9, hearts: 99 }, players: { '1': { me: 'nope' } } }), null);
    expect(r.hearts).not.toBe(99); expect(r.battle).toBe(1); expect(r.members[1].mon).toBeNull();
  });
});

import { stagesFromRoom } from './room.svelte';
describe('room map -> stages', () => {
  it('carries types, links, crossroads, encounters and the path taken', () => {
    const st = stagesFromRoom({ map: rows, taken: [1, null, null], lair: { links: [[[0, 1], [1, 2]]], cross: [{ sources: [[0, 0]] }], events: [{ f: 0, ks: [0], j: 1, kind: 'berries' }, { f: 0, k: 1, j: null, kind: 'scientist' }] } });
    expect(st.map((s) => s.options.length)).toEqual([2, 4, 4, 1]);
    expect(st[0].options.map((o) => o.type)).toEqual(['fire', 'water']);
    expect(st[0].chosen).toBe(1);
    expect(st[0].options[0].links).toEqual([0, 1]); expect(st[0].options[0].cross).toBe(true);
    expect(st[0].options[0].linkEvents).toEqual({ 1: 'berries' });
    expect(st[0].options[1].post).toBe('scientist');
  });
});
