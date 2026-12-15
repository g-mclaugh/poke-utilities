import { replaceState } from '$app/navigation';
import { untrack } from 'svelte';
import { GAME_ODDS } from './oddsGames';

/** A game id from the URL, if it is one the calculators know (the "Other / custom" entry is never linked to). */
export const gameParam = (v: string | null | undefined) => (v && v !== 'other' && GAME_ODDS.some((g) => g.id === v) ? v : null);

/**
 * Keeps the address bar in step with what the page shows, so a link can be copied or shared and the
 * back button still leaves the page. Empty values are dropped; other parameters are left alone.
 */
export function syncParams(values: Record<string, string | undefined | null>) {
  untrack(() => {
    try {
      const u = new URL(location.href);
      for (const [k, v] of Object.entries(values)) { if (v) u.searchParams.set(k, v); else u.searchParams.delete(k); }
      if (u.href !== location.href) replaceState(u, {});
    } catch { /* the router is not ready yet: the next change will sync */ }
  });
}
