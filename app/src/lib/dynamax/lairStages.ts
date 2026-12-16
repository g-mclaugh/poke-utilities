import type { LairEvent, LairInput } from './lair';
import type { RouteStage } from './types';
import type { RoomSnapshot } from './room.svelte';

/** The solo run's route in the shape the shared lair layout takes (each path with a crossroads is a crossroads of its own). */
export function lairFromStages(stages: RouteStage[], opts: { best?: number[] | null; cur?: number; typeOf?: (f: number, k: number) => string | null } = {}): LairInput {
  const events: LairEvent[] = [];
  stages.forEach((st, f) => st.options.forEach((o, k) => {
    if (f >= 3) return;
    if (o.cross && o.post) events.push({ kind: o.post, f, k, j: null });
    for (const [j, kind] of Object.entries(o.linkEvents ?? {})) if (kind) events.push({ kind, f, k, j: Number(j) });
  }));
  return {
    types: stages.map((st, f) => st.options.map((o, k) => opts.typeOf?.(f, k) ?? o?.type ?? null)),
    links: [0, 1, 2].map((f) => stages[f].options.map((o) => o?.links ?? [])),
    cross: stages.flatMap((st, f) => (f < 2 ? st.options.flatMap((o, k) => (o?.cross ? [{ sources: [[f, k] as [number, number]] }] : [])) : [])),
    events,
    best: opts.best ?? null,
    chosen: stages.map((st, f) => (f < 3 ? st.chosen : null)),
    cur: opts.cur ?? 0
  };
}

/** The room's map is already in the layout's own shape. */
export function lairFromRoom(sh: RoomSnapshot['shared']): LairInput {
  return {
    types: [0, 1, 2, 3].map((f) => (sh.map?.[f] ?? []).map((c) => (c?.type ?? '').toLowerCase() || null)),
    links: sh.lair?.links ?? null,
    cross: sh.lair?.cross ?? [],
    events: sh.lair?.events ?? [],
    chosen: [0, 1, 2, 3].map((f) => (f < 3 ? sh.taken?.[f] ?? null : null)),
    cur: Math.max(0, Math.min(3, sh.fightNo ?? 0))
  };
}
