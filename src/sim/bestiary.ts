import type { Fish } from './fish';
import type { Rare } from './genetics';
import { SPECIES, type SpeciesId } from './species';
import type { World } from './world';

export type RareKind = Exclude<Rare, 'none'>;

export interface Discovery {
  species: SpeciesId;
  rare: RareKind;
  name: string;
  t: number;
  parents: [string, string] | null;
}

export interface RareRecord {
  t: number;
  name: string;
  species: SpeciesId;
  rare: RareKind;
  parents: [string, string] | null;
}

export interface Bestiary {
  births: Partial<Record<SpeciesId, number>>;
  arrivals: Partial<Record<SpeciesId, number>>;
  /** Máx. 1 por (especie, mutación). */
  discoveries: Discovery[];
  /** Más reciente primero. */
  rareLog: RareRecord[];
  /** Última vez que se abrió el libro. */
  seenAt: number;
}

export const RARE_LOG_LIMIT = 200;

/** Adjetivo de la mutación para frases como «pez payaso dorado». */
export const RARE_ADJ: Record<RareKind, string> = { albino: 'albino', golden: 'dorado', offrange: 'de color insólito' };

export function emptyBestiary(seenAt: number): Bestiary {
  return { births: {}, arrivals: {}, discoveries: [], rareLog: [], seenAt };
}

export function isDiscovered(b: Bestiary, species: SpeciesId, rare: RareKind): Discovery | null {
  return b.discoveries.find((d) => d.species === species && d.rare === rare) ?? null;
}

export function discoveryCount(b: Bestiary): number {
  return b.discoveries.length;
}

export function unseenCount(b: Bestiary): number {
  return b.discoveries.filter((d) => d.t > b.seenAt).length;
}

export function discoveryText(d: { species: SpeciesId; rare: RareKind }): string {
  return `${SPECIES[d.species].name.toLowerCase()} ${RARE_ADJ[d.rare]}`;
}

/** Apunta un pez raro; devuelve el Discovery si es la primera vez para (especie, mutación). */
export function noteRare(b: Bestiary, fish: Fish, now: number): Discovery | null {
  if (fish.genes.rare === 'none') return null;
  const rare: RareKind = fish.genes.rare;
  const parents: [string, string] | null = fish.parents ? [fish.parents[0], fish.parents[1]] : null;
  b.rareLog.unshift({ t: now, name: fish.name, species: fish.species, rare, parents });
  if (b.rareLog.length > RARE_LOG_LIMIT) b.rareLog.length = RARE_LOG_LIMIT;
  if (isDiscovered(b, fish.species, rare)) return null;
  const d: Discovery = { species: fish.species, rare, name: fish.name, t: now, parents };
  b.discoveries.push(d);
  return d;
}

export function recordBirth(world: World, fish: Fish, now: number): Discovery | null {
  const b = world.bestiary;
  b.births[fish.species] = (b.births[fish.species] ?? 0) + 1;
  return noteRare(b, fish, now);
}

export function recordArrival(world: World, fish: Fish): void {
  const b = world.bestiary;
  b.arrivals[fish.species] = (b.arrivals[fish.species] ?? 0) + 1;
  noteRare(b, fish, world.lastSimulatedAt);
}
