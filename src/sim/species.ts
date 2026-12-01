import { DAY } from './time';

export type SpeciesId = 'guppy' | 'clownfish' | 'angelfish' | 'pufferfish' | 'shrimp' | 'snail' | 'swordfish';
export type Stage = 'fry' | 'juvenile' | 'adult' | 'elder';

export interface ColorSpec {
  hueCenter: number;
  /** Desviación máxima del tono; >= 180 significa sin restricción. */
  hueSpread: number;
  sat: number;
  light: number;
}

/** Sprite mirando a la derecha. Máscara: '1' color primario, '2' secundario, '0' ojo. */
export interface Glyph {
  text: string;
  mask: string;
}

export interface SpeciesDef {
  id: SpeciesId;
  name: string;
  lifespanDays: number;
  /** Celdas por segundo (adulto). */
  speed: number;
  /** Franja vertical como fracción del agua: 0 = superficie, 1 = fondo. */
  zone: [number, number];
  bottomDweller: boolean;
  predator: boolean;
  schooling: boolean;
  home: 'anemone' | null;
  cleaner: boolean;
  clutch: [number, number];
  appetite: number;
  primary: ColorSpec;
  secondary: ColorSpec;
  sprites: Record<Stage, string>;
  masks: Record<Stage, string>;
  inflated?: Glyph;
}

function stages(fry: Glyph, juvenile: Glyph, adult: Glyph) {
  return {
    sprites: { fry: fry.text, juvenile: juvenile.text, adult: adult.text, elder: adult.text },
    masks: { fry: fry.mask, juvenile: juvenile.mask, adult: adult.mask, elder: adult.mask },
  };
}

const g = (text: string, mask: string): Glyph => ({ text, mask });

export const SPECIES: Record<SpeciesId, SpeciesDef> = {
  guppy: {
    id: 'guppy', name: 'Guppy', lifespanDays: 21, speed: 8, zone: [0, 0.45],
    bottomDweller: false, predator: false, schooling: true, home: null, cleaner: false,
    clutch: [2, 4], appetite: 1.2,
    primary: { hueCenter: 0, hueSpread: 180, sat: 85, light: 60 },
    secondary: { hueCenter: 0, hueSpread: 180, sat: 90, light: 65 },
    ...stages(g('>', '1'), g('<>', '21'), g('><>', '221')),
  },
  clownfish: {
    id: 'clownfish', name: 'Pez payaso', lifespanDays: 35, speed: 5, zone: [0.5, 1],
    bottomDweller: false, predator: false, schooling: false, home: 'anemone', cleaner: false,
    clutch: [1, 3], appetite: 1,
    primary: { hueCenter: 25, hueSpread: 8, sat: 95, light: 55 },
    secondary: { hueCenter: 0, hueSpread: 180, sat: 0, light: 95 },
    ...stages(g('°>', '01'), g('>((°>', '21101'), g('><(((°>', '2212101')),
  },
  angelfish: {
    id: 'angelfish', name: 'Pez ángel', lifespanDays: 49, speed: 3.5, zone: [0.25, 0.7],
    bottomDweller: false, predator: false, schooling: false, home: null, cleaner: false,
    clutch: [1, 2], appetite: 0.8,
    primary: { hueCenter: 210, hueSpread: 15, sat: 80, light: 60 },
    secondary: { hueCenter: 50, hueSpread: 10, sat: 90, light: 60 },
    ...stages(g('°>', '01'), g('{|°>', '1201'), g('>{|°>', '21201')),
  },
  pufferfish: {
    id: 'pufferfish', name: 'Pez globo', lifespanDays: 42, speed: 2.5, zone: [0.5, 0.9],
    bottomDweller: false, predator: false, schooling: false, home: null, cleaner: false,
    clutch: [1, 2], appetite: 0.8,
    primary: { hueCenter: 55, hueSpread: 8, sat: 90, light: 62 },
    secondary: { hueCenter: 30, hueSpread: 10, sat: 60, light: 40 },
    ...stages(g('°)', '01'), g('(:°)', '1201'), g('>(:°)', '21201')),
    inflated: g('({°O°})', '1201021'),
  },
  shrimp: {
    id: 'shrimp', name: 'Gamba', lifespanDays: 28, speed: 2, zone: [1, 1],
    bottomDweller: true, predator: false, schooling: false, home: null, cleaner: true,
    clutch: [2, 3], appetite: 1,
    primary: { hueCenter: 5, hueSpread: 10, sat: 85, light: 55 },
    secondary: { hueCenter: 20, hueSpread: 10, sat: 80, light: 70 },
    ...stages(g(',', '1'), g(';\\', '11'), g(',;\\', '211')),
  },
  snail: {
    id: 'snail', name: 'Caracol', lifespanDays: 42, speed: 0.6, zone: [0, 1],
    bottomDweller: false, predator: false, schooling: false, home: null, cleaner: true,
    clutch: [1, 2], appetite: 1,
    primary: { hueCenter: 30, hueSpread: 10, sat: 50, light: 40 },
    secondary: { hueCenter: 35, hueSpread: 10, sat: 35, light: 65 },
    ...stages(g('@', '1'), g('@_', '12'), g('@_', '12')),
  },
  swordfish: {
    id: 'swordfish', name: 'Pez espada', lifespanDays: 56, speed: 4, zone: [0.1, 0.8],
    bottomDweller: false, predator: true, schooling: false, home: null, cleaner: false,
    clutch: [0, 0], appetite: 0.6,
    primary: { hueCenter: 210, hueSpread: 10, sat: 8, light: 70 },
    secondary: { hueCenter: 215, hueSpread: 10, sat: 20, light: 50 },
    ...stages(g('°>-', '012'), g('>(°>==-', '2101222'), g('><((°>===-', '2211012222')),
  },
};

export const SPECIES_IDS: SpeciesId[] = ['guppy', 'clownfish', 'angelfish', 'pufferfish', 'shrimp', 'snail', 'swordfish'];

export function stageForFraction(frac: number): Stage {
  if (frac < 0.15) return 'fry';
  if (frac < 0.35) return 'juvenile';
  if (frac < 0.85) return 'adult';
  return 'elder';
}

export function lifespanMs(id: SpeciesId): number {
  return SPECIES[id].lifespanDays * DAY;
}
