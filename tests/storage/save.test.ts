import { describe, expect, it } from 'vitest';
import { exportFilename } from '../../src/storage/io';
import { loadWorld, parseWorld, saveWorld, SAVE_KEY, serializeWorld } from '../../src/storage/save';
import { dryRun } from '../../src/storage/safeLoad';
import { createInitialWorld } from '../../src/sim/world';

const T0 = new Date(2026, 11, 1, 10).getTime();

class MemoryStorage {
  private m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
}

describe('save format', () => {
  it('round-trips a world exactly', () => {
    const w = createInitialWorld(T0, 3);
    const res = parseWorld(serializeWorld(w));
    expect(res.ok).toBe(true);
    if (res.ok) expect(res.world).toEqual(w);
  });

  it('rejects invalid JSON', () => {
    expect(parseWorld('{nope').ok).toBe(false);
  });

  it('rejects missing fields and names the field', () => {
    const raw = JSON.parse(serializeWorld(createInitialWorld(T0, 3)));
    delete raw.fish;
    const res = parseWorld(JSON.stringify(raw));
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toContain('fish');
  });

  it('rejects unknown species', () => {
    const raw = JSON.parse(serializeWorld(createInitialWorld(T0, 3)));
    raw.fish[0].species = 'shark';
    expect(parseWorld(JSON.stringify(raw)).ok).toBe(false);
  });

  it('rejects inherited-property species and decor kinds', () => {
    const raw = JSON.parse(serializeWorld(createInitialWorld(T0, 3)));
    raw.fish[0].species = 'constructor';
    expect(parseWorld(JSON.stringify(raw)).ok).toBe(false);
    const raw2 = JSON.parse(serializeWorld(createInitialWorld(T0, 3)));
    raw2.decor[0].kind = 'toString';
    expect(parseWorld(JSON.stringify(raw2)).ok).toBe(false);
  });

  it('rejects non-string lastFedDay', () => {
    const raw = JSON.parse(serializeWorld(createInitialWorld(T0, 3)));
    raw.lastFedDay = 5;
    expect(parseWorld(JSON.stringify(raw)).ok).toBe(false);
  });

  it('dryRun passes a fresh world and reports a broken one', () => {
    expect(dryRun(createInitialWorld(T0, 3))).toBeNull();
    const w = createInitialWorld(T0, 3);
    (w as unknown as { fish: unknown }).fish = [null];
    expect(dryRun(w)).not.toBeNull();
  });

  it('rejects saves from a newer version', () => {
    const raw = JSON.parse(serializeWorld(createInitialWorld(T0, 3)));
    raw.formatVersion = 99;
    expect(parseWorld(JSON.stringify(raw)).ok).toBe(false);
  });

  it('rejects a migration that does not advance formatVersion', () => {
    const raw = JSON.parse(serializeWorld(createInitialWorld(T0, 3)));
    const migrations = { 3: (r: any) => ({ ...r }) };
    expect(parseWorld(JSON.stringify(raw), migrations, 4).ok).toBe(false);
  });

  it('rejects eggs with non-object elements and names the field', () => {
    const raw = JSON.parse(serializeWorld(createInitialWorld(T0, 3)));
    raw.eggs = [null];
    const res = parseWorld(JSON.stringify(raw));
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toContain('eggs');
  });

  it('rejects predator given as an array and names the field', () => {
    const raw = JSON.parse(serializeWorld(createInitialWorld(T0, 3)));
    raw.predator = [];
    const res = parseWorld(JSON.stringify(raw));
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.error).toContain('predator');
  });

  it('applies migrations up to the target version', () => {
    const raw = JSON.parse(serializeWorld(createInitialWorld(T0, 3)));
    const migrations = { 3: (r: any) => ({ ...r, formatVersion: 4, migrated: true }) };
    const res = parseWorld(JSON.stringify(raw), migrations, 4);
    expect(res.ok).toBe(true);
    if (res.ok) expect((res.world as any).migrated).toBe(true);
  });
});

describe('load and save', () => {
  it('reports empty, ok and corrupt states', () => {
    const s = new MemoryStorage();
    expect(loadWorld(s).kind).toBe('empty');
    const w = createInitialWorld(T0, 3);
    saveWorld(s, w);
    const ok = loadWorld(s);
    expect(ok.kind).toBe('ok');
    s.setItem(SAVE_KEY, 'garbage');
    const bad = loadWorld(s);
    expect(bad.kind).toBe('corrupt');
    if (bad.kind === 'corrupt') expect(bad.raw).toBe('garbage');
  });

  it('export file name carries the date', () => {
    expect(exportFilename(T0)).toBe('mi-pecera-2026-12-01.json');
  });
});

describe('range validation of imported worlds', () => {
  const mutated = (fn: (raw: any) => void) => { // eslint-disable-line @typescript-eslint/no-explicit-any
    const raw = JSON.parse(serializeWorld(createInitialWorld(T0, 3)));
    fn(raw);
    return parseWorld(JSON.stringify(raw)).ok;
  };
  it('rejects absurd plant sizes', () => {
    expect(mutated((r) => { r.plants[0].maxWidth = 1e9; })).toBe(false);
  });
  it('rejects absurd accumulators', () => {
    expect(mutated((r) => { r.plantAccumMs = 1e300; })).toBe(false);
    expect(mutated((r) => { r.breedAccumMs.guppy = 1e300; })).toBe(false);
  });
  it('rejects too many plants', () => {
    expect(mutated((r) => { r.plants = Array.from({ length: 100 }, () => ({ ...r.plants[0] })); })).toBe(false);
  });
  it('rejects non-integer dimensions', () => {
    expect(mutated((r) => { r.width = 120.5; })).toBe(false);
  });
  it('accepts a normal world', () => {
    expect(mutated(() => {})).toBe(true);
  });

  describe('bestiary validation', () => {
    const base = () => JSON.parse(serializeWorld(createInitialWorld(T0, 3)));
    const bad = (mut: (r: any) => void) => {
      const raw = base();
      mut(raw);
      const res = parseWorld(JSON.stringify(raw));
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.error).toContain('bestiary');
    };
    const disc = { species: 'guppy', rare: 'golden', name: 'X', t: 1, parents: null };

    it('accepts a valid bestiary', () => {
      const raw = base();
      raw.bestiary.discoveries = [disc, { ...disc, parents: ['A', 'B'] }];
      raw.bestiary.rareLog = [disc];
      raw.bestiary.births = { guppy: 3 };
      expect(parseWorld(JSON.stringify(raw)).ok).toBe(true);
    });
    it('rejects a missing or non-object bestiary', () => {
      bad((r) => { delete r.bestiary; });
      bad((r) => { r.bestiary = []; });
    });
    it('rejects bad births/arrivals', () => {
      bad((r) => { r.bestiary.births = []; });
      bad((r) => { r.bestiary.births = { dragon: 1 }; });
      bad((r) => { r.bestiary.arrivals = { guppy: -1 }; });
      bad((r) => { r.bestiary.arrivals = { guppy: 'x' }; });
    });
    it('rejects bad discoveries', () => {
      bad((r) => { r.bestiary.discoveries = {}; });
      bad((r) => { r.bestiary.discoveries = Array(22).fill(disc); });
      bad((r) => { r.bestiary.discoveries = [{ ...disc, species: 'dragon' }]; });
      bad((r) => { r.bestiary.discoveries = [{ ...disc, rare: 'none' }]; });
      bad((r) => { r.bestiary.discoveries = [{ ...disc, name: 3 }]; });
      bad((r) => { r.bestiary.discoveries = [{ ...disc, t: null }]; });
      bad((r) => { r.bestiary.discoveries = [{ ...disc, parents: ['A'] }]; });
      bad((r) => { r.bestiary.discoveries = [null]; });
    });
    it('rejects bad rareLog and seenAt', () => {
      bad((r) => { r.bestiary.rareLog = Array(201).fill(disc); });
      bad((r) => { r.bestiary.rareLog = [{ ...disc, rare: 'x' }]; });
      bad((r) => { r.bestiary.seenAt = 'a'; });
    });
  });
});
