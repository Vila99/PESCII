import { discoveryText, recordArrival, recordBirth } from './bestiary';
import { updateStreak } from './feeding';
import { stageOf, type Fish } from './fish';
import { inheritGenes, randomGenes } from './genetics';
import { clamp } from './geometry';
import { eggAnchors } from './hiding';
import { plantAbsorbPerDay, stepPlants } from './plants';
import type { Rng } from './rng';
import { SPECIES, SPECIES_IDS, lifespanMs, type SpeciesId } from './species';
import { DAY, HOUR } from './time';
import { addLog, newId, population, popLimit, randomPointInZone, spawnFish, type Egg, type Pellet, type World } from './world';

export const HUNGER_FULL_MS = 36 * HOUR;
export const ARRIVAL_DELAY_MS = 12 * HOUR;
const FLOOR_PELLET_LIFETIME_MS = DAY;

export interface LifeSummary {
  births: number;
  rareBirths: string[];
  farewells: string[];
  arrivals: string[];
}

export function emptySummary(): LifeSummary {
  return { births: 0, rareBirths: [], farewells: [], arrivals: [] };
}

export function growthRate(f: Fish): number {
  if (f.hunger >= 80) return 0;
  const base = f.hunger < 50 ? 1 : 0.5;
  return f.genes.trait === 'glutton' && f.hunger < 50 ? base * 1.1 : base;
}

/** Avanza la parte "vital" del mundo (reloj real). No mueve a nadie. */
export function stepLife(world: World, dtMs: number, now: number, rng: Rng, summary: LifeSummary = emptySummary()): LifeSummary {
  if (dtMs <= 0) return summary;
  updateStreak(world, now);
  ageAndHunger(world, dtMs, now, summary);
  hatchEggs(world, dtMs, now, rng, summary);
  updateDirt(world, dtMs);
  stepPlants(world, dtMs, now, rng);
  breed(world, dtMs, now, rng);
  restock(world, dtMs, now, rng, summary);
  return summary;
}

function ageAndHunger(world: World, dtMs: number, now: number, summary: LifeSummary): void {
  for (const f of world.fish) {
    if (f.departing) continue;
    f.ageMs += dtMs * growthRate(f);
    f.hunger = Math.min(100, f.hunger + (dtMs / HUNGER_FULL_MS) * 100);
    if (f.ageMs >= lifespanMs(f.species)) {
      f.departing = true;
      f.mode = 'depart';
      f.hidden = false;
      f.hideTarget = null;
      const days = Math.round(f.ageMs / DAY);
      addLog(world, now, 'farewell', `${f.name} (${SPECIES[f.species].name}) se despidió tras ${days} días`);
      summary.farewells.push(f.name);
    }
  }
}

function hatchEggs(world: World, dtMs: number, now: number, rng: Rng, summary: LifeSummary): void {
  const remaining: Egg[] = [];
  for (const egg of world.eggs) {
    egg.hatchInMs -= dtMs;
    if (egg.hatchInMs > 0) {
      remaining.push(egg);
      continue;
    }
    const f = spawnFish(world, rng, egg.species, egg.genes, 0, { x: egg.x, y: egg.y }, egg.parents);
    f.hunger = 20;
    summary.births++;
    addLog(world, now, 'birth', `Nació ${f.name} (${SPECIES[f.species].name}), cría de ${egg.parents[0]} y ${egg.parents[1]}`);
    if (egg.genes.rare !== 'none') {
      summary.rareBirths.push(f.name);
      addLog(world, now, 'rare', `¡${f.name} nació con un color raro ✦!`);
    }
    const found = recordBirth(world, f, now);
    if (found) addLog(world, now, 'rare', `Nueva entrada en el bestiario: ${discoveryText(found)}`);
  }
  world.eggs = remaining;
}

function updateDirt(world: World, dtMs: number): void {
  const cleaners = world.fish.filter(
    (f) => !f.departing && SPECIES[f.species].cleaner && stageOf(f) !== 'fry',
  ).length;
  let floorPellets = 0;
  const kept: Pellet[] = [];
  for (const p of world.pellets) {
    if (p.onFloor) {
      p.floorAgeMs += dtMs;
      if (p.floorAgeMs >= FLOOR_PELLET_LIFETIME_MS) {
        world.dirt += 2;
        continue;
      }
      floorPellets++;
    }
    kept.push(p);
  }
  world.pellets = kept;
  const perDay = 6 + 0.3 * population(world) + 0.5 * 24 * floorPellets - 2 * cleaners - plantAbsorbPerDay(world);
  world.dirt = clamp(world.dirt + perDay * (dtMs / DAY), 0, 100);
}

export function breedingChance(world: World): number {
  const room = popLimit(world) - population(world) - world.eggs.length;
  if (room <= 0) return 0;
  const popFactor = Math.min(1, room / 10);
  const dirtFactor = world.dirt > 85 ? 0 : world.dirt > 60 ? 0.5 : 1;
  const streakBonus = world.streak >= 3 ? 1.25 : 1;
  return 0.4 * popFactor * dirtFactor * streakBonus;
}

function breed(world: World, dtMs: number, now: number, rng: Rng): void {
  for (const id of SPECIES_IDS) {
    if (SPECIES[id].predator) continue;
    let acc = (world.breedAccumMs[id] ?? 0) + dtMs;
    while (acc >= DAY) {
      acc -= DAY;
      tryBreed(world, id, now, rng);
    }
    world.breedAccumMs[id] = acc;
  }
}

function tryBreed(world: World, id: SpeciesId, now: number, rng: Rng): void {
  const adults = world.fish.filter(
    (f) => f.species === id && !f.departing && stageOf(f) === 'adult' && f.hunger < 50,
  );
  if (adults.length < 2) return;
  const p = breedingChance(world);
  if (p <= 0 || !rng.chance(p)) return;
  const sp = SPECIES[id];
  const room = popLimit(world) - population(world) - world.eggs.length;
  const a = rng.pick(adults);
  const b = rng.pick(adults.filter((f) => f !== a));
  const n = Math.min(room, rng.int(sp.clutch[0], sp.clutch[1]));
  const anchors = eggAnchors(world);
  const anchor = anchors.length > 0 ? rng.pick(anchors) : null;
  for (let i = 0; i < n; i++) {
    world.eggs.push({
      id: newId(world),
      species: id,
      genes: inheritGenes(sp, a.genes, b.genes, rng, world.streak),
      parents: [a.name, b.name],
      x: anchor ? rng.range(anchor.x0, anchor.x1) : a.x,
      y: anchor ? rng.int(anchor.y0, anchor.y1) : a.y,
      hatchInMs: rng.range(DAY, 2 * DAY),
      ownerId: anchor ? anchor.ownerId : null,
    });
  }
  addLog(world, now, 'info', `${a.name} y ${b.name} (${sp.name}) pusieron ${n} ${n === 1 ? 'huevo' : 'huevos'}`);
}

function needsArrival(world: World, id: SpeciesId): boolean {
  const living = world.fish.filter((f) => f.species === id && !f.departing);
  if (SPECIES[id].predator) return living.length === 0;
  const breeders = living.filter((f) => stageOf(f) !== 'elder').length;
  return breeders < 2 && !world.eggs.some((e) => e.species === id);
}

function restock(world: World, dtMs: number, now: number, rng: Rng, summary: LifeSummary): void {
  for (const id of SPECIES_IDS) {
    if (!needsArrival(world, id)) {
      delete world.arrivalInMs[id];
      continue;
    }
    const left = (world.arrivalInMs[id] ?? ARRIVAL_DELAY_MS) - dtMs;
    if (left > 0) {
      world.arrivalInMs[id] = left;
      continue;
    }
    const sp = SPECIES[id];
    if (!sp.predator && population(world) + world.eggs.length >= popLimit(world)) {
      world.arrivalInMs[id] = 0;
      continue;
    }
    const pos = randomPointInZone(world, id, rng, sp.sprites.adult.length);
    const f = spawnFish(world, rng, id, randomGenes(sp, rng), lifespanMs(id) * 0.36, pos, null);
    delete world.arrivalInMs[id];
    recordArrival(world, f);
    summary.arrivals.push(f.name);
    addLog(world, now, 'arrival', `${f.name} (${sp.name}) llegó de la tienda`);
  }
}
