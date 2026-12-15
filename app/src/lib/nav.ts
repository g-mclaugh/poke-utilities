/** The site's tools, grouped the way the top menu and the home page show them. */
export type NavLink = { path: string; label: string; game?: string; note: string };
export type NavGroup = { id: string; name: string; links: NavLink[] };
/** accent colour per group, used by the home page tiles */
export const GROUP_COLOR: Record<string, string> = { mine: '#ff5fa2', any: '#38bdf8', sv: '#a78bfa', other: '#2dd4bf' };

export const NAV: NavGroup[] = [
  { id: 'mine', name: 'Collection', links: [
    { path: '/collection', label: 'My collection', note: 'Your shinies, all in one place: your showcase: duplicates, events, nicknames and anything outside the dex.' },
    { path: '/dex', label: 'My dex', note: 'Track the shinies you own so the other tools can prioritise what you still need.' },
    { path: '/hunts', label: 'Hunt tracker', note: 'Count encounters, see how lucky you have been, and log the shiny when you find it.' },
    { path: '/backup', label: 'Backup', note: 'Save or restore all of your data from this browser.' }
  ] },
  { id: 'any', name: 'Any game', links: [
    { path: '/games', label: 'Games', note: 'Shiny hunting methods and odds for every game, with the tools that help.' },
    { path: '/locator', label: 'Locator', note: 'Where to find a Pokémon in every game, on the map.' },
    { path: '/odds', label: 'Odds', note: 'Shiny odds for every game and method, and how likely you were to have found one by now.' },
    { path: '/breeding', label: 'Breeding', note: 'How many eggs a shiny takes, how many boxes that is, and how long at your speed.' }
  ] },
  { id: 'sv', name: 'Scarlet & Violet', links: [
    { path: '/isolation', label: 'Isolation hunter', note: 'Find where only one Pokémon of a type can spawn, then the sandwich to use.' },
    { path: '/outbreaks', label: 'Outbreak finder', note: 'Where an outbreak can appear, where to stand, the Encounter recipe, and a date-skip log.' },
    { path: '/sandwich', label: 'Sandwiches', note: 'Pick fillings and condiments and see the three meal powers you would get.' }
  ] },
  { id: 'other', name: 'Other games', links: [
    { path: '/dynamax', label: 'Dynamax Adventures', game: 'Sword / Shield', note: 'Which rental to take, what to use, whether to Dynamax, and who should claim or swap.' },
    { path: '/combo', label: 'Catch combo', game: "Let's Go", note: 'Your combo odds, and whether to keep catching or wait for a shiny.' },
    { path: '/radar', label: 'Poké Radar', game: 'BDSP', note: 'Count your chain and see the shiny chance of each shaking patch.' }
  ] }
];
