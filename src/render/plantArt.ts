import { plantHeight, plantWidth, type Plant } from '../sim/plants';

/** Pseudoaleatorio estable por semilla e índice (no usa el RNG de la simulación). */
function h(seed: number, i: number): number {
  let x = (Math.imul(seed, 2654435761) ^ Math.imul(i + 1, 1597334677)) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 2246822519);
  return ((x ^ (x >>> 13)) >>> 0) / 4294967296;
}

function blank(w: number, hgt: number): string[][] {
  return Array.from({ length: hgt }, () => Array<string>(w).fill(' '));
}

function put(g: string[][], x: number, y: number, ch: string): void {
  if (y >= 0 && y < g.length && x >= 0 && x < g[0].length) g[y][x] = ch;
}

/** Filas de arriba (0) abajo (hgt-1); la base de la planta es la última fila. */
function kelp(p: Plant, w: number, hgt: number, t: number): string[][] {
  const g = blank(w, hgt);
  const strands = w >= 4 && h(p.seed, 0) > 0.4 ? 2 : 1;
  for (let s = 0; s < strands; s++) {
    const base = strands === 1 ? Math.floor((w - 1) / 2) : s === 0 ? Math.floor(w / 4) : Math.floor((3 * w) / 4);
    const phase = h(p.seed, 10 + s) * 6;
    for (let r = 0; r < hgt; r++) {
      const fromBase = hgt - 1 - r;
      const sway = Math.round(Math.sin(t * 1.2 + phase + fromBase * 0.45) * Math.min(1.5, fromBase / 6));
      const x = Math.max(0, Math.min(w - 1, base + sway));
      put(g, x, r, (fromBase + Math.floor(t * 2 + phase)) % 2 === 0 ? '(' : ')');
      if (fromBase > 1 && h(p.seed, 100 + s * 50 + fromBase) > 0.72) put(g, x + (sway >= 0 ? 1 : -1), r, '~');
    }
  }
  return g;
}

function fern(p: Plant, w: number, hgt: number, t: number): string[][] {
  const g = blank(w, hgt);
  const c = Math.floor((w - 1) / 2);
  const sway = Math.round(Math.sin(t * 0.8 + h(p.seed, 1) * 6) * 0.6);
  for (let r = 0; r < hgt; r++) {
    const fromBase = hgt - 1 - r;
    const x = fromBase > hgt / 2 ? c + sway : c;
    put(g, x, r, r === 0 ? "'" : '│');
    if (fromBase === 0 || r === 0) continue;
    const reach = Math.max(1, Math.round(((1 - fromBase / hgt) * (w - 1)) / 2));
    const left = (fromBase + Math.floor(h(p.seed, 2) * 2)) % 2 === 0;
    for (let k = 1; k <= reach; k++) {
      const ch = k === reach ? (h(p.seed, 20 + r * 7 + k) > 0.5 ? "'" : ',') : left ? '\\' : '/';
      put(g, left ? x - k : x + k, r, ch);
    }
  }
  return g;
}

function broadleaf(p: Plant, w: number, hgt: number, t: number): string[][] {
  const g = blank(w, hgt);
  const c = Math.floor((w - 1) / 2);
  const leaves = Math.max(1, Math.min(4, Math.round(hgt / 2)));
  for (let i = 0; i < leaves; i++) {
    const r = Math.max(0, hgt - 2 - i * 2);
    const flip = h(p.seed, 30) < 0.5 ? 0 : 1;
    const dir = (i + flip) % 2 === 0 ? -1 : 1;
    const jitter = Math.floor(h(p.seed, 40 + i) * 3) - 1;
    const spread = Math.max(1, Math.round((w / 2) * (1 - i / (leaves + 1))) + jitter);
    const wob = Math.round(Math.sin(t + h(p.seed, i) * 6) * 0.5);
    const x0 = Math.max(0, Math.min(w - spread, dir < 0 ? c - spread + wob : c + 1 + wob));
    put(g, x0, r, '(');
    for (let k = 1; k < spread - 1; k++) put(g, x0 + k, r, '_');
    put(g, x0 + Math.max(1, spread - 1), r, ')');
    put(g, c, r + 1, dir < 0 ? '\\' : '/');
  }
  put(g, c, hgt - 1, '|');
  return g;
}

function moss(p: Plant, w: number, hgt: number): string[][] {
  const g = blank(w, hgt);
  const chars = ['"', ';', ',', "'", '.'];
  for (let x = 0; x < w; x++) {
    put(g, x, hgt - 1, chars[Math.floor(h(p.seed, x) * chars.length)]);
    if (hgt > 1 && h(p.seed, 200 + x) > 0.55) put(g, x, hgt - 2, chars[Math.floor(h(p.seed, 400 + x) * 3)]);
  }
  return g;
}

export function plantLines(p: Plant, t: number): string[] {
  const w = plantWidth(p);
  const hgt = plantHeight(p);
  const grid =
    p.kind === 'kelp' ? kelp(p, w, hgt, t)
    : p.kind === 'fern' ? fern(p, w, hgt, t)
    : p.kind === 'broadleaf' ? broadleaf(p, w, hgt, t)
    : moss(p, w, hgt);
  return grid.map((row) => row.join(''));
}
