import { decorTop, type Decor, type DecorKind } from '../sim/decor';
import type { Fish } from '../sim/fish';
import { SURFACE_Y, floorY } from '../sim/geometry';
import { plantHeight, type Plant, type PlantKind } from '../sim/plants';
import type { World } from '../sim/world';
import { EYE, fishColors, hslCss, type Hsl } from './color';
import type { Grid } from './grid';
import { decorArt } from './decorArt';
import { plantLines } from './plantArt';
import { fishGlyphs } from './sprites';

export interface SceneCtx {
  light: number;
  selectedId: number | null;
}

const SAND: Hsl = { h: 40, s: 40, l: 55 };
const SURFACE: Hsl = { h: 195, s: 70, l: 70 };
const GLASS: Hsl = { h: 190, s: 25, l: 60 };
const ALGAE: Hsl = { h: 110, s: 45, l: 32 };
const EGG: Hsl = { h: 50, s: 30, l: 85 };
const FOOD: Hsl = { h: 35, s: 70, l: 60 };
const BUBBLE: Hsl = { h: 195, s: 60, l: 80 };
const ZZZ: Hsl = { h: 220, s: 30, l: 80 };
const SAND_CHARS = ".,:;'` ";

/** Pseudoaleatorio estable por coordenadas (no usa el RNG de la simulación). */
function hash(a: number, b: number): number {
  let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const STONE: Hsl = { h: 30, s: 10, l: 60 };
const STONE_DARK: Hsl = { h: 30, s: 10, l: 45 };
const WOOD: Hsl = { h: 28, s: 45, l: 38 };
const PORTHOLE: Hsl = { h: 40, s: 30, l: 70 };
const SANDSTONE: Hsl = { h: 35, s: 35, l: 55 };
const PEBBLE: Hsl = { h: 220, s: 8, l: 50 };
const COPPER: Hsl = { h: 25, s: 65, l: 50 };
const GOLD: Hsl = { h: 48, s: 95, l: 60 };
const MOSS: Hsl = { h: 110, s: 45, l: 35 };

function decorColor(kind: DecorKind, ch: string, row: number, rows: number): { color: Hsl; glow: boolean } {
  switch (kind) {
    case 'castle':
      return { color: ch === '▓' || ch === '▒' ? STONE_DARK : STONE, glow: false };
    case 'shipwreck':
      return { color: ch === 'o' ? PORTHOLE : WOOD, glow: false };
    case 'arch':
      return { color: SANDSTONE, glow: false };
    case 'stoneS':
    case 'stoneM':
    case 'stoneL':
      return { color: PEBBLE, glow: false };
    case 'diver':
      return { color: COPPER, glow: false };
    case 'chest':
      return ch === '$' ? { color: GOLD, glow: true } : { color: WOOD, glow: false };
    case 'anemone':
      return { color: row < rows - 1 ? { h: 320, s: 70, l: 65 } : { h: 280, s: 45, l: 55 }, glow: false };
  }
}

function drawDecor(world: World, grid: Grid, d: Decor, t: number, light: number, chestOpen: boolean): void {
  const lines = decorArt(d.kind, t, chestOpen);
  const top = decorTop(world, d);
  const mossRows = world.dirt > 40 ? Math.ceil((world.dirt - 40) / 20) : 0;
  lines.forEach((line, r) => {
    const mossy = r >= lines.length - mossRows;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === ' ') continue;
      const { color, glow } = decorColor(d.kind, ch, r, lines.length);
      grid.put(d.x + i, top + r, ch, hslCss(mossy ? MOSS : color, light), glow && !mossy);
    }
  });
}

const PLANT_HUE: Record<PlantKind, Hsl> = {
  kelp: { h: 75, s: 45, l: 38 },
  fern: { h: 120, s: 60, l: 42 },
  broadleaf: { h: 140, s: 50, l: 28 },
  moss: { h: 85, s: 55, l: 45 },
};

function plantColor(world: World, p: Plant): Hsl {
  const base = PLANT_HUE[p.kind];
  // Brote recién nacido: verde más claro; fondo sucio: amarillea.
  const l = base.l + (p.growth < 0.3 ? 10 : 0);
  const h = base.h - (world.dirt > 60 ? 20 : 0);
  return { h, s: base.s, l };
}

function drawPlant(world: World, grid: Grid, p: Plant, t: number, light: number): void {
  const lines = plantLines(p, t);
  const color = hslCss(plantColor(world, p), light);
  const top = floorY(world) - plantHeight(p) + 1;
  lines.forEach((line, i) => {
    for (let k = 0; k < line.length; k++) {
      const ch = line[k];
      if (ch !== ' ') grid.put(p.x + k, top + i, ch, color);
    }
  });
}

function drawFish(grid: Grid, f: Fish, t: number, light: number, selected: boolean): void {
  const g = fishGlyphs(f, t);
  const { primary, secondary } = fishColors(f);
  const glow = selected || f.genes.rare !== 'none';
  const x0 = Math.round(f.x);
  for (let i = 0; i < g.text.length; i++) {
    const m = g.mask[i];
    let c = m === '0' ? EYE : m === '2' ? secondary : primary;
    if (m === '1' && f.genes.pattern === 'stripes' && i % 2 === 1) c = secondary;
    if (m === '1' && f.genes.pattern === 'spots' && (i * 7 + f.id) % 3 === 0) c = secondary;
    grid.put(x0 + i, f.y, g.text[i], hslCss(c, light), glow);
  }
  if (f.mode === 'sleep' && Math.floor(t / 1.5 + f.id) % 3 === 0) {
    grid.put(x0 + g.text.length, f.y - 1, 'z', hslCss(ZZZ, light));
  }
}

export function composeScene(world: World, grid: Grid, ctx: SceneCtx): void {
  const t = world.animTime;
  const L = ctx.light;
  if (grid.w !== world.width || grid.h !== world.height) throw new Error('Grid size mismatch');
  grid.clear();

  for (let y = floorY(world) + 1; y < world.height - 1; y++) {
    for (let x = 1; x < world.width - 1; x++) {
      grid.put(x, y, SAND_CHARS[Math.floor(hash(x, y) * SAND_CHARS.length)], hslCss(SAND, L));
    }
  }
  for (let x = 1; x < world.width - 1; x++) {
    const v = Math.sin(x * 0.3 + t * 2);
    grid.put(x, SURFACE_Y - 1, v > 0.5 ? '≈' : v > -0.3 ? '~' : '-', hslCss(SURFACE, L));
  }
  for (let y = SURFACE_Y - 1; y < world.height; y++) {
    grid.put(0, y, '|', hslCss(GLASS, L));
    grid.put(world.width - 1, y, '|', hslCss(GLASS, L));
  }
  for (let x = 0; x < world.width; x++) grid.put(x, world.height - 1, x === 0 || x === world.width - 1 ? '+' : '=', hslCss(GLASS, L));

  const algae = Math.floor((world.dirt / 100) * 80);
  for (let i = 0; i < algae; i++) {
    const x = 1 + Math.floor(hash(i, 1) * (world.width - 2));
    const y = SURFACE_Y + Math.floor(hash(i, 2) * (floorY(world) - SURFACE_Y));
    grid.put(x, y, '~%"'[i % 3], hslCss(ALGAE, L));
  }

  for (const p of world.pellets) grid.put(p.x, p.y, p.id % 2 ? '°' : '·', hslCss(FOOD, L));
  for (const b of world.bubbles) {
    grid.put(b.x, b.y, b.y < SURFACE_Y + 3 ? 'O' : Math.floor(b.phase * 10) % 2 ? 'o' : '°', hslCss(BUBBLE, L));
  }

  for (const f of world.fish) if (f.hidden) drawFish(grid, f, t, L, f.id === ctx.selectedId);
  const chestOpen = world.chestOpenUntil > t;
  for (const d of world.decor) drawDecor(world, grid, d, t, L, chestOpen);
  for (const p of world.plants) drawPlant(world, grid, p, t, L);
  for (const e of world.eggs) grid.put(e.x, e.y, '.', hslCss(EGG, L));
  for (const f of world.fish) if (!f.hidden) drawFish(grid, f, t, L, f.id === ctx.selectedId);
}
