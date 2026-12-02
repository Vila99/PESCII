import { describe, expect, it } from 'vitest';
import { fishColors } from '../../src/render/color';
import { composeScene } from '../../src/render/compose';
import { Grid } from '../../src/render/grid';
import { makeFish, type Fish } from '../../src/sim/fish';
import { BASE_DIMS, floorY } from '../../src/sim/geometry';
import { lifespanMs } from '../../src/sim/species';
import { createInitialWorld } from '../../src/sim/world';

const FLOOR_Y = floorY(BASE_DIMS);
const GRID_W = BASE_DIMS.width;
const GRID_H = BASE_DIMS.height;

function guppy(x: number, y: number, extra: Partial<Fish> = {}): Fish {
  return {
    ...makeFish({
      id: 500, name: 'Lu', species: 'guppy', parents: null, hunger: 0, x, y,
      ageMs: lifespanMs('guppy') * 0.5,
      genes: { hue: 0, hue2: 120, pattern: 'solid', trait: 'lazy', rare: 'none' },
    }),
    ...extra,
  };
}

describe('composeScene', () => {
  it('draws a fish where it is, facing right', () => {
    const w = createInitialWorld(Date.UTC(2026, 11, 1), 1);
    w.fish = [guppy(50, 10)];
    const g = new Grid(GRID_W, GRID_H);
    composeScene(w, g, { light: 1, selectedId: null });
    expect(g.charAt(50, 10) + g.charAt(51, 10) + g.charAt(52, 10)).toBe('><>');
  });

  it('mirrors fish facing left', () => {
    const w = createInitialWorld(Date.UTC(2026, 11, 1), 1);
    w.fish = [guppy(50, 10, { facing: -1 })];
    const g = new Grid(GRID_W, GRID_H);
    composeScene(w, g, { light: 1, selectedId: null });
    expect(g.charAt(50, 10) + g.charAt(51, 10) + g.charAt(52, 10)).toBe('<><');
  });

  it('hidden fish are drawn behind decor', () => {
    const w = createInitialWorld(Date.UTC(2026, 11, 1), 1);
    const castle = w.decor.find((d) => d.kind === 'castle')!;
    w.fish = [guppy(castle.x, FLOOR_Y, { hidden: true })];
    const g = new Grid(GRID_W, GRID_H);
    composeScene(w, g, { light: 1, selectedId: null });
    expect(g.charAt(castle.x, FLOOR_Y)).toBe('▄');
  });

  it('eggs are drawn on top of the stone they are attached to', () => {
    const w = createInitialWorld(Date.UTC(2026, 11, 1), 1);
    w.fish = [];
    w.decor = [{ id: 500, kind: 'stoneM', x: 10 }];
    const x = 11;
    const y = FLOOR_Y;
    w.eggs = [{
      id: 501, species: 'guppy', parents: ['A', 'B'], x, y, hatchInMs: 1000, ownerId: 500,
      genes: { hue: 0, hue2: 0, pattern: 'solid', trait: 'lazy', rare: 'none' },
    }];
    const g = new Grid(GRID_W, GRID_H);
    composeScene(w, g, { light: 1, selectedId: null });
    expect(g.charAt(x, y)).toBe('.');
  });

  it('albino fish lose their color', () => {
    expect(fishColors(guppy(0, 0, { genes: { hue: 0, hue2: 0, pattern: 'solid', trait: 'lazy', rare: 'albino' } })).primary.s).toBe(0);
  });
});
