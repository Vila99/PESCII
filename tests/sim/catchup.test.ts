import { describe, expect, it } from 'vitest';
import { catchUp, CATCHUP_MAX_MS } from '../../src/sim/catchup';
import { Rng } from '../../src/sim/rng';
import { lifespanMs } from '../../src/sim/species';
import { DAY, HOUR } from '../../src/sim/time';
import { createInitialWorld, type World } from '../../src/sim/world';

const T0 = new Date(2026, 11, 1, 10).getTime();

describe('catchUp', () => {
  it('simulates the elapsed time and reports it', () => {
    const w = createInitialWorld(T0, 1);
    const s = catchUp(w, T0 + 10 * HOUR, new Rng(1));
    expect(s.elapsedMs).toBe(10 * HOUR);
    expect(w.lastSimulatedAt).toBe(T0 + 10 * HOUR);
    expect(w.fish[0].hunger).toBeGreaterThan(30);
  });

  it('caps the simulated time at 60 days', () => {
    const w = createInitialWorld(T0, 1);
    const s = catchUp(w, T0 + 100 * DAY, new Rng(1));
    expect(s.elapsedMs).toBe(CATCHUP_MAX_MS);
    expect(w.lastSimulatedAt).toBe(T0 + 100 * DAY);
  });

  it('does nothing when the clock went backwards', () => {
    const w = createInitialWorld(T0, 1);
    const before = structuredClone(w);
    const s = catchUp(w, T0 - DAY, new Rng(1));
    expect(s.elapsedMs).toBe(0);
    expect(w.fish).toEqual(before.fish);
    expect(w.lastSimulatedAt).toBe(T0 - DAY);
  });

  it('one long catch-up equals several short ones', () => {
    const a = createInitialWorld(T0, 9);
    const b = structuredClone(a);
    catchUp(a, T0 + 3 * DAY, new Rng(5));
    const rb = new Rng(5);
    catchUp(b, T0 + DAY, rb);
    catchUp(b, T0 + 2 * DAY, rb);
    catchUp(b, T0 + 3 * DAY, rb);
    const view = (w: World) => w.fish.map((f) => [f.id, f.ageMs, f.hunger]);
    expect(view(b)).toEqual(view(a));
    expect(b.eggs.map((e) => e.id)).toEqual(a.eggs.map((e) => e.id));
    expect(b.dirt).toBeCloseTo(a.dirt, 9);
  });

  it('removes fish that said goodbye and lists them', () => {
    const w = createInitialWorld(T0, 1);
    const old = w.fish[0];
    old.ageMs = lifespanMs(old.species) - HOUR;
    old.hunger = 0;
    const s = catchUp(w, T0 + 2 * HOUR, new Rng(1));
    expect(w.fish.includes(old)).toBe(false);
    expect(s.farewells).toContain(old.name);
  });

  it('lands falling food on the floor', () => {
    const w = createInitialWorld(T0, 1);
    w.pellets.push({ id: 500, x: 40, y: 5, vy: 2, phase: 0, onFloor: false, floorAgeMs: 0 });
    catchUp(w, T0 + HOUR, new Rng(1));
    expect(w.pellets[0].onFloor).toBe(true);
  });

  it('keeps falling food in the water after a short gap', () => {
    const w = createInitialWorld(T0, 1);
    w.pellets.push({ id: 500, x: 40, y: 5, vy: 2, phase: 0, onFloor: false, floorAgeMs: 0 });
    catchUp(w, T0 + 5000, new Rng(1));
    expect(w.pellets[0].onFloor).toBe(false);
  });
});
