import type { RareRecord } from '../sim/bestiary';
import { SPECIES, SPECIES_IDS, type Glyph, type SpeciesId } from '../sim/species';
import type { World } from '../sim/world';

export const LOG_PER_PAGE = 8;

export type BookPage =
  | { kind: 'cover' }
  | { kind: 'index' }
  | { kind: 'species'; species: SpeciesId; side: 'left' | 'right' }
  | { kind: 'log'; records: RareRecord[]; page: number; total: number }
  | { kind: 'blank' };

/** Las páginas siempre vienen en dobles: la primera es izquierda y la segunda derecha. */
export function buildPages(world: World, _now: number): BookPage[] {
  const pages: BookPage[] = [{ kind: 'cover' }, { kind: 'index' }];
  for (const species of SPECIES_IDS) {
    pages.push({ kind: 'species', species, side: 'left' }, { kind: 'species', species, side: 'right' });
  }
  const records = world.bestiary.rareLog;
  const total = Math.max(1, Math.ceil(records.length / LOG_PER_PAGE));
  for (let p = 0; p < total; p++) {
    pages.push({ kind: 'log', records: records.slice(p * LOG_PER_PAGE, (p + 1) * LOG_PER_PAGE), page: p + 1, total });
  }
  if (pages.length % 2 === 1) pages.push({ kind: 'blank' });
  return pages;
}

export function spreadIndexOf(pages: BookPage[], species: SpeciesId): number {
  return pages.findIndex((p) => p.kind === 'species' && p.species === species && p.side === 'left');
}

export function lifespanWeeks(species: SpeciesId): number {
  return Math.round(SPECIES[species].lifespanDays / 7);
}

/** Zona donde vive la especie, en texto. */
const ZONE_OVERRIDE: Partial<Record<SpeciesId, string>> = {
  clownfish: 'junto a la anémona',
  snail: 'cristal y fondo',
  shrimp: 'fondo',
};

export function zoneLabel(species: SpeciesId): string {
  const o = ZONE_OVERRIDE[species];
  if (o) return o;
  const sp = SPECIES[species];
  if (sp.bottomDweller) return 'fondo';
  const mid = (sp.zone[0] + sp.zone[1]) / 2;
  if (mid < 0.3) return 'superficie';
  if (mid > 0.7) return 'fondo';
  return 'media agua';
}

const LETTERS: Record<string, string[]> = {
  B: ['####.', '#...#', '####.', '#...#', '####.'],
  E: ['#####', '#....', '####.', '#....', '#####'],
  S: ['.####', '#....', '.###.', '....#', '####.'],
  T: ['#####', '..#..', '..#..', '..#..', '..#..'],
  I: ['#####', '..#..', '..#..', '..#..', '#####'],
  A: ['.###.', '#...#', '#####', '#...#', '#...#'],
  R: ['####.', '#...#', '####.', '#..#.', '#...#'],
  O: ['.###.', '#...#', '#...#', '#...#', '.###.'],
};

/** Título de la portada, construido a partir de letras de 5×5 con un hueco de 1 columna. */
export const TITLE_ART: string[] = [0, 1, 2, 3, 4].map((row) =>
  [...'BESTIARIO'].map((ch) => LETTERS[ch][row]).join(' ').replace(/#/g, '█').replace(/\./g, ' '),
);

/** Etapas de vida de la especie con su sprite real: alevín, juvenil, adulto (y inflado en el pez globo). */
export function stageSprites(species: SpeciesId): Array<{ label: string; glyph: Glyph }> {
  const sp = SPECIES[species];
  const list = (['fry', 'juvenile', 'adult'] as const).map((st, i) => ({
    label: ['alevín', 'juvenil', 'adulto'][i],
    glyph: { text: sp.sprites[st], mask: sp.masks[st] },
  }));
  if (sp.inflated) list.push({ label: 'inflado', glyph: sp.inflated });
  return list;
}
