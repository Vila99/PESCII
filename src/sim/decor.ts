import { floorY, type Dims } from './geometry';

export type DecorKind = 'castle' | 'shipwreck' | 'arch' | 'stoneS' | 'stoneM' | 'stoneL' | 'diver' | 'chest' | 'anemone';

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
  /** Escondites relativos a la esquina superior izquierda del dibujo. */
  hideSpots: Array<{ dx: number; dy: number }>;
}

export const DECOR_DEFS: Record<DecorKind, DecorDef> = {
  castle: { width: 24, height: 9, capacity: 10, hideSpots: [{ dx: 11, dy: 7 }, { dx: 6, dy: 6 }, { dx: 19, dy: 5 }] },
  shipwreck: { width: 30, height: 8, capacity: 8, hideSpots: [{ dx: 18, dy: 6 }, { dx: 11, dy: 4 }, { dx: 16, dy: 4 }] },
  arch: { width: 20, height: 8, capacity: 3, hideSpots: [{ dx: 3, dy: 6 }, { dx: 16, dy: 6 }] },
  stoneS: { width: 3, height: 1, capacity: 0, hideSpots: [] },
  stoneM: { width: 6, height: 2, capacity: 1, hideSpots: [{ dx: 2, dy: 1 }] },
  stoneL: { width: 9, height: 3, capacity: 2, hideSpots: [{ dx: 4, dy: 2 }] },
  diver: { width: 9, height: 8, capacity: 0, hideSpots: [] },
  chest: { width: 11, height: 5, capacity: 2, hideSpots: [{ dx: 5, dy: 3 }] },
  anemone: { width: 8, height: 3, capacity: 3, hideSpots: [{ dx: 3, dy: 1 }] },
};

export const DECOR_NAMES: Record<DecorKind, string> = {
  castle: 'el castillo', shipwreck: 'el barco hundido', arch: 'el arco de roca',
  stoneS: 'una piedra', stoneM: 'una piedra', stoneL: 'una roca grande',
  diver: 'el buzo', chest: 'el cofre', anemone: 'la anémona',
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
