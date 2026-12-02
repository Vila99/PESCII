import { describe, expect, it } from 'vitest';
import {
  RARE_LOG_LIMIT, discoveryCount, discoveryText, emptyBestiary, isDiscovered, recordArrival, recordBirth, unseenCount,
} from '../../src/sim/bestiary';
import { makeFish, type Fish } from '../../src/sim/fish';
import type { Rare } from '../../src/sim/genetics';
import { stepLife } from '../../src/sim/lifecycle';
import { Rng } from '../../src/sim/rng';
import { HOUR } from '../../src/sim/time';
import { createInitialWorld, type World } from '../../src/sim/world';

const T0 = new Date(2026, 11, 1, 10).getTime();

function mk(w: World, species: Fish['species'], rare: Rare, parents: [string, string] | null = ['A', 'B']): Fish {
  return makeFish({
    id: w.nextId++, name: `N${w.nextId}`, species, parents, ageMs: 0, hunger: 0, x: 5, y: 5,
    genes: { hue: 0, hue2: 0, pattern: 'solid', trait: 'lazy', rare },
  });
}

describe('bestiary', () => {
  it('starts empty', () => {
    const w = createInitialWorld(T0, 1);
    expect(w.bestiary).toEqual(emptyBestiary(T0));
    expect(discoveryCount(w.bestiary)).toBe(0);
  });

  it('counts normal births without discoveries', () => {
    const w = createInitialWorld(T0, 1);
    expect(recordBirth(w, mk(w, 'guppy', 'none'), T0)).toBeNull();
    expect(w.bestiary.births.guppy).toBe(1);
    expect(w.bestiary.rareLog).toHaveLength(0);
  });

  it('records the first rare per (species, rare) only once but logs all', () => {
    const w = createInitialWorld(T0, 1);
    const d = recordBirth(w, mk(w, 'clownfish', 'golden'), T0 + 5);
    expect(d).not.toBeNull();
    expect(d!.parents).toEqual(['A', 'B']);
    expect(recordBirth(w, mk(w, 'clownfish', 'golden'), T0 + 6)).toBeNull();
    expect(recordBirth(w, mk(w, 'clownfish', 'albino'), T0 + 7)).not.toBeNull();
    expect(discoveryCount(w.bestiary)).toBe(2);
    expect(w.bestiary.rareLog).toHaveLength(3);
    expect(w.bestiary.rareLog[0].t).toBe(T0 + 7);
    expect(isDiscovered(w.bestiary, 'clownfish', 'golden')?.t).toBe(T0 + 5);
    expect(isDiscovered(w.bestiary, 'guppy', 'golden')).toBeNull();
  });

  it('caps the rare log', () => {
    const w = createInitialWorld(T0, 1);
    for (let i = 0; i < RARE_LOG_LIMIT + 10; i++) recordBirth(w, mk(w, 'guppy', 'albino'), T0 + i);
    expect(w.bestiary.rareLog).toHaveLength(RARE_LOG_LIMIT);
    expect(w.bestiary.rareLog[0].t).toBe(T0 + RARE_LOG_LIMIT + 9);
  });

  it('counts arrivals and unseen discoveries', () => {
    const w = createInitialWorld(T0, 1);
    recordArrival(w, mk(w, 'snail', 'none', null));
    expect(w.bestiary.arrivals.snail).toBe(1);
    recordBirth(w, mk(w, 'guppy', 'albino'), T0 + 10);
    expect(unseenCount(w.bestiary)).toBe(1);
    w.bestiary.seenAt = T0 + 10;
    expect(unseenCount(w.bestiary)).toBe(0);
  });

  it('describes a discovery', () => {
    const w = createInitialWorld(T0, 1);
    const d = recordBirth(w, mk(w, 'clownfish', 'golden'), T0)!;
    expect(discoveryText(d)).toBe('pez payaso dorado');
  });

  it('hatching a rare egg logs it in the journal', () => {
    const w = createInitialWorld(T0, 1);
    w.fish = [];
    w.eggs = [{ id: 99, species: 'clownfish', genes: { hue: 25, hue2: 0, pattern: 'solid', trait: 'lazy', rare: 'golden' }, parents: ['X', 'Y'], x: 10, y: 10, hatchInMs: 1, ownerId: null }];
    stepLife(w, HOUR, T0 + HOUR, new Rng(1));
    expect(w.bestiary.births.clownfish).toBe(1);
    expect(w.log.some((e) => e.kind === 'rare' && e.text === 'Nueva entrada en el bestiario: pez payaso dorado')).toBe(true);
  });

  it('restock records arrivals', () => {
    const w = createInitialWorld(T0, 1);
    w.fish = [];
    stepLife(w, 13 * HOUR, T0 + 13 * HOUR, new Rng(1));
    expect(Object.values(w.bestiary.arrivals).reduce((a, b) => a + (b ?? 0), 0)).toBeGreaterThan(0);
  });
});
