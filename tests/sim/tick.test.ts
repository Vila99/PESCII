import { describe, expect, it } from 'vitest';
import { catchUp } from '../../src/sim/catchup';
import { DAY } from '../../src/sim/time';
import { feed } from '../../src/sim/feeding';
import { Rng } from '../../src/sim/rng';
import { tickWorld } from '../../src/sim/tick';
import { createInitialWorld } from '../../src/sim/world';

const T0 = new Date(2026, 11, 1, 12).getTime();

describe('tickWorld long gaps', () => {
  it('uses catch-up for a 2-day gap and returns a summary', () => {
    const a = createInitialWorld(T0, 4);
    const b = structuredClone(a);
    const s = tickWorld(a, 1 / 30, T0 + 2 * DAY, new Rng(4));
    const c = catchUp(b, T0 + 2 * DAY, new Rng(4));
    expect(s).not.toBeNull();
    expect(s!.elapsedMs).toBe(2 * DAY);
    expect(c.elapsedMs).toBe(2 * DAY);
    expect(a.fish.map((f) => [f.ageMs, f.hunger])).toEqual(b.fish.map((f) => [f.ageMs, f.hunger]));
  });

  it('returns null for ordinary frames', () => {
    const w = createInitialWorld(T0, 4);
    expect(tickWorld(w, 1 / 30, T0 + 33, new Rng(4))).toBeNull();
  });
});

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
