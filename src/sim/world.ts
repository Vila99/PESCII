import { emptyBestiary, type Bestiary } from './bestiary';
import type { Decor } from './decor';
import { makeFish, type Fish } from './fish';
import { randomGenes, type Genes } from './genetics';
import { newId } from './ids';
import { BASE_DIMS, SURFACE_Y, WATER_LEFT, floorY, waterArea, waterRight, type Dims } from './geometry';
import { layoutDecor, layoutPlants } from './layout';
import type { Plant } from './plants';
import { randomName } from './names';
import { Rng } from './rng';
import { SPECIES, SPECIES_IDS, lifespanMs, type SpeciesId } from './species';
import { addDays, dayKey } from './time';

export const FORMAT_VERSION = 3;
export const LOG_LIMIT = 50;

export interface Egg {
  id: number;
  species: SpeciesId;
  genes: Genes;
  parents: [string, string];
  x: number;
  y: number;
  hatchInMs: number;
  /** Pieza o planta a la que está pegado (null = suelto). */
  ownerId: number | null;
}

export interface Pellet {
  id: number;
  x: number;
  y: number;
  vy: number;
  phase: number;
  onFloor: boolean;
  floorAgeMs: number;
}

export interface Bubble {
  x: number;
  y: number;
  vy: number;
  phase: number;
}

export type LogKind = 'birth' | 'farewell' | 'rare' | 'arrival' | 'scare' | 'care' | 'info';

export interface LogEntry {
  t: number;
  kind: LogKind;
  text: string;
}

export type PredatorMode = 'patrol' | 'hunt' | 'circle' | 'rest' | 'sleep';

export interface PredatorState {
  mode: PredatorMode;
  targetId: number | null;
  /** Segundos restantes del modo actual. */
  timer: number;
}

export interface World {
  formatVersion: number;
  width: number;
  height: number;
  rngState: number;
  nextId: number;
  fish: Fish[];
  eggs: Egg[];
  decor: Decor[];
  plants: Plant[];
  plantAccumMs: number;
  journalReadAt: number;
  pellets: Pellet[];
  bubbles: Bubble[];
  dirt: number;
  lastSimulatedAt: number;
  lastFedDay: string | null;
  lastCleanedDay: string | null;
  streak: number;
  /** Último día natural cuya racha ya se evaluó. */
  streakCheckedDay: string;
  lightOn: boolean;
  log: LogEntry[];
  breedAccumMs: Partial<Record<SpeciesId, number>>;
  arrivalInMs: Partial<Record<SpeciesId, number>>;
  predator: PredatorState;
  chestTimer: number;
  chestOpenUntil: number;
  diverTimer: number;
  /** Reloj de animación en segundos (solo avanza con la pestaña visible). */
  animTime: number;
  bestiary: Bestiary;
}

export { newId };

export function addLog(world: World, t: number, kind: LogKind, text: string): void {
  world.log.unshift({ t, kind, text });
  if (world.log.length > LOG_LIMIT) world.log.length = LOG_LIMIT;
}

/** Peces vivos que cuentan para el límite (sin depredador ni los que se despiden). */
export function population(world: World): number {
  return world.fish.filter((f) => !f.departing && !SPECIES[f.species].predator).length;
}

export function popLimit(world: Dims): number {
  return Math.round((28 * waterArea(world)) / waterArea(BASE_DIMS));
}

export function zoneBounds(dims: Dims, id: SpeciesId): { top: number; bottom: number } {
  const sp = SPECIES[id];
  if (sp.bottomDweller) return { top: floorY(dims), bottom: floorY(dims) };
  const span = floorY(dims) - 1 - SURFACE_Y;
  return { top: SURFACE_Y + sp.zone[0] * span, bottom: SURFACE_Y + sp.zone[1] * span };
}

export function randomPointInZone(dims: Dims, id: SpeciesId, rng: Rng, width: number): { x: number; y: number } {
  const { top, bottom } = zoneBounds(dims, id);
  return { x: rng.range(WATER_LEFT, waterRight(dims) - width + 1), y: rng.range(top, bottom) };
}

export function spawnFish(
  world: World,
  rng: Rng,
  species: SpeciesId,
  genes: Genes,
  ageMs: number,
  pos: { x: number; y: number },
  parents: [string, string] | null,
): Fish {
  const f = makeFish({
    id: newId(world), name: randomName(rng), species, genes, parents, ageMs, hunger: 30, x: pos.x, y: pos.y,
  });
  world.fish.push(f);
  return f;
}

export function createInitialWorld(now: number, seed: number, dims: Dims = BASE_DIMS): World {
  const rng = new Rng(seed);
  const world: World = {
    formatVersion: FORMAT_VERSION,
    width: dims.width,
    height: dims.height,
    rngState: 0,
    nextId: 1,
    fish: [],
    eggs: [],
    decor: [],
    plants: [],
    plantAccumMs: 0,
    journalReadAt: now,
    pellets: [],
    bubbles: [],
    dirt: 0,
    lastSimulatedAt: now,
    lastFedDay: null,
    lastCleanedDay: null,
    streak: 0,
    streakCheckedDay: addDays(dayKey(now), -1),
    lightOn: false,
    log: [],
    breedAccumMs: {},
    arrivalInMs: {},
    predator: { mode: 'patrol', targetId: null, timer: 90 },
    chestTimer: 10,
    chestOpenUntil: 0,
    diverTimer: 4,
    animTime: 0,
    bestiary: emptyBestiary(now),
  };
  world.decor = layoutDecor(world, rng);
  world.plants = layoutPlants(world, rng);
  for (const id of SPECIES_IDS) {
    const sp = SPECIES[id];
    const count = sp.predator ? 1 : 2;
    for (let i = 0; i < count; i++) {
      const genes = randomGenes(sp, rng);
      const pos = randomPointInZone(world, id, rng, sp.sprites.adult.length);
      spawnFish(world, rng, id, genes, lifespanMs(id) * 0.4, pos, null);
    }
  }
  addLog(world, now, 'info', 'Tu pecera está lista. ¡Bienvenido!');
  world.rngState = rng.state;
  return world;
}
