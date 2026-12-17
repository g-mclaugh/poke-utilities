import { ROLLS, DEFAULT_DENOM, type OddsInput } from './odds';

/**
 * Every game where a shiny can be found, with the hunting methods it has and how each changes the odds.
 *
 * Sources (checked December 2026): Bulbapedia "Shiny Pokémon", "Poké Radar", "DexNav" and "Shiny Pokémon (GO)";
 * Serebii's Brilliant Diamond/Shining Pearl shiny page (Poké Radar table, Shiny Charm only for eggs);
 * Smogon's Sword/Shield shiny guide (Number Battled boost only through Brilliant Pokémon) and Ultra Space guide (wormhole table);
 * PokéCommunity / Pokestats for Legends: Z-A (Shiny Charm +3 rolls, Shiny Power donuts +1/+2/+3 in Hyperspace Lumiose).
 * Pokémon GO rates are community estimates; Niantic does not publish them.
 */

/** A switch or picker the player sets, on top of the method. Charm and Masuda are shown when the method allows them. */
export type Boost = 'charm' | 'masuda' | 'sparkling' | 'outbreak' | 'lure' | 'research' | 'donut';

/**
 * One step of a method (a chain length, a search level, a distance...). Exactly one way of changing the odds:
 * - rolls: extra shiny rolls at the game's base rate
 * - p / charmP: a fixed chance per encounter (charmP with the Shiny Charm, where it has its own figure)
 * - forced: a separate chance that the Pokémon is made shiny, on top of the normal rolls
 * - target: DexNav search-level value (each check is target / 10000)
 * - aura: share of spawns that get `rolls` extra rolls (Sword/Shield Brilliant Pokémon)
 */
export interface Level { label: string; rolls?: number; p?: number; charmP?: number; forced?: number; target?: number; aura?: number }

export interface Method {
  id: string;
  label: string;
  note?: string;
  /** what the levels count, e.g. "Chain length" */
  levelLabel?: string;
  levels?: Level[];
  /** boosts that apply with this method */
  uses: Boost[];
  /** several Pokémon in one encounter, each with its own chance (Horde Encounters) */
  group?: number;
}

export interface GameOdds {
  id: string;
  label: string;
  /** picker group, newest first */
  era: string;
  /** the matching name in the collection's game list */
  collectionGame: string;
  /** one roll is a 1-in-denom chance */
  denom: number;
  /** extra rolls from the Shiny Charm, when the game has one */
  charm?: number;
  /** extra rolls from the Masuda method, when the game has it */
  masuda?: number;
  methods: Method[];
  note?: string;
  /** odds are community estimates, not game data */
  estimate?: boolean;
  /** union of the boosts any method uses (filled in below) */
  boosts: Boost[];
}

const WILD: Method = { id: 'wild', label: 'Random encounter', uses: ['charm'] };
const EGG: Method = { id: 'egg', label: 'Breeding (eggs)', uses: ['charm', 'masuda'] };
const plain = (label = 'Random encounter', note?: string): Method => ({ id: 'wild', label, note, uses: [] });

/** Gen 6 chain fishing: 2 extra rolls for each Pokémon hooked in a row, up to 20. */
const FISHING: Method = {
  id: 'fishing', label: 'Chain fishing', levelLabel: 'Fish hooked in a row', uses: ['charm'],
  note: 'Two extra rolls for each Pokémon reeled in a row, up to a chain of 20.',
  levels: [0, 5, 10, 15, 20].map((c) => ({ label: c === 20 ? '20+' : String(c), rolls: 2 * c }))
};
const HORDE: Method = { id: 'horde', label: 'Horde Encounter', uses: ['charm'], group: 5, note: 'Five Pokémon appear at once and each one gets its own shiny check.' };

/** Diamond/Pearl/Platinum Poké Radar: chance per shaking patch, out of 65536 (Bulbapedia table). */
const DPPT_RADAR: Method = {
  id: 'radar', label: 'Poké Radar', levelLabel: 'Chain length', uses: [],
  note: 'Chance per shaking patch. With four patches shaking at chain 40, about 2% that one of them is shiny.',
  levels: ([[0, 8], [10, 11], [20, 16], [30, 30], [35, 55], [36, 66], [37, 82], [38, 110], [39, 164], [40, 328]] as const).map(([c, n]) => ({ label: c === 40 ? '40+' : String(c), p: n / 65536 }))
};
/** Brilliant Diamond/Shining Pearl Poké Radar: chance per shaking patch (Serebii / Bulbapedia). The Shiny Charm does nothing here. */
const BDSP_RADAR: Method = {
  id: 'radar', label: 'Poké Radar', levelLabel: 'Chain length', uses: [],
  note: 'Chance per shaking patch. The Shiny Charm does not help.',
  levels: ([[0, 4096], [10, 2521], [20, 1820], [30, 1310], [35, 1192], [36, 993], [37, 799], [38, 400], [39, 200], [40, 99]] as const).map(([c, n]) => ({ label: c === 40 ? '40+' : String(c), p: 1 / n }))
};

/** ORAS DexNav: Search Level sets a target; each check is target / 10000 to force a shiny (Bulbapedia). */
const DEXNAV_BANDS: [string, number][] = [
  ['0', 0], ['1–16', 1], ['17–33', 2], ['34–50', 3], ['51–66', 4], ['67–83', 5], ['84–100', 6], ['101–150', 7], ['151–200', 8],
  ['201–300', 9], ['301–400', 10], ['401–500', 11], ['501–600', 12], ['601–700', 13], ['701–800', 14], ['801–900', 15], ['901–999', 16]
];
const DEXNAV: Method = {
  id: 'dexnav', label: 'DexNav', levelLabel: 'Search Level', uses: ['charm'],
  note: 'Search Level adds a separate chance to force a shiny. Includes the 4% random boost (4 extra checks). The 50th and 100th Pokémon in a chain get 5 and 10 more checks, which is not counted here.',
  levels: DEXNAV_BANDS.map(([label, target]) => ({ label, target }))
};

const SOS: Method = {
  id: 'sos', label: 'SOS chaining', levelLabel: 'Chain length', uses: ['charm'],
  levels: [{ label: '0–10', rolls: 0 }, { label: '11–20', rolls: 4 }, { label: '21–30', rolls: 8 }, { label: '31+', rolls: 12 }]
};

/** USUM Ultra Wormholes (Smogon Ultra Space guide). Forced shiny chance by halo type and distance; Legendaries and Ultra Beasts stay at base odds. */
const LY = ['500', '1000', '1500', '2000', '2500', '3000', '3500', '4000', '4500', '5000+'];
const WORMHOLE: Method = {
  id: 'wormhole', label: 'Ultra Wormhole', levelLabel: 'Wormhole and distance', uses: ['charm'],
  note: 'Applies to regular Pokémon in Ultra Space Wilds. Legendaries and Ultra Beasts use the normal odds.',
  levels: [
    { label: 'No halo, any distance (1%)', forced: 0.01 },
    ...LY.map((d, i) => ({ label: `1 halo, ${d} ly (${i + 1}%)`, forced: (i + 1) / 100 })),
    ...LY.map((d, i) => ({ label: `2 halos, ${d} ly (${i === 0 ? 1 : 2 * i + 1}%)`, forced: (i === 0 ? 1 : 2 * i + 1) / 100 })),
    ...LY.slice(1).map((d, i) => ({ label: `Flower aura (after its Legendaries), ${d} ly (${4 * (i + 1)}%)`, forced: (4 * (i + 1)) / 100 }))
  ]
};

/** Sword/Shield Number Battled: Brilliant Pokémon (a few % of overworld spawns) get extra rerolls. Ordinary spawns get nothing. */
const BATTLED: Method = {
  id: 'battled', label: 'Number Battled (KO count)', levelLabel: 'Number battled', uses: ['charm'],
  note: 'Only Brilliant (glowing) Pokémon get the extra rolls, and they are 1.5% to 3% of overworld spawns, so the overall boost is small.',
  levels: ([[1, 1.5, 1], [20, 2, 1], [50, 2.5, 2], [100, 3, 3], [200, 3, 4], [300, 3, 5], [500, 3, 6]] as const).map(([n, a, r]) => ({ label: `${n}+`, aura: a / 100, rolls: r }))
};

const GO = (label: string, n: number, note?: string): Method => ({ id: label.toLowerCase().replace(/[^a-z]+/g, '-'), label, note, uses: [], levels: [{ label, p: 1 / n }] });

const games: Omit<GameOdds, 'boosts'>[] = [
  {
    id: 'plza', label: 'Legends: Z-A', era: 'Generation 9', collectionGame: 'Legends: Z-A', denom: 4096, charm: 3,
    methods: [
      { id: 'wild', label: 'Wild Zones and the city', uses: ['charm'] },
      { id: 'hyperspace', label: 'Hyperspace Lumiose', uses: ['charm', 'donut'], note: 'Shiny Power from a donut adds rolls for its type. At level 3 the first matching Pokémon in each portal is always shiny.' },
      { id: 'fossil', label: 'Revived fossil', uses: [], levels: [{ label: 'Fossil', p: 1 / 4096 }], note: 'The Shiny Charm does not apply.' }
    ]
  },
  {
    id: 'sv', label: 'Scarlet / Violet', era: 'Generation 9', collectionGame: 'Scarlet/Violet', denom: 4096, charm: 2, masuda: 5,
    methods: [
      { id: 'wild', label: 'Wild (outbreaks, sandwiches)', uses: ['charm', 'sparkling', 'outbreak'] },
      { id: 'egg', label: 'Breeding (eggs)', uses: ['charm', 'masuda'], note: 'Sparkling Power does not affect eggs.' },
      { id: 'tera', label: 'Tera Raid', uses: [], levels: [{ label: 'Tera Raid', p: 1 / 4103.05 }], note: 'Raids are not affected by the Shiny Charm.' }
    ]
  },
  {
    id: 'pla', label: 'Legends: Arceus', era: 'Generation 8', collectionGame: 'Legends: Arceus', denom: 4096, charm: 3,
    note: 'Research level counts per species: level 10 adds 1 roll, a perfect entry adds 3.',
    methods: [
      { id: 'wild', label: 'Random encounter', uses: ['charm', 'research'] },
      { id: 'outbreak', label: 'Mass outbreak', uses: ['charm', 'research'], levels: [{ label: 'Mass outbreak', rolls: 25 }] },
      { id: 'mmo', label: 'Massive mass outbreak', uses: ['charm', 'research'], levels: [{ label: 'Massive mass outbreak', rolls: 12 }] }
    ]
  },
  {
    id: 'bdsp', label: 'Brilliant Diamond / Shining Pearl', era: 'Generation 8', collectionGame: 'Brilliant Diamond/Shining Pearl', denom: 4096, charm: 2, masuda: 5,
    note: 'In these games the Shiny Charm only works on eggs.',
    methods: [
      { id: 'wild', label: 'Random encounter', uses: [] },
      EGG,
      BDSP_RADAR,
      { id: 'underground', label: 'Grand Underground', uses: [], levelLabel: 'Diglett bonus', note: 'Collecting 40 Diglett points gives one extra roll in Hideaways for 4 minutes.', levels: [{ label: 'No bonus', rolls: 0 }, { label: 'Diglett bonus on', rolls: 1 }] }
    ]
  },
  {
    id: 'swsh', label: 'Sword / Shield', era: 'Generation 8', collectionGame: 'Sword/Shield', denom: 4096, charm: 2, masuda: 5,
    methods: [
      WILD, EGG, BATTLED,
      { id: 'dynamax', label: 'Dynamax Adventure', uses: ['charm'], levels: [{ label: 'Dynamax Adventure', p: 1 / 300, charmP: 1 / 100 }], note: 'Each Pokémon you catch in an adventure. 1 in 300, or 1 in 100 with the Shiny Charm.' },
      { id: 'raid', label: 'Max Raid', uses: [], levels: [{ label: 'Max Raid', p: 1 / 4096 }], note: 'The Shiny Charm does not affect raids.' }
    ]
  },
  {
    id: 'lgpe', label: "Let's Go Pikachu / Eevee", era: 'Generation 7', collectionGame: "Let's Go Pikachu/Eevee", denom: 4096, charm: 2,
    note: 'A Lure adds 1 roll. The catch combo bonus only applies to more of the same species.',
    methods: [
      { id: 'wild', label: 'Random spawn', uses: ['charm', 'lure'] },
      { id: 'combo', label: 'Catch combo', levelLabel: 'Combo', uses: ['charm', 'lure'], levels: [{ label: '0–10', rolls: 0 }, { label: '11–20', rolls: 3 }, { label: '21–30', rolls: 7 }, { label: '31+', rolls: 11 }] }
    ]
  },
  { id: 'usum', label: 'Ultra Sun / Ultra Moon', era: 'Generation 7', collectionGame: 'Ultra Sun/Ultra Moon', denom: 4096, charm: 2, masuda: 5, methods: [WILD, EGG, SOS, WORMHOLE] },
  { id: 'sm', label: 'Sun / Moon', era: 'Generation 7', collectionGame: 'Sun/Moon', denom: 4096, charm: 2, masuda: 5, methods: [WILD, EGG, SOS] },
  { id: 'oras', label: 'Omega Ruby / Alpha Sapphire', era: 'Generation 6', collectionGame: 'Omega Ruby/Alpha Sapphire', denom: 4096, charm: 2, masuda: 5, methods: [WILD, EGG, FISHING, DEXNAV, HORDE] },
  {
    id: 'xy', label: 'X / Y', era: 'Generation 6', collectionGame: 'X/Y', denom: 4096, charm: 2, masuda: 5,
    note: "The X/Y Poké Radar's chain odds have never been confirmed, so they aren't modeled. Use extra rolls if you want to estimate them.",
    methods: [WILD, EGG, FISHING, { id: 'safari', label: 'Friend Safari', uses: ['charm'], levels: [{ label: 'Friend Safari', rolls: 4 }] }, HORDE]
  },
  { id: 'b2w2', label: 'Black 2 / White 2', era: 'Generation 5', collectionGame: 'Other', denom: 8192, charm: 2, masuda: 5, methods: [WILD, EGG] },
  { id: 'bw', label: 'Black / White', era: 'Generation 5', collectionGame: 'Other', denom: 8192, masuda: 5, methods: [plain(), { id: 'egg', label: 'Breeding (eggs)', uses: ['masuda'] }] },
  { id: 'hgss', label: 'HeartGold / SoulSilver', era: 'Generation 4', collectionGame: 'Other', denom: 8192, masuda: 4, methods: [plain(), { id: 'egg', label: 'Breeding (eggs)', uses: ['masuda'] }] },
  { id: 'dppt', label: 'Diamond / Pearl / Platinum', era: 'Generation 4', collectionGame: 'Other', denom: 8192, masuda: 4, methods: [plain(), { id: 'egg', label: 'Breeding (eggs)', uses: ['masuda'] }, DPPT_RADAR] },
  { id: 'rse', label: 'Ruby / Sapphire / Emerald', era: 'Generation 3', collectionGame: 'Other', denom: 8192, note: 'No shiny boosts exist in Generation 3.', methods: [plain('Random encounter or egg')] },
  { id: 'frlg', label: 'FireRed / LeafGreen', era: 'Generation 3', collectionGame: 'Other', denom: 8192, note: 'No shiny boosts exist in Generation 3.', methods: [plain('Random encounter or egg')] },
  {
    id: 'colxd', label: 'Colosseum / XD', era: 'Generation 3', collectionGame: 'Other', denom: 8192,
    note: 'In Colosseum only Shadow Pokémon can be shiny. In XD, Shadow Pokémon never are, but Poké Spot Pokémon and gifts such as Eevee can be.',
    methods: [plain('Any Pokémon that can be shiny')]
  },
  {
    id: 'gsc', label: 'Gold / Silver / Crystal', era: 'Generation 2', collectionGame: 'Other', denom: 8192,
    methods: [
      plain(),
      { id: 'shiny-parent', label: 'Breeding with a shiny parent', uses: [], levels: [{ label: 'Shiny parent', p: 1 / 64 }], note: 'The shiny parent passes on its DVs, so its offspring are shiny 1 time in 64.' },
      { id: 'odd-egg', label: 'Odd Egg (Crystal)', uses: [], levels: [{ label: 'Odd Egg', p: 0.14 }], note: 'About 14% in English and other non-Japanese copies (50% in Japanese). This figure is widely quoted but not confirmed from the game data.' }
    ]
  },
  {
    id: 'go', label: 'Pokémon GO', era: 'Mobile', collectionGame: 'Other', denom: 512, estimate: true,
    note: 'Niantic does not publish shiny rates. These are community estimates from large catch samples, and an event can use its own rate.',
    methods: [
      GO('Standard wild spawn', 512),
      GO('Event-boosted species', 128),
      GO('Permanently boosted species', 64, 'Species like Onix, Sneasel and Scyther.'),
      GO('Community Day featured', 25),
      GO('Legendary raid', 20),
      GO('Raid Day', 10)
    ]
  },
  {
    id: 'other', label: 'Other / custom', era: 'Custom', collectionGame: 'Other', denom: DEFAULT_DENOM, charm: ROLLS.charm, masuda: ROLLS.masuda,
    methods: [{ id: 'wild', label: 'Custom', uses: ['charm', 'masuda', 'sparkling', 'outbreak'] }]
  }
];

export const GAME_ODDS: GameOdds[] = games.map((g) => ({ ...g, boosts: [...new Set(g.methods.flatMap((m) => m.uses))] }));
export const gameOdds = (id: string) => GAME_ODDS.find((g) => g.id === id) ?? GAME_ODDS[GAME_ODDS.length - 1];
/** Picker groups in order. */
export const GAME_ERAS = [...new Set(GAME_ODDS.map((g) => g.era))].map((era) => ({ era, games: GAME_ODDS.filter((g) => g.era === era) }));

export const methodOf = (g: GameOdds, id?: string) => g.methods.find((m) => m.id === id) ?? g.methods[0];
export const levelOf = (m: Method, i?: number): Level | undefined => (m.levels ? m.levels[Math.min(Math.max(0, i ?? 0), m.levels.length - 1)] : undefined);
/** A method whose odds are a fixed chance, where extra rolls mean nothing. */
export const isFixed = (m: Method) => !!m.levels?.length && m.levels.every((l) => l.p != null);

export const RESEARCH = [{ label: 'Below 10', rolls: 0 }, { label: 'Level 10', rolls: 1 }, { label: 'Perfect', rolls: 3 }];
export const DONUT = [{ label: 'None', rolls: 0 }, { label: 'Lv. 1', rolls: 1 }, { label: 'Lv. 2', rolls: 2 }, { label: 'Lv. 3', rolls: 3 }];

const rollP = (rolls: number, d: number) => (rolls >= d ? 1 : 1 - Math.pow(1 - 1 / d, rolls));

export interface Resolved { input: OddsInput; parts: string[] }

/**
 * Turns what the player picked into the odds inputs that apply in this game and method: boosts the game or method
 * doesn't have are dropped, and the method's effect is written out so oddsFor() works without knowing the game.
 * `parts` explains the result, e.g. ["1 base", "2 Shiny Charm", "12 SOS chain"].
 */
export function resolveOdds(o: OddsInput, gameId: string): Resolved {
  const g = gameOdds(gameId);
  const m = methodOf(g, o.method);
  const lv = levelOf(m, o.level);
  const uses = (b: Boost) => m.uses.includes(b);
  const custom = g.id === 'other';
  const out: OddsInput = { method: m.id, denom: custom ? o.denom : g.denom };
  if (m.levels) out.level = m.levels.indexOf(lv!);
  const parts: string[] = [];

  if (lv?.p != null) {
    const withCharm = uses('charm') && !!o.charm && lv.charmP != null;
    if (withCharm) out.charm = true;
    out.fixedP = withCharm ? lv.charmP : lv.p;
    parts.push(g.estimate ? 'community estimate' : withCharm ? 'fixed rate with the Shiny Charm' : 'fixed rate for this method');
    return { input: out, parts };
  }

  parts.push('1 base');
  if (uses('charm') && o.charm && g.charm) { out.charm = true; out.charmRolls = g.charm; parts.push(`${g.charm} Shiny Charm`); }
  if (uses('masuda') && o.masuda && g.masuda) { out.masuda = true; out.masudaRolls = g.masuda; parts.push(`${g.masuda} Masuda`); }
  if (uses('sparkling') && o.sparkling) { out.sparkling = true; parts.push(`${ROLLS.sparkling} Sparkling Power`); }
  if (uses('outbreak') && o.outbreak) { out.outbreak = o.outbreak; parts.push(`${o.outbreak} outbreak`); }
  let bonus = 0;
  const add = (n: number, label: string) => { if (n > 0) { bonus += n; parts.push(`${n} ${label}`); } };
  if (uses('lure') && o.lure) { out.lure = true; add(1, 'Lure'); }
  if (uses('research') && o.research) { out.research = o.research; add(RESEARCH[o.research]?.rolls ?? 0, 'research'); }
  if (uses('donut') && o.donut) { out.donut = o.donut; add(DONUT[o.donut]?.rolls ?? 0, 'Shiny Power'); }
  if (lv?.rolls && lv.aura == null) add(lv.rolls, m.label.replace(/ \(.*\)$/, ''));
  if (bonus) out.bonus = bonus;
  if (o.extra && o.extra > 0) { out.extra = Math.floor(o.extra); parts.push(`${out.extra} extra`); }

  if (lv?.aura != null && lv.rolls) {
    out.aura = { chance: lv.aura, rolls: lv.rolls };
    parts.push(`+${lv.rolls} for Brilliant Pokémon only (${+(lv.aura * 100).toFixed(1)}% of spawns)`);
  }
  if (lv?.forced != null) { out.forced = lv.forced; parts.push(`${+(lv.forced * 100).toFixed(2)}% forced shiny`); }
  if (lv?.target != null) {
    // each check is target / 10000; the charm adds 2 checks, and a 4% random boost adds 4 more
    const c = 1 + (out.charm ? 2 : 0);
    const f = (n: number) => 1 - Math.pow(1 - lv.target! / 10000, n);
    out.forced = 0.96 * f(c) + 0.04 * f(c + 4);
    if (out.forced > 0) parts.push(`${+(out.forced * 100).toFixed(3)}% DexNav search bonus`);
  }
  if (m.group) { out.group = m.group; parts.push(`${m.group} Pokémon per encounter`); }
  return { input: out, parts };
}

export const applicable = (o: OddsInput, game: string): OddsInput => resolveOdds(o, game).input;

/** Exposed for tests: chance from a number of rolls at a base. */
export const _rollP = rollP;
