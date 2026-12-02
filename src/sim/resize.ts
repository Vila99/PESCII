import { DECOR_DEFS } from './decor';
import { plantWidth } from './plants';
import { spriteWidth } from './fish';
import { clamp, floorY, SURFACE_Y, waterRight, WATER_LEFT, type Dims } from './geometry';
import type { World } from './world';

/** Adapta el mundo a nuevas medidas: x proporcional; lo apoyado en el fondo, al nuevo fondo. */
export function resizeWorld(world: World, dims: Dims): void {
  if (world.width === dims.width && world.height === dims.height) return;
  const oldRight = waterRight(world);
  const oldFloor = floorY(world);
  world.width = dims.width;
  world.height = dims.height;
  const newRight = waterRight(world);
  const newFloor = floorY(world);
  const sx = (x: number) => WATER_LEFT + ((x - WATER_LEFT) * (newRight - WATER_LEFT)) / (oldRight - WATER_LEFT);
  const sy = (y: number) => SURFACE_Y + ((y - SURFACE_Y) * (newFloor - SURFACE_Y)) / (oldFloor - SURFACE_Y);
  const dy = newFloor - oldFloor;

  for (const f of world.fish) {
    const w = spriteWidth(f, world.animTime);
    f.x = clamp(sx(f.x), WATER_LEFT, newRight - w + 1);
    f.y = clamp(sy(f.y), SURFACE_Y, newFloor);
    f.tx = clamp(sx(f.tx), WATER_LEFT, newRight - w + 1);
    f.ty = clamp(sy(f.ty), SURFACE_Y, newFloor);
  }
  for (const d of world.decor) {
    d.x = Math.round(clamp(sx(d.x), WATER_LEFT, newRight - DECOR_DEFS[d.kind].width + 1));
  }
  for (const p of world.plants) {
    p.x = Math.round(clamp(sx(p.x), WATER_LEFT, newRight - plantWidth(p) + 1));
  }
  for (const e of world.eggs) {
    e.x = clamp(sx(e.x), WATER_LEFT, newRight);
    e.y = clamp(e.y + dy, SURFACE_Y, newFloor);
  }
  for (const p of world.pellets) {
    p.x = clamp(sx(p.x), WATER_LEFT, newRight);
    p.y = p.onFloor ? newFloor : clamp(sy(p.y), SURFACE_Y, newFloor);
  }
  for (const b of world.bubbles) {
    b.x = clamp(sx(b.x), WATER_LEFT, newRight);
    b.y = clamp(sy(b.y), SURFACE_Y, newFloor);
  }
}
