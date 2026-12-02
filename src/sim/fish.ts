import type { Genes } from './genetics';
import { SPECIES, lifespanMs, stageForFraction, type Glyph, type SpeciesId, type Stage } from './species';

export type FishMode = 'wander' | 'pause' | 'eat' | 'flee' | 'hide' | 'sleep' | 'depart';

export interface Fish {
  id: number;
  name: string;
  species: SpeciesId;
  genes: Genes;
  parents: [string, string] | null;
  /** Progreso de vida en ms (se detiene con hambre >= 80). */
  ageMs: number;
  hunger: number;
  /** Columna izquierda del sprite y fila. */
  x: number;
  y: number;
  facing: 1 | -1;
  mode: FishMode;
  tx: number;
  ty: number;
  /** Segundos de animTime hasta los que dura una pausa. */
  modeUntil: number;
  hideTarget: number | null;
  hidden: boolean;
  scaredUntil: number;
  inflatedUntil: number;
  departing: boolean;
}

export function lifeFraction(f: Fish): number {
  return f.ageMs / lifespanMs(f.species);
}

export function stageOf(f: Fish): Stage {
  return stageForFraction(lifeFraction(f));
}

export function isInflated(f: Fish, animTime: number): boolean {
  return SPECIES[f.species].inflated !== undefined && f.inflatedUntil > animTime;
}

/** Sprite actual mirando a la derecha (el render lo refleja si facing = -1). */
export function currentSprite(f: Fish, animTime: number): Glyph {
  const sp = SPECIES[f.species];
  if (sp.inflated && isInflated(f, animTime)) return sp.inflated;
  const st = stageOf(f);
  return { text: sp.sprites[st], mask: sp.masks[st] };
}

export function spriteWidth(f: Fish, animTime: number): number {
  return currentSprite(f, animTime).text.length;
}

export interface NewFishParams {
  id: number;
  name: string;
  species: SpeciesId;
  genes: Genes;
  parents: [string, string] | null;
  ageMs: number;
  hunger: number;
  x: number;
  y: number;
}

export function makeFish(p: NewFishParams): Fish {
  return {
    ...p,
    facing: 1,
    mode: 'wander',
    tx: p.x,
    ty: p.y,
    modeUntil: 0,
    hideTarget: null,
    hidden: false,
    scaredUntil: 0,
    inflatedUntil: 0,
    departing: false,
  };
}
