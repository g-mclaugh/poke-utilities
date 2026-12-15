import { GAME_LIST } from '#lib/gameTools';

export const entries = () => GAME_LIST.flatMap((e) => e.games.map((g) => ({ id: g.id })));
