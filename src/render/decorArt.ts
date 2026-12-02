import type { DecorKind } from '../sim/decor';
import { DECOR_DEFS } from '../sim/decor';

function fit(lines: string[], width: number): string[] {
  return lines.map((l) => {
    const n = [...l].length;
    if (n > width) throw new Error(`Arte demasiado ancho (${n} > ${width}): "${l}"`);
    return l + ' '.repeat(width - n);
  });
}

const flag = (t: number) => (Math.floor(t * 3) % 2 === 0 ? '|>>' : '|>-');

function castle(t: number): string[] {
  const f = flag(t);
  return [
    `   ${f}             ${f}`,
    '   _|_      /\\      _|_',
    '  |▒▒▒|    /▓▓\\    |▒▒▒|',
    '__|▒▒▒|___/▓▓▓▓\\___|▒▒▒|',
    '|  ▓▓   ┌──────┐   ▓▓  |',
    '|  ▓▓   │      │       |',
    '|       │      │   ▓▓  |',
    '|  ▓▓   │      │       |',
    '▄▄▄▄▄▄▄▄█▄▄▄▄▄▄█▄▄▄▄▄▄▄▄',
  ];
}

const SHIP = [
  '                  ╱│',
  '                 ╱ │╲',
  '                ╱  │ ╲',
  '      _________╱___│__╲____',
  '      ╲  o    o    o    o ╲',
  '       ╲  ░░░░  ┌──┐  ░░░ ╲',
  '        ╲_______│  │______╲',
  '   ▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄▄',
];

const ARCH = [
  '     ▄▄▓▓▓▓▓▓▄▄',
  '   ▄▓▓▒▒▒▒▒▒▒▒▓▓▄',
  '  ▓▓▒░        ░▒▓▓',
  ' ▓▓▒░          ░▒▓▓',
  ' ▓▒░            ░▒▓',
  '▓▓▒              ▒▓▓',
  '▓▓▒   ░      ░   ▒▓▓',
  '▓▓▓▓▄          ▄▓▓▓▓',
];

const STONE_S = ['▄█▄'];
const STONE_M = [' ▄▓▓▄ ', '▓▓▒▒▓▓'];
const STONE_L = ['  ▄▄▓▄▄  ', ' ▓▓▒▒▒▓▓ ', '▓▓▒   ▒▓▓'];

const DIVER = [
  '   ___',
  '  /   \\',
  ' | (o) |',
  '  \\___/',
  '  /| |\\',
  ' / |_| \\',
  '   / \\',
  '  ▄▀ ▀▄',
];

function chest(open: boolean): string[] {
  return open
    ? [' _________', '/ $ $ $ $ \\', '|=========|', '|   ┌─┐   |', '|___└─┘___|']
    : ['           ', ' _________', '/=========\\', '|   ┌─┐   |', '|___└─┘___|'];
}

function anemone(t: number): string[] {
  return Math.floor(t * 1.5) % 2 === 0
    ? [' \\|/\\|/', '  \\|||/', '   |_|']
    : [' /|\\/|\\', '  /|||\\', '   |_|'];
}

/** Líneas de arriba abajo; cada una mide exactamente DECOR_DEFS[kind].width. */
export function decorArt(kind: DecorKind, t: number, chestOpen: boolean): string[] {
  const w = DECOR_DEFS[kind].width;
  switch (kind) {
    case 'castle': return fit(castle(t), w);
    case 'shipwreck': return fit(SHIP, w);
    case 'arch': return fit(ARCH, w);
    case 'stoneS': return fit(STONE_S, w);
    case 'stoneM': return fit(STONE_M, w);
    case 'stoneL': return fit(STONE_L, w);
    case 'diver': return fit(DIVER, w);
    case 'chest': return fit(chest(chestOpen), w);
    case 'anemone': return fit(anemone(t), w);
  }
}
