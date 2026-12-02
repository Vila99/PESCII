/// <reference types="vite/client" />
import { describe, expect, it } from 'vitest';
import { parseWorld } from '../../src/storage/save';
import { dryRun } from '../../src/storage/safeLoad';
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
