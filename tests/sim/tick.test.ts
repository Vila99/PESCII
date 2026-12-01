import { describe, expect, it } from 'vitest';
import { feed } from '../../src/sim/feeding';
import { Rng } from '../../src/sim/rng';
import { tickWorld } from '../../src/sim/tick';
import { createInitialWorld } from '../../src/sim/world';

const T0 = new Date(2026, 11, 1, 12).getTime();

describe('tickWorld', () => {
  it('advances animation time, life clock and keeps fish count stable', () => {
    const w = createInitialWorld(T0, 4);
    const rng = new Rng(4);
    feed(w, T0, rng);
    const n = w.fish.length;
    for (let i = 1; i <= 30 * 60; i++) tickWorld(w, 1 / 30, T0 + (i * 1000) / 30, rng);
    expect(w.animTime).toBeCloseTo(60);
    expect(w.lastSimulatedAt).toBe(T0 + 60000);
    expect(w.fish.length).toBe(n);
    expect(w.pellets.length).toBeLessThan(20);
  });
});
