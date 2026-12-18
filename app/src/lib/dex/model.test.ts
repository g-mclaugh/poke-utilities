import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { boxesFor, buildModel, avail, holderKey, isNat, isRegionalForm, keysOf, slotGender, stat, viewList, type DexData } from './model';
import { computeAssign, dxClaim, dxWhere, firstVersion, locOk, needsGender, NO_GENDER, presetRules, rosterSlots, setIds, slotKeyOf, slotKeys, type FillInput } from './fill';
import { blank, type Mon } from '../collection/types';

const data = JSON.parse(readFileSync(new URL('../../../../data/dex_tracker.json', import.meta.url), 'utf8')) as DexData;
const roster = JSON.parse(readFileSync(new URL('../../../../data/dex_roster.json', import.meta.url), 'utf8')) as { k: string; n: string; d: number; f: string }[];
const model = buildModel(data);

describe('dex model', () => {
  it('has a National Dex with one slot per dex number, in order', () => {
    const nat = model.views.nat;
    expect(nat.length).toBe(1025);
    expect(nat.every((e, i) => e.dexN === i + 1 && isNat(e))).toBe(true);
    expect(nat.some((e) => /alolan|galarian/i.test(e.name + e.form))).toBe(false);
    expect(model.keys.has(nat[0].key)).toBe(false);
    expect(model.views.lf.filter(isRegionalForm).length).toBeGreaterThan(50);
    const rat = nat[18];
    expect(avail(model, rat, 'sm')).not.toBe('');
  });
  it('has the four lists the tracker always had', () => {
    expect(model.views.living.length).toBe(1082);
    expect(model.views.lite.length).toBe(1213);
    expect(model.views.ffform.length).toBe(716);
    expect(model.views.lf.length).toBe(1317);
  });
  it('lays every Pokémon into a Home box, adding a row when the sheet overfills one', () => {
    for (const v of ['living', 'lite', 'ffform', 'lf'] as const) {
      const boxes = boxesFor(model, v, 'home');
      let n = 0;
      for (const b of boxes) { expect(b.slots.length % 6).toBe(0); expect(b.slots.length).toBeGreaterThanOrEqual(30); n += b.slots.filter(Boolean).length; }
      expect(n).toBe(model.views[v].length);
    }
  });
  it('orders a game dex by that game\'s own Pokédex and only holds its Pokémon', () => {
    const sv = viewList(model, 'lite', 'sv');
    expect(sv.length).toBeGreaterThan(300);
    expect(sv.every((e) => avail(model, e, 'sv') !== '')).toBe(true);
    expect(sv[0].name).toBe('Sprigatito');
    expect(boxesFor(model, 'lite', 'sv')[0].k).toBe('g-1');
  });
  it('knows which keys a dex covers', () => {
    expect(keysOf(model, 'home').size).toBeGreaterThan(keysOf(model, 'sv').size);
    expect(keysOf(model, 'sv').has('sprigatito')).toBe(true);
  });
  it('parses legacy progress codes', () => {
    expect(stat('0').k).toBe('have');
    expect(stat('').k).toBe('miss');
    expect(stat('sv')).toMatchObject({ k: 'pend', game: 'SV', evo: false });
    expect(stat('SV-E')).toMatchObject({ evo: true, game: 'SV' });
    expect(stat('TBE')).toMatchObject({ tbe: true, evo: true, game: '' });
    expect(stat('OR')).toMatchObject({ code: 'ORAS' });
  });
  it('gives each slot of a dimorphic species its gender: female slot female, regular slot male', () => {
    const f = model.views.lf.find((x) => x.key.endsWith('-f'))!, m = model.views.lf.find((x) => x.key === f.key.replace(/-f$/, ''))!;
    expect(slotGender(model.keys, f.key)).toBe('F');
    expect(slotGender(model.keys, m.key, m.master)).toBe('M');
    expect(model.keys.has('charmander') && !model.keys.has('charmander-f')).toBe(true);
    expect(slotGender(model.keys, 'charmander')).toBe('');
    // the single-slot dexes take either gender
    const lite = model.views.lite.find((x) => model.keys.has(x.key + '-f'))!;
    expect(slotGender(model.keys, lite.key, lite.master)).toBe('');
  });
  it('fills the female slot only with a female and the regular slot with a male', () => {
    const f = model.views.lf.find((x) => x.key.endsWith('-f'))!, base = f.key.replace(/-f$/, '');
    const row = roster.find((r) => r.k === base)!;
    const idx = new Map([[`${row.d}:0`, base]]);
    const mon = (gender: Mon['gender']) => ({ dex: row.d, form: '', gender });
    expect(slotKeyOf(idx, model.keys, mon('F'))).toBe(f.key);
    expect(slotKeyOf(idx, model.keys, mon('M'))).toBe(base);
    // saved without a gender: neither slot of the dimorphic dex, only the hidden key the single-slot dexes read
    expect(slotKeyOf(idx, model.keys, mon(''))).toBe(base + NO_GENDER);
    expect(needsGender(idx, model.keys, mon(''))).toBe(true);
    expect(needsGender(idx, model.keys, mon('M'))).toBe(false);
    expect(slotKeyOf(idx, model.keys, { dex: 99999, form: '', gender: 'M' })).toBe('');
    // a species with one slot for both genders takes any gender, or none
    const cIdx = new Map([['4:0', 'charmander']]);
    expect(slotKeyOf(cIdx, model.keys, { dex: 4, form: '', gender: '' })).toBe('charmander');
    expect(needsGender(cIdx, model.keys, { dex: 4, form: '', gender: '' })).toBe(false);
  });
  it('places a gender-less copy in the single-slot dexes but not in the dimorphic one', () => {
    const f = model.views.lf.find((x) => x.key.endsWith('-f'))!, base = f.key.replace(/-f$/, '');
    expect(keysOf(model, 'home').has(base + NO_GENDER)).toBe(true);
    expect(keysOf(model, 'home').has('charmander' + NO_GENDER)).toBe(false);
    const m: Mon = { ...blank(), id: 'u1', dex: roster.find((r) => r.k === base)!.d, species: base, added: 1 };
    const A = computeAssign({ ids: ['home'], pins: {}, all: [m], byKey: { [base + NO_GENDER]: [m] }, slotKey: () => base + NO_GENDER, keysOf: (id) => keysOf(model, id), kindOk: () => true, evtOn: () => true, manual: false, rules: {}, legacySep: false }).by.home;
    const lf = model.views.lf.find((x) => x.key === base)!, lite = model.views.lite.find((x) => x.key === base)!;
    expect(slotKeys(lf.key, lf.master).some((k) => A[k])).toBe(false);
    expect(slotKeys(lite.key, lite.master).map((k) => A[k]).filter(Boolean)).toEqual([m]);
  });
  it('builds the roster lookups the matching uses, with every female slot in the roster', () => {
    const { idx, rev } = rosterSlots(roster);
    expect(idx.get('194:0')).toBe('wooper');
    expect(rev.get('wooper')).toMatchObject({ d: 194, f: '' });
    const rk = new Set(roster.map((r) => r.k));
    expect([...model.keys].filter((k) => k.endsWith('-f') && !rk.has(k))).toEqual([]);
    expect([...rk].filter((k) => k.endsWith('-f') && rk.has(k.slice(0, -2)) && !model.keys.has(k))).toEqual([]);
  });
  it('lets a female copy fill the single slot of a dimorphic species', () => {
    const e = model.views.lite.find((x) => model.keys.has(x.key + '-f'))!;
    expect(e).toBeTruthy();
    expect(holderKey(model, e, {})).toBe(e.key);
    expect(holderKey(model, e, { [e.key + '-f']: '0' })).toBe(e.key + '-f');
    expect(holderKey(model, e, { [e.key]: '0', [e.key + '-f']: 'SV' })).toBe(e.key);
  });
});

/* ----- the fill rules ----- */
const mk = (id: string, key: string, location: string, o: Partial<Mon> = {}): Mon => ({ ...blank(), id, dex: roster.find((r) => r.k === key)!.d, species: key, location, added: +id.replace(/\D/g, '') || 1, ...o });
function input(all: Mon[], over: Partial<FillInput> = {}): FillInput {
  const byKey: Record<string, Mon[]> = {};
  for (const m of all) (byKey[m.species] ??= []).push(m);
  return { ids: setIds(null), pins: {}, all, byKey, slotKey: (m) => m.species, keysOf: (id) => keysOf(model, id), kindOk: () => true, evtOn: () => true, manual: false, rules: {}, legacySep: false, ...over };
}

describe('where each dex looks', () => {
  it('maps Fill-from choices to where an entry is kept', () => {
    expect(locOk({ location: '' }, 'home', 'home')).toBe(true);
    expect(locOk({ location: 'Sword' }, 'home', 'home')).toBe(false);
    expect(locOk({ location: 'Sword' }, 'home', 'game')).toBe(true);
    expect(locOk({ location: 'Pokémon GO' }, 'home', 'game')).toBe(false);
    expect(locOk({ location: 'Sword' }, 'swsh', 'game')).toBe(true);
    expect(locOk({ location: 'Scarlet' }, 'swsh', 'game')).toBe(false);
    expect(locOk({ location: '' }, 'swsh', 'game')).toBe(false);
    expect(locOk({ location: 'Violet' }, 'swsh', 'any')).toBe(true);
    expect(firstVersion('swsh')).toBe('Sword');
  });
  it('fills only from the places a dex is set to look', () => {
    const inHome = mk('1', 'sprigatito', ''), inSv = mk('2', 'sprigatito', 'Scarlet');
    const only = (rules: Record<string, { where: 'any' | 'home' | 'game'; claim?: boolean }>) => computeAssign(input([inHome, inSv], { rules }));
    expect(only({ home: { where: 'home' } }).by.home.sprigatito.id).toBe('1');
    expect(only({ home: { where: 'game' } }).by.home.sprigatito.id).toBe('2');
    expect(only({ sv: { where: 'game' } }).by.sv.sprigatito.id).toBe('2');
    expect(only({ sv: { where: 'home' } }).by.sv.sprigatito.id).toBe('1');
    expect(only({ swsh: { where: 'game' } }).by.swsh?.sprigatito).toBeUndefined();
  });
  it('"each copy counts once" hands duplicates to the dexes below', () => {
    const a = mk('1', 'sprigatito', ''), b = mk('2', 'sprigatito', '');
    const rules = { home: { where: 'home' as const, claim: true }, sv: { where: 'home' as const, claim: true } };
    const r = computeAssign(input([a, b], { rules }));
    expect(r.by.home.sprigatito.id).not.toBe(r.by.sv.sprigatito.id);
    const one = computeAssign(input([a], { rules }));
    expect(one.by.home.sprigatito).toBeTruthy();
    expect(one.by.sv.sprigatito).toBeUndefined();
    const shared = computeAssign(input([a], { rules: { home: { where: 'home', claim: false }, sv: { where: 'home', claim: false } } }));
    expect(shared.by.home.sprigatito && shared.by.sv.sprigatito).toBeTruthy();
  });
  it('follows the legacy global switch until a dex has its own setting', () => {
    expect(dxClaim({}, 'sv', true)).toBe(true);
    expect(dxClaim({ sv: { claim: false } }, 'sv', true)).toBe(false);
    expect(dxWhere({}, 'sv')).toBe('any');
  });
  it('prefers a favorite, then the oldest, and honours pins and manual fill', () => {
    const old = mk('1', 'sprigatito', ''), fav = mk('9', 'sprigatito', '', { fav: true }), newer = mk('5', 'sprigatito', '');
    expect(computeAssign(input([newer, old])).by.home.sprigatito.id).toBe('1');
    expect(computeAssign(input([newer, old, fav])).by.home.sprigatito.id).toBe('9');
    expect(computeAssign(input([newer, old, fav], { pins: { home: { sprigatito: '5' } } })).by.home.sprigatito.id).toBe('5');
    expect(computeAssign(input([old], { manual: true })).by.home.sprigatito).toBeUndefined();
  });
  it('leaves event Pokémon out when asked, and regular ones out of a shiny dex', () => {
    const ev = mk('1', 'sprigatito', '', { event: true }), reg = mk('2', 'sprigatito', '', { shiny: false });
    expect(computeAssign(input([ev], { evtOn: () => false })).by.home.sprigatito).toBeUndefined();
    expect(computeAssign(input([reg], { kindOk: (m) => m.shiny !== false })).by.home.sprigatito).toBeUndefined();
  });
  it('quick-setup presets', () => {
    const ids = setIds(null);
    const h = presetRules('home', ids), g = presetRules('homegames', ids), x = presetRules('games', ids);
    expect(h.rules.sv).toEqual({ where: 'home', claim: false });
    expect(g.rules.sv).toEqual({ where: 'home', claim: true });
    expect(g.order?.[0]).toBe('home');
    expect(x.rules.home).toEqual({ where: 'home', claim: false });
    expect(x.rules.sv).toEqual({ where: 'game', claim: false });
  });
});
