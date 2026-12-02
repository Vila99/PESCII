import { describe, expect, it } from 'vitest';
import {
  circularMean, clampHue, hueDistance, inheritGenes, mutationChance, randomGenes, type Genes,
} from '../../src/sim/genetics';
import { Rng } from '../../src/sim/rng';
import { SPECIES } from '../../src/sim/species';

describe('hue helpers', () => {
  it('circularMean wraps around 0', () => {
    expect(circularMean(350, 10)).toBeCloseTo(0);
    expect(circularMean(90, 180)).toBeCloseTo(135);
  });

  it('clampHue keeps hue within spread of center', () => {
    expect(clampHue(60, 25, 8)).toBeCloseTo(33);
    expect(clampHue(350, 25, 8)).toBeCloseTo(17);
    expect(clampHue(300, 0, 180)).toBe(300);
  });
});

describe('inheritance', () => {
  const sp = SPECIES.clownfish;
  const parent: Genes = { hue: 25, hue2: 0, pattern: 'stripes', trait: 'timid', rare: 'none' };

  it('children stay within species hue range', () => {
    const rng = new Rng(9);
    for (let i = 0; i < 2000; i++) {
      const child = inheritGenes(sp, parent, { ...parent, hue: 33 }, rng, 0);
      expect(hueDistance(child.hue, sp.primary.hueCenter)).toBeLessThanOrEqual(sp.primary.hueSpread + 1e-9);
    }
  });

  it('guppy hues are free to drift anywhere', () => {
    const rng = new Rng(2);
    const g = randomGenes(SPECIES.guppy, rng);
    expect(g.hue).toBeGreaterThanOrEqual(0);
    expect(g.hue).toBeLessThan(360);
  });

  it('mutation rate is ~3% normally and ~6% with a 7-day streak', () => {
    expect(mutationChance(0)).toBe(0.03);
    expect(mutationChance(7)).toBe(0.06);
    const rate = (streak: number) => {
      const rng = new Rng(123);
      let rare = 0;
      const n = 20000;
      for (let i = 0; i < n; i++) if (inheritGenes(sp, parent, parent, rng, streak).rare !== 'none') rare++;
      return rare / n;
    };
    expect(rate(0)).toBeGreaterThan(0.022);
    expect(rate(0)).toBeLessThan(0.038);
    expect(rate(7)).toBeGreaterThan(0.05);
    expect(rate(7)).toBeLessThan(0.07);
  });

  it('rare parents sometimes pass rarity on', () => {
    const rng = new Rng(5);
    const golden: Genes = { ...parent, rare: 'golden' };
    let golds = 0;
    for (let i = 0; i < 5000; i++) if (inheritGenes(sp, golden, parent, rng, 0).rare === 'golden') golds++;
    expect(golds / 5000).toBeGreaterThan(0.12);
    expect(golds / 5000).toBeLessThan(0.2);
  });
});
