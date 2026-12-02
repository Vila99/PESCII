import { describe, expect, it } from 'vitest';
import { plantLines } from '../../src/render/plantArt';
import { PLANT_KINDS, plantHeight, plantWidth, type Plant } from '../../src/sim/plants';

function plant(kind: Plant['kind'], growth: number, seed = 42): Plant {
  return { id: 1, kind, x: 10, seed, growth, maxHeight: kind === 'moss' ? 2 : kind === 'kelp' ? 18 : 10, maxWidth: kind === 'moss' ? 12 : 7 };
}

describe('plantLines', () => {
  it('fern branches are longer at the bottom than at the top', () => {
    const p = plant('fern', 1);
    const lines = plantLines(p, 0);
    const count = (row: string) => [...row].filter((c) => c !== ' ').length;
    expect(count(lines[lines.length - 2])).toBeGreaterThanOrEqual(count(lines[1]));
  });

  for (const kind of PLANT_KINDS) {
    for (const growth of [0.05, 0.3, 0.6, 1]) {
      it(`${kind} at growth ${growth} has its declared size`, () => {
        const p = plant(kind, growth);
        for (const t of [0, 0.5, 1.3]) {
          const lines = plantLines(p, t);
          expect(lines).toHaveLength(plantHeight(p));
          for (const l of lines) expect([...l].length).toBe(plantWidth(p));
        }
      });
    }
    it(`${kind} is deterministic and varies with the seed`, () => {
      expect(plantLines(plant(kind, 1, 7), 0.5)).toEqual(plantLines(plant(kind, 1, 7), 0.5));
      if (kind !== 'moss') expect(plantLines(plant(kind, 1, 7), 0)).not.toEqual(plantLines(plant(kind, 1, 8), 0));
    });
    it(`${kind} draws something`, () => {
      expect(plantLines(plant(kind, 1), 0).join('').trim().length).toBeGreaterThan(0);
    });
  }
});
