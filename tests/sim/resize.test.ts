import { describe, expect, it } from 'vitest';
import { DECOR_DEFS } from '../../src/sim/decor';
import { spriteWidth } from '../../src/sim/fish';
import { floorY, SURFACE_Y, waterRight } from '../../src/sim/geometry';
import { resizeWorld } from '../../src/sim/resize';
import { createInitialWorld, type World } from '../../src/sim/world';

const T0 = Date.UTC(2026, 11, 2);

function inside(w: World) {
  for (const f of w.fish) {
    expect(f.x).toBeGreaterThanOrEqual(1);
    expect(f.x + spriteWidth(f, w.animTime) - 1).toBeLessThanOrEqual(waterRight(w));
    expect(f.y).toBeGreaterThanOrEqual(SURFACE_Y);
    expect(f.y).toBeLessThanOrEqual(floorY(w));
  }
  for (const d of w.decor) {
    expect(d.x).toBeGreaterThanOrEqual(1);
    expect(d.x + DECOR_DEFS[d.kind].width - 1).toBeLessThanOrEqual(waterRight(w));
  }
  for (const e of w.eggs) expect(e.y).toBeLessThanOrEqual(floorY(w));
}

describe('resizeWorld', () => {
  it('grows the world keeping relative horizontal order', () => {
    const w = createInitialWorld(T0, 5);
    const order = [...w.decor].sort((a, b) => a.x - b.x).map((d) => d.id);
    resizeWorld(w, { width: 240, height: 70 });
    expect(w.width).toBe(240);
    expect(w.height).toBe(70);
    expect([...w.decor].sort((a, b) => a.x - b.x).map((d) => d.id)).toEqual(order);
    inside(w);
  });

  it('shrinks without leaving anything outside the water', () => {
    const w = createInitialWorld(T0, 5);
    resizeWorld(w, { width: 80, height: 30 });
    inside(w);
  });

  it('keeps floor-resting things on the new floor', () => {
    const w = createInitialWorld(T0, 5);
    w.pellets.push({ id: 999, x: 60, y: floorY(w), vy: 0, phase: 0, onFloor: true, floorAgeMs: 0 });
    resizeWorld(w, { width: 200, height: 60 });
    expect(w.pellets[0].y).toBe(floorY(w));
  });

  it('keeps a right-edge plant inside the wall even at full growth', () => {
    const w = createInitialWorld(T0, 5);
    const p = w.plants[0];
    p.growth = 0.1;
    p.x = waterRight(w) - p.maxWidth + 1;
    resizeWorld(w, { width: 80, height: 40 });
    p.growth = 1;
    expect(p.x + p.maxWidth - 1).toBeLessThanOrEqual(waterRight(w));
  });

  it('is a no-op for the same dims', () => {
    const w = createInitialWorld(T0, 5);
    const before = structuredClone(w);
    resizeWorld(w, { width: 120, height: 40 });
    expect(w).toEqual(before);
  });
});
