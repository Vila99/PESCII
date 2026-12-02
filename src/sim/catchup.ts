import { spriteWidth } from './fish';
import { WATER_LEFT, clamp, floorY, waterRight } from './geometry';
import { emptySummary, stepLife, type LifeSummary } from './lifecycle';
import type { Rng } from './rng';
import { DAY, MINUTE } from './time';
import { zoneBounds, type World } from './world';

export const CATCHUP_STEP_MS = 5 * MINUTE;
export const PELLET_SETTLE_MS = 10 * MINUTE;
export const CATCHUP_MAX_MS = 60 * DAY;

export interface CatchupSummary extends LifeSummary {
  elapsedMs: number;
  dirtBefore: number;
  dirtAfter: number;
}

export function catchUp(world: World, now: number, rng: Rng): CatchupSummary {
  const summary: CatchupSummary = { ...emptySummary(), elapsedMs: 0, dirtBefore: world.dirt, dirtAfter: world.dirt };
  if (now <= world.lastSimulatedAt) {
    world.lastSimulatedAt = now;
    return summary;
  }
  let remaining = Math.min(now - world.lastSimulatedAt, CATCHUP_MAX_MS);
  if (remaining >= PELLET_SETTLE_MS) {
    for (const p of world.pellets) {
      if (!p.onFloor) {
        p.onFloor = true;
        p.y = floorY(world);
      }
    }
  }
  summary.elapsedMs = remaining;
  let t = now - remaining;
  while (remaining > 0) {
    const step = Math.min(CATCHUP_STEP_MS, remaining);
    t += step;
    stepLife(world, step, t, rng, summary);
    remaining -= step;
  }
  settle(world);
  world.lastSimulatedAt = now;
  summary.dirtAfter = world.dirt;
  return summary;
}

/** Deja el mundo listo para animar, sin consumir el RNG (así el catch-up es divisible). */
function settle(world: World): void {
  world.fish = world.fish.filter((f) => !f.departing);
  for (const f of world.fish) {
    const { top, bottom } = zoneBounds(world, f.species);
    const w = spriteWidth(f, world.animTime);
    f.x = clamp(f.x, WATER_LEFT, waterRight(world) - w + 1);
    f.y = clamp(f.y, top, bottom);
    f.mode = 'wander';
    f.tx = f.x;
    f.ty = f.y;
    f.hidden = false;
    f.hideTarget = null;
    f.scaredUntil = 0;
  }
  world.bubbles = [];
}
