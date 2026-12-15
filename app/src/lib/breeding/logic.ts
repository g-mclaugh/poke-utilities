import { oddsFor, type OddsInput } from '../odds';

/**
 * Egg chance per check at the Day Care / Nursery, without and with the Oval Charm, by how the two parents relate.
 * Source: Bulbapedia, "Oval Charm" (it never raises the chance from zero). This applies to Sword/Shield and Brilliant Diamond/Shining Pearl.
 * Scarlet/Violet picnics have no such published table, so nothing here is modeled for them.
 */
export interface Pairing { id: string; label: string; base: number; charm: number }
export const PAIRINGS: Pairing[] = [
  { id: 'same-diff', label: 'Same species, different trainers (OTs)', base: 70, charm: 88 },
  { id: 'same-same', label: 'Same species, same trainer', base: 50, charm: 80 },
  { id: 'diff-diff', label: 'Different species (e.g. a traded Ditto), different trainers', base: 50, charm: 80 },
  { id: 'diff-same', label: 'Different species, same trainer (e.g. your own Ditto)', base: 20, charm: 40 }
];
export const pairing = (id: string) => PAIRINGS.find((p) => p.id === id) ?? PAIRINGS[0];

/** Games where the Oval Charm effect is sourced and modeled. */
export const OVAL_MODELLED = ['swsh', 'bdsp'];
export const ovalModelled = (game: string) => OVAL_MODELLED.includes(game);

/** How many times more eggs the Oval Charm gives for a pairing (eggs are proportional to the chance per check). */
export const ovalSpeedup = (pairId: string) => { const p = pairing(pairId); return p.charm / p.base; };

/**
 * Turn the rate the user measured into the rate that applies to their current setup.
 * Only where the Oval Charm is modeled and they measured with a different charm state than they have now.
 */
export function adjustRate(rate: number, o: { game: string; pair: string; measuredWithOval: boolean; haveOval: boolean }): number {
  if (!ovalModelled(o.game) || o.measuredWithOval === o.haveOval) return rate;
  const s = ovalSpeedup(o.pair);
  return o.haveOval ? rate * s : rate / s;
}

/** Eggs per hour from a timed sample: "I collected E eggs in M minutes". 0 when the sample is unusable. */
export const rateFromSample = (eggs: number, minutes: number) => (eggs > 0 && minutes > 0 ? (eggs / minutes) * 60 : 0);

export interface Horizon { key: string; label: string; eggs: number }

/** The egg counts people plan around: the average and the 50 / 90 / 99% marks. */
export function horizons(o: OddsInput): Horizon[] {
  const x = oddsFor(o);
  return [
    { key: 'avg', label: 'On average', eggs: Math.round(1 / x.p) },
    { key: '50', label: '50% chance by', eggs: x.half },
    { key: '90', label: '90% chance by', eggs: x.ninety },
    { key: '99', label: '99% chance by', eggs: x.ninetyNine }
  ];
}

/** Seconds to get `eggs` eggs when collecting at `perHour` and hatching each one in `hatchSec`. 0 means "unknown" (no rate entered). */
export function secondsFor(eggs: number, perHour: number, hatchSec: number): number {
  if (!(perHour > 0)) return 0;
  return eggs * (3600 / perHour + Math.max(0, hatchSec || 0));
}

export function fmtDuration(sec: number): string {
  if (!(sec > 0)) return '–';
  const m = Math.round(sec / 60);
  if (m < 1) return 'under a minute';
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), rm = m % 60;
  if (h < 24) return rm ? `${h} h ${rm} min` : `${h} h`;
  const d = Math.floor(h / 24), rh = h % 24;
  return rh ? `${d} d ${rh} h` : `${d} d`;
}

export const BOX_SIZE = 30;
/** A Scarlet/Violet picnic basket holds at most ten eggs (Sports Illustrated Video Games, SV breeding guide). */
export const BASKET_SIZE = 10;
export const boxesFor = (eggs: number, size = BOX_SIZE) => Math.ceil(eggs / size);
