/** Which of the site's tools help with each game (ids match oddsGames.ts). Locator is added for every game it covers. */
export type GameTool = { path: string; label: string; note: string };

export const TOOLS: Record<string, GameTool[]> = {
  sv: [
    { path: '/isolation', label: 'Isolation hunter', note: 'Find spawn spots where only one Pokémon of a type can appear.' },
    { path: '/outbreaks', label: 'Outbreak finder', note: 'Where outbreaks appear and where to stand.' },
    { path: '/sandwich', label: 'Sandwiches', note: 'Build a Sparkling Power sandwich.' }
  ],
  swsh: [{ path: '/dynamax', label: 'Dynamax Adventures advisor', note: 'Win the 3 fights for four shiny rolls on the legendary.' }],
  lgpe: [{ path: '/combo', label: 'Catch combo advisor', note: 'Keep catching or wait for a shiny?' }],
  bdsp: [{ path: '/radar', label: 'Poké Radar chain', note: 'Count your chain and see each patch\'s shiny chance.' }]
};

import { GAME_ERAS } from './oddsGames';
import { EXTRA_GAMES } from './gameMethods';

/** Every game for the menu and the Games page, newest generation first (the Odds tool's games plus games with no odds). */
export const GAME_LIST = (() => {
  const eras = GAME_ERAS.filter((e) => e.era !== 'Custom').map((e) => ({ era: e.era, games: e.games.map((g) => ({ id: g.id, label: g.label, odds: g.denom, estimate: g.estimate })) }));
  for (const x of EXTRA_GAMES) {
    const e = eras.find((e) => e.era === x.era);
    const item = { id: x.id, label: x.label, odds: 0, estimate: false };
    if (e) e.games.push(item); else eras.push({ era: x.era, games: [item] });
  }
  const gen = (s: string) => (s.startsWith('Generation') ? +s.split(' ')[1] : 0);
  return eras.sort((a, b) => gen(b.era) - gen(a.era) || 0);
})();
