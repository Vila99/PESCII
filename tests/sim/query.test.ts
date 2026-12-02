import { describe, expect, it } from 'vitest';
import { makeFish } from '../../src/sim/fish';
import { BASE_DIMS, floorY } from '../../src/sim/geometry';
import { decorAt, fishAt } from '../../src/sim/query';
import { lifespanMs } from '../../src/sim/species';
import { createInitialWorld } from '../../src/sim/world';

const FLOOR_Y = floorY(BASE_DIMS);

describe('hit testing', () => {
  const w = createInitialWorld(Date.UTC(2026, 11, 1), 1);
  w.fish = [makeFish({
    id: 77, name: 'Lu', species: 'guppy', parents: null, hunger: 0, x: 40.4, y: 9.6,
    ageMs: lifespanMs('guppy') * 0.5,
    genes: { hue: 0, hue2: 0, pattern: 'solid', trait: 'lazy', rare: 'none' },
  })];

  it('finds a fish by any cell of its sprite', () => {
    expect(fishAt(w, 40, 10)?.id).toBe(77);
    expect(fishAt(w, 42, 10)?.id).toBe(77);
    expect(fishAt(w, 43, 10)).toBeNull();
  });

  it('finds decor by its box', () => {
    const castle = w.decor.find((d) => d.kind === 'castle')!;
    expect(decorAt(w, castle.x + 1, FLOOR_Y)?.id).toBe(castle.id);
    expect(decorAt(w, castle.x + 1, 5)).toBeNull();
  });
});
