import type { Rng } from './rng';
import type { SpeciesDef } from './species';

export type Pattern = 'solid' | 'stripes' | 'spots';
export type Trait = 'timid' | 'glutton' | 'curious' | 'lazy';
export type Rare = 'none' | 'albino' | 'golden' | 'offrange';

export interface Genes {
  hue: number;
  hue2: number;
  pattern: Pattern;
  trait: Trait;
  rare: Rare;
}

export const PATTERNS: Pattern[] = ['solid', 'stripes', 'spots'];
export const TRAITS: Trait[] = ['timid', 'glutton', 'curious', 'lazy'];
export const RARES: Exclude<Rare, 'none'>[] = ['albino', 'golden', 'offrange'];

export function normHue(h: number): number {
  return ((h % 360) + 360) % 360;
}

export function hueDistance(a: number, b: number): number {
  const d = Math.abs(normHue(a) - normHue(b));
  return Math.min(d, 360 - d);
}

export function clampHue(h: number, center: number, spread: number): number {
  if (spread >= 180) return normHue(h);
  const diff = ((h - center + 540) % 360) - 180;
  return normHue(center + Math.max(-spread, Math.min(spread, diff)));
}

export function circularMean(a: number, b: number): number {
  const rad = Math.PI / 180;
  const x = Math.cos(a * rad) + Math.cos(b * rad);
  const y = Math.sin(a * rad) + Math.sin(b * rad);
  if (Math.abs(x) < 1e-9 && Math.abs(y) < 1e-9) return normHue(a);
  return normHue(Math.atan2(y, x) / rad);
}

export function mutationChance(streak: number): number {
  return streak >= 7 ? 0.06 : 0.03;
}

export function randomGenes(sp: SpeciesDef, rng: Rng): Genes {
  const p = sp.primary;
  const s = sp.secondary;
  return {
    hue: clampHue(p.hueCenter + rng.range(-p.hueSpread, p.hueSpread), p.hueCenter, p.hueSpread),
    hue2: clampHue(s.hueCenter + rng.range(-s.hueSpread, s.hueSpread), s.hueCenter, s.hueSpread),
    pattern: rng.pick(PATTERNS),
    trait: rng.pick(TRAITS),
    rare: 'none',
  };
}

export function inheritGenes(sp: SpeciesDef, a: Genes, b: Genes, rng: Rng, streak: number): Genes {
  const p = sp.primary;
  const s = sp.secondary;
  const hue = clampHue(circularMean(a.hue, b.hue) + rng.range(-10, 10), p.hueCenter, p.hueSpread);
  const hue2 = clampHue(circularMean(a.hue2, b.hue2) + rng.range(-10, 10), s.hueCenter, s.hueSpread);
  const pattern = rng.chance(0.1) ? rng.pick(PATTERNS) : rng.pick([a.pattern, b.pattern]);
  const trait = rng.chance(0.2) ? rng.pick(TRAITS) : rng.pick([a.trait, b.trait]);
  const parentRare = a.rare !== 'none' ? a.rare : b.rare;
  let rare: Rare = 'none';
  if (parentRare !== 'none' && rng.chance(0.15)) rare = parentRare;
  else if (rng.chance(mutationChance(streak))) rare = rng.pick(RARES);
  return { hue, hue2, pattern, trait, rare };
}
