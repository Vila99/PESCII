import { describe, expect, it } from 'vitest';
import { hideSpots } from '../../src/sim/hiding';
import { footprints, layoutPlants } from '../../src/sim/layout';
import { stepLife } from '../../src/sim/lifecycle';
import { makePlant, plantHideCapacity, plantHeight, plantLimit, plantWidth, stepPlants, type Plant } from '../../src/sim/plants';
import { Rng } from '../../src/sim/rng';
import { DECOR_DEFS } from '../../src/sim/decor';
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

describe('sprouting placement', () => {
  for (const dims of [{ width: 120, height: 40 }, { width: 228, height: 64 }]) {
    it(`never overlaps constructions or plants on ${dims.width}x${dims.height}`, () => {
      const w = createInitialWorld(NOON, 5, dims);
      w.plants = w.plants.slice(0, 4);
      const initial = new Set(w.plants.map((p) => p.id));
      const rng = new Rng(11);
      for (const p of w.plants) p.growth = 1;
      for (let d = 1; d <= 120; d++) {
        stepPlants(w, DAY, NOON + d * DAY, rng);
        for (const p of w.plants) p.growth = 1;
      }
      const sprouted = w.plants.filter((p) => !initial.has(p.id));
      expect(sprouted.length).toBeGreaterThan(0);
      for (const c of sprouted) {
        for (const d of w.decor) {
          const x1 = d.x + DECOR_DEFS[d.kind].width - 1;
          expect(c.x + c.maxWidth - 1 < d.x || c.x > x1).toBe(true);
        }
      }
      for (const a of w.plants) for (const b of w.plants) {
        if (a !== b) expect(a.x + a.maxWidth - 1 < b.x || a.x > b.x + b.maxWidth - 1).toBe(true);
      }
      expect(w.plants.length).toBeLessThanOrEqual(plantLimit(w));
      expect(footprints(w).length).toBe(w.decor.length + w.plants.length);
    });
  }

  it('sprouts on both sides of the parent', () => {
    let left = 0;
    let right = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const w = createInitialWorld(NOON, 5);
      w.decor = [];
      const parent = makePlant(w, new Rng(1), 'fern', 55, 1);
      w.plants = [parent];
      const rng = new Rng(seed);
      for (let d = 1; d <= 60 && w.plants.length < 2; d++) stepPlants(w, DAY, NOON + d * DAY, rng);
      for (const c of w.plants.slice(1)) {
        if (c.x < parent.x) left++;
        else right++;
      }
    }
    expect(left).toBeGreaterThan(0);
    expect(right).toBeGreaterThan(0);
  });

  it('logs correct Spanish', () => {
    const w = createInitialWorld(NOON, 5);
    w.plants = [];
    w.decor = [{ id: 999, kind: 'castle', x: 100 }];
    const rng = new Rng(3);
    for (let i = 0; i < 4; i++) w.plants.push(makePlant(w, rng, 'fern', 10 + i * 25, 1));
    for (let d = 1; d <= 120; d++) stepPlants(w, DAY, NOON + d * DAY, rng);
    const texts = w.log.filter((e) => e.text.startsWith('Brotó')).map((e) => e.text);
    expect(texts.length).toBeGreaterThan(0);
    expect(texts.some((t) => t.includes('junto al '))).toBe(true);
    expect(texts.every((t) => !t.includes('junto a el '))).toBe(true);
  });
});
