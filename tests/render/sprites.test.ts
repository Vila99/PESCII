import { describe, expect, it } from 'vitest';
import { mirror } from '../../src/render/sprites';
import { hslCss } from '../../src/render/color';

describe('sprites', () => {
  it('mirrors fish to face left', () => {
    expect(mirror('><(((°>')).toBe('<°)))><');
    expect(mirror(',;\\')).toBe('/;,');
  });
});

describe('color', () => {
  it('formats hsl and dims with light', () => {
    expect(hslCss({ h: 10, s: 80, l: 50 })).toBe('hsl(10 80% 50%)');
    expect(hslCss({ h: 10, s: 80, l: 50 }, 0)).toBe('hsl(10 40% 18%)');
  });
});
