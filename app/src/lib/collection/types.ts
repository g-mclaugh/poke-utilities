export type Gender = 'M' | 'F' | 'N' | '';
export interface Mon {
  id: string;
  dex: number;
  species: string;
  /** form tag from the dex roster ('' for the base form) */
  form: string;
  nickname: string;
  gender: Gender;
  /** the game (series) it was caught in */
  game: string;
  /** where it is kept right now: '' / 'Pokémon Home' for Home, or the specific game version (e.g. 'Sword'); see LOCATION_GROUPS */
  location: string;
  method: string;
  ball: string;
  date: string;
  notes: string;
  fav: boolean;
  added: number;
  /** short free-text tag shown in the slot's corner in the dex (optional) */
  tag: string;
  /** an event / distribution / traded (Not-OT) Pokémon rather than one you caught yourself */
  event: boolean;
  /** a shiny; entries saved before this flag existed count as shiny */
  shiny: boolean;
  /** the one mark it carries ('' for none) and any ribbons */
  mark: string;
  ribbons: string[];
  /** original trainer's name (optional) */
  ot: string;
  /** optional battle details; entries saved before these existed simply lack them */
  level?: number | null;
  nature?: string;
  ability?: string;
  /** IVs in the order HP, Atk, Def, SpA, SpD, Spe (null = not entered) */
  ivs?: (number | null)[];
  /** up to four move names */
  moves?: string[];
}

export const IV_LABELS = ['HP', 'Atk', 'Def', 'SpA', 'SpD', 'Spe'];
/** nature: [raised stat, lowered stat] (both '' for the five neutral natures) */
export const NATURES: Record<string, [string, string]> = {
  Hardy: ['', ''], Lonely: ['Atk', 'Def'], Brave: ['Atk', 'Spe'], Adamant: ['Atk', 'SpA'], Naughty: ['Atk', 'SpD'],
  Bold: ['Def', 'Atk'], Docile: ['', ''], Relaxed: ['Def', 'Spe'], Impish: ['Def', 'SpA'], Lax: ['Def', 'SpD'],
  Timid: ['Spe', 'Atk'], Hasty: ['Spe', 'Def'], Serious: ['', ''], Jolly: ['Spe', 'SpA'], Naive: ['Spe', 'SpD'],
  Modest: ['SpA', 'Atk'], Mild: ['SpA', 'Def'], Quiet: ['SpA', 'Spe'], Bashful: ['', ''], Rash: ['SpA', 'SpD'],
  Calm: ['SpD', 'Atk'], Gentle: ['SpD', 'Def'], Sassy: ['SpD', 'Spe'], Careful: ['SpD', 'SpA'], Quirky: ['', '']
};
export const NATURE_LIST = Object.keys(NATURES).sort();
export const natureHint = (n: string) => { const v = NATURES[n]; return !v ? '' : v[0] ? `+${v[0]}, −${v[1]}` : 'neutral'; };
/** The "Game caught in" choices, always written out in full. */
export const GAMES = ['Red/Blue/Yellow', 'Gold/Silver/Crystal', 'Ruby/Sapphire/Emerald', 'FireRed/LeafGreen', 'Diamond/Pearl/Platinum', 'HeartGold/SoulSilver', 'Black/White', 'Black 2/White 2', 'X/Y', 'Omega Ruby/Alpha Sapphire', 'Sun/Moon', 'Ultra Sun/Ultra Moon', 'Sword/Shield', "Let's Go Pikachu/Eevee", 'Brilliant Diamond/Shining Pearl', 'Legends: Arceus', 'Scarlet/Violet', 'Legends: Z-A', 'Other'];
/** Older and short spellings of each game (matched ignoring case, spaces, colons and "Pokémon"), so entries saved or imported
 *  before the names were written out in full still group and filter with the new ones. */
const GAME_ALIASES: Record<string, string[]> = {
  'Red/Blue/Yellow': ['RBY', 'RB', 'Red', 'Blue', 'Yellow', 'Red and Blue', 'Red & Blue'],
  'Gold/Silver/Crystal': ['GSC', 'GS', 'Gold', 'Silver', 'Crystal', 'Gold and Silver', 'Gold & Silver'],
  'Ruby/Sapphire/Emerald': ['RSE', 'RS', 'Ruby', 'Sapphire', 'Emerald', 'Ruby and Sapphire', 'Ruby & Sapphire'],
  'FireRed/LeafGreen': ['FRLG', 'FR/LG', 'FireRed', 'LeafGreen', 'Fire Red', 'Leaf Green', 'FireRed and LeafGreen'],
  'Diamond/Pearl/Platinum': ['DPPt', 'DPP', 'DP', 'Diamond', 'Pearl', 'Platinum', 'Diamond and Pearl'],
  'HeartGold/SoulSilver': ['HGSS', 'HG/SS', 'HeartGold', 'SoulSilver', 'Heart Gold', 'Soul Silver', 'HeartGold and SoulSilver'],
  'Black/White': ['BW', 'B/W', 'Black', 'White', 'Black and White', 'Black & White'],
  'Black 2/White 2': ['B2W2', 'BW2', 'B2/W2', 'Black 2', 'White 2', 'Black 2 and White 2'],
  'X/Y': ['XY', 'X', 'Y', 'X and Y', 'X & Y'],
  'Omega Ruby/Alpha Sapphire': ['ORAS', 'OR/AS', 'OR', 'Omega Ruby', 'Alpha Sapphire', 'Omega Ruby and Alpha Sapphire', 'Omega Ruby & Alpha Sapphire'],
  'Sun/Moon': ['SM', 'S/M', 'SuMo', 'Sun', 'Moon', 'Sun and Moon', 'Sun & Moon'],
  'Ultra Sun/Ultra Moon': ['USUM', 'US/UM', 'USM', 'Ultra Sun', 'Ultra Moon', 'Ultra Sun and Ultra Moon', 'Ultra Sun & Ultra Moon'],
  'Sword/Shield': ['SwSh', 'Sw/Sh', 'Sword', 'Shield', 'Sword and Shield', 'Sword & Shield'],
  "Let's Go Pikachu/Eevee": ["Let's Go", 'Lets Go', 'LGPE', "Let's Go Pikachu", "Let's Go Eevee", "Let's Go Pikachu/Let's Go Eevee", "Let's Go Pikachu and Eevee", "Let's Go Pikachu & Eevee"],
  'Brilliant Diamond/Shining Pearl': ['BDSP', 'BD/SP', 'Brilliant Diamond', 'Shining Pearl', 'Brilliant Diamond and Shining Pearl', 'Brilliant Diamond & Shining Pearl'],
  'Legends: Arceus': ['PLA', 'Legends Arceus', 'Arceus'],
  'Scarlet/Violet': ['SV', 'S/V', 'Scarlet', 'Violet', 'Scarlet and Violet', 'Scarlet & Violet'],
  'Legends: Z-A': ['PLZA', 'LZA', 'Z-A', 'Legends ZA']
};
const gameKey = (s: string) => s.toLowerCase().replace(/pok[eé]mon/g, '').replace(/[’‘]/g, "'").replace(/[\s:]+/g, '');
const GAME_BY_KEY = new Map<string, string>();
for (const g of GAMES) GAME_BY_KEY.set(gameKey(g), g);
for (const [g, as] of Object.entries(GAME_ALIASES)) for (const a of as) GAME_BY_KEY.set(gameKey(a), g);
/** The full name for a saved or imported game value ("ORAS" → "Omega Ruby/Alpha Sapphire"). Anything unknown is kept as it was. */
export function normalizeGame(game: string | null | undefined): string {
  const s = (game ?? '').trim();
  return s ? (GAME_BY_KEY.get(gameKey(s)) ?? s) : '';
}
/** An entry with its game written out in full (the same object when nothing changes). */
export function migrateMon<T extends { game?: unknown }>(m: T): T {
  if (!m || typeof m !== 'object' || typeof m.game !== 'string') return m;
  const g = normalizeGame(m.game);
  return g === m.game ? m : { ...m, game: g };
}
/** A saved collection with every game written out in full. Anything that is not a list is left alone. */
export const migrateCollection = (list: Mon[]): Mon[] => (Array.isArray(list) ? list.map(migrateMon) : list);
/** The four everyday balls first, then every other ball alphabetically. */
export const BALLS = ['Poké Ball', 'Great Ball', 'Ultra Ball', 'Master Ball', 'Beast Ball', 'Cherish Ball', 'Dive Ball', 'Dream Ball', 'Dusk Ball', 'Fast Ball', 'Feather Ball', 'Friend Ball', 'Gigaton Ball', 'Heal Ball', 'Heavy Ball', 'Jet Ball', 'Leaden Ball', 'Level Ball', 'Love Ball', 'Lure Ball', 'Luxury Ball', 'Moon Ball', 'Nest Ball', 'Net Ball', 'Origin Ball', 'Park Ball', 'Premier Ball', 'Quick Ball', 'Repeat Ball', 'Safari Ball', 'Sport Ball', 'Strange Ball', 'Timer Ball', 'Wing Ball'];
export const METHODS = ['Wild / random encounter', 'Mass outbreak', 'Isolated encounter (sandwich)', 'Masuda method', 'Soft reset', 'Raid / Tera raid', 'Event / gift', 'Trade', 'Other'];
export const blank = (): Mon => ({ id: '', dex: 0, species: '', form: '', nickname: '', gender: '', game: '', location: '', method: '', ball: '', date: '', notes: '', fav: false, added: 0, tag: '', event: false, shiny: true, mark: '', ribbons: [], ot: '', level: null, nature: '', ability: '', ivs: [null, null, null, null, null, null], moves: ['', '', '', ''] });

/** Where a Pokémon can currently be kept. A blank location means Pokémon Home, so entries saved before this field existed behave as stored in Home. */
export const HOME = 'Pokémon Home';
export const LOCATION_GROUPS: { label: string; game: string; versions: string[] }[] = [
  { label: 'Red / Blue / Yellow', game: 'rby', versions: ['Red', 'Blue', 'Yellow'] },
  { label: 'Gold / Silver / Crystal', game: 'gsc', versions: ['Gold', 'Silver', 'Crystal'] },
  { label: 'Ruby / Sapphire / Emerald', game: 'rse', versions: ['Ruby', 'Sapphire', 'Emerald'] },
  { label: 'FireRed / LeafGreen', game: 'frlg', versions: ['FireRed', 'LeafGreen'] },
  { label: 'Diamond / Pearl / Platinum', game: 'dppt', versions: ['Diamond', 'Pearl', 'Platinum'] },
  { label: 'HeartGold / SoulSilver', game: 'hgss', versions: ['HeartGold', 'SoulSilver'] },
  { label: 'Black / White', game: 'bw', versions: ['Black', 'White'] },
  { label: 'Black 2 / White 2', game: 'b2w2', versions: ['Black 2', 'White 2'] },
  { label: 'X / Y', game: 'xy', versions: ['X', 'Y'] },
  { label: 'Omega Ruby / Alpha Sapphire', game: 'oras', versions: ['Omega Ruby', 'Alpha Sapphire'] },
  { label: 'Sun / Moon', game: 'sm', versions: ['Sun', 'Moon'] },
  { label: 'Ultra Sun / Ultra Moon', game: 'usum', versions: ['Ultra Sun', 'Ultra Moon'] },
  { label: 'Sword / Shield', game: 'swsh', versions: ['Sword', 'Shield'] },
  { label: "Let's Go", game: 'lgpe', versions: ["Let's Go Pikachu", "Let's Go Eevee"] },
  { label: 'Brilliant Diamond / Shining Pearl', game: 'bdsp', versions: ['Brilliant Diamond', 'Shining Pearl'] },
  { label: 'Legends: Arceus', game: 'pla', versions: ['Legends: Arceus'] },
  { label: 'Scarlet / Violet', game: 'sv', versions: ['Scarlet', 'Violet'] },
  { label: 'Legends: Z-A', game: 'plza', versions: ['Legends: Z-A'] }
];
export const OTHER_LOCATIONS = ['Pokémon GO', 'Other'];
/** 'home' (blank or Pokémon Home), a dex game id ('swsh', 'sv', ...) for a specific game version, or 'other' for anything else. */
export function locationGame(loc: string): string {
  if (!loc || loc === HOME) return 'home';
  for (const g of LOCATION_GROUPS) if (g.versions.includes(loc)) return g.game;
  return 'other';
}
