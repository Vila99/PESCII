import { describe, expect, it } from 'vitest';
import { decorArt } from '../../src/render/decorArt';
import { DECOR_DEFS, type DecorKind } from '../../src/sim/decor';

describe('construction art', () => {
  for (const kind of Object.keys(DECOR_DEFS) as DecorKind[]) {
    it(`${kind} matches its declared size in every frame`, () => {
      const def = DECOR_DEFS[kind];
      for (const t of [0, 0.4, 0.9, 1.7, 3.1]) {
        for (const open of [false, true]) {
          const lines = decorArt(kind, t, open);
          expect(lines).toHaveLength(def.height);
          for (const l of lines) expect([...l].length, `${kind} "${l}"`).toBe(def.width);
        }
      }
    });

    it(`${kind} hide spots are inside the drawing`, () => {
      const def = DECOR_DEFS[kind];
      for (const s of def.hideSpots) {
        expect(s.dx).toBeGreaterThanOrEqual(0);
        expect(s.dx).toBeLessThan(def.width);
        expect(s.dy).toBeGreaterThanOrEqual(0);
        expect(s.dy).toBeLessThan(def.height);
      }
    });
  }
});
