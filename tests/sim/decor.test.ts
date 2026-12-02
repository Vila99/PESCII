import { describe, expect, it } from 'vitest';
import { decorCenter, decorContains, decorTop } from '../../src/sim/decor';
import { BASE_DIMS, floorY } from '../../src/sim/geometry';

const FLOOR_Y = floorY(BASE_DIMS);

describe('decor geometry', () => {
  const cave = { id: 1, kind: 'cave' as const, x: 20 };

  it('sits on the floor', () => {
    expect(decorTop(BASE_DIMS, cave)).toBe(FLOOR_Y - 3);
  });

  it('center is in the middle of the footprint', () => {
    expect(decorCenter(BASE_DIMS, cave)).toEqual({ x: 25, y: FLOOR_Y - 1.5 });
  });

  it('contains cells within its box', () => {
    expect(decorContains(BASE_DIMS, cave, 20, FLOOR_Y)).toBe(true);
    expect(decorContains(BASE_DIMS, cave, 30, FLOOR_Y - 3)).toBe(true);
    expect(decorContains(BASE_DIMS, cave, 31, FLOOR_Y)).toBe(false);
    expect(decorContains(BASE_DIMS, cave, 25, FLOOR_Y - 4)).toBe(false);
  });
});
