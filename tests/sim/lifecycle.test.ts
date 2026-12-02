import { describe, expect, it } from 'vitest';
import { makeFish, type Fish } from '../../src/sim/fish';
import { breedingChance, stepLife } from '../../src/sim/lifecycle';
import { Rng } from '../../src/sim/rng';
import { lifespanMs, type SpeciesId } from '../../src/sim/species';
import { DAY, HOUR, MINUTE } from '../../src/sim/time';
import { BASE_DIMS } from '../../src/sim/geometry';
import { createInitialWorld, popLimit, population, type World } from '../../src/sim/world';

const POP_LIMIT = popLimit(BASE_DIMS);

const T0 = new Date(2026, 11, 1, 10).getTime();

function bareWorld(): World {
  const w = createInitialWorld(T0, 7);
  w.fish = [];
  w.eggs = [];
  w.plants = []; // la absorción de las plantas se prueba en plants.test.ts
  return w;
}

function addFish(w: World, species: SpeciesId, frac: number, hunger: number, trait: Fish['genes']['trait'] = 'lazy'): Fish {
  const f = makeFish({
    id: w.nextId++, name: `F${w.nextId}`, species, parents: null, hunger, x: 50, y: 10,
    ageMs: lifespanMs(species) * frac,
    genes: { hue: 0, hue2: 0, pattern: 'solid', trait, rare: 'none' },
  });
  w.fish.push(f);
  return f;
}

describe('hunger and growth', () => {
  it('hunger goes from 0 to 50 in 18 hours', () => {
    const w = bareWorld();
    const f = addFish(w, 'angelfish', 0.5, 0);
    stepLife(w, 18 * HOUR, T0 + 18 * HOUR, new Rng(1));
    expect(f.hunger).toBeCloseTo(50);
  });

  it('grows normally, at half speed, or pauses depending on hunger', () => {
    const w = bareWorld();
    const fed = addFish(w, 'angelfish', 0.5, 10);
    const peckish = addFish(w, 'angelfish', 0.5, 60);
    const starving = addFish(w, 'angelfish', 0.5, 90);
    const before = fed.ageMs;
    stepLife(w, HOUR, T0 + HOUR, new Rng(1));
    expect(fed.ageMs - before).toBeCloseTo(HOUR);
    expect(peckish.ageMs - before).toBeCloseTo(HOUR / 2);
    expect(starving.ageMs - before).toBe(0);
  });

  it('gluttons grow 10% faster when fed', () => {
    const w = bareWorld();
    const f = addFish(w, 'angelfish', 0.5, 10, 'glutton');
    const before = f.ageMs;
    stepLife(w, HOUR, T0 + HOUR, new Rng(1));
    expect(f.ageMs - before).toBeCloseTo(HOUR * 1.1);
  });

  it('hunger never kills: starving fish stay in the tank', () => {
    const w = bareWorld();
    const f = addFish(w, 'angelfish', 0.5, 100);
    const age = f.ageMs;
    const rng = new Rng(1);
    for (let i = 1; i <= 10 * 24; i++) stepLife(w, HOUR, T0 + i * HOUR, rng);
    expect(w.fish).toContain(f);
    expect(f.departing).toBeFalsy();
    expect(f.ageMs).toBe(age);
  });
});

describe('end of life', () => {
  it('marks old fish as departing and logs a farewell', () => {
    const w = bareWorld();
    const f = addFish(w, 'guppy', 1, 0);
    f.ageMs = lifespanMs('guppy') - MINUTE;
    const s = stepLife(w, 5 * MINUTE, T0 + 5 * MINUTE, new Rng(1));
    expect(f.departing).toBe(true);
    expect(s.farewells).toContain(f.name);
    expect(w.log.some((e) => e.kind === 'farewell')).toBe(true);
  });
});

describe('eggs and breeding', () => {
  it('eggs hatch into fry with parents recorded', () => {
    const w = bareWorld();
    w.eggs.push({
      id: 999, species: 'guppy', parents: ['Ana', 'Bo'], x: 10, y: 30, hatchInMs: HOUR, ownerId: null,
      genes: { hue: 120, hue2: 200, pattern: 'spots', trait: 'curious', rare: 'golden' },
    });
    const s = stepLife(w, 2 * HOUR, T0 + 2 * HOUR, new Rng(1));
    expect(w.eggs).toHaveLength(0);
    const baby = w.fish.find((f) => f.parents?.[0] === 'Ana')!;
    expect(baby.species).toBe('guppy');
    expect(baby.ageMs).toBe(0);
    expect(s.births).toBe(1);
    expect(s.rareBirths).toEqual([baby.name]);
  });

  it('breeding chance drops with dirt and crowding, rises with streak', () => {
    const w = bareWorld();
    expect(breedingChance(w)).toBeCloseTo(0.4);
    w.streak = 3;
    expect(breedingChance(w)).toBeCloseTo(0.5);
    w.dirt = 70;
    expect(breedingChance(w)).toBeCloseTo(0.25);
    w.dirt = 90;
    expect(breedingChance(w)).toBe(0);
    w.dirt = 0;
    for (let i = 0; i < POP_LIMIT; i++) addFish(w, 'guppy', 0.5, 0);
    expect(breedingChance(w)).toBe(0);
  });

  it('population plus eggs never exceeds the limit', () => {
    const w = createInitialWorld(T0, 3);
    w.streak = 10;
    const rng = new Rng(3);
    const step = 5 * MINUTE;
    for (let t = step; t <= 60 * DAY; t += step) {
      for (const f of w.fish) f.hunger = 0;
      stepLife(w, step, T0 + t, rng);
      w.fish = w.fish.filter((f) => !f.departing);
      expect(population(w) + w.eggs.length).toBeLessThanOrEqual(POP_LIMIT);
    }
    expect(population(w)).toBeGreaterThan(12);
  });
});

describe('dirt', () => {
  it('builds up without cleaners and is kept down by them', () => {
    const dirty = bareWorld();
    const clean = bareWorld();
    for (let i = 0; i < 4; i++) addFish(clean, 'snail', 0.5, 0);
    const r1 = new Rng(1);
    const r2 = new Rng(1);
    for (let i = 1; i <= 24; i++) {
      stepLife(dirty, HOUR, T0 + i * HOUR, r1);
      stepLife(clean, HOUR, T0 + i * HOUR, r2);
    }
    expect(dirty.dirt).toBeGreaterThan(2);
    expect(clean.dirt).toBeLessThan(dirty.dirt);
  });

  it('floor pellets dissolve into dirt after a day', () => {
    const w = bareWorld();
    w.pellets.push({ id: 1, x: 10, y: 35, vy: 0, phase: 0, onFloor: true, floorAgeMs: 0 });
    stepLife(w, DAY + MINUTE, T0 + DAY + MINUTE, new Rng(1));
    expect(w.pellets).toHaveLength(0);
    expect(w.dirt).toBeGreaterThan(2);
  });
});

describe('store arrivals', () => {
  it('restocks every species and the predator after 12 hours', () => {
    const w = bareWorld();
    const rng = new Rng(4);
    for (let i = 1; i <= 13 * 12; i++) stepLife(w, 5 * MINUTE, T0 + i * 5 * MINUTE, rng);
    for (const id of ['guppy', 'clownfish', 'angelfish', 'pufferfish', 'shrimp', 'snail', 'swordfish'] as const) {
      expect(w.fish.some((f) => f.species === id), id).toBe(true);
    }
    expect(w.log.some((e) => e.kind === 'arrival')).toBe(true);
  });
});
