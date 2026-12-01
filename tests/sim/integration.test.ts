import { describe, expect, it } from 'vitest';
import { catchUp } from '../../src/sim/catchup';
import { feed } from '../../src/sim/feeding';
import { Rng } from '../../src/sim/rng';
import { tickWorld } from '../../src/sim/tick';
import { createInitialWorld } from '../../src/sim/world';

const T0 = new Date(2026, 11, 1, 12).getTime();

describe('integration', () => {
  it('food survives a brief tab switch and still gets eaten', () => {
    const w = createInitialWorld(T0, 9);
    const rng = new Rng(9);
    feed(w, T0, rng);
    const fed = w.pellets.length;
    catchUp(w, T0 + 2000, rng);
    for (let i = 1; i <= 30 * 30; i++) tickWorld(w, 1 / 30, T0 + 2000 + (i * 1000) / 30, rng);
    expect(w.pellets.length).toBeLessThan(fed);
  });
});
