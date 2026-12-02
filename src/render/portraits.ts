import { fishColors, type Hsl } from './color';
import type { Rare } from '../sim/genetics';
import { makeFish } from '../sim/fish';
import { SPECIES, lifespanMs, type SpeciesId } from '../sim/species';

/** Colores de un ejemplar de muestra de la especie (tonos centrales) con la mutación indicada. */
export function portraitColors(species: SpeciesId, rare: Rare): { primary: Hsl; secondary: Hsl } {
  const sp = SPECIES[species];
  const sample = makeFish({
    id: 0, name: '', species, parents: null, ageMs: 0, hunger: 0, x: 0, y: 0,
    genes: { hue: sp.primary.hueCenter, hue2: sp.secondary.hueCenter, pattern: 'solid', trait: 'lazy', rare },
  });
  // Edad adulta: sin el tono apagado de los ancianos.
  sample.ageMs = lifespanMs(species) * 0.5;
  return fishColors(sample);
}
