import { decorContains, type Decor } from './decor';
import { spriteWidth, type Fish } from './fish';
import type { World } from './world';

/** Pez visible cuyo sprite ocupa la celda (cx, cy). El último dibujado gana. */
export function fishAt(world: World, cx: number, cy: number): Fish | null {
  for (let i = world.fish.length - 1; i >= 0; i--) {
    const f = world.fish[i];
    if (f.hidden) continue;
    const fx = Math.round(f.x);
    const fy = Math.round(f.y);
    if (cy === fy && cx >= fx && cx < fx + spriteWidth(f, world.animTime)) return f;
  }
  return null;
}

export function decorAt(world: World, cx: number, cy: number): Decor | null {
  for (let i = world.decor.length - 1; i >= 0; i--) {
    if (decorContains(world, world.decor[i], cx, cy)) return world.decor[i];
  }
  return null;
}
