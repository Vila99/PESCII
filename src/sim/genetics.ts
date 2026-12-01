export type Pattern = 'solid' | 'stripes' | 'spots';
export type Trait = 'timid' | 'glutton' | 'curious' | 'lazy';
export type Rare = 'none' | 'albino' | 'golden' | 'offrange';

export interface Genes {
  hue: number;
  hue2: number;
  pattern: Pattern;
  trait: Trait;
  rare: Rare;
}
