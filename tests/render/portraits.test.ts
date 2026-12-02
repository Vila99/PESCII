import { describe, expect, it } from 'vitest';
import { fishColors } from '../../src/render/color';
import { PORTRAITS, portraitColors } from '../../src/render/portraits';
import { makeFish } from '../../src/sim/fish';
import { RARES } from '../../src/sim/genetics';
import { SPECIES, SPECIES_IDS } from '../../src/sim/species';

describe('portraits', () => {
  it('every species has a portrait', () => {
    for (const id of SPECIES_IDS) expect(PORTRAITS[id]).toBeDefined();
  });

  it.each(SPECIES_IDS)('%s has a consistent size and mask', (id) => {
    const { lines, mask } = PORTRAITS[id];
    expect(lines.length).toBeGreaterThanOrEqual(5);
    expect(lines.length).toBeLessThanOrEqual(7);
    expect(mask.length).toBe(lines.length);
    lines.forEach((l, i) => {
      expect(l.length).toBeLessThanOrEqual(22);
      expect(mask[i].length).toBe(l.length);
      for (let c = 0; c < l.length; c++) {
        if (l[c] === ' ') expect(mask[i][c]).toBe(' ');
        else expect('012').toContain(mask[i][c]);
      }
    });
    expect(mask.join('')).toContain('0');
  });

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
