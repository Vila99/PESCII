import { describe, expect, it } from 'vitest';
import { decorCenter, decorContains, decorTop } from '../../src/sim/decor';
import { FLOOR_Y } from '../../src/sim/geometry';

describe('decor geometry', () => {
  const cave = { id: 1, kind: 'cave' as const, x: 20 };

  it('sits on the floor', () => {
    expect(decorTop(cave)).toBe(FLOOR_Y - 3);
  });

  it('center is in the middle of the footprint', () => {
    expect(decorCenter(cave)).toEqual({ x: 25, y: FLOOR_Y - 1.5 });
  });

  it('contains cells within its box', () => {
    expect(decorContains(cave, 20, FLOOR_Y)).toBe(true);
    expect(decorContains(cave, 30, FLOOR_Y - 3)).toBe(true);
    expect(decorContains(cave, 31, FLOOR_Y)).toBe(false);
    expect(decorContains(cave, 25, FLOOR_Y - 4)).toBe(false);
  });
});
