import { describe, expect, it } from 'vitest';
import { DECOR_DEFS } from '../../src/sim/decor';
import { waterRight } from '../../src/sim/geometry';
import { layoutDecor, layoutPlants } from '../../src/sim/layout';
import { Rng } from '../../src/sim/rng';
import { PLANT_DEFS } from '../../src/sim/plants';
import { createInitialWorld } from '../../src/sim/world';

describe('layoutDecor', () => {
  for (const width of [80, 100, 120, 150, 180, 240]) {
    it(`places pieces without overlap inside ${width} columns`, () => {
      const w = createInitialWorld(Date.UTC(2026, 11, 2), 7, { width, height: 40 });
      const decor = layoutDecor(w, new Rng(width));
      const spans = decor.map((d) => [d.x, d.x + DECOR_DEFS[d.kind].width - 1]).sort((a, b) => a[0] - b[0]);
      for (const [x0, x1] of spans) {
        expect(x0).toBeGreaterThanOrEqual(1);
        expect(x1).toBeLessThanOrEqual(waterRight(w));
      }
      for (let i = 1; i < spans.length; i++) expect(spans[i][0]).toBeGreaterThan(spans[i - 1][1]);
      const kinds = decor.map((d) => d.kind);
      expect(kinds).toContain('castle');
      expect(kinds).toContain('shipwreck');
      expect(kinds).toContain('anemone');
      if (width >= 180) expect(kinds).toContain('arch');
      if (width >= 150) expect(kinds).toEqual(expect.arrayContaining(['diver', 'chest']));
      // Presupuesto del 65 % (el núcleo siempre entra, aunque en pecera estrecha lo supere).
      const total = (ds: typeof decor) => ds.reduce((s, d) => s + DECOR_DEFS[d.kind].width + 2, 0);
      const core = decor.filter((d) => ['castle', 'shipwreck', 'anemone'].includes(d.kind));
      expect(total(decor)).toBeLessThanOrEqual(Math.max(0.65 * (waterRight(w) - 1 + 1), total(core)));
    });
  }

  it('is deterministic for the same seed', () => {
    const a = createInitialWorld(Date.UTC(2026, 11, 2), 7);
    const b = createInitialWorld(Date.UTC(2026, 11, 2), 7);
    expect(layoutDecor(a, new Rng(1)).map((d) => [d.kind, d.x])).toEqual(layoutDecor(b, new Rng(1)).map((d) => [d.kind, d.x]));
  });

  it('places at least 8 plants at 120x40 without overlapping constructions', () => {
    const w = createInitialWorld(Date.UTC(2026, 11, 2), 7);
    const plants = layoutPlants(w, new Rng(3));
    expect(plants.length).toBeGreaterThanOrEqual(8);
    for (const p of plants) {
      const x1 = p.x + p.maxWidth - 1;
      for (const d of w.decor) {
        expect(x1 < d.x || p.x > d.x + DECOR_DEFS[d.kind].width - 1).toBe(true);
      }
      expect(PLANT_DEFS[p.kind]).toBeDefined();
    }
  });
});
