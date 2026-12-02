import { describe, expect, it } from 'vitest';
import { SPECIES, SPECIES_IDS, stageForFraction, lifespanMs } from '../../src/sim/species';
import { DAY } from '../../src/sim/time';

describe('species catalog', () => {
  it('has the seven species', () => {
    expect(SPECIES_IDS).toEqual(['guppy', 'clownfish', 'angelfish', 'pufferfish', 'shrimp', 'snail', 'swordfish']);
  });

  it('every sprite has a mask of equal length', () => {
    for (const id of SPECIES_IDS) {
      const sp = SPECIES[id];
      for (const stage of ['fry', 'juvenile', 'adult', 'elder'] as const) {
        expect(sp.masks[stage].length, `${id}/${stage}`).toBe(sp.sprites[stage].length);
        expect(sp.masks[stage]).toMatch(/^[012]+$/);
      }
      if (sp.inflated) expect(sp.inflated.mask.length).toBe(sp.inflated.text.length);
    }
  });

  it('only the swordfish is a predator', () => {
    expect(SPECIES_IDS.filter((id) => SPECIES[id].predator)).toEqual(['swordfish']);
  });

  it('maps life fraction to stages', () => {
    expect(stageForFraction(0)).toBe('fry');
    expect(stageForFraction(0.149)).toBe('fry');
    expect(stageForFraction(0.15)).toBe('juvenile');
    expect(stageForFraction(0.35)).toBe('adult');
    expect(stageForFraction(0.85)).toBe('elder');
    expect(stageForFraction(1.2)).toBe('elder');
  });

  it('lifespan is in days', () => {
    expect(lifespanMs('guppy')).toBe(21 * DAY);
  });
});
