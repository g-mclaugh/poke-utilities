import type { SchematicSpec } from './schematic';
import { SINNOH } from './sinnoh';
import { JOHTO_KANTO } from './johto';
import { KANTO_SEVII } from './kanto';
import { HOENN } from './hoenn';
import { UNOVA } from './unova';
import { KALOS } from './kalos';
import { ALOLA } from './alola';

/** Games whose Locator view is a site-drawn region map (RegionWild). The All games search loads each of these files. */
export const REGIONAL_GAMES: { id: string; title: string; file: string }[] = [
  { id: 'bdsp', title: 'Brilliant Diamond / Shining Pearl', file: 'data/bdsp_wild.json' },
  { id: 'plza', title: 'Legends: Z-A', file: 'data/za_wild.json' },
  { id: 'hgss', title: 'HeartGold / SoulSilver', file: 'data/hgss_wild.json' },
  { id: 'dppt', title: 'Diamond / Pearl / Platinum', file: 'data/dppt_wild.json' },
  { id: 'frlg', title: 'FireRed / LeafGreen', file: 'data/frlg_wild.json' },
  { id: 'rse', title: 'Ruby / Sapphire / Emerald', file: 'data/rse_wild.json' },
  { id: 'gsc', title: 'Gold / Silver / Crystal', file: 'data/gsc_wild.json' },
  { id: 'bw', title: 'Black / White', file: 'data/bw_wild.json' },
  { id: 'b2w2', title: 'Black 2 / White 2', file: 'data/b2w2_wild.json' },
  { id: 'xy', title: 'X / Y', file: 'data/xy_wild.json' },
  { id: 'oras', title: 'Omega Ruby / Alpha Sapphire', file: 'data/oras_wild.json' },
  { id: 'sm', title: 'Sun / Moon', file: 'data/sm_wild.json' },
  { id: 'usum', title: 'Ultra Sun / Ultra Moon', file: 'data/usum_wild.json' }
];

const RATES = 'Rates are the encounter slot rates from the game data (PokeAPI).';
/** The older games built from PokeAPI, shown by the generic RegionGame view: map, first place, and their "Good to know" notes. */
export const POKEAPI_GAMES: Record<string, { spec: SchematicSpec; tag: string; start: string; notes: string[]; absent?: string[] }> = {
  frlg: { spec: KANTO_SEVII, tag: 'wild Pokémon across Kanto and the Sevii Islands', start: 'route1', notes: [
    RATES, 'The Sevii Islands open up after the main story; Tanoby Chambers hold the Unown.',
    'Roaming Raikou, Entei or Suicune (depending on your starter) are listed under "Roaming Kanto".'] },
  rse: { spec: HOENN, tag: 'wild Pokémon across Hoenn', start: 'route101', notes: [
    RATES, 'Feebas only bites on a few random tiles of Route 119.', 'Roaming Latias / Latios are listed under "Roaming Hoenn". Event islands (Faraway, Birth, Navel Rock) and Mirage Island are in the list only.'] },
  gsc: { spec: JOHTO_KANTO, tag: 'wild Pokémon across Johto and Kanto', start: 'route29', absent: ['route47', 'route48', 'safarizone', 'safarizonegate', 'embeddedtower', 'sinjohruins'], notes: [
    RATES, 'Routes that change with the time of day list morning, day and night separately. Swarms list only the Pokémon they add.',
    'Roaming Raikou, Entei (and Suicune in Gold / Silver) are listed under "Roaming Johto".'] },
  bw: { spec: UNOVA, tag: 'wild Pokémon across Unova', start: 'route1', absent: ['route19', 'route20', 'aspertiacity', 'floccesytown', 'virbankcity', 'humilaucity', 'lentimastown', 'floccesyranch', 'virbankcomplex', 'casteliasewers', 'claytunnel'], notes: [
    RATES, 'Some routes change with the season (spring, summer, autumn, winter); those list each season separately.',
    'Rustling grass, dust clouds, bridge shadows and rippling water are the shaking spots; they hold rarer Pokémon. Places only in Black 2 / White 2 are grayed out on the map.'] },
  b2w2: { spec: UNOVA, tag: 'wild Pokémon across Unova', start: 'route19', absent: ['libertygarden', 'coldstorage', 'challengerscave', 'nscastle', 'trialchamber'], notes: [
    RATES, 'Some routes change with the season (spring, summer, autumn, winter); those list each season separately.',
    'Hidden Grottoes hold one Pokémon at a time, picked from the listed ones. Places only in Black / White are grayed out on the map.'] },
  xy: { spec: KALOS, tag: 'wild Pokémon across Kalos', start: 'route2', notes: [
    RATES, 'Hordes are groups of five of the same Pokémon (Sweet Scent works on them); each one gets its own shiny roll.',
    'The Friend Safari in Kiloude City depends on your friends\' 3DS codes, so it shows no rates. The roaming bird (Articuno, Zapdos or Moltres, by your starter) is under "Roaming Kalos".'] },
  oras: { spec: HOENN, tag: 'wild Pokémon across Hoenn', start: 'route101', absent: ['battlefrontier'], notes: [
    RATES, 'The DexNav can also search for these Pokémon, and chaining it raises the shiny odds.',
    'Mirage Spots, Sea Mauville and other places reached by Soaring or diving are in the list only.'] },
  sm: { spec: ALOLA, tag: 'wild Pokémon across Alola', start: 'route1', notes: [
    'Rates are the slot rates from the game data (PokeAPI). Where those tables do not add up to 100%, which is common for Sun / Moon, the Pokémon are listed without a rate.',
    'SOS calls (a wild Pokémon calling an ally) have no fixed rates here; chaining them raises the shiny odds.', 'Places off the four islands (Aether Paradise, Poké Pelago) are in the list only.'] },
  usum: { spec: ALOLA, tag: 'wild Pokémon across Alola', start: 'route1', notes: [
    'Rates are the slot rates from the game data (PokeAPI). Where those tables do not add up to 100%, which is common for Ultra Sun / Ultra Moon, the Pokémon are listed without a rate.',
    'SOS calls (a wild Pokémon calling an ally) have no fixed rates here; chaining them raises the shiny odds.', 'Ultra Space, Ultra Megalopolis and Team Rocket\'s Castle are in the list only.'] }
};
