import { floorY, type Dims } from './geometry';

export type DecorKind = 'plant' | 'cave' | 'anemone' | 'chest' | 'rock';

/** `x` es la columna izquierda; la pieza apoya en floorY. */
export interface Decor {
  id: number;
  kind: DecorKind;
  x: number;
}

export interface DecorDef {
  width: number;
  height: number;
  /** Cuántos peces pueden esconderse a la vez (0 = no es escondite). */
  capacity: number;
}

export const DECOR_DEFS: Record<DecorKind, DecorDef> = {
  plant: { width: 3, height: 8, capacity: 3 },
  cave: { width: 11, height: 4, capacity: 8 },
  anemone: { width: 8, height: 3, capacity: 3 },
  chest: { width: 7, height: 3, capacity: 0 },
  rock: { width: 6, height: 2, capacity: 2 },
};

export function decorTop(world: Dims, d: Decor): number {
  return floorY(world) - DECOR_DEFS[d.kind].height + 1;
}

export function decorCenter(world: Dims, d: Decor): { x: number; y: number } {
  const def = DECOR_DEFS[d.kind];
  return { x: d.x + (def.width - 1) / 2, y: floorY(world) - (def.height - 1) / 2 };
}

export function decorContains(world: Dims, d: Decor, cx: number, cy: number): boolean {
  const def = DECOR_DEFS[d.kind];
  return cx >= d.x && cx < d.x + def.width && cy >= decorTop(world, d) && cy <= floorY(world);
}
