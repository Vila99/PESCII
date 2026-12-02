import { decorCenter, decorTop } from './decor';
import { SURFACE_Y, floorY } from './geometry';
import { plantHeight, plantWidth } from './plants';
import type { Rng } from './rng';
import type { World } from './world';

function bubble(world: World, x: number, y: number, rng: Rng): void {
  world.bubbles.push({ x, y, vy: rng.range(2, 4), phase: rng.range(0, Math.PI * 2) });
}

/** Cofre que se abre y burbujas que suben (puramente decorativo). */
export function stepAmbient(world: World, dt: number, rng: Rng): void {
  const t = world.animTime;
  const chest = world.decor.find((d) => d.kind === 'chest');
  if (chest) {
    const cx = decorCenter(world, chest).x;
    world.chestTimer -= dt;
    if (world.chestTimer <= 0) {
      world.chestOpenUntil = t + 3;
      world.chestTimer = rng.range(20, 45);
      const n = rng.int(6, 10);
      for (let i = 0; i < n; i++) bubble(world, cx + rng.range(-1, 1), decorTop(world, chest) - rng.range(0, 2), rng);
    } else if (world.chestOpenUntil > t && rng.chance(dt * 3)) {
      bubble(world, cx, decorTop(world, chest) - 1, rng);
    }
  }
  const diver = world.decor.find((d) => d.kind === 'diver');
  if (diver) {
    world.diverTimer -= dt;
    if (world.diverTimer <= 0) {
      world.diverTimer = rng.range(3, 6);
      const n = rng.int(3, 5);
      for (let i = 0; i < n; i++) bubble(world, diver.x + 4 + rng.range(-0.5, 0.5), decorTop(world, diver) + 1 - rng.range(0, 1.5), rng);
    }
  }
  for (const p of world.plants) {
    if (p.kind !== 'kelp' || p.growth <= 0.5 || !rng.chance(dt * 0.04)) continue;
    bubble(world, p.x + Math.floor((plantWidth(p) - 1) / 2), floorY(world) - plantHeight(p), rng);
  }
  for (const b of world.bubbles) {
    b.y -= b.vy * dt;
    b.x += Math.sin(t * 3 + b.phase) * 0.5 * dt;
  }
  world.bubbles = world.bubbles.filter((b) => b.y >= SURFACE_Y);
}
