import { currentSprite, type Fish } from '../sim/fish';
import type { Glyph } from '../sim/species';

const MIRROR: Record<string, string> = {
  '>': '<', '<': '>', '(': ')', ')': '(', '{': '}', '}': '{', '[': ']', ']': '[', '/': '\\', '\\': '/',
};

export function mirror(s: string): string {
  return [...s].reverse().map((c) => MIRROR[c] ?? c).join('');
}

export function fishGlyphs(f: Fish, t: number): Glyph {
  const g = currentSprite(f, t);
  if (f.facing === 1) return g;
  return { text: mirror(g.text), mask: [...g.mask].reverse().join('') };
}
