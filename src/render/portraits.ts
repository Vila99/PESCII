import { fishColors, type Hsl } from './color';
import type { Rare } from '../sim/genetics';
import { makeFish } from '../sim/fish';
import { SPECIES, lifespanMs, type SpeciesId } from '../sim/species';

/**
 * Retratos grandes dibujados a mano, mirando a la derecha.
 * Máscara: '1' primario, '2' secundario, '0' ojo, ' ' transparente.
 */
export interface Portrait {
  lines: string[];
  mask: string[];
}

export const PORTRAITS: Record<SpeciesId, Portrait> = {
  guppy: {
    lines: [
      "        _.--._",
      " \\\\\\ ,'      `.",
      "  ====(  °      )>",
      " ///// `.      ,'",
      "        `-..-'",
    ],
    mask: [
      "        111111",
      " 222 21      11",
      "  22221  0      11",
      " 22222 11      11",
      "        111111",
    ],
  },
  clownfish: {
    lines: [
      "       _,--._",
      "  \\\\  ,'| |  `.",
      " ><  )(  | |  °  )>",
      "  ///  `.| |  _.'",
      "        `--'",
    ],
    mask: [
      "       111111",
      "  22  112 2  11",
      " 22  21  2 2  0  11",
      "  222  112 2  111",
      "        1111",
    ],
  },
  angelfish: {
    lines: [
      "         /|",
      "        / |",
      "  \\  ,-'  `-.",
      "   >=(  °     )>",
      "  //  `-.__.-'",
      "        \\ |",
      "         \\|",
    ],
    mask: [
      "         22",
      "        2 2",
      "  2  111  111",
      "   221  0     11",
      "  22  11111111",
      "        2 2",
      "         22",
    ],
  },
  pufferfish: {
    lines: [
      "      ^  ^  ^",
      "   _,/|\\/|\\/|.",
      " \\(  ::::  ° )>",
      " //(  ....    )",
      "   `'/|/\\|/|'",
      "      v  v  v",
    ],
    mask: [
      "      2  2  2",
      "   21221221221",
      " 22  2222  0 11",
      " 222  1111    1",
      "   2122212221",
      "      2  2  2",
    ],
  },
  shrimp: {
    lines: [
      "           _.-'",
      "     ,--.'  _.-'",
      " ,.-'`  °)_.-'",
      " `-.___,-'",
      "   // // //",
    ],
    mask: [
      "           2222",
      "     11112  2222",
      " 22111  022222",
      " 221111111",
      "   22 22 22",
    ],
  },
  snail: {
    lines: [
      "             \\ /",
      "    .--@@@--. \\|",
      "   /  @   @  \\ °",
      "  |  @  @@  @  |",
      "   \\  @@@@@  /",
      "  ~~`-._____.-'~~~",
    ],
    mask: [
      "             2 2",
      "    111111111 12",
      "   1  1   1  1 0",
      "  1  1  11  1  1",
      "   1  11111  1",
      "  2211111111111222",
    ],
  },
  swordfish: {
    lines: [
      "       _.--._",
      "  \\  ,'      `-.",
      "<<-(  °       =======>",
      "  /  `.      _.-'",
      "       `-.__.'",
    ],
    mask: [
      "       111111",
      "  2  11      111",
      "2221  0       22222222",
      "  2  11      1111",
      "       1111111",
    ],
  },
};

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
