import { describe, expect, it } from 'vitest';
import type { SimContext } from '../../src/sim/behavior';
import { stepBehavior } from '../../src/sim/behavior';
import { makeFish, type Fish } from '../../src/sim/fish';
import { pickPrey, stepPredator } from '../../src/sim/predator';
import { Rng } from '../../src/sim/rng';
import { lifespanMs, type SpeciesId } from '../../src/sim/species';
import { createInitialWorld, type World } from '../../src/sim/world';

const T0 = new Date(2026, 11, 1, 12).getTime();

function add(w: World, species: SpeciesId, x: number, y: number, frac: number): Fish {
  const f = makeFish({
    id: w.nextId++, name: `F${w.nextId}`, species, parents: null, hunger: 10, x, y,
    ageMs: lifespanMs(species) * frac,
    genes: { hue: 0, hue2: 0, pattern: 'solid', trait: 'lazy', rare: 'none' },
  });
  w.fish.push(f);
  return f;
}

function open(): { w: World; pred: Fish } {
  const w = createInitialWorld(T0, 2);
  w.fish = [];
  w.decor = []; // sin escondites: la presa no puede librarse escondiéndose
  const pred = add(w, 'swordfish', 50, 15, 0.5);
  return { w, pred };
}

function run(w: World, seconds: number, night = false) {
  const ctx: SimContext = { now: T0, rng: new Rng(3), night };
  const dt = 1 / 30;
  for (let i = 0; i < seconds * 30; i++) {
    w.animTime += dt;
    stepBehavior(w, dt, ctx);
    stepPredator(w, dt, ctx);
  }
}

describe('predator', () => {
  it('only targets visible fry and juveniles', () => {
    const { w, pred } = open();
    add(w, 'angelfish', 60, 15, 0.5);
    expect(pickPrey(w, pred)).toBeNull();
    const fry = add(w, 'angelfish', 70, 15, 0.05);
    expect(pickPrey(w, pred)).toBe(fry);
    fry.hidden = true;
    expect(pickPrey(w, pred)).toBeNull();
  });

  it('chases and catches prey, but nobody dies', () => {
    const { w } = open();
    add(w, 'angelfish', 60, 15, 0.05);
    w.predator = { mode: 'patrol', targetId: null, timer: 0 };
    const before = w.fish.length;
    run(w, 10);
    expect(w.fish.length).toBe(before);
    expect(w.log.some((e) => e.text.includes('se salvó por poco'))).toBe(true);
    expect(w.predator.mode).toBe('rest');
  });

  it('sleeps at night and does not hunt', () => {
    const { w } = open();
    add(w, 'angelfish', 60, 15, 0.05);
    w.predator = { mode: 'patrol', targetId: null, timer: 0 };
    run(w, 5, true);
    expect(w.predator.mode).toBe('sleep');
    expect(w.log.some((e) => e.text.includes('se salvó'))).toBe(false);
  });
});
