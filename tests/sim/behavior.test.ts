import { describe, expect, it } from 'vitest';
import { speedOf, startle, stepBehavior, type SimContext } from '../../src/sim/behavior';
import { makeFish, type Fish } from '../../src/sim/fish';
import { hideSpots } from '../../src/sim/hiding';
import { SURFACE_Y } from '../../src/sim/geometry';
import { Rng } from '../../src/sim/rng';
import { lifespanMs, type SpeciesId } from '../../src/sim/species';
import { createInitialWorld, type World } from '../../src/sim/world';

const T0 = new Date(2026, 11, 1, 12).getTime();

function bareWorld(): World {
  const w = createInitialWorld(T0, 11);
  w.fish = [];
  return w;
}

function addFish(w: World, species: SpeciesId, x: number, y: number, frac = 0.5, hunger = 50): Fish {
  const f = makeFish({
    id: w.nextId++, name: `F${w.nextId}`, species, parents: null, hunger, x, y,
    ageMs: lifespanMs(species) * frac,
    genes: { hue: 0, hue2: 0, pattern: 'solid', trait: 'curious', rare: 'none' },
  });
  w.fish.push(f);
  return f;
}

function run(w: World, seconds: number, night = false) {
  const ctx: SimContext = { now: T0, rng: new Rng(1), night };
  const dt = 1 / 30;
  for (let i = 0; i < seconds * 30; i++) {
    w.animTime += dt;
    stepBehavior(w, dt, ctx);
  }
}

describe('eating', () => {
  it('a hungry fish swims to a pellet and eats it', () => {
    const w = bareWorld();
    const f = addFish(w, 'guppy', 50, 10, 0.5, 50);
    w.pellets.push({ id: 900, x: 56, y: 10.3, vy: 0, phase: 0, onFloor: false, floorAgeMs: 0 });
    run(w, 3);
    expect(w.pellets).toHaveLength(0);
    expect(f.hunger).toBeCloseTo(50 - 12 * 1.2);
  });

  it('a full fish ignores food', () => {
    const w = bareWorld();
    addFish(w, 'guppy', 50, 10, 0.5, 5);
    w.pellets.push({ id: 900, x: 56, y: 10, vy: 0, phase: 0, onFloor: false, floorAgeMs: 0 });
    run(w, 3);
    expect(w.pellets).toHaveLength(1);
  });
});

describe('hiding', () => {
  it('a scared fish hides in decor', () => {
    const w = bareWorld();
    const f = addFish(w, 'angelfish', 60, 20);
    startle(w, T0);
    run(w, 3);
    expect(f.hidden).toBe(true);
    expect(f.hideTarget).not.toBeNull();
  });

  it('never puts more fish in a hiding spot than it fits', () => {
    const w = bareWorld();
    for (let i = 0; i < 30; i++) addFish(w, 'guppy', 5 + i * 3.5, 10 + (i % 5));
    startle(w, T0);
    run(w, 1);
    for (const s of hideSpots(w)) {
      const inside = w.fish.filter((f) => f.hideTarget === s.id).length;
      expect(inside, s.kind).toBeLessThanOrEqual(s.capacity);
    }
  });

  it('rate-limits the scare log entry', () => {
    const w = bareWorld();
    startle(w, T0);
    startle(w, T0 + 1000);
    expect(w.log.filter((e) => e.kind === 'scare').length).toBe(1);
    startle(w, T0 + 12_000);
    expect(w.log.filter((e) => e.kind === 'scare').length).toBe(2);
  });

  it('puffers inflate when startled and it is logged', () => {
    const w = bareWorld();
    const p = addFish(w, 'pufferfish', 60, 25);
    startle(w, T0);
    expect(p.inflatedUntil).toBeGreaterThan(w.animTime);
    expect(w.log[0].kind).toBe('scare');
  });
});

describe('night', () => {
  it('fish go to sleep in the castle', () => {
    const w = bareWorld();
    const f = addFish(w, 'angelfish', 60, 15);
    run(w, 30, true);
    const castle = w.decor.find((d) => d.kind === 'castle')!;
    expect(f.mode).toBe('sleep');
    expect(f.hideTarget).toBe(castle.id);
    expect(f.hidden).toBe(true);
  });

  it('they come out in the morning', () => {
    const w = bareWorld();
    const f = addFish(w, 'angelfish', 60, 15);
    run(w, 30, true);
    run(w, 1, false);
    expect(f.hidden).toBe(false);
    expect(f.mode).not.toBe('sleep');
  });
});

describe('departing', () => {
  it('departing fish float up and are removed', () => {
    const w = bareWorld();
    const f = addFish(w, 'guppy', 50, 10);
    f.departing = true;
    run(w, 5);
    expect(w.fish.includes(f)).toBe(false);
    expect(f.y).toBeLessThan(SURFACE_Y);
  });

  it('a hidden departing fish becomes visible and released while floating up', () => {
    const w = bareWorld();
    const f = addFish(w, 'guppy', 50, 10);
    const castle = w.decor.find((d) => d.kind === 'castle')!;
    f.hidden = true;
    f.hideTarget = castle.id;
    f.departing = true;
    run(w, 0.1);
    expect(f.hidden).toBe(false);
    expect(f.hideTarget).toBeNull();
    run(w, 5);
    expect(w.fish.includes(f)).toBe(false);
  });
});

describe('speedOf', () => {
  it('gluttons are 1.25x faster only while eating', () => {
    const w = bareWorld();
    const g = addFish(w, 'guppy', 50, 10);
    const n = addFish(w, 'guppy', 50, 10);
    g.genes.trait = 'glutton';
    n.genes.trait = 'curious';
    g.mode = 'eat';
    n.mode = 'eat';
    expect(speedOf(g)).toBeCloseTo(speedOf(n) * 1.25);
    g.mode = 'wander';
    n.mode = 'wander';
    expect(speedOf(g)).toBeCloseTo(speedOf(n));
  });
});
