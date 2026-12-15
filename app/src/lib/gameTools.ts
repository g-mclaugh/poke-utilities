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
