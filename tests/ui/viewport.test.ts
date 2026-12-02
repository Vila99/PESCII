import { describe, expect, it } from 'vitest';
import { dimsForViewport, layoutForViewport } from '../../src/ui/viewport';

describe('dimsForViewport', () => {
  it('fills a 1920x1080 window with legible cells', () => {
    expect(dimsForViewport(1920, 1080)).toEqual({ width: 228, height: 64 });
  });
  it('respects the minimum on phones', () => {
    expect(dimsForViewport(390, 844)).toEqual({ width: 80, height: 50 });
  });
  it('respects the maximum on huge screens', () => {
    expect(dimsForViewport(5000, 3000)).toEqual({ width: 240, height: 70 });
  });
});

describe('layoutForViewport', () => {
  it('scrolls a narrow phone with legible cells', () => {
    const l = layoutForViewport(390, 752, true);
    expect(l.dims.width).toBe(80);
    expect(l.dims.height).toBe(48);
    expect(l.canvasCssW).toBeCloseTo(624, 5);
    expect(l.canvasCssH).toBeCloseTo(48 * 15.6, 5);
    expect(l.scrollable).toBe(true);
  });
  it('keeps desktop unchanged', () => {
    const l = layoutForViewport(1920, 1080, false);
    expect(l.dims).toEqual(dimsForViewport(1920, 1080));
    expect(l.canvasCssW).toBe(1920);
    expect(l.canvasCssH).toBe(1080);
    expect(l.scrollable).toBe(false);
  });
  it('does not scroll a non-narrow 800px tablet', () => {
    const l = layoutForViewport(800, 1000, false);
    expect(l.scrollable).toBe(false);
    expect(l.canvasCssW).toBe(800);
  });
  it('does not scroll a narrow screen that already fits 80+ columns', () => {
    expect(layoutForViewport(699, 800, true).scrollable).toBe(false);
  });
});
