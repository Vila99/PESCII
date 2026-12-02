import { SURFACE_Y, WATER_LEFT, clamp, floorY, waterRight } from './geometry';
import type { Rng } from './rng';
import { addDays, dayKey } from './time';
import { addLog, newId, type World } from './world';

/** Cierra los días naturales completos pendientes: cada día sin comida divide la racha a la mitad. */
export function updateStreak(world: World, now: number): void {
  const today = dayKey(now);
  let d = world.streakCheckedDay;
  while (addDays(d, 1) < today) {
    d = addDays(d, 1);
    if (world.lastFedDay !== d) world.streak = Math.floor(world.streak / 2);
  }
  world.streakCheckedDay = d;
}

export function canFeed(world: World, now: number): boolean {
  return world.lastFedDay !== dayKey(now);
}

export function feed(world: World, now: number, rng: Rng, atX?: number): boolean {
  if (!canFeed(world, now)) return false;
  updateStreak(world, now);
  const cx = atX ?? world.width / 2;
  const n = rng.int(20, 30);
  for (let i = 0; i < n; i++) {
    world.pellets.push({
      id: newId(world),
      x: clamp(cx + rng.range(-6, 6), WATER_LEFT + 1, waterRight(world) - 1),
      y: SURFACE_Y + rng.range(0, 1),
      vy: rng.range(1.5, 3),
      phase: rng.range(0, Math.PI * 2),
      onFloor: false,
      floorAgeMs: 0,
    });
  }
  world.lastFedDay = dayKey(now);
  world.streak += 1;
  addLog(world, now, 'care', `Les diste de comer (racha ♥ ${world.streak})`);
  return true;
}

export function canClean(world: World, now: number): boolean {
  return world.lastCleanedDay !== dayKey(now);
}

export function clean(world: World, now: number): boolean {
  if (!canClean(world, now)) return false;
  world.dirt = Math.max(0, world.dirt - 50);
  world.lastCleanedDay = dayKey(now);
  addLog(world, now, 'care', 'Limpiaste la pecera');
  return true;
}

/** Caída animada de las escamas (reloj de animación). */
export function stepPellets(world: World, dtSec: number): void {
  for (const p of world.pellets) {
    if (p.onFloor) continue;
    p.y += p.vy * dtSec;
    p.x = clamp(p.x + Math.sin(world.animTime * 2 + p.phase) * 0.6 * dtSec, WATER_LEFT, waterRight(world));
    if (p.y >= floorY(world)) {
      p.y = floorY(world);
      p.onFloor = true;
    }
  }
}
