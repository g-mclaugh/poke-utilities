import type { LairEvent, LairInput } from './lair';
import type { RouteStage } from './types';
import type { RoomSnapshot } from './room.svelte';

/** The solo run's route in the shape the shared lair layout takes (each path with a crossroads is a crossroads of its own). */
export function lairFromStages(stages: RouteStage[], opts: { best?: number[] | null; cur?: number; typeOf?: (f: number, k: number) => string | null } = {}): LairInput {
  const events: LairEvent[] = [];
  stages.forEach((st, f) => st.options.forEach((o, k) => {
    if (f >= 3) return;
    if (f === 1 && o.post) events.push({ kind: o.post, f, k, j: null });
    for (const [j, kind] of Object.entries(o.linkEvents ?? {})) if (kind) events.push({ kind, f, k, j: Number(j) });
  }));
  // after fight 2 there are always two crossroads and every path goes into one of them; a path with no say yet is in 1 (A, B) or 2 (C, D)
  const xr = (k: number) => stages[1]?.options[k]?.xr ?? (k < 2 ? 0 : 1);
  const cross = [0, 1].map((g) => ({ id: g, sources: [0, 1, 2, 3].filter((k) => xr(k) === g).map((k) => [1, k] as [number, number]) })).filter((c) => c.sources.length);
  return {
    types: stages.map((st, f) => st.options.map((o, k) => opts.typeOf?.(f, k) ?? o?.type ?? null)),
    // every fight-3 path leads to the boss
    links: [0, 1, 2].map((f) => (f === 2 ? [[0], [0], [0], [0]] : stages[f].options.map((o) => o?.links ?? []))),
    cross,
    events,
    best: opts.best ?? null,
    chosen: stages.map((st, f) => (f < 3 ? st.chosen : null)),
    cur: opts.cur ?? 0
  };
}

/** The room's map is already in the layout's own shape. */
export function lairFromRoom(sh: RoomSnapshot['shared'], opts: { best?: number[] | null; chosen?: (number | null)[] | null; cur?: number | null } = {}): LairInput {
  return {
    types: [0, 1, 2, 3].map((f) => (sh.map?.[f] ?? []).map((c) => (c?.type ?? '').toLowerCase() || null)),
    links: sh.lair?.links ?? null,
    cross: sh.lair?.cross ?? [],
    events: sh.lair?.events ?? [],
    best: opts.best ?? null,
    chosen: opts.chosen ?? [0, 1, 2, 3].map((f) => (f < 3 ? sh.taken?.[f] ?? null : null)),
    cur: opts.cur ?? Math.max(0, Math.min(3, sh.fightNo ?? 0))
  };
}
