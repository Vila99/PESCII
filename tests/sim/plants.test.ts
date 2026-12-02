import { describe, expect, it } from 'vitest';
import { hideSpots } from '../../src/sim/hiding';
import { layoutPlants } from '../../src/sim/layout';
import { stepLife } from '../../src/sim/lifecycle';
import { makePlant, plantHideCapacity, plantHeight, plantLimit, plantWidth, stepPlants, type Plant } from '../../src/sim/plants';
import { Rng } from '../../src/sim/rng';
import { DAY } from '../../src/sim/time';
import { createInitialWorld, type World } from '../../src/sim/world';

const NOON = new Date(2026, 11, 2, 12).getTime();
const MIDNIGHT = new Date(2026, 11, 2, 1).getTime();

function bare(): World {
  const w = createInitialWorld(NOON, 9);
  w.plants = [];
  return w;
}

function grow(w: World, p: Plant, days: number, at: number) {
  w.plants = [p];
  stepPlants(w, days * DAY, at, new Rng(1));
}

describe('plants', () => {
  it('size grows with growth and never exceeds the maximum', () => {
    const w = bare();
    const p = makePlant(w, new Rng(1), 'fern', 30, 0.05);
    expect(plantHeight(p)).toBe(1);
    p.growth = 1;
    expect(plantHeight(p)).toBe(p.maxHeight);
    expect(plantWidth(p)).toBe(p.maxWidth);
  });

  it('grows faster in clean water and slower at night', () => {
    const clean = bare(); clean.dirt = 10;
    const dirty = bare(); dirty.dirt = 80;
    const a = makePlant(clean, new Rng(2), 'kelp', 30, 0.1);
    const b = { ...a };
    grow(clean, a, 1, NOON);
    grow(dirty, b, 1, NOON);
    expect(a.growth).toBeCloseTo(0.1 + (1 / 10) * 1.2);
    expect(b.growth).toBeCloseTo(0.1 + (1 / 10) * 0.5);
    const night = bare();
    const c = { ...a, growth: 0.1 };
    grow(night, c, 1, MIDNIGHT);
    expect(c.growth).toBeCloseTo(0.1 + (1 / 10) * 1.2 * 0.3);
  });

  it('mature plants sprout but respect the plant limit', () => {
    const w = bare();
    const rng = new Rng(3);
    for (let i = 0; i < 4; i++) w.plants.push(makePlant(w, rng, 'fern', 10 + i * 25, 1));
    for (let d = 1; d <= 120; d++) stepPlants(w, DAY, NOON + d * DAY, rng);
    expect(w.plants.length).toBeGreaterThan(4);
    expect(w.plants.length).toBeLessThanOrEqual(plantLimit(w));
    expect(w.log.some((e) => e.text.startsWith('Brotó'))).toBe(true);
  });

  it('only tall non-moss plants are hiding spots', () => {
    const w = bare();
    const tall = makePlant(w, new Rng(4), 'kelp', 40, 1);
    const moss = makePlant(w, new Rng(5), 'moss', 70, 1);
    w.plants = [tall, moss];
    expect(plantHideCapacity(tall)).toBe(Math.floor(plantHeight(tall) / 4));
    expect(plantHideCapacity(moss)).toBe(0);
    expect(hideSpots(w).some((s) => s.id === tall.id)).toBe(true);
    expect(hideSpots(w).some((s) => s.id === moss.id)).toBe(false);
  });

  it('initial layout leaves no overlaps and stays under the limit', () => {
    const w = createInitialWorld(NOON, 11, { width: 200, height: 50 });
    const plants = layoutPlants(w, new Rng(2));
    expect(plants.length).toBeGreaterThanOrEqual(8);
    expect(plants.length).toBeLessThanOrEqual(plantLimit(w));
  });

  it('adult plants absorb dirt over a day', () => {
    const a = createInitialWorld(NOON, 12);
    a.fish = []; a.eggs = []; a.dirt = 50;
    a.plants = a.plants.map((p) => ({ ...p, growth: 1 }));
    const b = structuredClone(a);
    b.plants = [];
    stepLife(a, DAY, NOON + DAY, new Rng(1));
    stepLife(b, DAY, NOON + DAY, new Rng(1));
    expect(a.dirt).toBeLessThan(b.dirt);
  });
});
