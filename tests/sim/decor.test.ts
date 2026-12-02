import { describe, expect, it } from 'vitest';
import { decorCenter, decorContains, decorTop } from '../../src/sim/decor';
import { BASE_DIMS, floorY } from '../../src/sim/geometry';

const FLOOR_Y = floorY(BASE_DIMS);

describe('decor geometry', () => {
  const castle = { id: 1, kind: 'castle' as const, x: 20 };

  it('sits on the floor', () => {
    expect(decorTop(BASE_DIMS, castle)).toBe(FLOOR_Y - 8);
  });

  it('center is in the middle of the footprint', () => {
    expect(decorCenter(BASE_DIMS, castle)).toEqual({ x: 31.5, y: FLOOR_Y - 4 });
  });

  it('contains cells within its box', () => {
    expect(decorContains(BASE_DIMS, castle, 20, FLOOR_Y)).toBe(true);
    expect(decorContains(BASE_DIMS, castle, 43, FLOOR_Y - 8)).toBe(true);
    expect(decorContains(BASE_DIMS, castle, 44, FLOOR_Y)).toBe(false);
    expect(decorContains(BASE_DIMS, castle, 25, FLOOR_Y - 9)).toBe(false);
  });
});
