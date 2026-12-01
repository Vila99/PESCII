import { catchUp } from '../sim/catchup';
import { Rng } from '../sim/rng';
import { tickWorld } from '../sim/tick';
import type { World } from '../sim/world';

/** Ejecuta el mundo sobre una copia para detectar guardados válidos pero rotos. */
export function dryRun(world: World): string | null {
  try {
    const clone = structuredClone(world);
    const rng = new Rng(clone.rngState);
    catchUp(clone, clone.lastSimulatedAt + 1, rng);
    tickWorld(clone, 1 / 30, clone.lastSimulatedAt + 34, rng);
    return null;
  } catch (e) {
    return (e as Error).message || 'Error desconocido';
  }
}
