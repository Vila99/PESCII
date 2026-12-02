import { describe, expect, it } from 'vitest';
import { canClean, canFeed, clean, feed, stepPellets } from '../../src/sim/feeding';
import { BASE_DIMS, floorY } from '../../src/sim/geometry';
import { Rng } from '../../src/sim/rng';
import { HOUR } from '../../src/sim/time';
import { createInitialWorld } from '../../src/sim/world';

const FLOOR_Y = floorY(BASE_DIMS);

const day = (d: number, h = 10) => new Date(2026, 11, d, h).getTime();

describe('feeding', () => {
  it('allows one feeding per natural day', () => {
    const w = createInitialWorld(day(1), 1);
    const rng = new Rng(1);
    expect(feed(w, day(1), rng)).toBe(true);
    expect(w.pellets.length).toBeGreaterThanOrEqual(20);
    expect(w.pellets.length).toBeLessThanOrEqual(30);
    expect(canFeed(w, day(1) + HOUR)).toBe(false);
    expect(feed(w, day(1, 23), rng)).toBe(false);
    expect(canFeed(w, day(2, 0) + 1000)).toBe(true);
  });

  it('drops food where the user clicked', () => {
    const w = createInitialWorld(day(1), 1);
    feed(w, day(1), new Rng(1), 20);
    for (const p of w.pellets) {
      expect(p.x).toBeGreaterThanOrEqual(14);
      expect(p.x).toBeLessThanOrEqual(26);
    }
  });

  it('streak grows daily and halves after a missed day', () => {
    const w = createInitialWorld(day(1), 1);
    const rng = new Rng(1);
    for (const d of [1, 2, 3, 4]) feed(w, day(d), rng);
    expect(w.streak).toBe(4);
    feed(w, day(6), rng); // el día 5 no comieron: 4 -> 2, y hoy +1
    expect(w.streak).toBe(3);
  });

  it('cleaning once a day removes 50 dirt', () => {
    const w = createInitialWorld(day(1), 1);
    w.dirt = 70;
    expect(clean(w, day(1))).toBe(true);
    expect(w.dirt).toBe(20);
    expect(canClean(w, day(1, 20))).toBe(false);
    expect(clean(w, day(1, 20))).toBe(false);
    w.dirt = 30;
    clean(w, day(2));
    expect(w.dirt).toBe(0);
  });

  it('pellets sink to the floor', () => {
    const w = createInitialWorld(day(1), 1);
    feed(w, day(1), new Rng(1));
    for (let i = 0; i < 300; i++) stepPellets(w, 0.1);
    expect(w.pellets.every((p) => p.onFloor && p.y === FLOOR_Y)).toBe(true);
  });
});
