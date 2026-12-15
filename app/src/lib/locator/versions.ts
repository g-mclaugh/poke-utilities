/** Version tags shared by every Locator view. The class matches a color in global.css (.vtag.<cls>). */
export type VKey = 'sword' | 'shield' | 'pikachu' | 'eevee' | 'bd' | 'sp' | 'scarlet' | 'violet'
  | 'gold' | 'silver' | 'crystal' | 'ruby' | 'sapphire' | 'emerald' | 'firered' | 'leafgreen' | 'diamond' | 'pearl' | 'platinum'
  | 'heartgold' | 'soulsilver' | 'black' | 'white' | 'black2' | 'white2' | 'x' | 'y' | 'omegaruby' | 'alphasapphire'
  | 'sun' | 'moon' | 'ultrasun' | 'ultramoon';
export const VERSION_NAME: Record<VKey, string> = {
  sword: 'Sword', shield: 'Shield', pikachu: 'Pikachu', eevee: 'Eevee', bd: 'Brilliant Diamond', sp: 'Shining Pearl', scarlet: 'Scarlet', violet: 'Violet',
  gold: 'Gold', silver: 'Silver', crystal: 'Crystal', ruby: 'Ruby', sapphire: 'Sapphire', emerald: 'Emerald', firered: 'FireRed', leafgreen: 'LeafGreen',
  diamond: 'Diamond', pearl: 'Pearl', platinum: 'Platinum', heartgold: 'HeartGold', soulsilver: 'SoulSilver', black: 'Black', white: 'White',
  black2: 'Black 2', white2: 'White 2', x: 'X', y: 'Y', omegaruby: 'Omega Ruby', alphasapphire: 'Alpha Sapphire', sun: 'Sun', moon: 'Moon',
  ultrasun: 'Ultra Sun', ultramoon: 'Ultra Moon'
};
