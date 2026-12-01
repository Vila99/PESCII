import { describe, expect, it } from 'vitest';
import { decorLines, mirror } from '../../src/render/sprites';
import { hslCss } from '../../src/render/color';
import { DECOR_DEFS, type DecorKind } from '../../src/sim/decor';

describe('sprites', () => {
  it('mirrors fish to face left', () => {
    expect(mirror('><(((°>')).toBe('<°)))><');
    expect(mirror(',;\\')).toBe('/;,');
  });

  it('decor art matches its declared size in every frame', () => {
    for (const kind of Object.keys(DECOR_DEFS) as DecorKind[]) {
      const def = DECOR_DEFS[kind];
      for (const t of [0, 0.7, 1.4, 3.3]) {
        for (const open of [false, true]) {
          const lines = decorLines({ id: 1, kind, x: 10 }, t, open);
          expect(lines, kind).toHaveLength(def.height);
          for (const l of lines) expect(l.length, `${kind}: "${l}"`).toBe(def.width);
        }
      }
    }
  });
});

describe('color', () => {
  it('formats hsl and dims with light', () => {
    expect(hslCss({ h: 10, s: 80, l: 50 })).toBe('hsl(10 80% 50%)');
    expect(hslCss({ h: 10, s: 80, l: 50 }, 0)).toBe('hsl(10 40% 18%)');
  });
});
