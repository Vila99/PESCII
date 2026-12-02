import { WATER_LEFT, waterRight, type Dims } from './geometry';
import { newId } from './ids';
import { footprints, nearestDecorName } from './layout';
import type { Rng } from './rng';
import { DAY, isNight } from './time';
import { addLog, type World } from './world';

export type PlantKind = 'kelp' | 'fern' | 'broadleaf' | 'moss';

export interface Plant {
  id: number;
  kind: PlantKind;
  /** Columna izquierda de la huella en el fondo. */
  x: number;
  seed: number;
  growth: number;
  maxHeight: number;
  maxWidth: number;
}

export interface PlantDef {
  name: string;
  heightRange: [number, number];
  widthRange: [number, number];
  daysToAdult: number;
  absorbPerDay: number;
  hides: boolean;
}

export const PLANT_DEFS: Record<PlantKind, PlantDef> = {
  kelp: { name: 'un alga', heightRange: [10, 22], widthRange: [3, 5], daysToAdult: 10, absorbPerDay: 0.4, hides: true },
  fern: { name: 'un helecho', heightRange: [6, 14], widthRange: [5, 9], daysToAdult: 12, absorbPerDay: 0.4, hides: true },
  broadleaf: { name: 'una planta de hoja ancha', heightRange: [4, 9], widthRange: [5, 9], daysToAdult: 14, absorbPerDay: 0.4, hides: true },
  moss: { name: 'musgo', heightRange: [1, 2], widthRange: [5, 15], daysToAdult: 7, absorbPerDay: 0.2, hides: false },
};

export const PLANT_KINDS: PlantKind[] = ['kelp', 'fern', 'broadleaf', 'moss'];

export function plantHeight(p: Plant): number {
  return Math.max(1, Math.round(p.growth * p.maxHeight));
}

export function plantWidth(p: Plant): number {
  return Math.max(1, Math.round(p.maxWidth * (0.4 + 0.6 * p.growth)));
}

export function plantHideCapacity(p: Plant): number {
  return PLANT_DEFS[p.kind].hides ? Math.floor(plantHeight(p) / 4) : 0;
}

export function plantLimit(world: Dims): number {
  return Math.floor(world.width / 6);
}

export function makePlant(world: World, rng: Rng, kind: PlantKind, x: number, growth: number): Plant {
  const def = PLANT_DEFS[kind];
  return {
    id: newId(world),
    kind,
    x,
    seed: rng.int(1, 2 ** 31 - 1),
    growth,
    maxHeight: rng.int(def.heightRange[0], def.heightRange[1]),
    maxWidth: rng.int(def.widthRange[0], def.widthRange[1]),
  };
}

function growthFactor(world: World, now: number): number {
  const clean = world.dirt < 30 ? 1.2 : world.dirt <= 60 ? 1 : 0.5;
  const light = isNight(now) && !world.lightOn ? 0.3 : 1;
  return clean * light;
}

export function plantAbsorbPerDay(world: World): number {
  return world.plants.reduce((s, p) => s + (p.growth >= 0.5 ? PLANT_DEFS[p.kind].absorbPerDay : 0), 0);
}

function juntoA(name: string): string {
  if (name === 'el fondo') return 'en el fondo';
  if (name.startsWith('el ')) return `junto al ${name.slice(3)}`;
  return `junto a ${name}`;
}

function trySprout(world: World, parent: Plant, now: number, rng: Rng): void {
  if (world.plants.length >= plantLimit(world)) return;
  const def = PLANT_DEFS[parent.kind];
  // Las dimensiones del hijo se fijan primero: su huella adulta decide si cabe.
  const child = makePlant(world, rng, parent.kind, 0, 0.05);
  const others = footprints(world);
  for (let attempt = 0; attempt < 5; attempt++) {
    const right = rng.chance(0.5);
    const gap = rng.int(0, 8);
    const x = right ? parent.x + parent.maxWidth + gap : parent.x - gap - child.maxWidth;
    const x1 = x + child.maxWidth - 1;
    if (x < WATER_LEFT || x1 > waterRight(world)) continue;
    if (others.some((f) => !(x1 < f.x0 || x > f.x1))) continue;
    child.x = x;
    world.plants.push(child);
    addLog(world, now, 'birth', `Brotó ${def.name} ${juntoA(nearestDecorName(world, x))}`);
    return;
  }
}

/** Crecimiento continuo y, una vez por día simulado, brotes. */
export function stepPlants(world: World, dtMs: number, now: number, rng: Rng): void {
  const factor = growthFactor(world, now);
  for (const p of world.plants) {
    p.growth = Math.min(1, p.growth + (dtMs / DAY / PLANT_DEFS[p.kind].daysToAdult) * factor);
  }
  world.plantAccumMs += dtMs;
  while (world.plantAccumMs >= DAY) {
    world.plantAccumMs -= DAY;
    for (const p of [...world.plants]) {
      if (p.growth >= 0.8 && rng.chance(0.1)) trySprout(world, p, now, rng);
    }
  }
}
