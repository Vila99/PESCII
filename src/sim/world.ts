import type { Decor, DecorKind } from './decor';
import { makeFish, type Fish } from './fish';
import { randomGenes, type Genes } from './genetics';
import { FLOOR_Y, SURFACE_Y, WATER_LEFT, WATER_RIGHT } from './geometry';
import { randomName } from './names';
import { Rng } from './rng';
import { SPECIES, SPECIES_IDS, lifespanMs, type SpeciesId } from './species';
import { addDays, dayKey } from './time';

export const FORMAT_VERSION = 1;
export const POP_LIMIT = 28;
export const LOG_LIMIT = 50;

export interface Egg {
  id: number;
  species: SpeciesId;
  genes: Genes;
  parents: [string, string];
  x: number;
  y: number;
  hatchInMs: number;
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
  rngState: number;
  nextId: number;
  fish: Fish[];
  eggs: Egg[];
  decor: Decor[];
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
  /** Reloj de animación en segundos (solo avanza con la pestaña visible). */
  animTime: number;
}

export function newId(world: World): number {
  return world.nextId++;
}

export function addLog(world: World, t: number, kind: LogKind, text: string): void {
  world.log.unshift({ t, kind, text });
  if (world.log.length > LOG_LIMIT) world.log.length = LOG_LIMIT;
}

/** Peces vivos que cuentan para el límite (sin depredador ni los que se despiden). */
export function population(world: World): number {
  return world.fish.filter((f) => !f.departing && !SPECIES[f.species].predator).length;
}

export function zoneBounds(id: SpeciesId): { top: number; bottom: number } {
  const sp = SPECIES[id];
  if (sp.bottomDweller) return { top: FLOOR_Y, bottom: FLOOR_Y };
  const span = FLOOR_Y - 1 - SURFACE_Y;
  return { top: SURFACE_Y + sp.zone[0] * span, bottom: SURFACE_Y + sp.zone[1] * span };
}

export function randomPointInZone(id: SpeciesId, rng: Rng, width: number): { x: number; y: number } {
  const { top, bottom } = zoneBounds(id);
  return { x: rng.range(WATER_LEFT, WATER_RIGHT - width + 1), y: rng.range(top, bottom) };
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

export const DEFAULT_DECOR: Array<[DecorKind, number]> = [
  ['plant', 6], ['rock', 14], ['cave', 24], ['plant', 40], ['anemone', 50],
  ['plant', 64], ['chest', 76], ['rock', 88], ['plant', 100], ['plant', 110],
];

export function createInitialWorld(now: number, seed: number): World {
  const rng = new Rng(seed);
  const world: World = {
    formatVersion: FORMAT_VERSION,
    rngState: 0,
    nextId: 1,
    fish: [],
    eggs: [],
    decor: [],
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
    animTime: 0,
  };
  for (const [kind, x] of DEFAULT_DECOR) world.decor.push({ id: newId(world), kind, x });
  for (const id of SPECIES_IDS) {
    const sp = SPECIES[id];
    const count = sp.predator ? 1 : 2;
    for (let i = 0; i < count; i++) {
      const genes = randomGenes(sp, rng);
      const pos = randomPointInZone(id, rng, sp.sprites.adult.length);
      spawnFish(world, rng, id, genes, lifespanMs(id) * 0.4, pos, null);
    }
  }
  addLog(world, now, 'info', 'Tu pecera está lista. ¡Bienvenido!');
  world.rngState = rng.state;
  return world;
}
