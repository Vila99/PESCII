import { describe, expect, it } from 'vitest';
import { addLog, createInitialWorld, LOG_LIMIT, population, zoneBounds } from '../../src/sim/world';
import { BASE_DIMS, SURFACE_Y, WATER_LEFT, floorY, waterRight } from '../../src/sim/geometry';
import { stageOf } from '../../src/sim/fish';

const FLOOR_Y = floorY(BASE_DIMS);
const WATER_RIGHT = waterRight(BASE_DIMS);

const T0 = new Date(2026, 11, 1, 10, 0).getTime();

describe('createInitialWorld', () => {
  const w = createInitialWorld(T0, 42);

  it('starts with 2 adults per species and one predator', () => {
    expect(population(w)).toBe(12);
    expect(w.fish.filter((f) => f.species === 'swordfish')).toHaveLength(1);
    expect(w.fish.every((f) => stageOf(f) === 'adult')).toBe(true);
  });

  it('places every fish in the water', () => {
    for (const f of w.fish) {
      expect(f.x).toBeGreaterThanOrEqual(WATER_LEFT);
      expect(f.x).toBeLessThanOrEqual(WATER_RIGHT);
      expect(f.y).toBeGreaterThanOrEqual(SURFACE_Y);
      expect(f.y).toBeLessThanOrEqual(FLOOR_Y);
    }
  });

  it('has default decor including a castle and an anemone', () => {
    expect(w.decor.some((d) => d.kind === 'castle')).toBe(true);
    expect(w.decor.some((d) => d.kind === 'anemone')).toBe(true);
  });

  it('is deterministic per seed and records rng state', () => {
    expect(createInitialWorld(T0, 42)).toEqual(w);
    expect(w.rngState).not.toBe(42);
    expect(w.lastSimulatedAt).toBe(T0);
    expect(w.streakCheckedDay).toBe('2026-11-30');
  });

  it('bottom dwellers live on the floor', () => {
    expect(zoneBounds(BASE_DIMS, 'shrimp')).toEqual({ top: FLOOR_Y, bottom: FLOOR_Y });
  });
});

describe('addLog', () => {
  it('keeps newest first and trims to the limit', () => {
    const w = createInitialWorld(T0, 1);
    for (let i = 0; i < LOG_LIMIT + 10; i++) addLog(w, T0 + i, 'info', `e${i}`);
    expect(w.log).toHaveLength(LOG_LIMIT);
    expect(w.log[0].text).toBe(`e${LOG_LIMIT + 9}`);
  });
});
