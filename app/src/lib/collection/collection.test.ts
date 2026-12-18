import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildCollectionCsv, genderRule, mergeImport, readCollectionCsv } from './io';
import { blank, GAMES, locationGame, LOCATION_GROUPS, migrateCollection, migrateMon, normalizeGame } from './types';
const table = JSON.parse(readFileSync(new URL('../../../../data/dex_gender.json', import.meta.url), 'utf8'));
describe('collection', () => {
  it('round-trips the optional battle details and reads old files without them', () => {
    const m = { ...blank(), id: 'b', dex: 6, species: 'Charizard', level: 50, nature: 'Timid', ability: 'Blaze', ivs: [31, 0, 31, 31, 31, 31], moves: ['Flamethrower', 'Air Slash', '', ''] };
    const r = readCollectionCsv(buildCollectionCsv([m]));
    if ('error' in r) throw new Error(r.error);
    expect(r.list[0]).toMatchObject({ level: 50, nature: 'Timid', ability: 'Blaze', ivs: [31, 0, 31, 31, 31, 31], moves: ['Flamethrower', 'Air Slash', '', ''] });
    const old = readCollectionCsv('Species,Dex\r\nPikachu,25\r\n');
    if ('error' in old) throw new Error(old.error);
    expect(old.list[0]).toMatchObject({ level: null, nature: '', ivs: [null, null, null, null, null, null] });
    const bad = readCollectionCsv('Species,Dex,Level,IVs\r\nPikachu,25,500,99/x\r\n');
    if ('error' in bad) throw new Error(bad.error);
    expect(bad.list[0].level).toBe(null);
    expect(bad.list[0].ivs).toEqual([null, null, null, null, null, null]);
  });
  it('round-trips through CSV including commas, quotes and newlines', () => {
    const m = { ...blank(), id: 'a', dex: 25, species: 'Pikachu', nickname: 'Sparky, "Jr."', gender: 'F' as const, game: 'Scarlet/Violet', notes: 'line1\nline2', fav: true, date: '2026-01-02', added: 5 };
    const r = readCollectionCsv(buildCollectionCsv([m]));
    expect('error' in r).toBe(false);
    if (!('error' in r)) expect(r.list[0]).toMatchObject({ dex: 25, species: 'Pikachu', nickname: 'Sparky, "Jr."', gender: 'F', notes: 'line1\nline2', fav: true, date: '2026-01-02' });
  });
  it('keeps where a Pokémon is stored through CSV, and old entries count as Home', () => {
    const m = { ...blank(), id: 'b', dex: 6, species: 'Charizard', game: 'Sword/Shield', location: 'Shield' };
    const r = readCollectionCsv(buildCollectionCsv([m]));
    if (!('error' in r)) expect(r.list[0]).toMatchObject({ game: 'Sword/Shield', location: 'Shield' });
    const old = readCollectionCsv('Species,Dex,Game\nPikachu,25,USUM\n');
    if (!('error' in old)) expect(old.list[0].location).toBe('');
  });
  it('maps storage locations to dex games', () => {
    expect(locationGame('')).toBe('home');
    expect(locationGame('Pokémon Home')).toBe('home');
    expect(locationGame('Sword')).toBe('swsh');
    expect(locationGame('Violet')).toBe('sv');
    expect(locationGame("Let's Go Eevee")).toBe('lgpe');
    expect(locationGame('Pokémon GO')).toBe('other');
    expect(LOCATION_GROUPS.flatMap((g) => g.versions).length).toBe(new Set(LOCATION_GROUPS.flatMap((g) => g.versions)).size);
  });
  it('rejects wrong files', () => { expect('error' in readCollectionCsv('a,b\n1,2')).toBe(true); });
  it('gender rules', () => {
    expect(genderRule(132, table)).toBe('N'); // Ditto
    expect(genderRule(113, table)).toBe('F'); // Chansey
    expect(genderRule(128, table)).toBe('M'); // Tauros
    expect(genderRule(25, table)).toBe('pick');
  });
  it('import keeps identical duplicates instead of skipping them', () => {
    const mk = (id: string) => ({ ...blank(), id, dex: 25, species: 'Pikachu', game: 'Scarlet/Violet', date: '2026-01-01' });
    const three = [mk('a'), mk('b'), mk('c')];
    expect(mergeImport([mk('x')], three)).toMatchObject({ skipped: 1 });
    expect(mergeImport([mk('x')], three).fresh.length).toBe(2);
    expect(mergeImport(three, three).fresh.length).toBe(0);
    expect(mergeImport([], three).fresh.length).toBe(3);
  });
  it('writes every game out in full and turns old short names into the full ones', () => {
    for (const g of GAMES) expect(normalizeGame(g)).toBe(g);
    expect(GAMES.filter((g) => g !== 'Other').every((g) => !/^[A-Z]{2,5}$/.test(g))).toBe(true);
    expect(normalizeGame('ORAS')).toBe('Omega Ruby/Alpha Sapphire');
    expect(normalizeGame('USUM')).toBe('Ultra Sun/Ultra Moon');
    expect(normalizeGame('BDSP')).toBe('Brilliant Diamond/Shining Pearl');
    expect(normalizeGame("Let's Go")).toBe("Let's Go Pikachu/Eevee");
    expect(normalizeGame('swsh')).toBe('Sword/Shield');
    expect(normalizeGame(' Pokémon Scarlet / Violet ')).toBe('Scarlet/Violet');
    expect(normalizeGame('PLZA')).toBe('Legends: Z-A');
    expect(normalizeGame('')).toBe('');
    expect(normalizeGame('Pokémon Stadium')).toBe('Pokémon Stadium'); // unknown values are kept, not lost
  });
  it('migrates a saved collection without touching anything but the game', () => {
    const a = { ...blank(), id: 'a', dex: 1, species: 'Bulbasaur', game: 'ORAS', nickname: 'Bulby', notes: 'n', fav: true };
    const b = { ...blank(), id: 'b', dex: 4, species: 'Charmander', game: 'Sword/Shield' };
    const [ma, mb] = migrateCollection([a, b]);
    expect(ma).toEqual({ ...a, game: 'Omega Ruby/Alpha Sapphire' });
    expect(mb).toBe(b);
    expect(migrateMon({ game: undefined })).toEqual({ game: undefined }); // very old entries without the field
    expect(migrateCollection(null as never)).toBe(null);
  });
  it('reads old short game names from a CSV backup and still matches them on re-import', () => {
    const old = readCollectionCsv('Species,Dex,Game\nPikachu,25,USUM\nEevee,133,ORAS\n');
    if ('error' in old) throw new Error(old.error);
    expect(old.list.map((m) => m.game)).toEqual(['Ultra Sun/Ultra Moon', 'Omega Ruby/Alpha Sapphire']);
    const saved = migrateCollection([{ ...blank(), id: 'x', dex: 25, species: 'Pikachu', game: 'USUM' }]);
    expect(mergeImport(saved, old.list).skipped).toBe(1);
  });
});

describe('regional form sprites', () => {
  it('finds a sprite for every form in the roster', async () => {
    const { atlasPos, monFile } = await import('#lib/dynamax/atlas');
    expect(monFile(79, '1')).toBe('79-1.png');
    expect(monFile(79, '')).toBe('79.png');
    expect(atlasPos('79-1.png')).not.toEqual(atlasPos('79.png'));
    expect(atlasPos('79-1.png')).not.toBeNull();
  });
});
