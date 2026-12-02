/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import { createInitialWorld } from '../../src/sim/world';
import { parseWorld } from '../../src/storage/save';
import { dryRun } from '../../src/storage/safeLoad';
import { migrateV2toV3 } from '../../src/storage/migrations';
import { FORMAT_VERSION } from '../../src/sim/world';
import v1 from '../fixtures/v1-save.json?raw';


describe('v1 → v2 migration', () => {
  it('loads a real v1 save', () => {
    const before = JSON.parse(v1);
    const res = parseWorld(v1);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const w = res.world;
    expect(w.formatVersion).toBe(FORMAT_VERSION);
    expect(w.width).toBe(120);
    expect(w.height).toBe(40);
    expect(w.fish.map((f) => [f.id, f.name, f.species, f.ageMs])).toEqual(before.fish.map((f: any) => [f.id, f.name, f.species, f.ageMs]));
    expect(w.streak).toBe(before.streak);
    expect(w.log).toEqual(before.log);
    expect(w.dirt).toBe(before.dirt);
    expect(w.lastFedDay).toBe(before.lastFedDay);
    expect(w.decor.some((d) => d.kind === 'castle')).toBe(true);
    expect(w.decor.some((d) => (d.kind as string) === 'cave')).toBe(false);
    expect(w.plants.length).toBeGreaterThan(0);
    expect(w.journalReadAt).toBe(0);
    expect(w.fish.every((f) => f.hideTarget === null && !f.hidden)).toBe(true);
    expect(dryRun(w)).toBeNull();
  });

  it('keeps an anemone after migration', () => {
    const res = parseWorld(v1);
    if (!res.ok) throw new Error(res.error);
    expect(res.world.decor.some((d) => d.kind === 'anemone')).toBe(true);
  });

  it('rejects v2 saves with unknown plant kinds', () => {
    const res = parseWorld(v1);
    if (!res.ok) throw new Error(res.error);
    const bad = JSON.parse(JSON.stringify(res.world));
    bad.plants[0].kind = 'cactus';
    expect(parseWorld(JSON.stringify(bad)).ok).toBe(false);
  });
});

describe('v2 → v3 migration', () => {
  const v2 = () => {
    const w = JSON.parse(JSON.stringify(createInitialWorld(1000, 5)));
    delete w.bestiary;
    w.formatVersion = 2;
    w.lastSimulatedAt = 5000;
    w.fish[0].genes.rare = 'golden';
    w.fish[0].parents = ['P', 'Q'];
    w.fish[1].genes.rare = 'golden';
    w.fish[2].genes.rare = 'albino';
    w.fish[2].departing = false;
    return w;
  };

  it('seeds the bestiary from living rare fish without duplicates', () => {
    const out = migrateV2toV3(v2());
    expect(out.formatVersion).toBe(3);
    expect(out.bestiary.seenAt).toBe(0);
    expect(out.bestiary.births).toEqual({});
    const keys = out.bestiary.discoveries.map((d: any) => `${d.species}:${d.rare}`);
    expect(new Set(keys).size).toBe(keys.length);
    const first = out.bestiary.discoveries.find((d: any) => d.name === out.fish[0].name);
    expect(first.t).toBe(5000);
    expect(first.parents).toEqual(['P', 'Q']);
    expect(out.bestiary.rareLog.length).toBeGreaterThanOrEqual(out.bestiary.discoveries.length);
  });

  it('a migrated v2 save parses and validates', () => {
    const res = parseWorld(JSON.stringify(v2()));
    expect(res.ok).toBe(true);
    if (res.ok) expect(dryRun(res.world)).toBeNull();
  });
});
