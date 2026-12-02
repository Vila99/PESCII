import { stageOf, type Fish } from '../sim/fish';
import { SPECIES } from '../sim/species';

export interface Hsl {
  h: number;
  s: number;
  l: number;
}

export const EYE: Hsl = { h: 0, s: 0, l: 95 };

/** light: 0 = noche (apagado), 1 = pleno día. */
export function hslCss(c: Hsl, light = 1): string {
  const l = c.l * (0.35 + 0.65 * light);
  const s = c.s * (0.5 + 0.5 * light);
  return `hsl(${Math.round(c.h)} ${Math.round(s)}% ${Math.round(l)}%)`;
}

export function fishColors(f: Fish): { primary: Hsl; secondary: Hsl } {
  const sp = SPECIES[f.species];
  let primary: Hsl = { h: f.genes.hue, s: sp.primary.sat, l: sp.primary.light };
  let secondary: Hsl = { h: f.genes.hue2, s: sp.secondary.sat, l: sp.secondary.light };
  switch (f.genes.rare) {
    case 'albino':
      primary = { h: primary.h, s: 0, l: 92 };
      secondary = { h: secondary.h, s: 10, l: 80 };
      break;
    case 'golden':
      primary = { h: 46, s: 100, l: 58 };
      break;
    case 'offrange':
      primary = { ...primary, h: (primary.h + 180) % 360 };
      break;
    case 'none':
      break;
  }
  if (f.hunger >= 80) {
    primary = { ...primary, s: primary.s * 0.5, l: primary.l * 0.8 };
    secondary = { ...secondary, s: secondary.s * 0.5, l: secondary.l * 0.8 };
  }
  if (stageOf(f) === 'elder') {
    primary = { ...primary, s: primary.s * 0.7 };
    secondary = { ...secondary, s: secondary.s * 0.7 };
  }
  return { primary, secondary };
}

/** Fondo del agua: azul de día, oscuro de noche, verdoso con suciedad. */
export function waterColor(light: number, dirt: number): string {
  const h = 205 - (dirt / 100) * 60;
  const s = 55 - (dirt / 100) * 15;
  const l = 4 + 8 * light;
  return `hsl(${Math.round(h)} ${Math.round(s)}% ${l.toFixed(1)}%)`;
}
