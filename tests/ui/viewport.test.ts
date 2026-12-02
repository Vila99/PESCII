import { describe, expect, it } from 'vitest';
import { dimsForViewport } from '../../src/ui/viewport';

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
