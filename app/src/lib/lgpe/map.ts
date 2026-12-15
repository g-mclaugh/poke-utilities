import type { MapSpec, Shape } from '#lib/locator/map';
import { MAP_SCALE, MAP_SIZE, type LgData } from './logic';

/**
 * The Let's Go Kanto map: Serebii's 200 px Kanto map scaled 4x, with one clickable cell per area (Serebii's own image-map boxes, so they are exact).
 * Towns and cities are clickable but grayed; the Johto roads cut from the game are hatched and hover-only.
 */
export function kantoMap(d: LgData): MapSpec {
  const cells: (Shape & { size: number })[] = [
    ...d.areas.flatMap((a) => a.rects.map((r, i) => ({ id: a.id, name: a.name, rect: r, tab: i === 0, title: a.name, size: 0 }))),
    ...d.other.flatMap((a) => a.rects.map((r, i) => ({
      id: a.id, name: a.name, rect: r, tab: i === 0, size: 0,
      state: (a.town ? 'off' : 'gone') as 'off' | 'gone',
      title: a.town ? `${a.name}: no wild Pokémon here` : `${a.name} is not in this game`
    })))
  ].map((c) => ({ ...c, rect: c.rect!.map((v) => v * MAP_SCALE) as [number, number, number, number], size: (c.rect![2] - c.rect![0]) * (c.rect![3] - c.rect![1]) }));
  // biggest cells first, so a small one (a cave marker inside a route) is drawn on top and stays clickable
  cells.sort((a, b) => b.size - a.size);
  return {
    name: 'Kanto areas',
    overview: { image: 'assets/maps/kanto.png', w: MAP_SIZE.w, h: MAP_SIZE.h, shapes: cells.map(({ size: _s, ...c }) => c), pixelated: true, variant: 'tiles' },
    regions: {}
  };
}
