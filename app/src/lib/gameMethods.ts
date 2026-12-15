/**
 * Every shiny hunting method per game, with the odds as listed in the community guide
 * "These are all the hunting methods of every game" (r/pokemon, Feb 2023, updated since; its references are linked from the post).
 * "Base" means the game's normal odds with no boost. Odds are per encounter unless noted. Games not in the guide have no entry.
 */
export interface Guide {
  /** column headings after the method name, e.g. ['Odds', 'With Shiny Charm'] */
  cols: string[];
  rows: [string, ...string[]][];
  notes: string[];
}

const B = 'Base';
export const GUIDE_SOURCE = 'https://www.reddit.com/r/pokemon/comments/10wzzt9/these_are_all_the_hunting_methods_of_every_game/';

export const GUIDE: Record<string, Guide> = {
  rgy: {
    cols: ['Odds'],
    rows: [['DV method', 'Base'], ['Time Capsule exploit', 'Base']],
    notes: [
      'Generation 1 has no shinies. A Pokémon becomes shiny only when its hidden stats (DVs) are a specific spread and it is traded to a Generation 2 game. That is the DV method, and it works for static, gift, trade, Pokémon Tower and fishing encounters.',
      'The Time Capsule exploit uses a specific glitch Pokémon caught in Generation 2 and traded to Generation 1 to produce a shiny when it is traded back.',
      'Once in Generation 2 the usual odds apply: 1 in 8,192.'
    ]
  },
  gsc: {
    cols: ['Odds'],
    rows: [['Odd Egg (Japanese)', '1 in 2'], ['Odd Egg (international)', '1 in 7'], ['DV breeding (compatible parents)', '1 in 64'], ['Fishing', B], ['Fossil revive', B], ['Headbutt', B], ['Roaming reset', B], ['Swarm hunting', B], ['Coin Case glitch', B], ['Red Gyarados (Lake of Rage)', '100%'], ['Base odds', '1 in 8,192']],
    notes: ['Odd Egg odds differ per Pokémon; in the Japanese games the best case is 1 in 2.', 'Roaming reset only works if you save and reset before the first wild encounter with the roaming Pokémon, not before releasing it as usual.', 'The shiny Gyarados is guaranteed and was the first guaranteed shiny.']
  },
  rse: {
    cols: ['Odds'],
    rows: [['Breeding', B], ['Fishing', B], ['Fossil revive', B], ['Roaming reset', B], ['Rock Smash', B], ['Swarm hunting', B], ['Safari Zone (Emerald)', B], ['Run Away (Emerald)', B], ['Battle Pyramid glitch (Emerald)', B], ['Battle Tower glitch (Emerald)', B], ['Base odds', '1 in 8,192']],
    notes: ['Roaming reset only works if you save and reset before setting the Pokémon free.', 'Emerald: Run Away does not change the odds, but a bug in the game makes it a faster way to re-encounter than soft resetting. Emerald also starts from the same seed on every boot, so repeating the same actions at the same timing can repeat results; the 1 in 8,192 odds are unchanged.']
  },
  frlg: {
    cols: ['Odds'],
    rows: [['Breeding', B], ['Fishing', B], ['Fossil revive', B], ['Game Corner resets', B], ['Safari Zone', B], ['Roaming reset', B], ['Rock Smash', B], ['Pomeg glitch', B], ['Base odds', '1 in 8,192']],
    notes: ['Roaming reset only works if you save and reset before setting the Pokémon free.']
  },
  dppt: {
    cols: ['Odds'],
    rows: [['Cute Charm glitch', 'Up to 1 in 5'], ['Poké Radar', '1 in 200'], ['Masuda method', '1 in 1,638'], ['Breeding', B], ['Fishing', B], ['Fossil revive', B], ['Great Marsh', B], ['Roaming reset', B], ['Honey Tree', B], ['Swarm hunting', B], ['Dongle method', B], ['Base odds', '1 in 8,192']],
    notes: ['Poké Radar odds are per eligible patch at chain 40. Several patches appear, but only one can be checked per Radar use.', 'Dongle method: with a GBA cartridge in a Nintendo DS Lite, after the National Dex you can encounter Pokémon you normally could not.']
  },
  hgss: {
    cols: ['Odds'],
    rows: [['Cute Charm glitch', 'Up to 1 in 5'], ['Masuda method', '1 in 1,638'], ['Breeding', B], ['Fishing', B], ['Fossil revive', B], ['Game Corner resets', B], ['Safari Zone', B], ['Roaming reset', B], ['Headbutt', B], ['Rock Smash', B], ['Run Away', B], ['Swarm hunting', B], ['Dongle method', B], ['Red Gyarados', '100%'], ['Base odds', '1 in 8,192']],
    notes: ['Roaming reset only works if you save and reset before setting the Pokémon free.', 'The Red Gyarados at the Lake of Rage is a guaranteed shiny.']
  },
  bw: {
    cols: ['Odds'],
    rows: [['Masuda method', '1 in 1,365'], ['Breeding', B], ['Fishing', B], ['Roaming reset', B], ['Swarm hunting', B], ['Base odds', '1 in 8,192']],
    notes: ['Roaming reset only works if you save and reset before setting the Pokémon free.']
  },
  b2w2: {
    cols: ['Odds', 'With Shiny Charm'],
    rows: [['Masuda method', '1 in 1,365', '1 in 1,024'], ['Lucky Power ↑↑↑ (Pass Powers)', '1 in 4,096', '1 in 2,048'], ['Breeding', B, B], ['Fishing', B, B], ['Roaming reset', B, B], ['Swarm hunting', B, B], ['Gift Gible (Black 2) / Dratini (White 2)', '100%', '100%'], ['Haxorus in the Nature Preserve', '100%', '100%'], ['Base odds', '1 in 8,192', '1 in 2,730']],
    notes: ['Lucky Power 3 boosts rare spawns and the shiny rate, for a short time.']
  },
  xy: {
    cols: ['Odds', 'With Shiny Charm'],
    rows: [['Chain fishing (chain 20+)', '1 in 100', '1 in 96'], ['Poké Radar (per patch, chain 40)', '1 in 100', '1 in 100'], ['Masuda method', '1 in 682', '1 in 512'], ['Friend Safari', '1 in 819', '1 in 585'], ['Horde hunting', '5 in 4,096', '5 in 1,365'], ['Fossil revive', B, B], ['Breeding', B, '1 in 1,365'], ['Fishing', B, '1 in 1,365'], ['Rock Smash', B, '1 in 1,365'], ['Base odds', '1 in 4,096', '1 in 1,365']],
    notes: ['A horde has five Pokémon at once, so the odds are five times one check.', 'Poké Radar chain odds for X/Y are not confirmed; this site does not model them.']
  },
  oras: {
    cols: ['Odds', 'With Shiny Charm'],
    rows: [['DexNav, level 999, 100th encounter', '1 in 41.7', '1 in 96'], ['DexNav, level 999, 50th encounter', '1 in 62', '1 in 50'], ['DexNav, level 999, ordinary encounter', '1 in 476', '1 in 173'], ['Chain fishing (chain 20+)', '1 in 100', '1 in 96'], ['Masuda method', '1 in 682', '1 in 512'], ['Horde hunting', '5 in 4,096', '5 in 1,365'], ['Breeding', B, '1 in 1,365'], ['Fishing', B, '1 in 1,365'], ['Soaring', B, '1 in 1,365'], ['Rock Smash', B, '1 in 1,365'], ['Base odds', '1 in 4,096', '1 in 1,365']],
    notes: ['DexNav can raise several things, including the shiny chance.']
  },
  sm: {
    cols: ['Odds', 'With Shiny Charm'],
    rows: [['SOS chain (30+)', '1 in 315', '1 in 273'], ['Poké Pelago', B, B], ['Masuda method', '1 in 682', '1 in 512'], ['Breeding', B, '1 in 1,365'], ['Fishing', B, '1 in 1,365'], ['Island Scan', B, '1 in 1,365'], ['Base odds', '1 in 4,096', '1 in 1,365']],
    notes: ['The SOS bonus is at chain 30+. In Sun and Moon the bonus resets at a chain of 255, so you must reach 30 again; this was fixed in Ultra Sun and Ultra Moon.', 'Poké Pelago is an underrated method, with no data that its odds can be raised.']
  },
  usum: {
    cols: ['Odds', 'With Shiny Charm'],
    rows: [['Ultra Wormhole (best case)', '1 in 2.7', '1 in 2.7'], ['SOS chain (30+)', '1 in 315', '1 in 273'], ['Poké Pelago', B, B], ['Masuda method', '1 in 682', '1 in 512'], ['Breeding', B, '1 in 1,365'], ['Fishing', B, '1 in 1,365'], ['Island Scan', B, '1 in 1,365'], ['Base odds', '1 in 4,096', '1 in 1,365']],
    notes: ['Wormhole odds depend on the rings and the light years. The best case is a wormhole with two flower-pattern rings, 5000+ light years away. The Shiny Charm does not affect it. Legendaries and Ultra Beasts use the normal odds, including the charm.']
  },
  lgpe: {
    cols: ['Odds', 'Shiny Charm', 'Lure', 'Lure + Charm'],
    rows: [['Catch combo 31+', '1 in 341', '1 in 292', '1 in 315', '1 in 273'], ['Base odds', '1 in 4,096', '1 in 1,365', '–', '–']],
    notes: ['The combo bonus only applies to the next spawn of the species you are chaining.']
  },
  swsh: {
    cols: ['Odds', 'With Shiny Charm'],
    rows: [['Dynamax Adventure', '1 in 300', '1 in 100'], ['500+ Battle method (Brilliant Pokémon)', '1 in 585', '1 in 455'], ['Masuda method', '1 in 683', '1 in 512'], ['Chain fishing', '1 in 1,529', '1 in 876'], ['Breeding', B, '1 in 2,048'], ['Fishing', B, '1 in 1,365'], ['Max Raid Battle', B, B], ['Curry hunting', B, B], ['Fossil revival', B, B], ['Base odds', '1 in 4,096', '1 in 1,365']],
    notes: ['Only Brilliant Pokémon get the raised odds from the Battle method, not every encounter.', 'There is a bug in Generation 8 and 9 breeding: when the Shiny Charm or Masuda method is used, the base roll is skipped, which lowers the real chance.', 'Chain fishing raises the chance of a Brilliant Pokémon rather than adding rolls. The figures assume 500+ Pokémon battled and a chain of 25+, combined across Brilliant and ordinary encounters.']
  },
  bdsp: {
    cols: ['Odds', 'With Shiny Charm'],
    rows: [['Poké Radar (per patch, chain 40)', '1 in 99', '1 in 99'], ['Masuda method', '1 in 683', '1 in 512'], ['Grand Underground', '1 in 2,048', '1 in 2,048'], ['Breeding', B, '1 in 2,048'], ['Fishing', B, B], ['Fossil revive', B, B], ['Great Marsh', B, B], ['Honey Tree', B, B], ['Swarm hunting', B, B], ['Base odds', '1 in 4,096', '1 in 2,048']],
    notes: ['Radar odds are per eligible patch; several patches appear but only one can be checked per use.', 'The Generation 8 and 9 breeding bug applies here (the base roll is skipped when the charm or Masuda is used).']
  },
  pla: {
    cols: ['Odds', 'With Shiny Charm'],
    rows: [['Mass outbreak', '1 in 158', '1 in 137'], ['Mass outbreak (perfect research)', '1 in 141', '1 in 128'], ['Massive mass outbreak', '1 in 315', '1 in 241'], ['Massive mass outbreak (perfect research)', '1 in 256', '1 in 216'], ['Base odds', '1 in 4,096', '1 in 819'], ['Base odds (perfect research)', '1 in 1,024', '1 in 585'], ['Shiny Ponyta (gift)', '100%', '100%']],
    notes: ['The shiny Ponyta is guaranteed.']
  },
  sv: {
    cols: ['Odds', 'With Shiny Charm', 'Charm + Sparkling Lv3 + 60 battled'],
    rows: [['Event outbreak (60+ defeated)', '1 in 174', '1 in 160', '1 in 144'], ['Mass outbreak (60+ defeated)', '1 in 1,365', '1 in 819', '1 in 512'], ['Masuda method', '1 in 683', '1 in 512', '–'], ['Sandwich, Sparkling Power Lv1', '1 in 2,048', '1 in 1,024', '–'], ['Sandwich, Sparkling Power Lv2', '1 in 1,365', '1 in 819', '–'], ['Sandwich, Sparkling Power Lv3', '1 in 1,024', '1 in 683', '–'], ['Picnic breeding', B, '1 in 2,048', '–'], ['Tera Raid', '1 in 4,103', '1 in 4,103', '–'], ['Base odds', '1 in 4,096', '1 in 1,365', '–']],
    notes: ['Event (distribution) outbreaks can have boosted shiny odds.', 'The breeding bug applies to Masuda and picnic breeding too, since you can breed several at once at a picnic.']
  },
  plza: {
    cols: ['Odds', 'With Shiny Charm'],
    rows: [['Hyperspace Sparkling Power Lv1', '1 in 2,048', '1 in 819'], ['Hyperspace Sparkling Power Lv2', '1 in 1,365', '1 in 683'], ['Hyperspace Sparkling Power Lv3', '1 in 1,024', '1 in 585'], ['Fossil revive', B, B], ['Map reset', '–', '–'], ['Base odds', '1 in 4,096', '1 in 1,024']],
    notes: ['In the Mega Dimension DLC the Sparkling Power only applies to the donut\'s typing. Level 3 guarantees one shiny of that type when it first spawns in the Dimension.', 'Map resets are the most common way to hunt: bench reset (sleep on benches), fast travel reset, door reset (walk in and out), and teleporter reset (Lysandre Labs).']
  }
};

/** Games in the guide that are not in the Odds tool (no shinies of their own, so no odds to calculate). */
export const EXTRA_GAMES = [{ id: 'rgy', label: 'Red / Green / Yellow', era: 'Generation 1' }];
