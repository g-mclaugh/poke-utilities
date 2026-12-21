import { persisted } from '#lib/persist';

/** A game (or group of games) the Locator can show. `modes` are its views, e.g. wild spawns and raid dens. */
export interface LocatorGame { id: string; era: string; name: string; blurb: string; modes: { id: string; name: string }[] }

/** Games that live on the Locator, in the order of their tabs. */
export const LOCATOR_GAMES: LocatorGame[] = [
  { id: 'all', era: 'Search', name: 'All games', blurb: 'Search every game at once', modes: [{ id: 'search', name: 'Search' }] },
  { id: 'lgpe', era: 'Generation 7', name: "Let's Go", blurb: 'Kanto, Pikachu and Eevee', modes: [{ id: 'wild', name: 'Wild spawns' }] },
  { id: 'swsh', era: 'Generation 8', name: 'Sword / Shield', blurb: 'Galar, Isle of Armor and Crown Tundra', modes: [{ id: 'wild', name: 'Wild spawns' }, { id: 'dens', name: 'Raid dens' }] },
  { id: 'bdsp', era: 'Generation 8', name: 'Brilliant Diamond / Shining Pearl', blurb: 'Sinnoh routes and the Grand Underground', modes: [{ id: 'wild', name: 'Wild spawns' }, { id: 'gu', name: 'Grand Underground' }] },
  { id: 'sv', era: 'Generation 9', name: 'Scarlet / Violet', blurb: 'Paldea, Kitakami and Blueberry', modes: [{ id: 'wild', name: 'Wild spawns' }] },
  { id: 'pla', era: 'Generation 8', name: 'Legends: Arceus', blurb: 'Hisui', modes: [{ id: 'wild', name: 'Wild spawns' }, { id: 'outbreaks', name: 'Outbreaks & distortions' }] },
  { id: 'plza', era: 'Generation 9', name: 'Legends: Z-A', blurb: 'Lumiose City', modes: [{ id: 'wild', name: 'Wild spawns' }] },
  { id: 'usum', era: 'Generation 7', name: 'Ultra Sun / Ultra Moon', blurb: 'Alola, with Ultra Space', modes: [{ id: 'wild', name: 'Wild spawns' }] },
  { id: 'sm', era: 'Generation 7', name: 'Sun / Moon', blurb: 'Alola', modes: [{ id: 'wild', name: 'Wild spawns' }] },
  { id: 'oras', era: 'Generation 6', name: 'Omega Ruby / Alpha Sapphire', blurb: 'Hoenn', modes: [{ id: 'wild', name: 'Wild spawns' }] },
  { id: 'xy', era: 'Generation 6', name: 'X / Y', blurb: 'Kalos', modes: [{ id: 'wild', name: 'Wild spawns' }] },
  { id: 'b2w2', era: 'Generation 5', name: 'Black 2 / White 2', blurb: 'Unova, two years later', modes: [{ id: 'wild', name: 'Wild spawns' }] },
  { id: 'bw', era: 'Generation 5', name: 'Black / White', blurb: 'Unova', modes: [{ id: 'wild', name: 'Wild spawns' }] },
  { id: 'hgss', era: 'Generation 4', name: 'HeartGold / SoulSilver', blurb: 'Johto and Kanto', modes: [{ id: 'wild', name: 'Wild spawns' }] },
  { id: 'dppt', era: 'Generation 4', name: 'Diamond / Pearl / Platinum', blurb: 'Sinnoh', modes: [{ id: 'wild', name: 'Wild spawns' }] },
  { id: 'frlg', era: 'Generation 3', name: 'FireRed / LeafGreen', blurb: 'Kanto and the Sevii Islands', modes: [{ id: 'wild', name: 'Wild spawns' }] },
  { id: 'rse', era: 'Generation 3', name: 'Ruby / Sapphire / Emerald', blurb: 'Hoenn', modes: [{ id: 'wild', name: 'Wild spawns' }] },
  { id: 'gsc', era: 'Generation 2', name: 'Gold / Silver / Crystal', blurb: 'Johto and Kanto', modes: [{ id: 'wild', name: 'Wild spawns' }] }
];

/** The games grouped for the game picker: Search first, then the newest generation down. */
export const LOCATOR_ERAS: { era: string; games: LocatorGame[] }[] = ['Search', 'Generation 9', 'Generation 8', 'Generation 7', 'Generation 6', 'Generation 5', 'Generation 4', 'Generation 3', 'Generation 2']
  .map((era) => ({ era, games: LOCATOR_GAMES.filter((g) => g.era === era) }))
  .filter((e) => e.games.length);

export interface Choice { game: string; mode: string }
export const locatorChoice = persisted<Choice>('sv_locator', { game: 'swsh', mode: 'wild' });

export const validChoice = (game: string | null, mode: string | null, fallback: Choice): Choice => {
  const g = LOCATOR_GAMES.find((x) => x.id === game) ?? LOCATOR_GAMES.find((x) => x.id === fallback.game) ?? LOCATOR_GAMES[0];
  const mo = g.modes.find((x) => x.id === mode) ?? g.modes.find((x) => x.id === fallback.mode) ?? g.modes[0];
  return { game: g.id, mode: mo.id };
};

/** The "All games" search passes its query to the view the person opens, so they land on the same Pokémon. */
let pending = '';
export const handOffQuery = (q: string) => { pending = q; };
/** The search a view starts with: a hand-off from All games, else ?q= in the address (a shared link). */
export const takeQuery = () => { const q = pending || (typeof location === 'undefined' ? '' : new URLSearchParams(location.search).get('q') ?? ''); pending = ''; return q; };

/** What goes in a `?q=` link for a Pokémon: its plain name, or its dex number when the name has special characters (Nidoran♀, Flabébé, Type: Null). */
export const searchTerm = (name: string, dex: number) => (/^[A-Za-z][A-Za-z .'-]*$/.test(name) ? name : String(dex));
