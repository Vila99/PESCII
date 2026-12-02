import { DECOR_DEFS } from '../sim/decor';
import { SPECIES } from '../sim/species';
import { FORMAT_VERSION, type World } from '../sim/world';
import { MAX_COLS, MAX_ROWS, MIN_COLS, MIN_ROWS, WATER_LEFT } from '../sim/geometry';
import { DAY } from '../sim/time';
import { PLANT_DEFS, type PlantKind } from '../sim/plants';
import { RARE_LOG_LIMIT } from '../sim/bestiary';
import { RARES } from '../sim/genetics';
import { migrateV1toV2, migrateV2toV3 } from './migrations';

export const SAVE_KEY = 'pecera.world';
export const CORRUPT_BACKUP_KEY = 'pecera.world.corrupt';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Migration = (raw: any) => any;

/** MIGRATIONS[n] convierte un guardado de la versión n a la n + 1. */
export const MIGRATIONS: Record<number, Migration> = { 1: migrateV1toV2, 2: migrateV2toV3 };

export type ParseResult = { ok: true; world: World } | { ok: false; error: string };
export type LoadResult =
  | { kind: 'empty' }
  | { kind: 'ok'; world: World }
  | { kind: 'corrupt'; raw: string; error: string };

const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

export function serializeWorld(world: World): string {
  return JSON.stringify(world);
}

export function validateWorld(raw: unknown): string | null {
  if (!isObj(raw)) return 'El guardado no es un objeto';
  for (const k of ['formatVersion', 'rngState', 'nextId', 'dirt', 'lastSimulatedAt', 'streak', 'animTime', 'chestTimer', 'chestOpenUntil', 'width', 'height', 'journalReadAt', 'plantAccumMs', 'diverTimer']) {
    if (!isNum(raw[k])) return `Campo inválido: ${k}`;
  }
  for (const k of ['fish', 'eggs', 'decor', 'plants', 'pellets', 'bubbles', 'log']) {
    if (!Array.isArray(raw[k])) return `Campo inválido: ${k}`;
  }
  for (const k of ['eggs', 'pellets', 'bubbles', 'log']) {
    if ((raw[k] as unknown[]).some((e) => !isObj(e))) return `Campo inválido: ${k}`;
  }
  for (const k of ['predator', 'breedAccumMs', 'arrivalInMs']) {
    if (!isObj(raw[k]) || Array.isArray(raw[k])) return `Campo inválido: ${k}`;
  }
  if ((raw.width as number) < MIN_COLS || (raw.width as number) > MAX_COLS) return 'Campo inválido: width';
  if ((raw.height as number) < MIN_ROWS || (raw.height as number) > MAX_ROWS) return 'Campo inválido: height';
  if (!Number.isInteger(raw.width) || !Number.isInteger(raw.height)) return 'Campo inválido: width';
  if ((raw.plantAccumMs as number) < 0 || (raw.plantAccumMs as number) >= DAY) return 'Campo inválido: plantAccumMs';
  for (const k of ['breedAccumMs', 'arrivalInMs']) {
    for (const v of Object.values(raw[k] as Record<string, unknown>)) {
      if (!isNum(v) || v < 0 || v > DAY * 2) return `Campo inválido: ${k}`;
    }
  }
  for (const k of ['diverTimer', 'chestTimer']) {
    const v = raw[k] as number;
    if (v < -1 || v > 3600) return `Campo inválido: ${k}`;
  }
  if ((raw.plants as unknown[]).length > Math.floor(MAX_COLS / 6)) return 'Campo inválido: plants';
  if (typeof raw.streakCheckedDay !== 'string') return 'Campo inválido: streakCheckedDay';
  for (const k of ['lastFedDay', 'lastCleanedDay']) {
    if (raw[k] !== null && typeof raw[k] !== 'string') return `Campo inválido: ${k}`;
  }
  if (typeof raw.lightOn !== 'boolean') return 'Campo inválido: lightOn';
  for (const f of raw.fish as unknown[]) {
    if (
      !isObj(f) || !isNum(f.id) || typeof f.name !== 'string' ||
      typeof f.species !== 'string' || !Object.hasOwn(SPECIES, f.species) ||
      !isNum(f.x) || !isNum(f.y) || !isNum(f.ageMs) || !isNum(f.hunger) || !isObj(f.genes)
    ) return 'Hay un pez con datos inválidos';
  }
  for (const d of raw.decor as unknown[]) {
    if (!isObj(d) || !isNum(d.id) || !isNum(d.x) || typeof d.kind !== 'string' || !Object.hasOwn(DECOR_DEFS, d.kind)) {
      return 'Hay decoración con datos inválidos';
    }
  }
  for (const p of raw.plants as unknown[]) {
    if (
      !isObj(p) || !isNum(p.id) || !isNum(p.x) || !isNum(p.seed) || !isNum(p.growth) ||
      !isNum(p.maxHeight) || !isNum(p.maxWidth) || typeof p.kind !== 'string' || !Object.hasOwn(PLANT_DEFS, p.kind)
    ) return 'Hay una planta con datos inválidos';
    const [h0, h1] = PLANT_DEFS[p.kind as PlantKind].heightRange;
    const [w0, w1] = PLANT_DEFS[p.kind as PlantKind].widthRange;
    if (
      (p.growth as number) < 0 || (p.growth as number) > 1 ||
      (p.maxHeight as number) < h0 || (p.maxHeight as number) > h1 ||
      (p.maxWidth as number) < w0 || (p.maxWidth as number) > w1 ||
      (p.x as number) < WATER_LEFT || (p.x as number) > (raw.width as number)
    ) return 'Hay una planta con datos inválidos';
  }
  return validateBestiary(raw.bestiary);
}

const isSpeciesKey = (k: string) => Object.hasOwn(SPECIES, k);
const isRecord = (d: unknown): boolean =>
  isObj(d) && typeof d.species === 'string' && isSpeciesKey(d.species) &&
  typeof d.rare === 'string' && (RARES as string[]).includes(d.rare) &&
  typeof d.name === 'string' && isNum(d.t) &&
  (d.parents === null || (Array.isArray(d.parents) && d.parents.length === 2 && d.parents.every((p) => typeof p === 'string')));

function validateBestiary(b: unknown): string | null {
  const err = 'Campo inválido: bestiary';
  if (!isObj(b) || Array.isArray(b)) return err;
  for (const k of ['births', 'arrivals']) {
    const m = b[k];
    if (!isObj(m) || Array.isArray(m)) return err;
    for (const [key, v] of Object.entries(m)) {
      if (!isSpeciesKey(key) || !isNum(v) || v < 0) return err;
    }
  }
  if (!Array.isArray(b.discoveries) || b.discoveries.length > RARES.length * Object.keys(SPECIES).length) return err;
  if (!b.discoveries.every((d) => isRecord(d))) return err;
  if (!Array.isArray(b.rareLog) || b.rareLog.length > RARE_LOG_LIMIT) return err;
  if (!b.rareLog.every((d) => isRecord(d))) return err;
  if (!isNum(b.seenAt)) return err;
  return null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function migrate(raw: any, migrations: Record<number, Migration> = MIGRATIONS, target = FORMAT_VERSION): any {
  let current = raw;
  while (current.formatVersion < target) {
    const prev: number = current.formatVersion;
    const step = migrations[prev];
    if (!step) throw new Error(`No hay migración desde la versión ${prev}`);
    current = step(current);
    const next = current?.formatVersion;
    if (typeof next !== 'number' || !(next > prev)) {
      throw new Error(`La migración desde la versión ${prev} no avanzó`);
    }
  }
  return current;
}

export function parseWorld(json: string, migrations: Record<number, Migration> = MIGRATIONS, target = FORMAT_VERSION): ParseResult {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { ok: false, error: 'El archivo no es JSON válido' };
  }
  if (!isObj(raw) || !isNum(raw.formatVersion)) return { ok: false, error: 'Falta formatVersion' };
  if (raw.formatVersion > target) return { ok: false, error: 'El guardado es de una versión más nueva de la pecera' };
  let migrated: unknown;
  try {
    migrated = migrate(raw, migrations, target);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const err = validateWorld(migrated);
  if (err) return { ok: false, error: err };
  const world = migrated as World;
  return { ok: true, world };
}

export function loadWorld(storage: Pick<Storage, 'getItem'>): LoadResult {
  const raw = storage.getItem(SAVE_KEY);
  if (raw === null) return { kind: 'empty' };
  const res = parseWorld(raw);
  return res.ok ? { kind: 'ok', world: res.world } : { kind: 'corrupt', raw, error: res.error };
}

export function saveWorld(storage: Pick<Storage, 'setItem'>, world: World): void {
  storage.setItem(SAVE_KEY, serializeWorld(world));
}
