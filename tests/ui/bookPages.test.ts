import { describe, expect, it } from 'vitest';
import { LOG_PER_PAGE, buildPages, TITLE_ART, lifespanWeeks, spreadIndexOf, stageSprites, zoneLabel } from '../../src/ui/bookPages';
import { SPECIES, SPECIES_IDS } from '../../src/sim/species';
import { createInitialWorld } from '../../src/sim/world';

const T0 = Date.now();

function worldWith(n: number) {
  const w = createInitialWorld(T0, 1);
  for (let i = 0; i < n; i++) {
    w.bestiary.rareLog.push({ t: T0 + i, name: `P${i}`, species: 'guppy', rare: 'golden', parents: null });
  }
  return w;
}

describe('buildPages', () => {
  it.each([[0, 18], [7, 18], [20, 20]])('with %i records has %i pages', (n, total) => {
    const pages = buildPages(worldWith(n), T0);
    expect(pages).toHaveLength(total);
    expect(pages.length % 2).toBe(0);
  });

  it('starts with cover and index and always has an even total', () => {
    for (let n = 0; n < 40; n++) expect(buildPages(worldWith(n), T0).length % 2).toBe(0);
    const pages = buildPages(worldWith(0), T0);
    expect(pages[0].kind).toBe('cover');
    expect(pages[1].kind).toBe('index');
  });

  it('puts species pages in left/right pairs in SPECIES_IDS order', () => {
    const pages = buildPages(worldWith(0), T0);
    SPECIES_IDS.forEach((id, i) => {
      expect(pages[2 + 2 * i]).toEqual({ kind: 'species', species: id, side: 'left' });
      expect(pages[3 + 2 * i]).toEqual({ kind: 'species', species: id, side: 'right' });
    });
  });

  it('splits the rare log in pages of 8 with an empty message when there are none', () => {
    const pages = buildPages(worldWith(20), T0).filter((p) => p.kind === 'log');
    expect(pages).toHaveLength(3);
    expect(pages.map((p) => p.kind === 'log' && p.records.length)).toEqual([LOG_PER_PAGE, LOG_PER_PAGE, 4]);
    const empty = buildPages(worldWith(0), T0).filter((p) => p.kind === 'log');
    expect(empty).toHaveLength(1);
    expect(empty[0].kind === 'log' && empty[0].records).toEqual([]);
  });

  it('closes odd totals with a blank page', () => {
    const pages = buildPages(worldWith(0), T0);
    expect(pages[pages.length - 1].kind).toBe('blank');
  });

  it('spreadIndexOf returns the left page index of the species', () => {
    const pages = buildPages(worldWith(0), T0);
    expect(spreadIndexOf(pages, 'guppy')).toBe(2);
    expect(spreadIndexOf(pages, 'swordfish')).toBe(14);
    for (const id of SPECIES_IDS) expect(spreadIndexOf(pages, id) % 2).toBe(0);
  });
});

describe('species facts', () => {
  it('rounds lifespan to weeks', () => {
    expect(lifespanWeeks('guppy')).toBe(3);
    expect(lifespanWeeks('swordfish')).toBe(8);
  });
  it('labels zones', () => {
    expect(zoneLabel('guppy')).toBe('superficie');
    expect(zoneLabel('shrimp')).toBe('fondo');
    expect(zoneLabel('angelfish')).toBe('media agua');
    expect(zoneLabel('clownfish')).toBe('junto a la anémona');
    expect(zoneLabel('snail')).toBe('cristal y fondo');
  });
  it('builds a title with equal-width rows', () => {
    expect(TITLE_ART).toHaveLength(5);
    const w = TITLE_ART[0].length;
    expect(w).toBeLessThanOrEqual(60);
    for (const r of TITLE_ART) expect(r.length).toBe(w);
    expect(w).toBe(53);
  });
});

describe('stageSprites', () => {
  it.each(SPECIES_IDS)('%s lists fry, juvenile and adult from SPECIES', (id) => {
    const sp = SPECIES[id];
    const list = stageSprites(id);
    expect(list.slice(0, 3).map((s) => s.label)).toEqual(['alevín', 'juvenil', 'adulto']);
    expect(list[0].glyph).toEqual({ text: sp.sprites.fry, mask: sp.masks.fry });
    expect(list[1].glyph).toEqual({ text: sp.sprites.juvenile, mask: sp.masks.juvenile });
    expect(list[2].glyph).toEqual({ text: sp.sprites.adult, mask: sp.masks.adult });
  });
  it('only the pufferfish adds an inflated stage', () => {
    for (const id of SPECIES_IDS) expect(stageSprites(id)).toHaveLength(id === 'pufferfish' ? 4 : 3);
    const last = stageSprites('pufferfish')[3];
    expect(last.label).toBe('inflado');
    expect(last.glyph).toEqual(SPECIES.pufferfish.inflated);
  });
});
