import type { Decor } from '../sim/decor';
import { currentSprite, type Fish } from '../sim/fish';
import { clamp } from '../sim/geometry';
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

const CAVE = ['  _/\\_/\\_  ', ' |  ___  | ', ' | [   ] | ', '_|_[___]_|_'];
const ANEMONE_A = [' \\|/\\|/ ', '  \\|||/ ', '   |_|  '];
const ANEMONE_B = [' /|\\/|\\ ', '  /|||\\ ', '   |_|  '];
const CHEST_CLOSED = [' _____ ', '|=$$$=|', '|_____|'];
const CHEST_OPEN = ['/=====\\', '|=$$$=|', '|_____|'];
const ROCK = [' ▄▟▙▄ ', '▟████▙'];

function plantLines(seed: number, t: number): string[] {
  const lines: string[] = [];
  const flip = Math.floor(t * 2 + seed);
  for (let i = 0; i < 8; i++) {
    const row = [' ', ' ', ' '];
    const sway = Math.round(Math.sin(t * 1.2 + seed + i * 0.6) * 0.6);
    const a = clamp(1 + sway, 0, 2);
    row[a] = (i + flip) % 2 === 0 ? '(' : ')';
    if (i >= 3) row[a === 0 ? 2 : 0] = (i + flip) % 2 === 0 ? ')' : '(';
    lines.push(row.join(''));
  }
  return lines;
}

/** Líneas de arriba abajo; cada una mide exactamente DECOR_DEFS[kind].width. */
export function decorLines(d: Decor, t: number, chestOpen: boolean): string[] {
  switch (d.kind) {
    case 'plant':
      return plantLines(d.id, t);
    case 'cave':
      return CAVE;
    case 'anemone':
      return Math.floor(t * 1.5) % 2 === 0 ? ANEMONE_A : ANEMONE_B;
    case 'chest':
      return chestOpen ? CHEST_OPEN : CHEST_CLOSED;
    case 'rock':
      return ROCK;
  }
}
