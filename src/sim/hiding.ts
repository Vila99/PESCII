import { DECOR_DEFS, decorTop } from './decor';
import { floorY } from './geometry';
import { plantHeight, plantHideCapacity, plantWidth } from './plants';
import type { World } from './world';

export interface HideSpot {
  id: number;
  source: 'decor' | 'plant';
  kind: string;
  x: number;
  y: number;
  capacity: number;
}

/** Puntos de escondite de todas las piezas con capacidad (las plantas se añaden en la Task 4). */
export function hideSpots(world: World): HideSpot[] {
  const out: HideSpot[] = [];
  for (const d of world.decor) {
    const def = DECOR_DEFS[d.kind];
    if (def.capacity <= 0 || def.hideSpots.length === 0) continue;
    const s = def.hideSpots[0];
    out.push({ id: d.id, source: 'decor', kind: d.kind, x: d.x + s.dx, y: decorTop(world, d) + s.dy, capacity: def.capacity });
  }
  for (const p of world.plants) {
    const capacity = plantHideCapacity(p);
    if (capacity <= 0) continue;
    out.push({ id: p.id, source: 'plant', kind: p.kind, x: p.x + (plantWidth(p) - 1) / 2, y: floorY(world) - plantHeight(p) / 2, capacity });
  }
  return out;
}

/** Zonas donde se pegan los huevos: piedras medianas y grandes (y plantas desde la Task 4). */
export function eggAnchors(world: World): Array<{ x0: number; x1: number; y0: number; y1: number; ownerId: number }> {
  const stones = world.decor
    .filter((d) => d.kind === 'stoneM' || d.kind === 'stoneL')
    .map((d) => {
      const def = DECOR_DEFS[d.kind];
      return { x0: d.x, x1: d.x + def.width - 1, y0: decorTop(world, d), y1: decorTop(world, d) + def.height - 1, ownerId: d.id };
    });
  const plants = world.plants
    .filter((p) => p.kind !== 'moss')
    .map((p) => ({ x0: p.x, x1: p.x + plantWidth(p) - 1, y0: floorY(world) - plantHeight(p) + 1, y1: floorY(world), ownerId: p.id }));
  return [...stones, ...plants];
}
