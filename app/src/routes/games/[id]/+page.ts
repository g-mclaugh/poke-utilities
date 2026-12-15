import { GAME_ODDS } from '#lib/oddsGames';

export const entries = () => GAME_ODDS.filter((g) => g.id !== 'other').map((g) => ({ id: g.id }));
