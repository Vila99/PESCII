import { describe, expect, it } from 'vitest';
import { fishColors } from '../../src/render/color';
import { portraitColors } from '../../src/render/portraits';
import { makeFish } from '../../src/sim/fish';
import { RARES } from '../../src/sim/genetics';
import { SPECIES, SPECIES_IDS } from '../../src/sim/species';

describe('portraitColors', () => {
  it('colors match the tank colors of a mid-life sample', () => {
    for (const id of SPECIES_IDS) {
      for (const rare of ['none', ...RARES] as const) {
        const sp = SPECIES[id];
        const f = makeFish({
          id: 0, name: '', species: id, parents: null, ageMs: 0.5 * sp.lifespanDays * 86_400_000, hunger: 0, x: 0, y: 0,
          genes: { hue: sp.primary.hueCenter, hue2: sp.secondary.hueCenter, pattern: 'solid', trait: 'lazy', rare },
        });
        expect(portraitColors(id, rare)).toEqual(fishColors(f));
      }
    }
  });
});
