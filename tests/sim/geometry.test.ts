import { describe, expect, it } from 'vitest';
import { BASE_DIMS, clampDims, floorY, waterArea, waterRight } from '../../src/sim/geometry';
import { createInitialWorld, popLimit, zoneBounds } from '../../src/sim/world';

describe('variable geometry', () => {
  it('derives floor and water from dims', () => {
    expect(floorY(BASE_DIMS)).toBe(35);
    expect(waterRight(BASE_DIMS)).toBe(118);
    expect(floorY({ width: 200, height: 60 })).toBe(55);
    expect(waterArea(BASE_DIMS)).toBe(118 * 33);
  });

  it('clamps dims to the allowed range', () => {
    expect(clampDims(50, 10)).toEqual({ width: 80, height: 30 });
    expect(clampDims(500, 200)).toEqual({ width: 240, height: 70 });
    expect(clampDims(150.7, 44.2)).toEqual({ width: 150, height: 44 });
  });

  it('population limit scales with water area', () => {
    const T0 = new Date(2026, 11, 2, 10).getTime();
    expect(popLimit(createInitialWorld(T0, 1))).toBe(28);
    expect(popLimit(createInitialWorld(T0, 1, { width: 240, height: 70 }))).toBeGreaterThan(100);
    expect(popLimit(createInitialWorld(T0, 1, { width: 80, height: 30 }))).toBeLessThan(28);
  });

  it('zones follow the world height', () => {
    const big = { width: 200, height: 60 };
    expect(zoneBounds(big, 'shrimp')).toEqual({ top: 55, bottom: 55 });
    expect(zoneBounds(big, 'guppy').bottom).toBeGreaterThan(zoneBounds(BASE_DIMS, 'guppy').bottom);
  });

  for (const dims of [{ width: 80, height: 30 }, BASE_DIMS, { width: 240, height: 70 }]) {
    it(`initial world fits in ${dims.width}x${dims.height}`, () => {
      const w = createInitialWorld(Date.UTC(2026, 11, 2), 3, dims);
      expect(w.width).toBe(dims.width);
      for (const f of w.fish) {
        expect(f.x).toBeGreaterThanOrEqual(1);
        expect(f.x).toBeLessThanOrEqual(waterRight(dims));
        expect(f.y).toBeLessThanOrEqual(floorY(dims));
      }
    });
  }
});
