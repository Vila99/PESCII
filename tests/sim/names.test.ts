import { describe, expect, it } from 'vitest';
import { randomName } from '../../src/sim/names';
import { Rng } from '../../src/sim/rng';

describe('randomName', () => {
  it('produces capitalized short names deterministically', () => {
    const a = randomName(new Rng(1));
    expect(a).toBe(randomName(new Rng(1)));
    expect(a).toMatch(/^[A-Z][a-z]{3,6}$/);
  });
});
