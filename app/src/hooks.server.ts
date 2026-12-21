// The site is a browser app, but the per-Pokémon Locator pages are rendered at build time. Its shared
// stores read localStorage when they load, so give the build an empty one (nothing is stored there).
const mem = new Map<string, string>();
const g = globalThis as unknown as { localStorage?: Storage };
g.localStorage ??= {
  getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, String(v)), removeItem: (k: string) => void mem.delete(k),
  clear: () => mem.clear(), key: (i: number) => [...mem.keys()][i] ?? null, get length() { return mem.size; }
} as Storage;
