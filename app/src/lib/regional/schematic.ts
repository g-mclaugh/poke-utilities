/**
 * Region maps drawn by the site itself (no copied map art): towns are squares, routes are lines, caves and other
 * places are dots. Coordinates are in map units on a w × h canvas, laid out to follow the in-game region map.
 */
export type SchemKind = 'town' | 'route' | 'sea' | 'place';
export interface SchemPlace {
  /** the place id in the game's spawn data; places the data does not know are drawn but not clickable */
  id: string;
  name: string;
  kind: SchemKind;
  /** a town or place */
  at?: [number, number];
  /** a route (land or sea): its line */
  line?: [number, number][];
  /** where the label goes relative to the point: n, s, e, w (towns and places; default s) */
  lab?: 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';
  /** where the route number goes when the middle of the line is taken by a marker */
  numAt?: [number, number];
  /** a short label for a route line (default: its number) */
  short?: string;
  /** a place drawn as a bigger numbered dot (e.g. a Wild Zone), with this text inside, always shown */
  badge?: string;
  /** the text shown beside the marker when it is shorter than the name (the name is still the tooltip) */
  lbl?: string;
  /** a marker drawn without a name label (e.g. a second entrance of a cave) */
  nolab?: boolean;
}
/** Shapes drawn under the places for orientation only (city walls, rings, a tower); not clickable. */
export interface Decor { /** thin green tunnel links between cave entrances */ links?: [number, number][][]; circles?: { c: [number, number]; r: number; cls?: 'wall' | 'ring' | 'water' }[]; labels?: { at: [number, number]; text: string }[] }
export interface SchematicSpec { name: string; w: number; h: number; /** half-widths of road bands and sea lanes, and how far land reaches from places (map units) */ roadW?: number; laneW?: number; landR?: number; places: SchemPlace[]; decor?: Decor; /** a city map: land everywhere, no sea */ city?: boolean; /** draw sea lanes over the land that grows around places, so every sea route shows */ laneOverLand?: boolean; /** join land that lies within 2 × this many map units into one continuous landmass and fill inland water (continents; leave unset for island groups) */ closeR?: number }

/** Label anchor for a route line: the middle of its longest segment. */
export function lineMid(line: [number, number][]): [number, number] {
  let best = 0, at: [number, number] = line[0];
  for (let i = 1; i < line.length; i++) {
    const [x0, y0] = line[i - 1], [x1, y1] = line[i], len = Math.hypot(x1 - x0, y1 - y0);
    if (len > best) { best = len; at = [(x0 + x1) / 2, (y0 + y1) / 2]; }
  }
  return at;
}

export const routeShort = (p: SchemPlace) => p.short ?? (/^Route\s+(\d+)/.exec(p.name)?.[1] ?? p.name);
export const points = (line: [number, number][]) => line.map(([x, y]) => `${x},${y}`).join(' ');

/**
 * The pixel-art backdrop for a schematic map, in the style of the games' town maps (the Let's Go map):
 * sea, a land mass grown around the towns, routes and places, land routes as road bands, sea routes as water lanes.
 * One pixel per map unit; returned as horizontal runs [x, y, length] per color class, so the SVG stays small.
 * Places in `off` (not in the game being shown) are drawn as gray ghosts instead of land, so the map reads as "not here".
 * With `spec.closeR` the land between places is joined into one continuous landmass (see SchematicSpec.closeR).
 */
export type PixelClass = 'deep' | 'shallow' | 'lane' | 'coast' | 'grass' | 'field' | 'forest' | 'road' | 'roadedge' | 'gland' | 'groad' | 'groadedge';
export function pixelTerrain(spec: SchematicSpec, landR = spec.city ? 1e9 : spec.landR ?? 6.5, off: ReadonlySet<string> = new Set()): Record<PixelClass, [number, number, number][]> {
  const on = (p: SchemPlace) => !off.has(p.id);
  const segsOf = (kind: 'route' | 'sea', keep: (p: SchemPlace) => boolean) => spec.places.filter((p) => p.kind === kind && p.line && keep(p)).flatMap((p) => p.line!.slice(1).map((b, i) => [p.line![i], b] as const));
  const land = segsOf('route', on), sea = segsOf('sea', on), ghostRoad = segsOf('route', (p) => !on(p));
  const pts = spec.places.filter((p) => p.at && on(p)).map((p) => p.at!);
  const ghostPts = spec.places.filter((p) => p.at && !on(p)).map((p) => p.at!);
  const dSeg = (x: number, y: number, [[ax, ay], [bx, by]]: readonly [[number, number], [number, number]]) => {
    const vx = bx - ax, vy = by - ay, l2 = vx * vx + vy * vy;
    const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * vx + (y - ay) * vy) / l2)) : 0;
    return Math.hypot(x - ax - t * vx, y - ay - t * vy);
  };
  // a cheap fixed hash for terrain texture, so the same map always looks the same
  const hash = (x: number, y: number) => { const h = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return h - Math.floor(h); };
  const rw = spec.roadW ?? 1, lw = spec.laneW ?? 1, W = spec.w, H = spec.h;
  const out = { deep: [], shallow: [], lane: [], coast: [], grass: [], field: [], forest: [], road: [], roadedge: [], gland: [], groad: [], groadedge: [] } as Record<PixelClass, [number, number, number][]>;

  // pass 1: distances and the land mask (wobbled so the coast reads as a coastline, not a stroke)
  const dLandA = new Float32Array(W * H), dRoadA = new Float32Array(W * H), dLaneA = new Float32Array(W * H);
  let isLand = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const cx = x + 0.5, cy = y + 0.5, i = y * W + x;
    let dRoad = Infinity, dPt = Infinity, dLane = Infinity;
    for (const s of land) dRoad = Math.min(dRoad, dSeg(cx, cy, s));
    for (const p of pts) dPt = Math.min(dPt, Math.hypot(cx - p[0], cy - p[1]));
    for (const s of sea) dLane = Math.min(dLane, dSeg(cx, cy, s));
    const dLand = Math.min(dRoad, dPt);
    const r = landR + (hash(Math.floor(x / 3), Math.floor(y / 3)) - 0.5) * 2.2;
    dRoadA[i] = dRoad; dLandA[i] = dLand; dLaneA[i] = dLane;
    isLand[i] = dLand <= r ? 1 : 0;
  }
  if (spec.closeR && !spec.city) {
    const R = spec.closeR, offs: [number, number][] = [];
    for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) if (dx * dx + dy * dy <= R * R) offs.push([dx, dy]);
    const grow = (m: Uint8Array, want: number) => { // want 1: dilate, 0: erode (a cell stays only if every neighbor in reach is set)
      const o = new Uint8Array(W * H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        let hit = want === 1 ? 0 : 1;
        for (const [dx, dy] of offs) {
          const nx = x + dx, ny = y + dy;
          const v = nx < 0 || ny < 0 || nx >= W || ny >= H ? (want === 1 ? 0 : 1) : m[ny * W + nx]; // outside the map: sea for growing, no constraint for eroding
          if (want === 1 && v) { hit = 1; break; }
          if (want === 0 && !v) { hit = 0; break; }
        }
        o[y * W + x] = hit;
      }
      return o;
    };
    const closed = grow(grow(isLand, 1), 0);
    for (let i = 0; i < W * H; i++) if (closed[i]) isLand[i] = 1;
    // inland water (a lake or bay the places surround) becomes land: flood the sea in from the border, whatever is left is inland
    const sea0 = new Uint8Array(W * H), stack: number[] = [];
    const push = (x: number, y: number) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; if (isLand[i] || sea0[i]) return; sea0[i] = 1; stack.push(i); };
    for (let x = 0; x < W; x++) { push(x, 0); push(x, H - 1); }
    for (let y = 0; y < H; y++) { push(0, y); push(W - 1, y); }
    while (stack.length) { const i = stack.pop()!, x = i % W, y = (i / W) | 0; push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1); }
    for (let i = 0; i < W * H; i++) if (!sea0[i]) isLand[i] = 1;
  }
  const landAt = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && isLand[y * W + x] === 1;
  const nearLand = (x: number, y: number, d: number) => { for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) if (dx * dx + dy * dy <= d * d && landAt(x + dx, y + dy)) return true; return false; };

  const ghostR = 3.4;
  for (let y = 0; y < H; y++) {
    let run: PixelClass | null = null, start = 0;
    const flush = (x: number) => { if (run) out[run].push([start, y, x - start]); };
    for (let x = 0; x < W; x++) {
      const cx = x + 0.5, cy = y + 0.5, i = y * W + x;
      const dRoad = dRoadA[i], dLand = dLandA[i], dLane = dLaneA[i];
      let c: PixelClass;
      if (dRoad <= rw) c = 'road';
      else if (dRoad <= rw + 0.6) c = 'roadedge';
      else {
        let gRoad = Infinity, gPt = Infinity;
        for (const s of ghostRoad) gRoad = Math.min(gRoad, dSeg(cx, cy, s));
        for (const p of ghostPts) gPt = Math.min(gPt, Math.hypot(cx - p[0], cy - p[1]));
        if (gRoad <= rw) c = 'groad';
        else if (gRoad <= rw + 0.6) c = 'groadedge';
        else if (gPt <= ghostR) c = 'gland';
        else if (spec.laneOverLand && dLane <= lw) c = 'lane';
        else if (isLand[i]) {
          const n = hash(Math.floor(x / 5), Math.floor(y / 4));
          const edge = !landAt(x + 1, y) || !landAt(x - 1, y) || !landAt(x, y + 1) || !landAt(x, y - 1);
          c = edge ? 'coast' : dLand > 3.5 && n > 0.72 ? 'forest' : dLand < 2.6 ? 'field' : 'grass';
        } else if (dLane <= lw) c = 'lane';
        else c = nearLand(x, y, 2) ? 'shallow' : 'deep';
      }
      if (c !== run) { flush(x); run = c; start = x; }
    }
    flush(W);
  }
  return out;
}
