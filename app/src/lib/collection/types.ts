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
export const GAMES = ['X/Y', 'ORAS', 'Sun/Moon', 'USUM', 'Sword/Shield', "Let's Go", 'BDSP', 'Legends: Arceus', 'Scarlet/Violet', 'Legends: Z-A', 'Other'];
/** The four everyday balls first, then every other ball alphabetically. */
export const BALLS = ['Poké Ball', 'Great Ball', 'Ultra Ball', 'Master Ball', 'Beast Ball', 'Cherish Ball', 'Dive Ball', 'Dream Ball', 'Dusk Ball', 'Fast Ball', 'Feather Ball', 'Friend Ball', 'Gigaton Ball', 'Heal Ball', 'Heavy Ball', 'Jet Ball', 'Leaden Ball', 'Level Ball', 'Love Ball', 'Lure Ball', 'Luxury Ball', 'Moon Ball', 'Nest Ball', 'Net Ball', 'Origin Ball', 'Park Ball', 'Premier Ball', 'Quick Ball', 'Repeat Ball', 'Safari Ball', 'Sport Ball', 'Strange Ball', 'Timer Ball', 'Wing Ball'];
export const METHODS = ['Wild / random encounter', 'Mass outbreak', 'Isolated encounter (sandwich)', 'Masuda method', 'Soft reset', 'Raid / Tera raid', 'Event / gift', 'Trade', 'Other'];
export const blank = (): Mon => ({ id: '', dex: 0, species: '', form: '', nickname: '', gender: '', game: '', location: '', method: '', ball: '', date: '', notes: '', fav: false, added: 0, tag: '', event: false, shiny: true, mark: '', ribbons: [], ot: '', level: null, nature: '', ability: '', ivs: [null, null, null, null, null, null], moves: ['', '', '', ''] });

/** Where a Pokémon can currently be kept. A blank location means Pokémon Home, so entries saved before this field existed behave as stored in Home. */
export const HOME = 'Pokémon Home';
export const LOCATION_GROUPS: { label: string; game: string; versions: string[] }[] = [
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
