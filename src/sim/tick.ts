import { stepAmbient } from './ambient';
import { stepBehavior, type SimContext } from './behavior';
import { stepPellets } from './feeding';
import { stepLife } from './lifecycle';
import { stepPredator } from './predator';
import type { Rng } from './rng';
import { isNight } from './time';
import type { World } from './world';

/** Un fotograma: reloj de vida (real) + reloj de animación. */
export function tickWorld(world: World, dtSec: number, now: number, rng: Rng): void {
  const lifeDt = now - world.lastSimulatedAt;
  if (lifeDt > 0) {
    stepLife(world, lifeDt, now, rng);
    world.lastSimulatedAt = now;
  }
  world.animTime += dtSec;
  const ctx: SimContext = { now, rng, night: isNight(now) && !world.lightOn };
  stepPellets(world, dtSec);
  stepBehavior(world, dtSec, ctx);
  stepPredator(world, dtSec, ctx);
  stepAmbient(world, dtSec, rng);
}
