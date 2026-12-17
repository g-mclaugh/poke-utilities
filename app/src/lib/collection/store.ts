import { get } from 'svelte/store';
import { boolStore, persisted } from '../persist';
import { blank, migrateCollection, migrateMon, type Mon } from './types';

/** Private: only in this browser's localStorage. Backed up with the CSV/JSON export on the collection page.
 *  Loading writes old short game names ("ORAS") out in full; everything else in each entry is kept as it was. */
export const collection = persisted<Mon[]>('sv_collection', [], (raw) => migrateCollection(JSON.parse(raw)));

/** New entries start as regular Pokémon (turn on to log shinies by default). */
export const shinyDefault = boolStore('sv_collection_shiny_default', false);

/** Your trainer name; new entries start with it as their OT. */
export const trainerName = persisted<string>('sv_trainer_name', '');

/** When the collection was last downloaded as a backup, and how many changes have happened since. */
export const collectionMeta = persisted<{ lastBackup: number; changes: number }>('sv_collection_meta', { lastBackup: 0, changes: 0 });
let seen = false;
collection.subscribe(() => {
  if (!seen) { seen = true; return; }
  collectionMeta.update((m) => ({ ...m, changes: m.changes + 1 }));
});
export const markBackedUp = () => collectionMeta.set({ lastBackup: Date.now(), changes: 0 });

/** The game, where-it-is-stored, method and ball of the last entry you saved, so adding several in a row needs fewer taps. */
export const lastUsed = persisted<Partial<Pick<Mon, 'game' | 'location' | 'method' | 'ball'>>>('sv_collection_last', {}, (raw) => migrateMon(JSON.parse(raw)));

/** A fresh entry for the shared add form, optionally prefilled. */
export const newMon = (o: Partial<Mon> = {}): Mon => migrateMon({ ...blank(), ...o });
/** A fresh entry that starts with the last game / storage place / method / ball you used. */
export const newMonRemembered = (o: Partial<Mon> = {}): Mon => newMon({ ...get(lastUsed), shiny: get(shinyDefault), ot: get(trainerName), ...o });

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export function saveMon(m: Mon) {
  m = migrateMon(m);
  if (!m.id) lastUsed.set({ game: m.game, location: m.location, method: m.method, ball: m.ball });
  collection.update((l) => {
    if (m.id && l.some((x) => x.id === m.id)) return l.map((x) => (x.id === m.id ? { ...m } : x));
    return [{ ...m, id: m.id || uid(), added: m.added || Date.now() }, ...l];
  });
}
export const removeMon = (id: string) => collection.update((l) => l.filter((x) => x.id !== id));
export const toggleFav = (id: string) => collection.update((l) => l.map((x) => (x.id === id ? { ...x, fav: !x.fav } : x)));
/** Change the same fields on several entries at once. Returns the previous list so the caller can offer Undo. */
export function bulkUpdate(ids: Set<string>, patch: Partial<Mon>): Mon[] {
  const before = get(collection);
  collection.set(before.map((m) => (ids.has(m.id) ? { ...m, ...patch } : m)));
  return before;
}
export function bulkRemove(ids: Set<string>): Mon[] {
  const before = get(collection);
  collection.set(before.filter((m) => !ids.has(m.id)));
  return before;
}
