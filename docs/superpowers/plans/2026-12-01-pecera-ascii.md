# Pecera ASCII Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Construir una pecera ASCII en el navegador que funciona como ecosistema vivo (especies con ciclo de vida, genética de color, hambre, suciedad, depredador suave, día/noche) con una comida al día, guardada en el navegador y desplegada en Vercel.

**Architecture:** Simulación en TypeScript puro (`src/sim`) sin DOM, con tiempo inyectado y RNG con semilla, lo que la hace testeable. Un render (`src/render`) compone el mundo en una rejilla de caracteres de 120×40 y la pinta en `<canvas>`. La UI (`src/ui`), el guardado (`src/storage`) y `src/main.ts` conectan todo con un bucle de ~30 fps. El tiempo con la app cerrada se recupera con un catch-up en pasos de 5 minutos.

**Tech Stack:** Vite 5.4.11, TypeScript 5.6.3, Vitest 2.1.8, Node ≥ 18 (instalado: v22), Canvas 2D, `localStorage`. Despliegue estático en Vercel.

**Spec:** `docs/superpowers/specs/2026-12-01-pecera-ascii-design.md`

## Global Constraints

- Todo el texto visible para el usuario va en **español**.
- Solo caracteres de texto en la pecera (ASCII + los símbolos ya aprobados en el spec: `° · ✦ ♥ ≈ ‾ ▄ ▟ ▙ █`). Nada de imágenes.
- `src/sim/**` no puede usar `window`, `document`, `localStorage`, `Date.now()` ni `Math.random()`. El tiempo llega por parámetro (`now: number`, ms epoch) y la aleatoriedad por un `Rng`.
- Rejilla lógica: 120×40 caracteres. Superficie del agua: fila 3. Última fila de agua (fondo): fila 35.
- Límite de población: 28 peces (sin contar huevos ni el depredador).
- 1 toma de comida y 1 limpieza por **día natural local** (reinicio a las 00:00).
- Hambre: 0→100 en 36 h. Tramos: 0–50 normal, 50–80 crecimiento a la mitad y no cría, ≥ 80 pausa total. **Nunca hay muerte por hambre ni por depredador.**
- Catch-up: pasos de 5 min, tope de 60 días; si el reloj va hacia atrás, no se simula.
- Guardado en `localStorage` con `formatVersion` (actual: 1).
- TypeScript `strict` y sin variables ni parámetros sin usar.
- Commits pequeños por tarea. Mensajes en inglés con el prefijo convencional (`feat:`, `test:`, `chore:`).

## File Map

```
package.json, tsconfig.json, vite.config.ts, index.html, .gitignore, vercel.json, README.md
src/
  main.ts                 arranque, bucle, guardado periódico, visibilidad
  sim/
    rng.ts                Rng con semilla (mulberry32), estado serializable
    time.ts               constantes de tiempo, dayKey, addDays, hourOf, isNight, daylight
    geometry.ts           dimensiones de la rejilla, límites del agua, clamp
    species.ts            catálogo de especies, etapas, sprites y máscaras
    genetics.ts           genes, herencia, mutación, utilidades de tono
    names.ts              generador de nombres
    fish.ts               tipo Fish, etapa, sprite actual, makeFish
    decor.ts              tipos y medidas de la decoración, centro, contiene
    world.ts              tipo World, creación inicial, log, población, spawn
    feeding.ts            comer, limpiar, racha, caída de escamas
    lifecycle.ts          hambre, crecimiento, despedidas, huevos, cría, suciedad, llegadas
    catchup.ts            avance por tiempo con la app cerrada
    behavior.ts           máquina de estados de los peces y movimiento
    predator.ts           pez espada
    ambient.ts            cofre y burbujas
    tick.ts               orquesta un fotograma
    query.ts              fishAt, decorAt (hit testing)
  render/
    grid.ts               rejilla de caracteres + color + brillo
    color.ts              HSL, colores de pez, color del agua
    sprites.ts            mirror, glifos de pez, líneas de decoración
    compose.ts            compone el mundo en la rejilla
    painter.ts            pinta la rejilla en <canvas>, conversión píxel→celda
  storage/
    save.ts               serializar, validar, migrar, cargar, guardar
    io.ts                 exportar/importar archivo
    tabLock.ts            una sola pestaña activa
  ui/
    styles.css
    labels.ts             textos de etapa, rasgo, raro
    format.ts             duraciones, resumen del catch-up
    controls.ts           botones, estado, toast
    fishCard.ts           ficha del pez
    journal.ts            diario
    dialog.ts             diálogo modal genérico
    input.ts              clic, arrastre, golpe al cristal
tests/                    mismos nombres que src/, *.test.ts
```

---

### Task 1: Scaffold del proyecto, RNG y tiempo

**Files:**
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `.gitignore`, `index.html` (provisional)
- Create: `src/sim/rng.ts`, `src/sim/time.ts`
- Test: `tests/sim/rng.test.ts`, `tests/sim/time.test.ts`

**Interfaces:**
- Produces: `class Rng { state: number; constructor(seed: number); next(): number; range(min: number, max: number): number; int(min: number, max: number): number /*inclusive*/; chance(p: number): boolean; pick<T>(items: readonly T[]): T }`
- Produces: `SECOND, MINUTE, HOUR, DAY: number; dayKey(ms): string /*'YYYY-MM-DD' local*/; addDays(key, n): string; hourOf(ms): number; isNight(ms): boolean; daylight(ms): number /*0..1*/`

- [ ] **Step 1: Crear archivos de configuración**

`package.json`:
```json
{
  "name": "pecera",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "devDependencies": {
    "typescript": "5.6.3",
    "vite": "5.4.11",
    "vitest": "2.1.8"
  }
}
```

`tsconfig.json`:
```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "isolatedModules": true,
    "skipLibCheck": true,
    "noEmit": true
  },
  "include": ["src", "tests", "vite.config.ts"]
}
```

`vite.config.ts`:
```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: { include: ['tests/**/*.test.ts'] },
});
```

`.gitignore`:
```
node_modules
dist
*.local
```

`index.html` (provisional; en la Task 12 se sustituye):
```html
<!doctype html>
<html lang="es">
  <head><meta charset="UTF-8" /><title>Pecera</title></head>
  <body><p>Pecera en construcción</p></body>
</html>
```

Run: `npm install`
Expected: se instalan las 3 dependencias sin errores.

- [ ] **Step 2: Escribir tests que fallan**

`tests/sim/rng.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { Rng } from '../../src/sim/rng';

describe('Rng', () => {
  it('is deterministic for the same seed', () => {
    const a = new Rng(42);
    const b = new Rng(42);
    for (let i = 0; i < 20; i++) expect(a.next()).toBe(b.next());
  });

  it('can resume from a saved state', () => {
    const a = new Rng(7);
    a.next(); a.next();
    const resumed = new Rng(a.state);
    expect(resumed.next()).toBe(a.next());
  });

  it('returns values in [0, 1)', () => {
    const r = new Rng(1);
    for (let i = 0; i < 1000; i++) {
      const v = r.next();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('int is inclusive on both ends', () => {
    const r = new Rng(3);
    const seen = new Set<number>();
    for (let i = 0; i < 500; i++) seen.add(r.int(1, 3));
    expect([...seen].sort()).toEqual([1, 2, 3]);
  });

  it('pick throws on empty arrays', () => {
    expect(() => new Rng(1).pick([])).toThrow();
  });
});
```

`tests/sim/time.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { addDays, dayKey, daylight, hourOf, isNight, HOUR } from '../../src/sim/time';

const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).getTime();

describe('time helpers', () => {
  it('dayKey uses local date', () => {
    expect(dayKey(at(1, 0, 0))).toBe('2026-12-01');
    expect(dayKey(at(1, 23, 59))).toBe('2026-12-01');
    expect(dayKey(at(2, 0, 0))).toBe('2026-12-02');
  });

  it('addDays crosses month and year', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-12-01', -1)).toBe('2026-11-30');
  });

  it('hourOf returns fractional hours', () => {
    expect(hourOf(at(1, 7, 30))).toBeCloseTo(7.5);
  });

  it('isNight is true between 22:00 and 07:00', () => {
    expect(isNight(at(1, 23))).toBe(true);
    expect(isNight(at(1, 3))).toBe(true);
    expect(isNight(at(1, 7))).toBe(false);
    expect(isNight(at(1, 12))).toBe(false);
    expect(isNight(at(1, 22))).toBe(true);
  });

  it('daylight ramps at dawn and dusk', () => {
    expect(daylight(at(1, 12))).toBe(1);
    expect(daylight(at(1, 2))).toBe(0);
    expect(daylight(at(1, 7, 30))).toBeCloseTo(0.5);
    expect(daylight(at(1, 21, 30))).toBeCloseTo(0.5);
    expect(daylight(at(1, 12) + HOUR)).toBe(1);
  });
});
```

- [ ] **Step 3: Ejecutar y ver que fallan**

Run: `npx vitest run tests/sim`
Expected: FAIL, "Failed to resolve import ../../src/sim/rng".

- [ ] **Step 4: Implementar**

`src/sim/rng.ts`:
```ts
/** Generador pseudoaleatorio mulberry32 con estado serializable. */
export class Rng {
  state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  /** Entero en [min, max], ambos incluidos. */
  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }

  chance(p: number): boolean {
    return this.next() < p;
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new Error('pick() sobre lista vacía');
    return items[Math.floor(this.next() * items.length)];
  }
}
```

`src/sim/time.ts`:
```ts
export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

const pad = (n: number) => String(n).padStart(2, '0');

/** Clave del día natural local: 'YYYY-MM-DD'. Ordenable como texto. */
export function dayKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + n, 12).getTime());
}

export function hourOf(ms: number): number {
  const d = new Date(ms);
  return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
}

export function isNight(ms: number): boolean {
  const h = hourOf(ms);
  return h >= 22 || h < 7;
}

/** 0 = noche cerrada, 1 = pleno día; rampas 7–8 h y 21–22 h. */
export function daylight(ms: number): number {
  const h = hourOf(ms);
  if (h >= 8 && h < 21) return 1;
  if (h >= 22 || h < 7) return 0;
  if (h < 8) return h - 7;
  return 22 - h;
}
```

- [ ] **Step 5: Ejecutar y ver que pasan**

Run: `npx vitest run tests/sim`
Expected: PASS (10 tests).

- [ ] **Step 6: Commit**

```bash
git add package.json package-lock.json tsconfig.json vite.config.ts .gitignore index.html src tests
git commit -m "chore: scaffold Vite + TS project with seeded RNG and time helpers"
```

---

### Task 2: Geometría, especies, decoración y pez

**Files:**
- Create: `src/sim/geometry.ts`, `src/sim/species.ts`, `src/sim/decor.ts`, `src/sim/fish.ts`, `src/sim/genetics.ts` (solo tipos en esta tarea; la lógica llega en la Task 3)
- Test: `tests/sim/species.test.ts`, `tests/sim/decor.test.ts`

**Interfaces:**
- Produces (geometry): `GRID_W=120, GRID_H=40, SURFACE_Y=3, FLOOR_Y=35, WATER_LEFT=1, WATER_RIGHT=118, clamp(v,min,max)`
- Produces (species): `type SpeciesId = 'guppy'|'clownfish'|'angelfish'|'pufferfish'|'shrimp'|'snail'|'swordfish'`, `type Stage = 'fry'|'juvenile'|'adult'|'elder'`, `interface ColorSpec {hueCenter;hueSpread;sat;light}`, `interface Glyph {text: string; mask: string}`, `interface SpeciesDef`, `SPECIES: Record<SpeciesId, SpeciesDef>`, `SPECIES_IDS: SpeciesId[]`, `stageForFraction(frac): Stage`, `lifespanMs(id): number`
- Produces (decor): `type DecorKind = 'plant'|'cave'|'anemone'|'chest'|'rock'`, `interface Decor {id; kind; x}`, `DECOR_DEFS: Record<DecorKind,{width;height;capacity}>`, `decorTop(d)`, `decorCenter(d): {x;y}`, `decorContains(d,cx,cy): boolean`
- Produces (fish): `type FishMode`, `interface Fish`, `lifeFraction(f)`, `stageOf(f)`, `isInflated(f,t)`, `currentSprite(f,t): Glyph`, `spriteWidth(f,t)`, `interface NewFishParams`, `makeFish(p): Fish`
- Produces (genetics, tipos): `type Pattern`, `type Trait`, `type Rare`, `interface Genes {hue; hue2; pattern; trait; rare}`

- [ ] **Step 1: Escribir tests que fallan**

`tests/sim/species.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { SPECIES, SPECIES_IDS, stageForFraction, lifespanMs } from '../../src/sim/species';
import { DAY } from '../../src/sim/time';

describe('species catalog', () => {
  it('has the seven species', () => {
    expect(SPECIES_IDS).toEqual(['guppy', 'clownfish', 'angelfish', 'pufferfish', 'shrimp', 'snail', 'swordfish']);
  });

  it('every sprite has a mask of equal length', () => {
    for (const id of SPECIES_IDS) {
      const sp = SPECIES[id];
      for (const stage of ['fry', 'juvenile', 'adult', 'elder'] as const) {
        expect(sp.masks[stage].length, `${id}/${stage}`).toBe(sp.sprites[stage].length);
        expect(sp.masks[stage]).toMatch(/^[012]+$/);
      }
      if (sp.inflated) expect(sp.inflated.mask.length).toBe(sp.inflated.text.length);
    }
  });

  it('only the swordfish is a predator', () => {
    expect(SPECIES_IDS.filter((id) => SPECIES[id].predator)).toEqual(['swordfish']);
  });

  it('maps life fraction to stages', () => {
    expect(stageForFraction(0)).toBe('fry');
    expect(stageForFraction(0.149)).toBe('fry');
    expect(stageForFraction(0.15)).toBe('juvenile');
    expect(stageForFraction(0.35)).toBe('adult');
    expect(stageForFraction(0.85)).toBe('elder');
    expect(stageForFraction(1.2)).toBe('elder');
  });

  it('lifespan is in days', () => {
    expect(lifespanMs('guppy')).toBe(21 * DAY);
  });
});
```

`tests/sim/decor.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { decorCenter, decorContains, decorTop } from '../../src/sim/decor';
import { FLOOR_Y } from '../../src/sim/geometry';

describe('decor geometry', () => {
  const cave = { id: 1, kind: 'cave' as const, x: 20 };

  it('sits on the floor', () => {
    expect(decorTop(cave)).toBe(FLOOR_Y - 3);
  });

  it('center is in the middle of the footprint', () => {
    expect(decorCenter(cave)).toEqual({ x: 25, y: FLOOR_Y - 1.5 });
  });

  it('contains cells within its box', () => {
    expect(decorContains(cave, 20, FLOOR_Y)).toBe(true);
    expect(decorContains(cave, 30, FLOOR_Y - 3)).toBe(true);
    expect(decorContains(cave, 31, FLOOR_Y)).toBe(false);
    expect(decorContains(cave, 25, FLOOR_Y - 4)).toBe(false);
  });
});
```

- [ ] **Step 2: Ejecutar y ver que fallan**

Run: `npx vitest run tests/sim/species.test.ts tests/sim/decor.test.ts`
Expected: FAIL, módulos no encontrados.

- [ ] **Step 3: Implementar**

`src/sim/geometry.ts`:
```ts
export const GRID_W = 120;
export const GRID_H = 40;
/** Primera fila de agua (bajo la superficie ondulada de la fila 2). */
export const SURFACE_Y = 3;
/** Última fila de agua: lo que reposa en el fondo está aquí. */
export const FLOOR_Y = 35;
export const WATER_LEFT = 1;
export const WATER_RIGHT = GRID_W - 2;

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}
```

`src/sim/genetics.ts` (solo tipos por ahora):
```ts
export type Pattern = 'solid' | 'stripes' | 'spots';
export type Trait = 'timid' | 'glutton' | 'curious' | 'lazy';
export type Rare = 'none' | 'albino' | 'golden' | 'offrange';

export interface Genes {
  hue: number;
  hue2: number;
  pattern: Pattern;
  trait: Trait;
  rare: Rare;
}
```

`src/sim/species.ts`:
```ts
import { DAY } from './time';

export type SpeciesId = 'guppy' | 'clownfish' | 'angelfish' | 'pufferfish' | 'shrimp' | 'snail' | 'swordfish';
export type Stage = 'fry' | 'juvenile' | 'adult' | 'elder';

export interface ColorSpec {
  hueCenter: number;
  /** Desviación máxima del tono; >= 180 significa sin restricción. */
  hueSpread: number;
  sat: number;
  light: number;
}

/** Sprite mirando a la derecha. Máscara: '1' color primario, '2' secundario, '0' ojo. */
export interface Glyph {
  text: string;
  mask: string;
}

export interface SpeciesDef {
  id: SpeciesId;
  name: string;
  lifespanDays: number;
  /** Celdas por segundo (adulto). */
  speed: number;
  /** Franja vertical como fracción del agua: 0 = superficie, 1 = fondo. */
  zone: [number, number];
  bottomDweller: boolean;
  predator: boolean;
  schooling: boolean;
  home: 'anemone' | null;
  cleaner: boolean;
  clutch: [number, number];
  appetite: number;
  primary: ColorSpec;
  secondary: ColorSpec;
  sprites: Record<Stage, string>;
  masks: Record<Stage, string>;
  inflated?: Glyph;
}

function stages(fry: Glyph, juvenile: Glyph, adult: Glyph) {
  return {
    sprites: { fry: fry.text, juvenile: juvenile.text, adult: adult.text, elder: adult.text },
    masks: { fry: fry.mask, juvenile: juvenile.mask, adult: adult.mask, elder: adult.mask },
  };
}

const g = (text: string, mask: string): Glyph => ({ text, mask });

export const SPECIES: Record<SpeciesId, SpeciesDef> = {
  guppy: {
    id: 'guppy', name: 'Guppy', lifespanDays: 21, speed: 8, zone: [0, 0.45],
    bottomDweller: false, predator: false, schooling: true, home: null, cleaner: false,
    clutch: [2, 4], appetite: 1.2,
    primary: { hueCenter: 0, hueSpread: 180, sat: 85, light: 60 },
    secondary: { hueCenter: 0, hueSpread: 180, sat: 90, light: 65 },
    ...stages(g('>', '1'), g('<>', '21'), g('><>', '221')),
  },
  clownfish: {
    id: 'clownfish', name: 'Pez payaso', lifespanDays: 35, speed: 5, zone: [0.5, 1],
    bottomDweller: false, predator: false, schooling: false, home: 'anemone', cleaner: false,
    clutch: [1, 3], appetite: 1,
    primary: { hueCenter: 25, hueSpread: 8, sat: 95, light: 55 },
    secondary: { hueCenter: 0, hueSpread: 180, sat: 0, light: 95 },
    ...stages(g('°>', '01'), g('>((°>', '21101'), g('><(((°>', '2212101')),
  },
  angelfish: {
    id: 'angelfish', name: 'Pez ángel', lifespanDays: 49, speed: 3.5, zone: [0.25, 0.7],
    bottomDweller: false, predator: false, schooling: false, home: null, cleaner: false,
    clutch: [1, 2], appetite: 0.8,
    primary: { hueCenter: 210, hueSpread: 15, sat: 80, light: 60 },
    secondary: { hueCenter: 50, hueSpread: 10, sat: 90, light: 60 },
    ...stages(g('°>', '01'), g('{|°>', '1201'), g('>{|°>', '21201')),
  },
  pufferfish: {
    id: 'pufferfish', name: 'Pez globo', lifespanDays: 42, speed: 2.5, zone: [0.5, 0.9],
    bottomDweller: false, predator: false, schooling: false, home: null, cleaner: false,
    clutch: [1, 2], appetite: 0.8,
    primary: { hueCenter: 55, hueSpread: 8, sat: 90, light: 62 },
    secondary: { hueCenter: 30, hueSpread: 10, sat: 60, light: 40 },
    ...stages(g('°)', '01'), g('(:°)', '1201'), g('>(:°)', '21201')),
    inflated: g('({°O°})', '1201021'),
  },
  shrimp: {
    id: 'shrimp', name: 'Gamba', lifespanDays: 28, speed: 2, zone: [1, 1],
    bottomDweller: true, predator: false, schooling: false, home: null, cleaner: true,
    clutch: [2, 3], appetite: 1,
    primary: { hueCenter: 5, hueSpread: 10, sat: 85, light: 55 },
    secondary: { hueCenter: 20, hueSpread: 10, sat: 80, light: 70 },
    ...stages(g(',', '1'), g(';\\', '11'), g(',;\\', '211')),
  },
  snail: {
    id: 'snail', name: 'Caracol', lifespanDays: 42, speed: 0.6, zone: [0, 1],
    bottomDweller: false, predator: false, schooling: false, home: null, cleaner: true,
    clutch: [1, 2], appetite: 1,
    primary: { hueCenter: 30, hueSpread: 10, sat: 50, light: 40 },
    secondary: { hueCenter: 35, hueSpread: 10, sat: 35, light: 65 },
    ...stages(g('@', '1'), g('@_', '12'), g('@_', '12')),
  },
  swordfish: {
    id: 'swordfish', name: 'Pez espada', lifespanDays: 56, speed: 4, zone: [0.1, 0.8],
    bottomDweller: false, predator: true, schooling: false, home: null, cleaner: false,
    clutch: [0, 0], appetite: 0.6,
    primary: { hueCenter: 210, hueSpread: 10, sat: 8, light: 70 },
    secondary: { hueCenter: 215, hueSpread: 10, sat: 20, light: 50 },
    ...stages(g('°>-', '012'), g('>(°>==-', '2101222'), g('><((°>===-', '2211012222')),
  },
};

export const SPECIES_IDS: SpeciesId[] = ['guppy', 'clownfish', 'angelfish', 'pufferfish', 'shrimp', 'snail', 'swordfish'];

export function stageForFraction(frac: number): Stage {
  if (frac < 0.15) return 'fry';
  if (frac < 0.35) return 'juvenile';
  if (frac < 0.85) return 'adult';
  return 'elder';
}

export function lifespanMs(id: SpeciesId): number {
  return SPECIES[id].lifespanDays * DAY;
}
```

`src/sim/decor.ts`:
```ts
import { FLOOR_Y } from './geometry';

export type DecorKind = 'plant' | 'cave' | 'anemone' | 'chest' | 'rock';

/** `x` es la columna izquierda; la pieza apoya en FLOOR_Y. */
export interface Decor {
  id: number;
  kind: DecorKind;
  x: number;
}

export interface DecorDef {
  width: number;
  height: number;
  /** Cuántos peces pueden esconderse a la vez (0 = no es escondite). */
  capacity: number;
}

export const DECOR_DEFS: Record<DecorKind, DecorDef> = {
  plant: { width: 3, height: 8, capacity: 3 },
  cave: { width: 11, height: 4, capacity: 8 },
  anemone: { width: 8, height: 3, capacity: 3 },
  chest: { width: 7, height: 3, capacity: 0 },
  rock: { width: 6, height: 2, capacity: 2 },
};

export function decorTop(d: Decor): number {
  return FLOOR_Y - DECOR_DEFS[d.kind].height + 1;
}

export function decorCenter(d: Decor): { x: number; y: number } {
  const def = DECOR_DEFS[d.kind];
  return { x: d.x + (def.width - 1) / 2, y: FLOOR_Y - (def.height - 1) / 2 };
}

export function decorContains(d: Decor, cx: number, cy: number): boolean {
  const def = DECOR_DEFS[d.kind];
  return cx >= d.x && cx < d.x + def.width && cy >= decorTop(d) && cy <= FLOOR_Y;
}
```

`src/sim/fish.ts`:
```ts
import type { Genes } from './genetics';
import { SPECIES, lifespanMs, stageForFraction, type Glyph, type SpeciesId, type Stage } from './species';

export type FishMode = 'wander' | 'pause' | 'eat' | 'flee' | 'hide' | 'sleep' | 'depart';

export interface Fish {
  id: number;
  name: string;
  species: SpeciesId;
  genes: Genes;
  parents: [string, string] | null;
  /** Progreso de vida en ms (se detiene con hambre >= 80). */
  ageMs: number;
  hunger: number;
  /** Columna izquierda del sprite y fila. */
  x: number;
  y: number;
  facing: 1 | -1;
  mode: FishMode;
  tx: number;
  ty: number;
  /** Segundos de animTime hasta los que dura una pausa. */
  modeUntil: number;
  hideTarget: number | null;
  hidden: boolean;
  scaredUntil: number;
  inflatedUntil: number;
  departing: boolean;
}

export function lifeFraction(f: Fish): number {
  return f.ageMs / lifespanMs(f.species);
}

export function stageOf(f: Fish): Stage {
  return stageForFraction(lifeFraction(f));
}

export function isInflated(f: Fish, animTime: number): boolean {
  return SPECIES[f.species].inflated !== undefined && f.inflatedUntil > animTime;
}

/** Sprite actual mirando a la derecha (el render lo refleja si facing = -1). */
export function currentSprite(f: Fish, animTime: number): Glyph {
  const sp = SPECIES[f.species];
  if (sp.inflated && isInflated(f, animTime)) return sp.inflated;
  const st = stageOf(f);
  return { text: sp.sprites[st], mask: sp.masks[st] };
}

export function spriteWidth(f: Fish, animTime: number): number {
  return currentSprite(f, animTime).text.length;
}

export interface NewFishParams {
  id: number;
  name: string;
  species: SpeciesId;
  genes: Genes;
  parents: [string, string] | null;
  ageMs: number;
  hunger: number;
  x: number;
  y: number;
}

export function makeFish(p: NewFishParams): Fish {
  return {
    ...p,
    facing: 1,
    mode: 'wander',
    tx: p.x,
    ty: p.y,
    modeUntil: 0,
    hideTarget: null,
    hidden: false,
    scaredUntil: 0,
    inflatedUntil: 0,
    departing: false,
  };
}
```

- [ ] **Step 4: Ejecutar y ver que pasan**

Run: `npx vitest run tests/sim && npx tsc --noEmit`
Expected: PASS y sin errores de tipos.

- [ ] **Step 5: Commit**

```bash
git add src tests
git commit -m "feat: add species catalog, decor geometry and fish model"
```

---

### Task 3: Genética y nombres

**Files:**
- Modify: `src/sim/genetics.ts` (añadir lógica bajo los tipos de la Task 2)
- Create: `src/sim/names.ts`
- Test: `tests/sim/genetics.test.ts`, `tests/sim/names.test.ts`

**Interfaces:**
- Consumes: `Rng`, `SpeciesDef`, `ColorSpec`
- Produces: `PATTERNS, TRAITS, RARES (sin 'none')`, `normHue(h)`, `hueDistance(a,b)`, `clampHue(h, center, spread)`, `circularMean(a,b)`, `mutationChance(streak)`, `randomGenes(sp, rng): Genes`, `inheritGenes(sp, a, b, rng, streak): Genes`, `randomName(rng): string`

- [ ] **Step 1: Escribir tests que fallan**

`tests/sim/genetics.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import {
  circularMean, clampHue, hueDistance, inheritGenes, mutationChance, randomGenes, type Genes,
} from '../../src/sim/genetics';
import { Rng } from '../../src/sim/rng';
import { SPECIES } from '../../src/sim/species';

describe('hue helpers', () => {
  it('circularMean wraps around 0', () => {
    expect(circularMean(350, 10)).toBeCloseTo(0);
    expect(circularMean(90, 180)).toBeCloseTo(135);
  });

  it('clampHue keeps hue within spread of center', () => {
    expect(clampHue(60, 25, 8)).toBeCloseTo(33);
    expect(clampHue(350, 25, 8)).toBeCloseTo(17);
    expect(clampHue(300, 0, 180)).toBe(300);
  });
});

describe('inheritance', () => {
  const sp = SPECIES.clownfish;
  const parent: Genes = { hue: 25, hue2: 0, pattern: 'stripes', trait: 'timid', rare: 'none' };

  it('children stay within species hue range', () => {
    const rng = new Rng(9);
    for (let i = 0; i < 2000; i++) {
      const child = inheritGenes(sp, parent, { ...parent, hue: 33 }, rng, 0);
      expect(hueDistance(child.hue, sp.primary.hueCenter)).toBeLessThanOrEqual(sp.primary.hueSpread + 1e-9);
    }
  });

  it('guppy hues are free to drift anywhere', () => {
    const rng = new Rng(2);
    const g = randomGenes(SPECIES.guppy, rng);
    expect(g.hue).toBeGreaterThanOrEqual(0);
    expect(g.hue).toBeLessThan(360);
  });

  it('mutation rate is ~3% normally and ~6% with a 7-day streak', () => {
    expect(mutationChance(0)).toBe(0.03);
    expect(mutationChance(7)).toBe(0.06);
    const rate = (streak: number) => {
      const rng = new Rng(123);
      let rare = 0;
      const n = 20000;
      for (let i = 0; i < n; i++) if (inheritGenes(sp, parent, parent, rng, streak).rare !== 'none') rare++;
      return rare / n;
    };
    expect(rate(0)).toBeGreaterThan(0.022);
    expect(rate(0)).toBeLessThan(0.038);
    expect(rate(7)).toBeGreaterThan(0.05);
    expect(rate(7)).toBeLessThan(0.07);
  });

  it('rare parents sometimes pass rarity on', () => {
    const rng = new Rng(5);
    const golden: Genes = { ...parent, rare: 'golden' };
    let golds = 0;
    for (let i = 0; i < 5000; i++) if (inheritGenes(sp, golden, parent, rng, 0).rare === 'golden') golds++;
    expect(golds / 5000).toBeGreaterThan(0.12);
    expect(golds / 5000).toBeLessThan(0.2);
  });
});
```

`tests/sim/names.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { randomName } from '../../src/sim/names';
import { Rng } from '../../src/sim/rng';

describe('randomName', () => {
  it('produces capitalized short names deterministically', () => {
    const a = randomName(new Rng(1));
    expect(a).toBe(randomName(new Rng(1)));
    expect(a).toMatch(/^[A-Z][a-z]{3,6}$/);
  });
});
```

- [ ] **Step 2: Ejecutar y ver que fallan**

Run: `npx vitest run tests/sim/genetics.test.ts tests/sim/names.test.ts`
Expected: FAIL, exports no definidos.

- [ ] **Step 3: Implementar**

Reemplazar `src/sim/genetics.ts` por completo con:
```ts
import type { Rng } from './rng';
import type { SpeciesDef } from './species';

export type Pattern = 'solid' | 'stripes' | 'spots';
export type Trait = 'timid' | 'glutton' | 'curious' | 'lazy';
export type Rare = 'none' | 'albino' | 'golden' | 'offrange';

export interface Genes {
  hue: number;
  hue2: number;
  pattern: Pattern;
  trait: Trait;
  rare: Rare;
}

export const PATTERNS: Pattern[] = ['solid', 'stripes', 'spots'];
export const TRAITS: Trait[] = ['timid', 'glutton', 'curious', 'lazy'];
export const RARES: Exclude<Rare, 'none'>[] = ['albino', 'golden', 'offrange'];

export function normHue(h: number): number {
  return ((h % 360) + 360) % 360;
}

export function hueDistance(a: number, b: number): number {
  const d = Math.abs(normHue(a) - normHue(b));
  return Math.min(d, 360 - d);
}

export function clampHue(h: number, center: number, spread: number): number {
  if (spread >= 180) return normHue(h);
  const diff = ((h - center + 540) % 360) - 180;
  return normHue(center + Math.max(-spread, Math.min(spread, diff)));
}

export function circularMean(a: number, b: number): number {
  const rad = Math.PI / 180;
  const x = Math.cos(a * rad) + Math.cos(b * rad);
  const y = Math.sin(a * rad) + Math.sin(b * rad);
  if (Math.abs(x) < 1e-9 && Math.abs(y) < 1e-9) return normHue(a);
  return normHue(Math.atan2(y, x) / rad);
}

export function mutationChance(streak: number): number {
  return streak >= 7 ? 0.06 : 0.03;
}

export function randomGenes(sp: SpeciesDef, rng: Rng): Genes {
  const p = sp.primary;
  const s = sp.secondary;
  return {
    hue: clampHue(p.hueCenter + rng.range(-p.hueSpread, p.hueSpread), p.hueCenter, p.hueSpread),
    hue2: clampHue(s.hueCenter + rng.range(-s.hueSpread, s.hueSpread), s.hueCenter, s.hueSpread),
    pattern: rng.pick(PATTERNS),
    trait: rng.pick(TRAITS),
    rare: 'none',
  };
}

export function inheritGenes(sp: SpeciesDef, a: Genes, b: Genes, rng: Rng, streak: number): Genes {
  const p = sp.primary;
  const s = sp.secondary;
  const hue = clampHue(circularMean(a.hue, b.hue) + rng.range(-10, 10), p.hueCenter, p.hueSpread);
  const hue2 = clampHue(circularMean(a.hue2, b.hue2) + rng.range(-10, 10), s.hueCenter, s.hueSpread);
  const pattern = rng.chance(0.1) ? rng.pick(PATTERNS) : rng.pick([a.pattern, b.pattern]);
  const trait = rng.chance(0.2) ? rng.pick(TRAITS) : rng.pick([a.trait, b.trait]);
  const parentRare = a.rare !== 'none' ? a.rare : b.rare;
  let rare: Rare = 'none';
  if (parentRare !== 'none' && rng.chance(0.15)) rare = parentRare;
  else if (rng.chance(mutationChance(streak))) rare = rng.pick(RARES);
  return { hue, hue2, pattern, trait, rare };
}
```

`src/sim/names.ts`:
```ts
import type { Rng } from './rng';

const START = ['Bur', 'Co', 'Ni', 'Pe', 'Lu', 'Ma', 'Ti', 'Fa', 'Bo', 'Sa', 'Ru', 'Ke', 'Mi', 'Lo', 'Za', 'Pi'];
const END = ['bu', 'ral', 'lo', 'ce', 'na', 'rin', 'to', 'fi', 'ba', 'sol', 'ki', 'mo', 'la', 'de', 'ni', 'ta'];

export function randomName(rng: Rng): string {
  return rng.pick(START) + rng.pick(END);
}
```

- [ ] **Step 4: Ejecutar y ver que pasan**

Run: `npx vitest run tests/sim && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src tests
git commit -m "feat: add color genetics with mutations and name generator"
```

---

### Task 4: El mundo y su creación inicial

**Files:**
- Create: `src/sim/world.ts`
- Test: `tests/sim/world.test.ts`

**Interfaces:**
- Consumes: todo lo anterior.
- Produces: `FORMAT_VERSION=1, POP_LIMIT=28, LOG_LIMIT=50`, `interface Egg {id; species; genes; parents: [string,string]; x; y; hatchInMs}`, `interface Pellet {id; x; y; vy; phase; onFloor; floorAgeMs}`, `interface Bubble {x; y; vy; phase}`, `type LogKind = 'birth'|'farewell'|'rare'|'arrival'|'scare'|'care'|'info'`, `interface LogEntry {t; kind; text}`, `type PredatorMode = 'patrol'|'hunt'|'circle'|'rest'|'sleep'`, `interface PredatorState {mode; targetId: number|null; timer: number}`, `interface World`, `newId(world)`, `addLog(world, t, kind, text)`, `population(world)`, `zoneBounds(id): {top; bottom}`, `randomPointInZone(id, rng, width): {x; y}`, `spawnFish(world, rng, species, genes, ageMs, pos, parents): Fish`, `DEFAULT_DECOR`, `createInitialWorld(now, seed): World`

- [ ] **Step 1: Escribir tests que fallan**

`tests/sim/world.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { addLog, createInitialWorld, LOG_LIMIT, population, zoneBounds } from '../../src/sim/world';
import { FLOOR_Y, SURFACE_Y, WATER_LEFT, WATER_RIGHT } from '../../src/sim/geometry';
import { stageOf } from '../../src/sim/fish';

const T0 = new Date(2026, 11, 1, 10, 0).getTime();

describe('createInitialWorld', () => {
  const w = createInitialWorld(T0, 42);

  it('starts with 2 adults per species and one predator', () => {
    expect(population(w)).toBe(12);
    expect(w.fish.filter((f) => f.species === 'swordfish')).toHaveLength(1);
    expect(w.fish.every((f) => stageOf(f) === 'adult')).toBe(true);
  });

  it('places every fish in the water', () => {
    for (const f of w.fish) {
      expect(f.x).toBeGreaterThanOrEqual(WATER_LEFT);
      expect(f.x).toBeLessThanOrEqual(WATER_RIGHT);
      expect(f.y).toBeGreaterThanOrEqual(SURFACE_Y);
      expect(f.y).toBeLessThanOrEqual(FLOOR_Y);
    }
  });

  it('has default decor including a cave and an anemone', () => {
    expect(w.decor.some((d) => d.kind === 'cave')).toBe(true);
    expect(w.decor.some((d) => d.kind === 'anemone')).toBe(true);
  });

  it('is deterministic per seed and records rng state', () => {
    expect(createInitialWorld(T0, 42)).toEqual(w);
    expect(w.rngState).not.toBe(42);
    expect(w.lastSimulatedAt).toBe(T0);
    expect(w.streakCheckedDay).toBe('2026-11-30');
  });

  it('bottom dwellers live on the floor', () => {
    expect(zoneBounds('shrimp')).toEqual({ top: FLOOR_Y, bottom: FLOOR_Y });
  });
});

describe('addLog', () => {
  it('keeps newest first and trims to the limit', () => {
    const w = createInitialWorld(T0, 1);
    for (let i = 0; i < LOG_LIMIT + 10; i++) addLog(w, T0 + i, 'info', `e${i}`);
    expect(w.log).toHaveLength(LOG_LIMIT);
    expect(w.log[0].text).toBe(`e${LOG_LIMIT + 9}`);
  });
});
```

- [ ] **Step 2: Ejecutar y ver que falla**

Run: `npx vitest run tests/sim/world.test.ts`
Expected: FAIL, módulo no encontrado.

- [ ] **Step 3: Implementar**

`src/sim/world.ts`:
```ts
import type { Decor, DecorKind } from './decor';
import { makeFish, type Fish } from './fish';
import { randomGenes, type Genes } from './genetics';
import { FLOOR_Y, SURFACE_Y, WATER_LEFT, WATER_RIGHT } from './geometry';
import { randomName } from './names';
import { Rng } from './rng';
import { SPECIES, SPECIES_IDS, lifespanMs, type SpeciesId } from './species';
import { addDays, dayKey } from './time';

export const FORMAT_VERSION = 1;
export const POP_LIMIT = 28;
export const LOG_LIMIT = 50;

export interface Egg {
  id: number;
  species: SpeciesId;
  genes: Genes;
  parents: [string, string];
  x: number;
  y: number;
  hatchInMs: number;
}

export interface Pellet {
  id: number;
  x: number;
  y: number;
  vy: number;
  phase: number;
  onFloor: boolean;
  floorAgeMs: number;
}

export interface Bubble {
  x: number;
  y: number;
  vy: number;
  phase: number;
}

export type LogKind = 'birth' | 'farewell' | 'rare' | 'arrival' | 'scare' | 'care' | 'info';

export interface LogEntry {
  t: number;
  kind: LogKind;
  text: string;
}

export type PredatorMode = 'patrol' | 'hunt' | 'circle' | 'rest' | 'sleep';

export interface PredatorState {
  mode: PredatorMode;
  targetId: number | null;
  /** Segundos restantes del modo actual. */
  timer: number;
}

export interface World {
  formatVersion: number;
  rngState: number;
  nextId: number;
  fish: Fish[];
  eggs: Egg[];
  decor: Decor[];
  pellets: Pellet[];
  bubbles: Bubble[];
  dirt: number;
  lastSimulatedAt: number;
  lastFedDay: string | null;
  lastCleanedDay: string | null;
  streak: number;
  /** Último día natural cuya racha ya se evaluó. */
  streakCheckedDay: string;
  lightOn: boolean;
  log: LogEntry[];
  breedAccumMs: Partial<Record<SpeciesId, number>>;
  arrivalInMs: Partial<Record<SpeciesId, number>>;
  predator: PredatorState;
  chestTimer: number;
  chestOpenUntil: number;
  /** Reloj de animación en segundos (solo avanza con la pestaña visible). */
  animTime: number;
}

export function newId(world: World): number {
  return world.nextId++;
}

export function addLog(world: World, t: number, kind: LogKind, text: string): void {
  world.log.unshift({ t, kind, text });
  if (world.log.length > LOG_LIMIT) world.log.length = LOG_LIMIT;
}

/** Peces vivos que cuentan para el límite (sin depredador ni los que se despiden). */
export function population(world: World): number {
  return world.fish.filter((f) => !f.departing && !SPECIES[f.species].predator).length;
}

export function zoneBounds(id: SpeciesId): { top: number; bottom: number } {
  const sp = SPECIES[id];
  if (sp.bottomDweller) return { top: FLOOR_Y, bottom: FLOOR_Y };
  const span = FLOOR_Y - 1 - SURFACE_Y;
  return { top: SURFACE_Y + sp.zone[0] * span, bottom: SURFACE_Y + sp.zone[1] * span };
}

export function randomPointInZone(id: SpeciesId, rng: Rng, width: number): { x: number; y: number } {
  const { top, bottom } = zoneBounds(id);
  return { x: rng.range(WATER_LEFT, WATER_RIGHT - width + 1), y: rng.range(top, bottom) };
}

export function spawnFish(
  world: World,
  rng: Rng,
  species: SpeciesId,
  genes: Genes,
  ageMs: number,
  pos: { x: number; y: number },
  parents: [string, string] | null,
): Fish {
  const f = makeFish({
    id: newId(world), name: randomName(rng), species, genes, parents, ageMs, hunger: 30, x: pos.x, y: pos.y,
  });
  world.fish.push(f);
  return f;
}

export const DEFAULT_DECOR: Array<[DecorKind, number]> = [
  ['plant', 6], ['rock', 14], ['cave', 24], ['plant', 40], ['anemone', 50],
  ['plant', 64], ['chest', 76], ['rock', 88], ['plant', 100], ['plant', 110],
];

export function createInitialWorld(now: number, seed: number): World {
  const rng = new Rng(seed);
  const world: World = {
    formatVersion: FORMAT_VERSION,
    rngState: 0,
    nextId: 1,
    fish: [],
    eggs: [],
    decor: [],
    pellets: [],
    bubbles: [],
    dirt: 0,
    lastSimulatedAt: now,
    lastFedDay: null,
    lastCleanedDay: null,
    streak: 0,
    streakCheckedDay: addDays(dayKey(now), -1),
    lightOn: false,
    log: [],
    breedAccumMs: {},
    arrivalInMs: {},
    predator: { mode: 'patrol', targetId: null, timer: 90 },
    chestTimer: 10,
    chestOpenUntil: 0,
    animTime: 0,
  };
  for (const [kind, x] of DEFAULT_DECOR) world.decor.push({ id: newId(world), kind, x });
  for (const id of SPECIES_IDS) {
    const sp = SPECIES[id];
    const count = sp.predator ? 1 : 2;
    for (let i = 0; i < count; i++) {
      const genes = randomGenes(sp, rng);
      const pos = randomPointInZone(id, rng, sp.sprites.adult.length);
      spawnFish(world, rng, id, genes, lifespanMs(id) * 0.4, pos, null);
    }
  }
  addLog(world, now, 'info', 'Tu pecera está lista. ¡Bienvenido!');
  world.rngState = rng.state;
  return world;
}
```

- [ ] **Step 4: Ejecutar y ver que pasan**

Run: `npx vitest run tests/sim && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src tests
git commit -m "feat: add world model and initial aquarium setup"
```

---

### Task 5: Comida, limpieza y racha

**Files:**
- Create: `src/sim/feeding.ts`
- Test: `tests/sim/feeding.test.ts`

**Interfaces:**
- Consumes: `World`, `addLog`, `newId`, `dayKey`, `addDays`, `Rng`, constantes de geometría
- Produces: `updateStreak(world, now): void`, `canFeed(world, now): boolean`, `feed(world, now, rng, atX?: number): boolean`, `canClean(world, now): boolean`, `clean(world, now): boolean`, `stepPellets(world, dtSec): void`

- [ ] **Step 1: Escribir tests que fallan**

`tests/sim/feeding.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { canClean, canFeed, clean, feed, stepPellets } from '../../src/sim/feeding';
import { FLOOR_Y } from '../../src/sim/geometry';
import { Rng } from '../../src/sim/rng';
import { HOUR } from '../../src/sim/time';
import { createInitialWorld } from '../../src/sim/world';

const day = (d: number, h = 10) => new Date(2026, 11, d, h).getTime();

describe('feeding', () => {
  it('allows one feeding per natural day', () => {
    const w = createInitialWorld(day(1), 1);
    const rng = new Rng(1);
    expect(feed(w, day(1), rng)).toBe(true);
    expect(w.pellets.length).toBeGreaterThanOrEqual(20);
    expect(w.pellets.length).toBeLessThanOrEqual(30);
    expect(canFeed(w, day(1) + HOUR)).toBe(false);
    expect(feed(w, day(1, 23), rng)).toBe(false);
    expect(canFeed(w, day(2, 0) + 1000)).toBe(true);
  });

  it('drops food where the user clicked', () => {
    const w = createInitialWorld(day(1), 1);
    feed(w, day(1), new Rng(1), 20);
    for (const p of w.pellets) {
      expect(p.x).toBeGreaterThanOrEqual(14);
      expect(p.x).toBeLessThanOrEqual(26);
    }
  });

  it('streak grows daily and halves after a missed day', () => {
    const w = createInitialWorld(day(1), 1);
    const rng = new Rng(1);
    for (const d of [1, 2, 3, 4]) feed(w, day(d), rng);
    expect(w.streak).toBe(4);
    feed(w, day(6), rng); // el día 5 no comieron: 4 -> 2, y hoy +1
    expect(w.streak).toBe(3);
  });

  it('cleaning once a day removes 50 dirt', () => {
    const w = createInitialWorld(day(1), 1);
    w.dirt = 70;
    expect(clean(w, day(1))).toBe(true);
    expect(w.dirt).toBe(20);
    expect(canClean(w, day(1, 20))).toBe(false);
    expect(clean(w, day(1, 20))).toBe(false);
    w.dirt = 30;
    clean(w, day(2));
    expect(w.dirt).toBe(0);
  });

  it('pellets sink to the floor', () => {
    const w = createInitialWorld(day(1), 1);
    feed(w, day(1), new Rng(1));
    for (let i = 0; i < 300; i++) stepPellets(w, 0.1);
    expect(w.pellets.every((p) => p.onFloor && p.y === FLOOR_Y)).toBe(true);
  });
});
```

- [ ] **Step 2: Ejecutar y ver que falla**

Run: `npx vitest run tests/sim/feeding.test.ts`
Expected: FAIL, módulo no encontrado.

- [ ] **Step 3: Implementar**

`src/sim/feeding.ts`:
```ts
import { FLOOR_Y, GRID_W, SURFACE_Y, WATER_LEFT, WATER_RIGHT, clamp } from './geometry';
import type { Rng } from './rng';
import { addDays, dayKey } from './time';
import { addLog, newId, type World } from './world';

/** Cierra los días naturales completos pendientes: cada día sin comida divide la racha a la mitad. */
export function updateStreak(world: World, now: number): void {
  const today = dayKey(now);
  let d = world.streakCheckedDay;
  while (addDays(d, 1) < today) {
    d = addDays(d, 1);
    if (world.lastFedDay !== d) world.streak = Math.floor(world.streak / 2);
  }
  world.streakCheckedDay = d;
}

export function canFeed(world: World, now: number): boolean {
  return world.lastFedDay !== dayKey(now);
}

export function feed(world: World, now: number, rng: Rng, atX?: number): boolean {
  if (!canFeed(world, now)) return false;
  updateStreak(world, now);
  const cx = atX ?? GRID_W / 2;
  const n = rng.int(20, 30);
  for (let i = 0; i < n; i++) {
    world.pellets.push({
      id: newId(world),
      x: clamp(cx + rng.range(-6, 6), WATER_LEFT + 1, WATER_RIGHT - 1),
      y: SURFACE_Y + rng.range(0, 1),
      vy: rng.range(1.5, 3),
      phase: rng.range(0, Math.PI * 2),
      onFloor: false,
      floorAgeMs: 0,
    });
  }
  world.lastFedDay = dayKey(now);
  world.streak += 1;
  addLog(world, now, 'care', `Les diste de comer (racha ♥ ${world.streak})`);
  return true;
}

export function canClean(world: World, now: number): boolean {
  return world.lastCleanedDay !== dayKey(now);
}

export function clean(world: World, now: number): boolean {
  if (!canClean(world, now)) return false;
  world.dirt = Math.max(0, world.dirt - 50);
  world.lastCleanedDay = dayKey(now);
  addLog(world, now, 'care', 'Limpiaste la pecera');
  return true;
}

/** Caída animada de las escamas (reloj de animación). */
export function stepPellets(world: World, dtSec: number): void {
  for (const p of world.pellets) {
    if (p.onFloor) continue;
    p.y += p.vy * dtSec;
    p.x = clamp(p.x + Math.sin(world.animTime * 2 + p.phase) * 0.6 * dtSec, WATER_LEFT, WATER_RIGHT);
    if (p.y >= FLOOR_Y) {
      p.y = FLOOR_Y;
      p.onFloor = true;
    }
  }
}
```

- [ ] **Step 4: Ejecutar y ver que pasan**

Run: `npx vitest run tests/sim && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src tests
git commit -m "feat: add daily feeding, cleaning and care streak"
```

---

### Task 6: Ciclo de vida (hambre, crecimiento, huevos, cría, suciedad, llegadas)

**Files:**
- Create: `src/sim/lifecycle.ts`
- Test: `tests/sim/lifecycle.test.ts`

**Interfaces:**
- Consumes: `updateStreak` (Task 5), `World`, `spawnFish`, `population`, `inheritGenes`, `randomGenes`, `stageOf`
- Produces: `HUNGER_FULL_MS`, `ARRIVAL_DELAY_MS`, `interface LifeSummary {births: number; rareBirths: string[]; farewells: string[]; arrivals: string[]}`, `emptySummary()`, `growthRate(f): number`, `breedingChance(world): number`, `stepLife(world, dtMs, now, rng, summary?): LifeSummary`

- [ ] **Step 1: Escribir tests que fallan**

`tests/sim/lifecycle.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { makeFish, type Fish } from '../../src/sim/fish';
import { breedingChance, stepLife } from '../../src/sim/lifecycle';
import { Rng } from '../../src/sim/rng';
import { lifespanMs, type SpeciesId } from '../../src/sim/species';
import { DAY, HOUR, MINUTE } from '../../src/sim/time';
import { createInitialWorld, POP_LIMIT, population, type World } from '../../src/sim/world';

const T0 = new Date(2026, 11, 1, 10).getTime();

function bareWorld(): World {
  const w = createInitialWorld(T0, 7);
  w.fish = [];
  w.eggs = [];
  return w;
}

function addFish(w: World, species: SpeciesId, frac: number, hunger: number, trait: Fish['genes']['trait'] = 'lazy'): Fish {
  const f = makeFish({
    id: w.nextId++, name: `F${w.nextId}`, species, parents: null, hunger, x: 50, y: 10,
    ageMs: lifespanMs(species) * frac,
    genes: { hue: 0, hue2: 0, pattern: 'solid', trait, rare: 'none' },
  });
  w.fish.push(f);
  return f;
}

describe('hunger and growth', () => {
  it('hunger goes from 0 to 50 in 18 hours', () => {
    const w = bareWorld();
    const f = addFish(w, 'angelfish', 0.5, 0);
    stepLife(w, 18 * HOUR, T0 + 18 * HOUR, new Rng(1));
    expect(f.hunger).toBeCloseTo(50);
  });

  it('grows normally, at half speed, or pauses depending on hunger', () => {
    const w = bareWorld();
    const fed = addFish(w, 'angelfish', 0.5, 10);
    const peckish = addFish(w, 'angelfish', 0.5, 60);
    const starving = addFish(w, 'angelfish', 0.5, 90);
    const before = fed.ageMs;
    stepLife(w, HOUR, T0 + HOUR, new Rng(1));
    expect(fed.ageMs - before).toBeCloseTo(HOUR);
    expect(peckish.ageMs - before).toBeCloseTo(HOUR / 2);
    expect(starving.ageMs - before).toBe(0);
  });

  it('gluttons grow 10% faster when fed', () => {
    const w = bareWorld();
    const f = addFish(w, 'angelfish', 0.5, 10, 'glutton');
    const before = f.ageMs;
    stepLife(w, HOUR, T0 + HOUR, new Rng(1));
    expect(f.ageMs - before).toBeCloseTo(HOUR * 1.1);
  });

  it('hunger never kills: starving fish stay in the tank', () => {
    const w = bareWorld();
    addFish(w, 'angelfish', 0.5, 100);
    const rng = new Rng(1);
    for (let i = 1; i <= 10 * 24; i++) stepLife(w, HOUR, T0 + i * HOUR, rng);
    expect(w.fish.some((f) => f.species === 'angelfish' && !f.departing)).toBe(true);
  });
});

describe('end of life', () => {
  it('marks old fish as departing and logs a farewell', () => {
    const w = bareWorld();
    const f = addFish(w, 'guppy', 1, 0);
    f.ageMs = lifespanMs('guppy') - MINUTE;
    const s = stepLife(w, 5 * MINUTE, T0 + 5 * MINUTE, new Rng(1));
    expect(f.departing).toBe(true);
    expect(s.farewells).toContain(f.name);
    expect(w.log.some((e) => e.kind === 'farewell')).toBe(true);
  });
});

describe('eggs and breeding', () => {
  it('eggs hatch into fry with parents recorded', () => {
    const w = bareWorld();
    w.eggs.push({
      id: 999, species: 'guppy', parents: ['Ana', 'Bo'], x: 10, y: 30, hatchInMs: HOUR,
      genes: { hue: 120, hue2: 200, pattern: 'spots', trait: 'curious', rare: 'golden' },
    });
    const s = stepLife(w, 2 * HOUR, T0 + 2 * HOUR, new Rng(1));
    expect(w.eggs).toHaveLength(0);
    const baby = w.fish.find((f) => f.parents?.[0] === 'Ana')!;
    expect(baby.species).toBe('guppy');
    expect(baby.ageMs).toBe(0);
    expect(s.births).toBe(1);
    expect(s.rareBirths).toEqual([baby.name]);
  });

  it('breeding chance drops with dirt and crowding, rises with streak', () => {
    const w = bareWorld();
    expect(breedingChance(w)).toBeCloseTo(0.4);
    w.streak = 3;
    expect(breedingChance(w)).toBeCloseTo(0.5);
    w.dirt = 70;
    expect(breedingChance(w)).toBeCloseTo(0.25);
    w.dirt = 90;
    expect(breedingChance(w)).toBe(0);
    w.dirt = 0;
    for (let i = 0; i < POP_LIMIT; i++) addFish(w, 'guppy', 0.5, 0);
    expect(breedingChance(w)).toBe(0);
  });

  it('population plus eggs never exceeds the limit', () => {
    const w = createInitialWorld(T0, 3);
    w.streak = 10;
    const rng = new Rng(3);
    const step = 5 * MINUTE;
    for (let t = step; t <= 60 * DAY; t += step) {
      for (const f of w.fish) f.hunger = 0;
      stepLife(w, step, T0 + t, rng);
      w.fish = w.fish.filter((f) => !f.departing);
      expect(population(w) + w.eggs.length).toBeLessThanOrEqual(POP_LIMIT);
    }
    expect(population(w)).toBeGreaterThan(12);
  });
});

describe('dirt', () => {
  it('builds up without cleaners and is kept down by them', () => {
    const dirty = bareWorld();
    const clean = bareWorld();
    for (let i = 0; i < 4; i++) addFish(clean, 'snail', 0.5, 0);
    const r1 = new Rng(1);
    const r2 = new Rng(1);
    for (let i = 1; i <= 24; i++) {
      stepLife(dirty, HOUR, T0 + i * HOUR, r1);
      stepLife(clean, HOUR, T0 + i * HOUR, r2);
    }
    expect(dirty.dirt).toBeGreaterThan(2);
    expect(clean.dirt).toBeLessThan(dirty.dirt);
  });

  it('floor pellets dissolve into dirt after a day', () => {
    const w = bareWorld();
    w.pellets.push({ id: 1, x: 10, y: 35, vy: 0, phase: 0, onFloor: true, floorAgeMs: 0 });
    stepLife(w, DAY + MINUTE, T0 + DAY + MINUTE, new Rng(1));
    expect(w.pellets).toHaveLength(0);
    expect(w.dirt).toBeGreaterThan(2);
  });
});

describe('store arrivals', () => {
  it('restocks every species and the predator after 12 hours', () => {
    const w = bareWorld();
    const rng = new Rng(4);
    for (let i = 1; i <= 13 * 12; i++) stepLife(w, 5 * MINUTE, T0 + i * 5 * MINUTE, rng);
    for (const id of ['guppy', 'clownfish', 'angelfish', 'pufferfish', 'shrimp', 'snail', 'swordfish'] as const) {
      expect(w.fish.some((f) => f.species === id), id).toBe(true);
    }
    expect(w.log.some((e) => e.kind === 'arrival')).toBe(true);
  });
});
```

- [ ] **Step 2: Ejecutar y ver que falla**

Run: `npx vitest run tests/sim/lifecycle.test.ts`
Expected: FAIL, módulo no encontrado.

- [ ] **Step 3: Implementar**

`src/sim/lifecycle.ts`:
```ts
import { DECOR_DEFS } from './decor';
import { updateStreak } from './feeding';
import { stageOf, type Fish } from './fish';
import { inheritGenes, randomGenes } from './genetics';
import { FLOOR_Y, clamp } from './geometry';
import type { Rng } from './rng';
import { SPECIES, SPECIES_IDS, lifespanMs, type SpeciesId } from './species';
import { DAY, HOUR } from './time';
import { addLog, newId, population, POP_LIMIT, randomPointInZone, spawnFish, type Egg, type Pellet, type World } from './world';

export const HUNGER_FULL_MS = 36 * HOUR;
export const ARRIVAL_DELAY_MS = 12 * HOUR;
const FLOOR_PELLET_LIFETIME_MS = DAY;

export interface LifeSummary {
  births: number;
  rareBirths: string[];
  farewells: string[];
  arrivals: string[];
}

export function emptySummary(): LifeSummary {
  return { births: 0, rareBirths: [], farewells: [], arrivals: [] };
}

export function growthRate(f: Fish): number {
  if (f.hunger >= 80) return 0;
  const base = f.hunger < 50 ? 1 : 0.5;
  return f.genes.trait === 'glutton' && f.hunger < 50 ? base * 1.1 : base;
}

/** Avanza la parte "vital" del mundo (reloj real). No mueve a nadie. */
export function stepLife(world: World, dtMs: number, now: number, rng: Rng, summary: LifeSummary = emptySummary()): LifeSummary {
  if (dtMs <= 0) return summary;
  updateStreak(world, now);
  ageAndHunger(world, dtMs, now, summary);
  hatchEggs(world, dtMs, now, rng, summary);
  updateDirt(world, dtMs);
  breed(world, dtMs, now, rng);
  restock(world, dtMs, now, rng, summary);
  return summary;
}

function ageAndHunger(world: World, dtMs: number, now: number, summary: LifeSummary): void {
  for (const f of world.fish) {
    if (f.departing) continue;
    f.ageMs += dtMs * growthRate(f);
    f.hunger = Math.min(100, f.hunger + (dtMs / HUNGER_FULL_MS) * 100);
    if (f.ageMs >= lifespanMs(f.species)) {
      f.departing = true;
      f.mode = 'depart';
      f.hidden = false;
      f.hideTarget = null;
      const days = Math.round(f.ageMs / DAY);
      addLog(world, now, 'farewell', `${f.name} (${SPECIES[f.species].name}) se despidió tras ${days} días`);
      summary.farewells.push(f.name);
    }
  }
}

function hatchEggs(world: World, dtMs: number, now: number, rng: Rng, summary: LifeSummary): void {
  const remaining: Egg[] = [];
  for (const egg of world.eggs) {
    egg.hatchInMs -= dtMs;
    if (egg.hatchInMs > 0) {
      remaining.push(egg);
      continue;
    }
    const f = spawnFish(world, rng, egg.species, egg.genes, 0, { x: egg.x, y: egg.y }, egg.parents);
    f.hunger = 20;
    summary.births++;
    addLog(world, now, 'birth', `Nació ${f.name} (${SPECIES[f.species].name}), cría de ${egg.parents[0]} y ${egg.parents[1]}`);
    if (egg.genes.rare !== 'none') {
      summary.rareBirths.push(f.name);
      addLog(world, now, 'rare', `¡${f.name} nació con un color raro ✦!`);
    }
  }
  world.eggs = remaining;
}

function updateDirt(world: World, dtMs: number): void {
  const cleaners = world.fish.filter(
    (f) => !f.departing && SPECIES[f.species].cleaner && stageOf(f) !== 'fry',
  ).length;
  let floorPellets = 0;
  const kept: Pellet[] = [];
  for (const p of world.pellets) {
    if (p.onFloor) {
      p.floorAgeMs += dtMs;
      if (p.floorAgeMs >= FLOOR_PELLET_LIFETIME_MS) {
        world.dirt += 2;
        continue;
      }
      floorPellets++;
    }
    kept.push(p);
  }
  world.pellets = kept;
  const perDay = 6 + 0.3 * population(world) + 0.5 * 24 * floorPellets - 2 * cleaners;
  world.dirt = clamp(world.dirt + perDay * (dtMs / DAY), 0, 100);
}

export function breedingChance(world: World): number {
  const room = POP_LIMIT - population(world) - world.eggs.length;
  if (room <= 0) return 0;
  const popFactor = Math.min(1, room / 10);
  const dirtFactor = world.dirt > 85 ? 0 : world.dirt > 60 ? 0.5 : 1;
  const streakBonus = world.streak >= 3 ? 1.25 : 1;
  return 0.4 * popFactor * dirtFactor * streakBonus;
}

function breed(world: World, dtMs: number, now: number, rng: Rng): void {
  for (const id of SPECIES_IDS) {
    if (SPECIES[id].predator) continue;
    let acc = (world.breedAccumMs[id] ?? 0) + dtMs;
    while (acc >= DAY) {
      acc -= DAY;
      tryBreed(world, id, now, rng);
    }
    world.breedAccumMs[id] = acc;
  }
}

function tryBreed(world: World, id: SpeciesId, now: number, rng: Rng): void {
  const adults = world.fish.filter(
    (f) => f.species === id && !f.departing && stageOf(f) === 'adult' && f.hunger < 50,
  );
  if (adults.length < 2) return;
  const p = breedingChance(world);
  if (p <= 0 || !rng.chance(p)) return;
  const sp = SPECIES[id];
  const room = POP_LIMIT - population(world) - world.eggs.length;
  const a = rng.pick(adults);
  const b = rng.pick(adults.filter((f) => f !== a));
  const n = Math.min(room, rng.int(sp.clutch[0], sp.clutch[1]));
  const anchors = world.decor.filter((d) => d.kind === 'plant' || d.kind === 'rock');
  const anchor = anchors.length > 0 ? rng.pick(anchors) : null;
  for (let i = 0; i < n; i++) {
    const def = anchor ? DECOR_DEFS[anchor.kind] : null;
    world.eggs.push({
      id: newId(world),
      species: id,
      genes: inheritGenes(sp, a.genes, b.genes, rng, world.streak),
      parents: [a.name, b.name],
      x: anchor && def ? anchor.x + rng.range(0, def.width - 1) : a.x,
      y: anchor && def ? FLOOR_Y - rng.int(0, def.height - 1) : a.y,
      hatchInMs: rng.range(DAY, 2 * DAY),
    });
  }
  addLog(world, now, 'info', `${a.name} y ${b.name} (${sp.name}) pusieron ${n} ${n === 1 ? 'huevo' : 'huevos'}`);
}

function needsArrival(world: World, id: SpeciesId): boolean {
  const living = world.fish.filter((f) => f.species === id && !f.departing);
  if (SPECIES[id].predator) return living.length === 0;
  const breeders = living.filter((f) => stageOf(f) !== 'elder').length;
  return breeders < 2 && !world.eggs.some((e) => e.species === id);
}

function restock(world: World, dtMs: number, now: number, rng: Rng, summary: LifeSummary): void {
  for (const id of SPECIES_IDS) {
    if (!needsArrival(world, id)) {
      delete world.arrivalInMs[id];
      continue;
    }
    const left = (world.arrivalInMs[id] ?? ARRIVAL_DELAY_MS) - dtMs;
    if (left > 0) {
      world.arrivalInMs[id] = left;
      continue;
    }
    const sp = SPECIES[id];
    if (!sp.predator && population(world) + world.eggs.length >= POP_LIMIT) {
      world.arrivalInMs[id] = 0;
      continue;
    }
    const pos = randomPointInZone(id, rng, sp.sprites.adult.length);
    const f = spawnFish(world, rng, id, randomGenes(sp, rng), lifespanMs(id) * 0.36, pos, null);
    delete world.arrivalInMs[id];
    summary.arrivals.push(f.name);
    addLog(world, now, 'arrival', `${f.name} (${sp.name}) llegó de la tienda`);
  }
}
```

Nota de diseño: el spec dice "si una especie queda sin adultos ni juveniles ni huevos". Aquí se usa "menos de 2 ejemplares no ancianos y sin huevos", para que siempre haya una pareja capaz de criar. Es más robusto e igual de fiel a la intención.

- [ ] **Step 4: Ejecutar y ver que pasan**

Run: `npx vitest run tests/sim && npx tsc --noEmit`
Expected: PASS. El test de 60 días tarda unos segundos.

- [ ] **Step 5: Commit**

```bash
git add src tests
git commit -m "feat: add life cycle with hunger, breeding, dirt and restocking"
```

---

### Task 7: Catch-up (tiempo con la app cerrada)

**Files:**
- Create: `src/sim/catchup.ts`
- Test: `tests/sim/catchup.test.ts`

**Interfaces:**
- Consumes: `stepLife`, `emptySummary`, `LifeSummary` (Task 6)
- Produces: `CATCHUP_STEP_MS`, `CATCHUP_MAX_MS`, `interface CatchupSummary extends LifeSummary {elapsedMs: number; dirtBefore: number; dirtAfter: number}`, `catchUp(world, now, rng): CatchupSummary`

- [ ] **Step 1: Escribir tests que fallan**

`tests/sim/catchup.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { catchUp, CATCHUP_MAX_MS } from '../../src/sim/catchup';
import { Rng } from '../../src/sim/rng';
import { lifespanMs } from '../../src/sim/species';
import { DAY, HOUR } from '../../src/sim/time';
import { createInitialWorld, type World } from '../../src/sim/world';

const T0 = new Date(2026, 11, 1, 10).getTime();

describe('catchUp', () => {
  it('simulates the elapsed time and reports it', () => {
    const w = createInitialWorld(T0, 1);
    const s = catchUp(w, T0 + 10 * HOUR, new Rng(1));
    expect(s.elapsedMs).toBe(10 * HOUR);
    expect(w.lastSimulatedAt).toBe(T0 + 10 * HOUR);
    expect(w.fish[0].hunger).toBeGreaterThan(30);
  });

  it('caps the simulated time at 60 days', () => {
    const w = createInitialWorld(T0, 1);
    const s = catchUp(w, T0 + 100 * DAY, new Rng(1));
    expect(s.elapsedMs).toBe(CATCHUP_MAX_MS);
    expect(w.lastSimulatedAt).toBe(T0 + 100 * DAY);
  });

  it('does nothing when the clock went backwards', () => {
    const w = createInitialWorld(T0, 1);
    const before = structuredClone(w);
    const s = catchUp(w, T0 - DAY, new Rng(1));
    expect(s.elapsedMs).toBe(0);
    expect(w.fish).toEqual(before.fish);
    expect(w.lastSimulatedAt).toBe(T0 - DAY);
  });

  it('one long catch-up equals several short ones', () => {
    const a = createInitialWorld(T0, 9);
    const b = structuredClone(a);
    catchUp(a, T0 + 3 * DAY, new Rng(5));
    const rb = new Rng(5);
    catchUp(b, T0 + DAY, rb);
    catchUp(b, T0 + 2 * DAY, rb);
    catchUp(b, T0 + 3 * DAY, rb);
    const view = (w: World) => w.fish.map((f) => [f.id, f.ageMs, f.hunger]);
    expect(view(b)).toEqual(view(a));
    expect(b.eggs.map((e) => e.id)).toEqual(a.eggs.map((e) => e.id));
    expect(b.dirt).toBeCloseTo(a.dirt, 9);
  });

  it('removes fish that said goodbye and lists them', () => {
    const w = createInitialWorld(T0, 1);
    const old = w.fish[0];
    old.ageMs = lifespanMs(old.species) - HOUR;
    old.hunger = 0;
    const s = catchUp(w, T0 + 2 * HOUR, new Rng(1));
    expect(w.fish.includes(old)).toBe(false);
    expect(s.farewells).toContain(old.name);
  });

  it('lands falling food on the floor', () => {
    const w = createInitialWorld(T0, 1);
    w.pellets.push({ id: 500, x: 40, y: 5, vy: 2, phase: 0, onFloor: false, floorAgeMs: 0 });
    catchUp(w, T0 + HOUR, new Rng(1));
    expect(w.pellets[0].onFloor).toBe(true);
  });
});
```

- [ ] **Step 2: Ejecutar y ver que falla**

Run: `npx vitest run tests/sim/catchup.test.ts`
Expected: FAIL, módulo no encontrado.

- [ ] **Step 3: Implementar**

`src/sim/catchup.ts`:
```ts
import { spriteWidth } from './fish';
import { FLOOR_Y, WATER_LEFT, WATER_RIGHT, clamp } from './geometry';
import { emptySummary, stepLife, type LifeSummary } from './lifecycle';
import type { Rng } from './rng';
import { DAY, MINUTE } from './time';
import { zoneBounds, type World } from './world';

export const CATCHUP_STEP_MS = 5 * MINUTE;
export const CATCHUP_MAX_MS = 60 * DAY;

export interface CatchupSummary extends LifeSummary {
  elapsedMs: number;
  dirtBefore: number;
  dirtAfter: number;
}

export function catchUp(world: World, now: number, rng: Rng): CatchupSummary {
  const summary: CatchupSummary = { ...emptySummary(), elapsedMs: 0, dirtBefore: world.dirt, dirtAfter: world.dirt };
  if (now <= world.lastSimulatedAt) {
    world.lastSimulatedAt = now;
    return summary;
  }
  for (const p of world.pellets) {
    if (!p.onFloor) {
      p.onFloor = true;
      p.y = FLOOR_Y;
    }
  }
  let remaining = Math.min(now - world.lastSimulatedAt, CATCHUP_MAX_MS);
  summary.elapsedMs = remaining;
  let t = now - remaining;
  while (remaining > 0) {
    const step = Math.min(CATCHUP_STEP_MS, remaining);
    t += step;
    stepLife(world, step, t, rng, summary);
    remaining -= step;
  }
  settle(world);
  world.lastSimulatedAt = now;
  summary.dirtAfter = world.dirt;
  return summary;
}

/** Deja el mundo listo para animar, sin consumir el RNG (así el catch-up es divisible). */
function settle(world: World): void {
  world.fish = world.fish.filter((f) => !f.departing);
  for (const f of world.fish) {
    const { top, bottom } = zoneBounds(f.species);
    const w = spriteWidth(f, world.animTime);
    f.x = clamp(f.x, WATER_LEFT, WATER_RIGHT - w + 1);
    f.y = clamp(f.y, top, bottom);
    f.mode = 'wander';
    f.tx = f.x;
    f.ty = f.y;
    f.hidden = false;
    f.hideTarget = null;
    f.scaredUntil = 0;
  }
  world.bubbles = [];
}
```

- [ ] **Step 4: Ejecutar y ver que pasan**

Run: `npx vitest run tests/sim && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src tests
git commit -m "feat: add offline catch-up simulation"
```

---

### Task 8: Comportamiento de los peces

**Files:**
- Create: `src/sim/behavior.ts`, `src/sim/query.ts`
- Test: `tests/sim/behavior.test.ts`, `tests/sim/query.test.ts`

**Interfaces:**
- Consumes: `World`, `Fish`, `Decor`, `DECOR_DEFS`, `decorCenter`, `decorContains`, `zoneBounds`, `spriteWidth`, `stageOf`, `Rng`, `addLog`
- Produces:
  - `interface SimContext { now: number; rng: Rng; night: boolean }`
  - `speedOf(f): number`, `fishCenterX(f, t): number`
  - `findHidingSpot(world, f, prefer?: DecorKind[]): Decor | null`
  - `nearestPellet(world, f): Pellet | null`, `pelletValue(f): number`, `tryEat(world, f): boolean`
  - `moveToward(f, tx, ty, speed, dt, t): number` (devuelve la distancia restante)
  - `startle(world, now): void`
  - `stepBehavior(world, dt, ctx): void` (ignora al depredador salvo cuando se despide)
  - `fishAt(world, cx, cy): Fish | null`, `decorAt(world, cx, cy): Decor | null`

- [ ] **Step 1: Escribir tests que fallan**

`tests/sim/behavior.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { startle, stepBehavior, type SimContext } from '../../src/sim/behavior';
import { DECOR_DEFS } from '../../src/sim/decor';
import { makeFish, type Fish } from '../../src/sim/fish';
import { SURFACE_Y } from '../../src/sim/geometry';
import { Rng } from '../../src/sim/rng';
import { lifespanMs, type SpeciesId } from '../../src/sim/species';
import { createInitialWorld, type World } from '../../src/sim/world';

const T0 = new Date(2026, 11, 1, 12).getTime();

function bareWorld(): World {
  const w = createInitialWorld(T0, 11);
  w.fish = [];
  return w;
}

function addFish(w: World, species: SpeciesId, x: number, y: number, frac = 0.5, hunger = 50): Fish {
  const f = makeFish({
    id: w.nextId++, name: `F${w.nextId}`, species, parents: null, hunger, x, y,
    ageMs: lifespanMs(species) * frac,
    genes: { hue: 0, hue2: 0, pattern: 'solid', trait: 'curious', rare: 'none' },
  });
  w.fish.push(f);
  return f;
}

function run(w: World, seconds: number, night = false) {
  const ctx: SimContext = { now: T0, rng: new Rng(1), night };
  const dt = 1 / 30;
  for (let i = 0; i < seconds * 30; i++) {
    w.animTime += dt;
    stepBehavior(w, dt, ctx);
  }
}

describe('eating', () => {
  it('a hungry fish swims to a pellet and eats it', () => {
    const w = bareWorld();
    const f = addFish(w, 'guppy', 50, 10, 0.5, 50);
    w.pellets.push({ id: 900, x: 56, y: 10.3, vy: 0, phase: 0, onFloor: false, floorAgeMs: 0 });
    run(w, 3);
    expect(w.pellets).toHaveLength(0);
    expect(f.hunger).toBeCloseTo(50 - 12 * 1.2);
  });

  it('a full fish ignores food', () => {
    const w = bareWorld();
    addFish(w, 'guppy', 50, 10, 0.5, 5);
    w.pellets.push({ id: 900, x: 56, y: 10, vy: 0, phase: 0, onFloor: false, floorAgeMs: 0 });
    run(w, 3);
    expect(w.pellets).toHaveLength(1);
  });
});

describe('hiding', () => {
  it('a scared fish hides in decor', () => {
    const w = bareWorld();
    const f = addFish(w, 'angelfish', 60, 20);
    startle(w, T0);
    run(w, 3);
    expect(f.hidden).toBe(true);
    expect(f.hideTarget).not.toBeNull();
  });

  it('never puts more fish in a hiding spot than it fits', () => {
    const w = bareWorld();
    for (let i = 0; i < 30; i++) addFish(w, 'guppy', 5 + i * 3.5, 10 + (i % 5));
    startle(w, T0);
    run(w, 1);
    for (const d of w.decor) {
      const inside = w.fish.filter((f) => f.hideTarget === d.id).length;
      expect(inside, d.kind).toBeLessThanOrEqual(DECOR_DEFS[d.kind].capacity);
    }
  });

  it('puffers inflate when startled and it is logged', () => {
    const w = bareWorld();
    const p = addFish(w, 'pufferfish', 60, 25);
    startle(w, T0);
    expect(p.inflatedUntil).toBeGreaterThan(w.animTime);
    expect(w.log[0].kind).toBe('scare');
  });
});

describe('night', () => {
  it('fish go to sleep in the cave', () => {
    const w = bareWorld();
    const f = addFish(w, 'angelfish', 60, 15);
    run(w, 30, true);
    const cave = w.decor.find((d) => d.kind === 'cave')!;
    expect(f.mode).toBe('sleep');
    expect(f.hideTarget).toBe(cave.id);
    expect(f.hidden).toBe(true);
  });

  it('they come out in the morning', () => {
    const w = bareWorld();
    const f = addFish(w, 'angelfish', 60, 15);
    run(w, 30, true);
    run(w, 1, false);
    expect(f.hidden).toBe(false);
    expect(f.mode).not.toBe('sleep');
  });
});

describe('departing', () => {
  it('departing fish float up and are removed', () => {
    const w = bareWorld();
    const f = addFish(w, 'guppy', 50, 10);
    f.departing = true;
    run(w, 5);
    expect(w.fish.includes(f)).toBe(false);
    expect(f.y).toBeLessThan(SURFACE_Y);
  });
});
```

`tests/sim/query.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { makeFish } from '../../src/sim/fish';
import { FLOOR_Y } from '../../src/sim/geometry';
import { decorAt, fishAt } from '../../src/sim/query';
import { lifespanMs } from '../../src/sim/species';
import { createInitialWorld } from '../../src/sim/world';

describe('hit testing', () => {
  const w = createInitialWorld(Date.UTC(2026, 11, 1), 1);
  w.fish = [makeFish({
    id: 77, name: 'Lu', species: 'guppy', parents: null, hunger: 0, x: 40.4, y: 9.6,
    ageMs: lifespanMs('guppy') * 0.5,
    genes: { hue: 0, hue2: 0, pattern: 'solid', trait: 'lazy', rare: 'none' },
  })];

  it('finds a fish by any cell of its sprite', () => {
    expect(fishAt(w, 40, 10)?.id).toBe(77);
    expect(fishAt(w, 42, 10)?.id).toBe(77);
    expect(fishAt(w, 43, 10)).toBeNull();
  });

  it('finds decor by its box', () => {
    const cave = w.decor.find((d) => d.kind === 'cave')!;
    expect(decorAt(w, cave.x + 1, FLOOR_Y)?.id).toBe(cave.id);
    expect(decorAt(w, cave.x + 1, 5)).toBeNull();
  });
});
```

- [ ] **Step 2: Ejecutar y ver que fallan**

Run: `npx vitest run tests/sim/behavior.test.ts tests/sim/query.test.ts`
Expected: FAIL, módulos no encontrados.

- [ ] **Step 3: Implementar**

`src/sim/behavior.ts`:
```ts
import { DECOR_DEFS, decorCenter, type Decor, type DecorKind } from './decor';
import { spriteWidth, stageOf, type Fish } from './fish';
import { FLOOR_Y, GRID_W, SURFACE_Y, WATER_LEFT, WATER_RIGHT, clamp } from './geometry';
import type { Rng } from './rng';
import { SPECIES } from './species';
import { addLog, zoneBounds, type Pellet, type World } from './world';

export interface SimContext {
  now: number;
  rng: Rng;
  /** Noche y luz de la pecera apagada. */
  night: boolean;
}

const HIDE_KINDS: DecorKind[] = ['plant', 'cave', 'rock'];
const PELLET_VALUE = { fry: 25, juvenile: 18, adult: 12, elder: 12 } as const;

export function speedOf(f: Fish): number {
  let s = SPECIES[f.species].speed;
  const st = stageOf(f);
  if (st === 'fry') s *= 0.8;
  if (st === 'elder') s *= 0.6;
  if (f.hunger >= 80) s *= 0.5;
  if (f.mode === 'flee') s *= 1.6;
  return s;
}

export function fishCenterX(f: Fish, t: number): number {
  return f.x + (spriteWidth(f, t) - 1) / 2;
}

function hidersOf(world: World, decorId: number, except: Fish): number {
  return world.fish.filter((o) => o !== except && o.hideTarget === decorId).length;
}

export function findHidingSpot(world: World, f: Fish, prefer: DecorKind[] = []): Decor | null {
  const sp = SPECIES[f.species];
  if (sp.predator) return null;
  const allowed: DecorKind[] = sp.home === 'anemone' ? [...HIDE_KINDS, 'anemone'] : HIDE_KINDS;
  const cx = fishCenterX(f, world.animTime);
  const dist = (d: Decor) => {
    const c = decorCenter(d);
    return Math.hypot(c.x - cx, c.y - f.y);
  };
  const free = world.decor
    .filter((d) => allowed.includes(d.kind) && hidersOf(world, d.id, f) < DECOR_DEFS[d.kind].capacity)
    .sort((a, b) => dist(a) - dist(b));
  return free.find((d) => prefer.includes(d.kind)) ?? free[0] ?? null;
}

function setHideTarget(f: Fish, spot: Decor, t: number): void {
  const c = decorCenter(spot);
  f.hideTarget = spot.id;
  f.tx = c.x - (spriteWidth(f, t) - 1) / 2;
  f.ty = SPECIES[f.species].bottomDweller ? FLOOR_Y : c.y;
}

export function nearestPellet(world: World, f: Fish): Pellet | null {
  const sp = SPECIES[f.species];
  const { top, bottom } = zoneBounds(f.species);
  const cx = fishCenterX(f, world.animTime);
  let best: Pellet | null = null;
  let bestD = Infinity;
  for (const p of world.pellets) {
    if (sp.bottomDweller ? !p.onFloor : p.y < top - 3 || p.y > bottom + 3) continue;
    const d = Math.hypot(p.x - cx, p.y - f.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

export function pelletValue(f: Fish): number {
  return PELLET_VALUE[stageOf(f)] * SPECIES[f.species].appetite;
}

export function tryEat(world: World, f: Fish): boolean {
  const w = spriteWidth(f, world.animTime);
  const idx = world.pellets.findIndex(
    (p) => p.x >= f.x - 0.5 && p.x <= f.x + w - 0.5 && Math.abs(p.y - f.y) < 1,
  );
  if (idx < 0) return false;
  world.pellets.splice(idx, 1);
  f.hunger = Math.max(0, f.hunger - pelletValue(f));
  return true;
}

export function moveToward(f: Fish, tx: number, ty: number, speed: number, dt: number, t: number): number {
  const dx = tx - f.x;
  const dy = ty - f.y;
  const dist = Math.hypot(dx, dy);
  if (dist > 1e-3) {
    const step = Math.min(dist, speed * dt);
    f.x += (dx / dist) * step;
    f.y += (dy / dist) * step;
  }
  if (dx > 0.05) f.facing = 1;
  else if (dx < -0.05) f.facing = -1;
  const w = spriteWidth(f, t);
  f.x = clamp(f.x, WATER_LEFT, WATER_RIGHT - w + 1);
  f.y = SPECIES[f.species].bottomDweller ? FLOOR_Y : clamp(f.y, SURFACE_Y, FLOOR_Y);
  return Math.hypot(tx - f.x, ty - f.y);
}

function pickWander(world: World, f: Fish, rng: Rng): void {
  const sp = SPECIES[f.species];
  const w = spriteWidth(f, world.animTime);
  const { top, bottom } = zoneBounds(f.species);
  let x = rng.range(WATER_LEFT, WATER_RIGHT - w + 1);
  let y = sp.bottomDweller ? FLOOR_Y : rng.range(top, bottom);
  if (f.genes.trait === 'curious' && !sp.bottomDweller && rng.chance(0.3)) {
    y = rng.range(SURFACE_Y + 1, FLOOR_Y - 1);
  }
  if (sp.schooling && rng.chance(0.7)) {
    const mates = world.fish.filter((o) => o !== f && o.species === f.species && !o.hidden && !o.departing);
    if (mates.length > 0) {
      const mx = mates.reduce((s, o) => s + o.x, 0) / mates.length;
      const my = mates.reduce((s, o) => s + o.y, 0) / mates.length;
      x = clamp(mx + rng.range(-6, 6), WATER_LEFT, WATER_RIGHT - w + 1);
      y = clamp(my + rng.range(-3, 3), top, bottom);
    }
  }
  if (sp.home === 'anemone' && rng.chance(0.8)) {
    const home = world.decor.find((d) => d.kind === 'anemone');
    if (home) {
      x = clamp(home.x + rng.range(-4, DECOR_DEFS.anemone.width + 2), WATER_LEFT, WATER_RIGHT - w + 1);
      y = clamp(FLOOR_Y - 3 - rng.range(0, 4), top, bottom);
    }
  }
  f.tx = x;
  f.ty = y;
  f.mode = 'wander';
}

export function startle(world: World, now: number): void {
  const t = world.animTime;
  for (const f of world.fish) {
    if (f.departing || SPECIES[f.species].predator) continue;
    f.scaredUntil = t + (f.genes.trait === 'timid' ? 6 : 4);
    if (f.mode !== 'flee') f.mode = f.hidden ? 'hide' : 'wander';
    if (SPECIES[f.species].inflated) f.inflatedUntil = t + 5;
  }
  addLog(world, now, 'scare', '¡Toc, toc! Los peces se asustaron');
}

export function stepBehavior(world: World, dt: number, ctx: SimContext): void {
  for (const f of [...world.fish]) {
    if (f.departing) {
      f.mode = 'depart';
      f.y -= 3 * dt;
      if (f.y < SURFACE_Y - 1) world.fish.splice(world.fish.indexOf(f), 1);
      continue;
    }
    if (SPECIES[f.species].predator) continue;
    decide(world, f, ctx);
    act(world, f, dt, ctx.rng);
  }
}

function decide(world: World, f: Fish, ctx: SimContext): void {
  const t = world.animTime;
  const sp = SPECIES[f.species];

  if (f.scaredUntil > t) {
    if (f.hidden) {
      f.mode = 'hide';
      return;
    }
    if (f.mode !== 'flee') {
      f.mode = 'flee';
      const spot = findHidingSpot(world, f);
      if (spot) setHideTarget(f, spot, t);
      else {
        f.hideTarget = null;
        f.tx = f.x < GRID_W / 2 ? WATER_LEFT : WATER_RIGHT - spriteWidth(f, t) + 1;
        f.ty = f.y;
      }
    }
    return;
  }

  if (ctx.night) {
    if (f.mode === 'sleep') return;
    f.mode = 'sleep';
    if (sp.bottomDweller || f.species === 'snail') {
      f.hideTarget = null;
      f.tx = f.x;
      f.ty = f.y;
      return;
    }
    const spot = findHidingSpot(world, f, sp.home === 'anemone' ? ['anemone'] : ['cave']);
    if (spot) setHideTarget(f, spot, t);
    else {
      f.hideTarget = null;
      f.tx = f.x;
      f.ty = f.y;
    }
    return;
  }

  if (f.mode === 'flee' || f.mode === 'hide' || f.mode === 'sleep') {
    f.hidden = false;
    f.hideTarget = null;
    pickWander(world, f, ctx.rng);
  }

  if (f.hunger > 20) {
    const p = nearestPellet(world, f);
    if (p) {
      f.mode = 'eat';
      f.tx = p.x - (spriteWidth(f, t) - 1) / 2;
      f.ty = p.y;
      return;
    }
  }
  if (f.mode === 'eat') pickWander(world, f, ctx.rng);
  if (f.mode === 'pause' && t >= f.modeUntil) pickWander(world, f, ctx.rng);
}

function act(world: World, f: Fish, dt: number, rng: Rng): void {
  const t = world.animTime;
  switch (f.mode) {
    case 'pause':
    case 'hide':
    case 'depart':
      return;
    case 'sleep': {
      if (f.hidden) return;
      const d = moveToward(f, f.tx, f.ty, speedOf(f) * 0.6, dt, t);
      if (d < 0.6 && f.hideTarget !== null) f.hidden = true;
      return;
    }
    case 'flee': {
      const d = moveToward(f, f.tx, f.ty, speedOf(f), dt, t);
      if (d < 0.6 && f.hideTarget !== null) {
        f.hidden = true;
        f.mode = 'hide';
      }
      return;
    }
    case 'eat':
      moveToward(f, f.tx, f.ty, speedOf(f), dt, t);
      tryEat(world, f);
      return;
    case 'wander': {
      const d = moveToward(f, f.tx, f.ty, speedOf(f), dt, t);
      if (d < 0.5) {
        f.mode = 'pause';
        f.modeUntil = t + rng.range(0.5, 3) * (f.genes.trait === 'lazy' ? 2 : 1);
      }
      return;
    }
  }
}
```

`src/sim/query.ts`:
```ts
import { decorContains, type Decor } from './decor';
import { spriteWidth, type Fish } from './fish';
import type { World } from './world';

/** Pez visible cuyo sprite ocupa la celda (cx, cy). El último dibujado gana. */
export function fishAt(world: World, cx: number, cy: number): Fish | null {
  for (let i = world.fish.length - 1; i >= 0; i--) {
    const f = world.fish[i];
    if (f.hidden) continue;
    const fx = Math.round(f.x);
    const fy = Math.round(f.y);
    if (cy === fy && cx >= fx && cx < fx + spriteWidth(f, world.animTime)) return f;
  }
  return null;
}

export function decorAt(world: World, cx: number, cy: number): Decor | null {
  for (let i = world.decor.length - 1; i >= 0; i--) {
    if (decorContains(world.decor[i], cx, cy)) return world.decor[i];
  }
  return null;
}
```

- [ ] **Step 4: Ejecutar y ver que pasan**

Run: `npx vitest run tests/sim && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src tests
git commit -m "feat: add fish behavior state machine and hit testing"
```

---

### Task 9: Depredador, ambiente y el tick del mundo

**Files:**
- Create: `src/sim/predator.ts`, `src/sim/ambient.ts`, `src/sim/tick.ts`
- Test: `tests/sim/predator.test.ts`, `tests/sim/tick.test.ts`

**Interfaces:**
- Consumes: `SimContext`, `moveToward`, `nearestPellet`, `tryEat`, `fishCenterX`, `stepBehavior` (Task 8); `stepPellets` (Task 5); `stepLife` (Task 6)
- Produces: `HUNT_SPEED = 9`, `pickPrey(world, pred): Fish | null`, `stepPredator(world, dt, ctx): void`, `stepAmbient(world, dt, rng): void`, `tickWorld(world, dtSec, now, rng): void`

- [ ] **Step 1: Escribir tests que fallan**

`tests/sim/predator.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import type { SimContext } from '../../src/sim/behavior';
import { stepBehavior } from '../../src/sim/behavior';
import { makeFish, type Fish } from '../../src/sim/fish';
import { pickPrey, stepPredator } from '../../src/sim/predator';
import { Rng } from '../../src/sim/rng';
import { lifespanMs, type SpeciesId } from '../../src/sim/species';
import { createInitialWorld, type World } from '../../src/sim/world';

const T0 = new Date(2026, 11, 1, 12).getTime();

function add(w: World, species: SpeciesId, x: number, y: number, frac: number): Fish {
  const f = makeFish({
    id: w.nextId++, name: `F${w.nextId}`, species, parents: null, hunger: 10, x, y,
    ageMs: lifespanMs(species) * frac,
    genes: { hue: 0, hue2: 0, pattern: 'solid', trait: 'lazy', rare: 'none' },
  });
  w.fish.push(f);
  return f;
}

function open(): { w: World; pred: Fish } {
  const w = createInitialWorld(T0, 2);
  w.fish = [];
  w.decor = []; // sin escondites: la presa no puede librarse escondiéndose
  const pred = add(w, 'swordfish', 50, 15, 0.5);
  return { w, pred };
}

function run(w: World, seconds: number, night = false) {
  const ctx: SimContext = { now: T0, rng: new Rng(3), night };
  const dt = 1 / 30;
  for (let i = 0; i < seconds * 30; i++) {
    w.animTime += dt;
    stepBehavior(w, dt, ctx);
    stepPredator(w, dt, ctx);
  }
}

describe('predator', () => {
  it('only targets visible fry and juveniles', () => {
    const { w, pred } = open();
    add(w, 'angelfish', 60, 15, 0.5);
    expect(pickPrey(w, pred)).toBeNull();
    const fry = add(w, 'angelfish', 70, 15, 0.05);
    expect(pickPrey(w, pred)).toBe(fry);
    fry.hidden = true;
    expect(pickPrey(w, pred)).toBeNull();
  });

  it('chases and catches prey, but nobody dies', () => {
    const { w } = open();
    add(w, 'angelfish', 60, 15, 0.05);
    w.predator = { mode: 'patrol', targetId: null, timer: 0 };
    const before = w.fish.length;
    run(w, 10);
    expect(w.fish.length).toBe(before);
    expect(w.log.some((e) => e.text.includes('se salvó por poco'))).toBe(true);
    expect(w.predator.mode).toBe('rest');
  });

  it('sleeps at night and does not hunt', () => {
    const { w } = open();
    add(w, 'angelfish', 60, 15, 0.05);
    w.predator = { mode: 'patrol', targetId: null, timer: 0 };
    run(w, 5, true);
    expect(w.predator.mode).toBe('sleep');
    expect(w.log.some((e) => e.text.includes('se salvó'))).toBe(false);
  });
});
```

`tests/sim/tick.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { feed } from '../../src/sim/feeding';
import { Rng } from '../../src/sim/rng';
import { tickWorld } from '../../src/sim/tick';
import { createInitialWorld } from '../../src/sim/world';

const T0 = new Date(2026, 11, 1, 12).getTime();

describe('tickWorld', () => {
  it('advances animation time, life clock and keeps fish count stable', () => {
    const w = createInitialWorld(T0, 4);
    const rng = new Rng(4);
    feed(w, T0, rng);
    const n = w.fish.length;
    for (let i = 1; i <= 30 * 60; i++) tickWorld(w, 1 / 30, T0 + (i * 1000) / 30, rng);
    expect(w.animTime).toBeCloseTo(60);
    expect(w.lastSimulatedAt).toBe(T0 + 60000);
    expect(w.fish.length).toBe(n);
    expect(w.pellets.length).toBeLessThan(20);
  });
});
```

- [ ] **Step 2: Ejecutar y ver que fallan**

Run: `npx vitest run tests/sim/predator.test.ts tests/sim/tick.test.ts`
Expected: FAIL, módulos no encontrados.

- [ ] **Step 3: Implementar**

`src/sim/predator.ts`:
```ts
import { fishCenterX, moveToward, nearestPellet, tryEat, type SimContext } from './behavior';
import { spriteWidth, stageOf, type Fish } from './fish';
import type { Rng } from './rng';
import { SPECIES } from './species';
import { addLog, randomPointInZone, type PredatorState, type World } from './world';

export const HUNT_SPEED = 9;

export function pickPrey(world: World, pred: Fish): Fish | null {
  const t = world.animTime;
  const px = fishCenterX(pred, t);
  const prey = world.fish.filter((f) => {
    if (f.departing || f.hidden || SPECIES[f.species].predator) return false;
    const st = stageOf(f);
    return st === 'fry' || st === 'juvenile';
  });
  prey.sort((a, b) => Math.hypot(fishCenterX(a, t) - px, a.y - pred.y) - Math.hypot(fishCenterX(b, t) - px, b.y - pred.y));
  return prey[0] ?? null;
}

function toRest(st: PredatorState, seconds: number): void {
  st.mode = 'rest';
  st.timer = seconds;
  st.targetId = null;
}

function cruise(world: World, pred: Fish, speed: number, dt: number, rng: Rng): void {
  const t = world.animTime;
  const d = moveToward(pred, pred.tx, pred.ty, speed, dt, t);
  if (d < 0.5) {
    const p = randomPointInZone(pred.species, rng, spriteWidth(pred, t));
    pred.tx = p.x;
    pred.ty = p.y;
  }
}

function mouthX(f: Fish, t: number): number {
  return f.facing === 1 ? f.x + spriteWidth(f, t) - 1 : f.x;
}

export function stepPredator(world: World, dt: number, ctx: SimContext): void {
  const pred = world.fish.find((f) => SPECIES[f.species].predator && !f.departing);
  if (!pred) return;
  const st = world.predator;
  const t = world.animTime;
  const rng = ctx.rng;
  const base = SPECIES[pred.species].speed;

  if (ctx.night) {
    st.mode = 'sleep';
    st.targetId = null;
    pred.mode = 'sleep';
    return;
  }
  if (st.mode === 'sleep') {
    st.mode = 'patrol';
    st.timer = rng.range(60, 180);
    pred.mode = 'wander';
  }
  st.timer -= dt;

  switch (st.mode) {
    case 'patrol': {
      const pellet = pred.hunger > 20 ? nearestPellet(world, pred) : null;
      if (pellet) {
        moveToward(pred, pellet.x - (spriteWidth(pred, t) - 1) / 2, pellet.y, base, dt, t);
        tryEat(world, pred);
      } else {
        cruise(world, pred, base * 0.5, dt, rng);
      }
      if (st.timer <= 0) {
        const prey = pickPrey(world, pred);
        if (prey) {
          st.mode = 'hunt';
          st.targetId = prey.id;
          st.timer = 8;
          prey.scaredUntil = Math.max(prey.scaredUntil, t + 8);
        } else {
          st.timer = rng.range(20, 60);
        }
      }
      return;
    }
    case 'hunt': {
      const prey = world.fish.find((f) => f.id === st.targetId);
      if (!prey || prey.departing) {
        toRest(st, 15);
        return;
      }
      if (prey.hidden) {
        st.mode = 'circle';
        st.timer = 5;
        return;
      }
      const pc = fishCenterX(prey, t);
      const w = spriteWidth(pred, t);
      const tx = pred.x + w / 2 < pc ? pc - w + 1 : pc;
      moveToward(pred, tx, prey.y, HUNT_SPEED, dt, t);
      if (Math.abs(mouthX(pred, t) - pc) < 1.5 && Math.abs(pred.y - prey.y) < 1) {
        prey.scaredUntil = t + 30;
        prey.hidden = false;
        if (prey.mode === 'flee') prey.mode = 'wander';
        addLog(world, ctx.now, 'scare', `${prey.name} se salvó por poco del pez espada`);
        toRest(st, 30);
        return;
      }
      if (st.timer <= 0) toRest(st, 15);
      return;
    }
    case 'circle':
      cruise(world, pred, base * 0.6, dt, rng);
      if (st.timer <= 0) toRest(st, 20);
      return;
    case 'rest':
      cruise(world, pred, base * 0.4, dt, rng);
      if (st.timer <= 0) {
        st.mode = 'patrol';
        st.timer = rng.range(60, 180);
      }
      return;
  }
}
```

`src/sim/ambient.ts`:
```ts
import { DECOR_DEFS, decorTop } from './decor';
import { SURFACE_Y } from './geometry';
import type { Rng } from './rng';
import type { World } from './world';

function bubble(world: World, x: number, y: number, rng: Rng): void {
  world.bubbles.push({ x, y, vy: rng.range(2, 4), phase: rng.range(0, Math.PI * 2) });
}

/** Cofre que se abre y burbujas que suben (puramente decorativo). */
export function stepAmbient(world: World, dt: number, rng: Rng): void {
  const t = world.animTime;
  const chest = world.decor.find((d) => d.kind === 'chest');
  if (chest) {
    const cx = chest.x + (DECOR_DEFS.chest.width - 1) / 2;
    world.chestTimer -= dt;
    if (world.chestTimer <= 0) {
      world.chestOpenUntil = t + 3;
      world.chestTimer = rng.range(20, 45);
      const n = rng.int(6, 10);
      for (let i = 0; i < n; i++) bubble(world, cx + rng.range(-1, 1), decorTop(chest) - rng.range(0, 2), rng);
    } else if (world.chestOpenUntil > t && rng.chance(dt * 3)) {
      bubble(world, cx, decorTop(chest) - 1, rng);
    }
  }
  for (const d of world.decor) {
    if (d.kind === 'plant' && rng.chance(dt * 0.05)) bubble(world, d.x + 1, decorTop(d) - 1, rng);
  }
  for (const b of world.bubbles) {
    b.y -= b.vy * dt;
    b.x += Math.sin(t * 3 + b.phase) * 0.5 * dt;
  }
  world.bubbles = world.bubbles.filter((b) => b.y >= SURFACE_Y);
}
```

`src/sim/tick.ts`:
```ts
import { stepAmbient } from './ambient';
import { stepBehavior, type SimContext } from './behavior';
import { stepPellets } from './feeding';
import { stepLife } from './lifecycle';
import { stepPredator } from './predator';
import type { Rng } from './rng';
import { isNight } from './time';
import type { World } from './world';

/** Un fotograma: reloj de vida (real) + reloj de animación. */
export function tickWorld(world: World, dtSec: number, now: number, rng: Rng): void {
  const lifeDt = now - world.lastSimulatedAt;
  if (lifeDt > 0) {
    stepLife(world, lifeDt, now, rng);
    world.lastSimulatedAt = now;
  }
  world.animTime += dtSec;
  const ctx: SimContext = { now, rng, night: isNight(now) && !world.lightOn };
  stepPellets(world, dtSec);
  stepBehavior(world, dtSec, ctx);
  stepPredator(world, dtSec, ctx);
  stepAmbient(world, dtSec, rng);
}
```

- [ ] **Step 4: Ejecutar y ver que pasan**

Run: `npx vitest run tests/sim && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src tests
git commit -m "feat: add swordfish predator, ambient bubbles and world tick"
```

---

### Task 10: Guardado, exportación y bloqueo de pestaña

**Files:**
- Create: `src/storage/save.ts`, `src/storage/io.ts`, `src/storage/tabLock.ts`
- Test: `tests/storage/save.test.ts`, `tests/storage/tabLock.test.ts`

**Interfaces:**
- Consumes: `World`, `FORMAT_VERSION`, `SPECIES`, `DECOR_DEFS`, `dayKey`
- Produces:
  - `SAVE_KEY = 'pecera.world'`, `type Migration = (raw: any) => any`, `MIGRATIONS: Record<number, Migration>`
  - `type ParseResult = {ok: true; world: World} | {ok: false; error: string}`
  - `type LoadResult = {kind: 'empty'} | {kind: 'ok'; world: World} | {kind: 'corrupt'; raw: string; error: string}`
  - `serializeWorld(world): string`, `validateWorld(raw: unknown): string | null`, `migrate(raw, migrations?, target?)`, `parseWorld(json, migrations?, target?): ParseResult`, `loadWorld(storage): LoadResult`, `saveWorld(storage, world): void`
  - `exportFilename(now): string`, `downloadText(filename, text): void`
  - `LOCK_KEY`, `LOCK_STALE_MS = 6000`, `interface TabLock {tryAcquire(): boolean; heartbeat(): boolean; release(): void}`, `createTabLock(storage, tabId, now: () => number): TabLock`

Nota: el spec menciona `BroadcastChannel` + latido. Basta con el latido en `localStorage` (latido cada 2 s, caduca a los 6 s), que ya cubre el caso y es testeable sin navegador. Se omite `BroadcastChannel`.

- [ ] **Step 1: Escribir tests que fallan**

`tests/storage/save.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { exportFilename } from '../../src/storage/io';
import { loadWorld, parseWorld, saveWorld, SAVE_KEY, serializeWorld } from '../../src/storage/save';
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

  it('rejects saves from a newer version', () => {
    const raw = JSON.parse(serializeWorld(createInitialWorld(T0, 3)));
    raw.formatVersion = 99;
    expect(parseWorld(JSON.stringify(raw)).ok).toBe(false);
  });

  it('applies migrations up to the target version', () => {
    const raw = JSON.parse(serializeWorld(createInitialWorld(T0, 3)));
    const migrations = { 1: (r: any) => ({ ...r, formatVersion: 2, migrated: true }) };
    const res = parseWorld(JSON.stringify(raw), migrations, 2);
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
```

`tests/storage/tabLock.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { createTabLock, LOCK_STALE_MS } from '../../src/storage/tabLock';

class MemoryStorage {
  private m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
}

describe('tab lock', () => {
  it('lets only one tab hold the lock until it goes stale', () => {
    const s = new MemoryStorage();
    let t = 1000;
    const a = createTabLock(s, 'A', () => t);
    const b = createTabLock(s, 'B', () => t);
    expect(a.tryAcquire()).toBe(true);
    expect(b.tryAcquire()).toBe(false);
    t += 2000;
    expect(a.heartbeat()).toBe(true);
    expect(b.tryAcquire()).toBe(false);
    t += LOCK_STALE_MS + 1;
    expect(b.tryAcquire()).toBe(true);
    expect(a.heartbeat()).toBe(false);
  });

  it('release frees the lock for others', () => {
    const s = new MemoryStorage();
    const a = createTabLock(s, 'A', () => 0);
    const b = createTabLock(s, 'B', () => 0);
    a.tryAcquire();
    a.release();
    expect(b.tryAcquire()).toBe(true);
  });
});
```

- [ ] **Step 2: Ejecutar y ver que fallan**

Run: `npx vitest run tests/storage`
Expected: FAIL, módulos no encontrados.

- [ ] **Step 3: Implementar**

`src/storage/save.ts`:
```ts
import { DECOR_DEFS } from '../sim/decor';
import { SPECIES } from '../sim/species';
import { FORMAT_VERSION, type World } from '../sim/world';

export const SAVE_KEY = 'pecera.world';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Migration = (raw: any) => any;

/** MIGRATIONS[n] convierte un guardado de la versión n a la n + 1. */
export const MIGRATIONS: Record<number, Migration> = {};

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
  for (const k of ['formatVersion', 'rngState', 'nextId', 'dirt', 'lastSimulatedAt', 'streak', 'animTime', 'chestTimer', 'chestOpenUntil']) {
    if (!isNum(raw[k])) return `Campo inválido: ${k}`;
  }
  for (const k of ['fish', 'eggs', 'decor', 'pellets', 'bubbles', 'log']) {
    if (!Array.isArray(raw[k])) return `Campo inválido: ${k}`;
  }
  for (const k of ['predator', 'breedAccumMs', 'arrivalInMs']) {
    if (!isObj(raw[k])) return `Campo inválido: ${k}`;
  }
  if (typeof raw.streakCheckedDay !== 'string') return 'Campo inválido: streakCheckedDay';
  if (typeof raw.lightOn !== 'boolean') return 'Campo inválido: lightOn';
  for (const f of raw.fish as unknown[]) {
    if (
      !isObj(f) || !isNum(f.id) || typeof f.name !== 'string' ||
      typeof f.species !== 'string' || !(f.species in SPECIES) ||
      !isNum(f.x) || !isNum(f.y) || !isNum(f.ageMs) || !isNum(f.hunger) || !isObj(f.genes)
    ) return 'Hay un pez con datos inválidos';
  }
  for (const d of raw.decor as unknown[]) {
    if (!isObj(d) || !isNum(d.id) || !isNum(d.x) || typeof d.kind !== 'string' || !(d.kind in DECOR_DEFS)) {
      return 'Hay decoración con datos inválidos';
    }
  }
  return null;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function migrate(raw: any, migrations: Record<number, Migration> = MIGRATIONS, target = FORMAT_VERSION): any {
  let current = raw;
  while (current.formatVersion < target) {
    const step = migrations[current.formatVersion];
    if (!step) throw new Error(`No hay migración desde la versión ${current.formatVersion}`);
    current = step(current);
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
  return { ok: true, world: migrated as World };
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
```

Si `noUnusedLocals` o ESLint protestan por los comentarios `eslint-disable`, se pueden borrar: el proyecto no usa ESLint.

`src/storage/io.ts`:
```ts
import { dayKey } from '../sim/time';

export function exportFilename(now: number): string {
  return `mi-pecera-${dayKey(now)}.json`;
}

export function downloadText(filename: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
```

`src/storage/tabLock.ts`:
```ts
export const LOCK_KEY = 'pecera.lock';
export const LOCK_STALE_MS = 6000;

type LockStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface TabLock {
  tryAcquire(): boolean;
  /** Renueva el bloqueo; devuelve false si otra pestaña lo tiene. */
  heartbeat(): boolean;
  release(): void;
}

export function createTabLock(storage: LockStorage, tabId: string, now: () => number): TabLock {
  const read = (): { id: string; t: number } | null => {
    try {
      const v = storage.getItem(LOCK_KEY);
      return v ? JSON.parse(v) : null;
    } catch {
      return null;
    }
  };
  const tryAcquire = (): boolean => {
    const cur = read();
    if (cur && cur.id !== tabId && now() - cur.t <= LOCK_STALE_MS) return false;
    storage.setItem(LOCK_KEY, JSON.stringify({ id: tabId, t: now() }));
    return true;
  };
  return {
    tryAcquire,
    heartbeat: tryAcquire,
    release: () => {
      if (read()?.id === tabId) storage.removeItem(LOCK_KEY);
    },
  };
}
```

- [ ] **Step 4: Ejecutar y ver que pasan**

Run: `npx vitest run && npx tsc --noEmit`
Expected: PASS (toda la suite).

- [ ] **Step 5: Commit**

```bash
git add src tests
git commit -m "feat: add versioned save/load, export and single-tab lock"
```

---

### Task 11: Render de la escena (rejilla, colores, sprites, composición)

**Files:**
- Create: `src/render/grid.ts`, `src/render/color.ts`, `src/render/sprites.ts`, `src/render/compose.ts`
- Test: `tests/render/sprites.test.ts`, `tests/render/compose.test.ts`

**Interfaces:**
- Consumes: `World`, `Fish`, `currentSprite`, `stageOf`, `Decor`, `DECOR_DEFS`, `decorTop`, `SPECIES`, geometría
- Produces:
  - `class Grid { readonly w; readonly h; chars: string[]; colors: string[]; glow: Uint8Array; clear(); put(x, y, ch, color, glow?); charAt(x, y): string }`
  - `interface Hsl {h; s; l}`, `hslCss(c, light?): string`, `EYE: Hsl`, `fishColors(f): {primary: Hsl; secondary: Hsl}`, `waterColor(light, dirt): string`
  - `mirror(s): string`, `fishGlyphs(f, t): Glyph`, `decorLines(d, t, chestOpen): string[]`
  - `interface SceneCtx {light: number; selectedId: number | null}`, `composeScene(world, grid, ctx): void`

- [ ] **Step 1: Escribir tests que fallan**

`tests/render/sprites.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { decorLines, mirror } from '../../src/render/sprites';
import { hslCss } from '../../src/render/color';
import { DECOR_DEFS, type DecorKind } from '../../src/sim/decor';

describe('sprites', () => {
  it('mirrors fish to face left', () => {
    expect(mirror('><(((°>')).toBe('<°)))><');
    expect(mirror(',;\\')).toBe('/;,');
  });

  it('decor art matches its declared size in every frame', () => {
    for (const kind of Object.keys(DECOR_DEFS) as DecorKind[]) {
      const def = DECOR_DEFS[kind];
      for (const t of [0, 0.7, 1.4, 3.3]) {
        for (const open of [false, true]) {
          const lines = decorLines({ id: 1, kind, x: 10 }, t, open);
          expect(lines, kind).toHaveLength(def.height);
          for (const l of lines) expect(l.length, `${kind}: "${l}"`).toBe(def.width);
        }
      }
    }
  });
});

describe('color', () => {
  it('formats hsl and dims with light', () => {
    expect(hslCss({ h: 10, s: 80, l: 50 })).toBe('hsl(10 80% 50%)');
    expect(hslCss({ h: 10, s: 80, l: 50 }, 0)).toBe('hsl(10 40% 18%)');
  });
});
```

`tests/render/compose.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { fishColors } from '../../src/render/color';
import { composeScene } from '../../src/render/compose';
import { Grid } from '../../src/render/grid';
import { makeFish, type Fish } from '../../src/sim/fish';
import { FLOOR_Y, GRID_H, GRID_W } from '../../src/sim/geometry';
import { lifespanMs } from '../../src/sim/species';
import { createInitialWorld } from '../../src/sim/world';

function guppy(x: number, y: number, extra: Partial<Fish> = {}): Fish {
  return {
    ...makeFish({
      id: 500, name: 'Lu', species: 'guppy', parents: null, hunger: 0, x, y,
      ageMs: lifespanMs('guppy') * 0.5,
      genes: { hue: 0, hue2: 120, pattern: 'solid', trait: 'lazy', rare: 'none' },
    }),
    ...extra,
  };
}

describe('composeScene', () => {
  it('draws a fish where it is, facing right', () => {
    const w = createInitialWorld(Date.UTC(2026, 11, 1), 1);
    w.fish = [guppy(50, 10)];
    const g = new Grid(GRID_W, GRID_H);
    composeScene(w, g, { light: 1, selectedId: null });
    expect(g.charAt(50, 10) + g.charAt(51, 10) + g.charAt(52, 10)).toBe('><>');
  });

  it('mirrors fish facing left', () => {
    const w = createInitialWorld(Date.UTC(2026, 11, 1), 1);
    w.fish = [guppy(50, 10, { facing: -1 })];
    const g = new Grid(GRID_W, GRID_H);
    composeScene(w, g, { light: 1, selectedId: null });
    expect(g.charAt(50, 10) + g.charAt(51, 10) + g.charAt(52, 10)).toBe('<><');
  });

  it('hidden fish are drawn behind decor', () => {
    const w = createInitialWorld(Date.UTC(2026, 11, 1), 1);
    const cave = w.decor.find((d) => d.kind === 'cave')!;
    w.fish = [guppy(cave.x, FLOOR_Y, { hidden: true })];
    const g = new Grid(GRID_W, GRID_H);
    composeScene(w, g, { light: 1, selectedId: null });
    expect(g.charAt(cave.x, FLOOR_Y)).toBe('_');
  });

  it('albino fish lose their color', () => {
    expect(fishColors(guppy(0, 0, { genes: { hue: 0, hue2: 0, pattern: 'solid', trait: 'lazy', rare: 'albino' } })).primary.s).toBe(0);
  });
});
```

- [ ] **Step 2: Ejecutar y ver que fallan**

Run: `npx vitest run tests/render`
Expected: FAIL, módulos no encontrados.

- [ ] **Step 3: Implementar**

`src/render/grid.ts`:
```ts
export class Grid {
  readonly chars: string[];
  readonly colors: string[];
  readonly glow: Uint8Array;

  constructor(readonly w: number, readonly h: number) {
    this.chars = new Array<string>(w * h).fill(' ');
    this.colors = new Array<string>(w * h).fill('');
    this.glow = new Uint8Array(w * h);
  }

  clear(): void {
    this.chars.fill(' ');
    this.colors.fill('');
    this.glow.fill(0);
  }

  /** Los espacios son transparentes; fuera de la rejilla se ignora. */
  put(x: number, y: number, ch: string, color: string, glow = false): void {
    if (ch === ' ') return;
    const cx = Math.round(x);
    const cy = Math.round(y);
    if (cx < 0 || cy < 0 || cx >= this.w || cy >= this.h) return;
    const i = cy * this.w + cx;
    this.chars[i] = ch;
    this.colors[i] = color;
    this.glow[i] = glow ? 1 : 0;
  }

  charAt(x: number, y: number): string {
    return this.chars[y * this.w + x];
  }
}
```

`src/render/color.ts`:
```ts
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
```

`src/render/sprites.ts`:
```ts
import type { Decor } from '../sim/decor';
import { currentSprite, type Fish } from '../sim/fish';
import { clamp } from '../sim/geometry';
import type { Glyph } from '../sim/species';

const MIRROR: Record<string, string> = {
  '>': '<', '<': '>', '(': ')', ')': '(', '{': '}', '}': '{', '[': ']', ']': '[', '/': '\\', '\\': '/',
};

export function mirror(s: string): string {
  return [...s].reverse().map((c) => MIRROR[c] ?? c).join('');
}

export function fishGlyphs(f: Fish, t: number): Glyph {
  const g = currentSprite(f, t);
  if (f.facing === 1) return g;
  return { text: mirror(g.text), mask: [...g.mask].reverse().join('') };
}

const CAVE = ['  _/\\_/\\_  ', ' |  ___  | ', ' | [   ] | ', '_|_[___]_|_'];
const ANEMONE_A = [' \\|/\\|/ ', '  \\|||/ ', '   |_|  '];
const ANEMONE_B = [' /|\\/|\\ ', '  /|||\\ ', '   |_|  '];
const CHEST_CLOSED = [' _____ ', '|=$$$=|', '|_____|'];
const CHEST_OPEN = ['/=====\\', '|=$$$=|', '|_____|'];
const ROCK = [' ▄▟▙▄ ', '▟████▙'];

function plantLines(seed: number, t: number): string[] {
  const lines: string[] = [];
  const flip = Math.floor(t * 2 + seed);
  for (let i = 0; i < 8; i++) {
    const row = [' ', ' ', ' '];
    const sway = Math.round(Math.sin(t * 1.2 + seed + i * 0.6) * 0.6);
    const a = clamp(1 + sway, 0, 2);
    row[a] = (i + flip) % 2 === 0 ? '(' : ')';
    if (i >= 3) row[a === 0 ? 2 : 0] = (i + flip) % 2 === 0 ? ')' : '(';
    lines.push(row.join(''));
  }
  return lines;
}

/** Líneas de arriba abajo; cada una mide exactamente DECOR_DEFS[kind].width. */
export function decorLines(d: Decor, t: number, chestOpen: boolean): string[] {
  switch (d.kind) {
    case 'plant':
      return plantLines(d.id, t);
    case 'cave':
      return CAVE;
    case 'anemone':
      return Math.floor(t * 1.5) % 2 === 0 ? ANEMONE_A : ANEMONE_B;
    case 'chest':
      return chestOpen ? CHEST_OPEN : CHEST_CLOSED;
    case 'rock':
      return ROCK;
  }
}
```

`src/render/compose.ts`:
```ts
import { decorTop, type Decor, type DecorKind } from '../sim/decor';
import type { Fish } from '../sim/fish';
import { FLOOR_Y, GRID_H, GRID_W, SURFACE_Y } from '../sim/geometry';
import type { World } from '../sim/world';
import { EYE, fishColors, hslCss, type Hsl } from './color';
import type { Grid } from './grid';
import { decorLines, fishGlyphs } from './sprites';

export interface SceneCtx {
  light: number;
  selectedId: number | null;
}

const SAND: Hsl = { h: 40, s: 40, l: 55 };
const SURFACE: Hsl = { h: 195, s: 70, l: 70 };
const GLASS: Hsl = { h: 190, s: 25, l: 60 };
const ALGAE: Hsl = { h: 110, s: 45, l: 32 };
const EGG: Hsl = { h: 50, s: 30, l: 85 };
const FOOD: Hsl = { h: 35, s: 70, l: 60 };
const BUBBLE: Hsl = { h: 195, s: 60, l: 80 };
const ZZZ: Hsl = { h: 220, s: 30, l: 80 };
const SAND_CHARS = ".,:;'` ";

/** Pseudoaleatorio estable por coordenadas (no usa el RNG de la simulación). */
function hash(a: number, b: number): number {
  let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function decorColor(kind: DecorKind, ch: string, row: number, rows: number): { color: Hsl; glow: boolean } {
  switch (kind) {
    case 'plant':
      return { color: { h: 130 + row * 3, s: 55, l: 38 }, glow: false };
    case 'cave':
      return { color: { h: 30, s: 12, l: 55 }, glow: false };
    case 'anemone':
      return { color: row < rows - 1 ? { h: 320, s: 70, l: 65 } : { h: 280, s: 45, l: 55 }, glow: false };
    case 'chest':
      return ch === '$' ? { color: { h: 48, s: 95, l: 60 }, glow: true } : { color: { h: 28, s: 55, l: 40 }, glow: false };
    case 'rock':
      return { color: { h: 220, s: 8, l: 50 }, glow: false };
  }
}

function drawDecor(grid: Grid, d: Decor, t: number, light: number, chestOpen: boolean): void {
  const lines = decorLines(d, t, chestOpen);
  const top = decorTop(d);
  lines.forEach((line, r) => {
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === ' ') continue;
      const { color, glow } = decorColor(d.kind, ch, r, lines.length);
      grid.put(d.x + i, top + r, ch, hslCss(color, light), glow);
    }
  });
}

function drawFish(grid: Grid, f: Fish, t: number, light: number, selected: boolean): void {
  const g = fishGlyphs(f, t);
  const { primary, secondary } = fishColors(f);
  const glow = selected || f.genes.rare !== 'none';
  const x0 = Math.round(f.x);
  for (let i = 0; i < g.text.length; i++) {
    const m = g.mask[i];
    let c = m === '0' ? EYE : m === '2' ? secondary : primary;
    if (m === '1' && f.genes.pattern === 'stripes' && i % 2 === 1) c = secondary;
    if (m === '1' && f.genes.pattern === 'spots' && (i * 7 + f.id) % 3 === 0) c = secondary;
    grid.put(x0 + i, f.y, g.text[i], hslCss(c, light), glow);
  }
  if (f.mode === 'sleep' && Math.floor(t / 1.5 + f.id) % 3 === 0) {
    grid.put(x0 + g.text.length, f.y - 1, 'z', hslCss(ZZZ, light));
  }
}

export function composeScene(world: World, grid: Grid, ctx: SceneCtx): void {
  const t = world.animTime;
  const L = ctx.light;
  grid.clear();

  for (let y = FLOOR_Y + 1; y < GRID_H - 1; y++) {
    for (let x = 1; x < GRID_W - 1; x++) {
      grid.put(x, y, SAND_CHARS[Math.floor(hash(x, y) * SAND_CHARS.length)], hslCss(SAND, L));
    }
  }
  for (let x = 1; x < GRID_W - 1; x++) {
    const v = Math.sin(x * 0.3 + t * 2);
    grid.put(x, SURFACE_Y - 1, v > 0.5 ? '≈' : v > -0.3 ? '~' : '-', hslCss(SURFACE, L));
  }
  for (let y = SURFACE_Y - 1; y < GRID_H; y++) {
    grid.put(0, y, '|', hslCss(GLASS, L));
    grid.put(GRID_W - 1, y, '|', hslCss(GLASS, L));
  }
  for (let x = 0; x < GRID_W; x++) grid.put(x, GRID_H - 1, x === 0 || x === GRID_W - 1 ? '+' : '=', hslCss(GLASS, L));

  const algae = Math.floor((world.dirt / 100) * 80);
  for (let i = 0; i < algae; i++) {
    const x = 1 + Math.floor(hash(i, 1) * (GRID_W - 2));
    const y = SURFACE_Y + Math.floor(hash(i, 2) * (FLOOR_Y - SURFACE_Y));
    grid.put(x, y, '~%"'[i % 3], hslCss(ALGAE, L));
  }

  for (const e of world.eggs) grid.put(e.x, e.y, '.', hslCss(EGG, L));
  for (const p of world.pellets) grid.put(p.x, p.y, p.id % 2 ? '°' : '·', hslCss(FOOD, L));
  for (const b of world.bubbles) {
    grid.put(b.x, b.y, b.y < SURFACE_Y + 3 ? 'O' : Math.floor(b.phase * 10) % 2 ? 'o' : '°', hslCss(BUBBLE, L));
  }

  for (const f of world.fish) if (f.hidden) drawFish(grid, f, t, L, f.id === ctx.selectedId);
  const chestOpen = world.chestOpenUntil > t;
  for (const d of world.decor) drawDecor(grid, d, t, L, chestOpen);
  for (const f of world.fish) if (!f.hidden) drawFish(grid, f, t, L, f.id === ctx.selectedId);
}
```

- [ ] **Step 4: Ejecutar y ver que pasan**

Run: `npx vitest run && npx tsc --noEmit`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src tests
git commit -m "feat: compose the aquarium scene into a colored character grid"
```

---

### Task 12: Canvas, interfaz y bucle principal

**Files:**
- Create: `src/render/painter.ts`, `src/ui/styles.css`, `src/ui/labels.ts`, `src/ui/format.ts`, `src/ui/controls.ts`, `src/ui/fishCard.ts`, `src/ui/journal.ts`, `src/ui/dialog.ts`, `src/ui/input.ts`, `src/main.ts`
- Modify: `index.html` (reemplazar el provisional)
- Test: `tests/ui/format.test.ts`

**Interfaces:**
- Consumes: todo lo anterior.
- Produces: `formatDuration(ms)`, `formatAgeDays(ms)`, `msUntilMidnight(now)`, `formatSummary(s: CatchupSummary): string[]` (vacío si pasaron < 10 min; la primera línea es el título), `class Painter {resize(); draw(bg); cellFromClient(x, y): {x; y}}`, `bindControls(h)`, `updateStatus(world, now)`, `showToast(text)`, `class FishCard {selected; show(id | null); update()}`, `renderJournal(el, log)`, `showDialog(title, lines, actions?)`, `bindInput(canvas, painter, getWorld, handlers)`.

- [ ] **Step 1: Escribir el test que falla (lo único testeable sin navegador)**

`tests/ui/format.test.ts`:
```ts
import { describe, expect, it } from 'vitest';
import { formatAgeDays, formatDuration, formatSummary, msUntilMidnight } from '../../src/ui/format';
import { DAY, HOUR, MINUTE } from '../../src/sim/time';

const base = { births: 0, rareBirths: [], farewells: [], arrivals: [], elapsedMs: 14 * HOUR, dirtBefore: 10, dirtAfter: 12 };

describe('format', () => {
  it('formats durations', () => {
    expect(formatDuration(3 * DAY + 4 * HOUR)).toBe('3 d 4 h');
    expect(formatDuration(2 * DAY)).toBe('2 d');
    expect(formatDuration(5 * HOUR + 12 * MINUTE)).toBe('5 h 12 min');
    expect(formatDuration(30 * 1000)).toBe('1 min');
  });

  it('formats ages', () => {
    expect(formatAgeDays(HOUR)).toBe('menos de 1 día');
    expect(formatAgeDays(DAY * 1.5)).toBe('1 día');
    expect(formatAgeDays(DAY * 9)).toBe('9 días');
  });

  it('time until midnight', () => {
    expect(msUntilMidnight(new Date(2026, 11, 1, 22, 30).getTime())).toBe(90 * MINUTE);
  });

  it('says nothing after a short absence', () => {
    expect(formatSummary({ ...base, elapsedMs: 5 * MINUTE })).toEqual([]);
  });

  it('summarizes what happened', () => {
    const lines = formatSummary({ ...base, births: 3, rareBirths: ['Coral'], farewells: ['Nilo', 'Pebu'], arrivals: [], dirtAfter: 20 });
    expect(lines).toEqual([
      'Mientras no estabas (14 h):',
      'Nacieron 3 crías.',
      '¡Coral nació con un color raro ✦!',
      'Se despidieron Nilo y Pebu.',
      'La pecera se ensució un poco.',
    ]);
  });

  it('reports calm when nothing happened', () => {
    expect(formatSummary(base)).toEqual(['Mientras no estabas (14 h):', 'Todo tranquilo por aquí.']);
  });
});
```

- [ ] **Step 2: Ejecutar y ver que falla**

Run: `npx vitest run tests/ui`
Expected: FAIL, módulo no encontrado.

- [ ] **Step 3: Implementar `format.ts` y `labels.ts`**

`src/ui/format.ts`:
```ts
import type { CatchupSummary } from '../sim/catchup';
import { DAY, HOUR, MINUTE } from '../sim/time';

export function formatDuration(ms: number): string {
  if (ms >= DAY) {
    const d = Math.floor(ms / DAY);
    const h = Math.floor((ms % DAY) / HOUR);
    return h ? `${d} d ${h} h` : `${d} d`;
  }
  if (ms >= HOUR) {
    const h = Math.floor(ms / HOUR);
    const m = Math.floor((ms % HOUR) / MINUTE);
    return m ? `${h} h ${m} min` : `${h} h`;
  }
  return `${Math.max(1, Math.floor(ms / MINUTE))} min`;
}

export function formatAgeDays(ms: number): string {
  const d = Math.floor(ms / DAY);
  if (d < 1) return 'menos de 1 día';
  return `${d} ${d === 1 ? 'día' : 'días'}`;
}

export function msUntilMidnight(now: number): number {
  const d = new Date(now);
  d.setHours(24, 0, 0, 0);
  return d.getTime() - now;
}

function list(names: string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}

export function formatSummary(s: CatchupSummary): string[] {
  if (s.elapsedMs < 10 * MINUTE) return [];
  const lines = [`Mientras no estabas (${formatDuration(s.elapsedMs)}):`];
  if (s.births === 1) lines.push('Nació 1 cría.');
  else if (s.births > 1) lines.push(`Nacieron ${s.births} crías.`);
  if (s.rareBirths.length) {
    lines.push(`¡${list(s.rareBirths)} ${s.rareBirths.length === 1 ? 'nació' : 'nacieron'} con un color raro ✦!`);
  }
  if (s.farewells.length) {
    lines.push(`${s.farewells.length === 1 ? 'Se despidió' : 'Se despidieron'} ${list(s.farewells)}.`);
  }
  if (s.arrivals.length) {
    lines.push(`${s.arrivals.length === 1 ? 'Llegó' : 'Llegaron'} de la tienda: ${list(s.arrivals)}.`);
  }
  const dd = s.dirtAfter - s.dirtBefore;
  if (dd >= 25) lines.push('La pecera se ensució bastante. Quizá toque limpiar.');
  else if (dd >= 5) lines.push('La pecera se ensució un poco.');
  if (lines.length === 1) lines.push('Todo tranquilo por aquí.');
  return lines;
}
```

`src/ui/labels.ts`:
```ts
import type { Pattern, Rare, Trait } from '../sim/genetics';
import type { Stage } from '../sim/species';

export const STAGE_LABEL: Record<Stage, string> = { fry: 'Alevín', juvenile: 'Juvenil', adult: 'Adulto', elder: 'Anciano' };
export const TRAIT_LABEL: Record<Trait, string> = { timid: 'Tímido', glutton: 'Glotón', curious: 'Curioso', lazy: 'Perezoso' };
export const PATTERN_LABEL: Record<Pattern, string> = { solid: 'Liso', stripes: 'Rayas', spots: 'Manchas' };
export const RARE_LABEL: Record<Rare, string> = { none: 'No', albino: 'Albino ✦', golden: 'Dorado ✦', offrange: 'Color insólito ✦' };
```

Run: `npx vitest run tests/ui`
Expected: PASS.

- [ ] **Step 4: Implementar el canvas y la UI**

`index.html` (reemplazar entero):
```html
<!doctype html>
<html lang="es">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="description" content="Una pecera ASCII viva: dales de comer una vez al día." />
    <title>Pecera ASCII</title>
  </head>
  <body>
    <header class="bar">
      <h1>~ pecera ~</h1>
      <div class="actions">
        <button id="btn-feed" type="button">Dar de comer</button>
        <button id="btn-clean" type="button">Limpiar</button>
        <button id="btn-light" type="button" aria-pressed="false">Luz nocturna</button>
        <button id="btn-export" type="button">Exportar</button>
        <label class="file-btn">Importar<input id="file-import" type="file" accept="application/json,.json" hidden /></label>
      </div>
      <div class="status" aria-live="polite">
        <span id="st-streak"></span><span id="st-pop"></span><span id="st-dirt"></span>
      </div>
    </header>
    <main class="layout">
      <canvas id="tank" aria-label="Pecera con peces animados en ASCII"></canvas>
      <aside class="side">
        <section id="fish-card" class="card" hidden>
          <h2><input id="fc-name" maxlength="16" aria-label="Nombre del pez" /></h2>
          <dl id="fc-info"></dl>
          <button id="fc-close" type="button">Cerrar ficha</button>
        </section>
        <section class="card">
          <h2>Diario</h2>
          <ol id="journal"></ol>
        </section>
        <p class="hint">
          Clic en la superficie: dar de comer · Clic en un pez: ver su ficha · Arrastra la decoración para moverla ·
          Tecla G o doble clic en el cristal: dar un golpecito
        </p>
      </aside>
    </main>
    <dialog id="dlg">
      <div id="dlg-body"></div>
      <div class="dlg-actions" id="dlg-actions"></div>
      <form method="dialog"><button>Cerrar</button></form>
    </dialog>
    <div id="toast" role="status" aria-live="polite"></div>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
```

`src/ui/styles.css`:
```css
:root {
  color-scheme: dark;
  --bg: #07121c;
  --panel: #0d1d2b;
  --ink: #d7e6ef;
  --muted: #7f97a8;
  --accent: #f2a93b;
  --line: #1d3447;
  --mono: "Cascadia Mono", Consolas, Menlo, "DejaVu Sans Mono", monospace;
  font-family: system-ui, -apple-system, "Segoe UI", sans-serif;
}
* { box-sizing: border-box; }
body { margin: 0; background: var(--bg); color: var(--ink); min-height: 100vh; }
.bar { display: flex; flex-wrap: wrap; gap: 12px 20px; align-items: center; padding: 12px 16px; border-bottom: 1px solid var(--line); }
.bar h1 { font: 600 18px/1 var(--mono); margin: 0; color: #8fd3ff; }
.actions { display: flex; flex-wrap: wrap; gap: 8px; }
button, .file-btn {
  font: inherit; font-size: 14px; color: var(--ink); background: var(--panel);
  border: 1px solid var(--line); border-radius: 6px; padding: 6px 12px; cursor: pointer;
}
button:hover:not(:disabled), .file-btn:hover { border-color: var(--accent); }
button:disabled { opacity: 0.55; cursor: default; }
button:focus-visible, .file-btn:focus-within { outline: 2px solid var(--accent); outline-offset: 2px; }
.status { display: flex; flex-wrap: wrap; gap: 16px; color: var(--muted); font-size: 14px; margin-left: auto; font-variant-numeric: tabular-nums; }
.layout { display: grid; grid-template-columns: minmax(0, 1fr) 300px; gap: 16px; padding: 16px; }
#tank { width: 100%; aspect-ratio: 3 / 2; display: block; border-radius: 8px; background: #031018; touch-action: none; }
.side { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.card { background: var(--panel); border: 1px solid var(--line); border-radius: 8px; padding: 12px 14px; }
.card h2 { margin: 0 0 8px; font-size: 15px; }
#fc-name { font: inherit; font-weight: 600; width: 100%; background: transparent; color: var(--ink); border: 1px dashed var(--line); border-radius: 4px; padding: 2px 6px; }
#fc-info { display: grid; grid-template-columns: auto 1fr; gap: 4px 12px; margin: 8px 0 12px; font-size: 14px; }
#fc-info dt { color: var(--muted); }
#fc-info dd { margin: 0; }
#journal { list-style: none; margin: 0; padding: 0; max-height: 360px; overflow-y: auto; font-size: 13px; display: flex; flex-direction: column; gap: 6px; }
#journal time { color: var(--muted); font-variant-numeric: tabular-nums; }
.log-rare { color: var(--accent); }
.log-farewell { color: #b9a7d6; }
.log-birth { color: #9fe0a8; }
.hint { color: var(--muted); font-size: 13px; line-height: 1.5; margin: 0; }
dialog { background: var(--panel); color: var(--ink); border: 1px solid var(--line); border-radius: 10px; max-width: min(480px, calc(100vw - 32px)); padding: 20px; }
dialog::backdrop { background: rgb(0 0 0 / 0.6); }
dialog h2 { margin-top: 0; font-size: 18px; }
.dlg-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 8px; }
#toast {
  position: fixed; left: 50%; bottom: 24px; transform: translate(-50%, 20px);
  background: var(--panel); border: 1px solid var(--accent); padding: 10px 16px; border-radius: 8px;
  opacity: 0; pointer-events: none; transition: opacity 0.2s, transform 0.2s; max-width: calc(100vw - 32px);
}
#toast.show { opacity: 1; transform: translate(-50%, 0); }
@media (max-width: 860px) {
  .layout { grid-template-columns: 1fr; }
  .status { margin-left: 0; }
}
@media (prefers-reduced-motion: reduce) {
  #toast { transition: none; }
}
```

`src/render/painter.ts`:
```ts
import type { Grid } from './grid';

const FONT_STACK = '"Cascadia Mono", Consolas, Menlo, "DejaVu Sans Mono", monospace';

export class Painter {
  private readonly ctx: CanvasRenderingContext2D;
  private cellW = 8;
  private cellH = 16;
  private fontPx = 12;

  constructor(private readonly canvas: HTMLCanvasElement, private readonly grid: Grid) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D no disponible');
    this.ctx = ctx;
  }

  resize(): void {
    const dpr = window.devicePixelRatio || 1;
    const r = this.canvas.getBoundingClientRect();
    this.canvas.width = Math.max(1, Math.floor(r.width * dpr));
    this.canvas.height = Math.max(1, Math.floor(r.height * dpr));
    this.cellW = this.canvas.width / this.grid.w;
    this.cellH = this.canvas.height / this.grid.h;
    this.fontPx = Math.max(4, Math.floor(Math.min(this.cellW / 0.6, this.cellH)));
    this.ctx.font = `${this.fontPx}px ${FONT_STACK}`;
    this.ctx.textAlign = 'center';
    this.ctx.textBaseline = 'middle';
  }

  draw(background: string): void {
    const { ctx, grid } = this;
    ctx.shadowBlur = 0;
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    for (let y = 0; y < grid.h; y++) {
      for (let x = 0; x < grid.w; x++) {
        const i = y * grid.w + x;
        const ch = grid.chars[i];
        if (ch === ' ') continue;
        ctx.fillStyle = grid.colors[i];
        if (grid.glow[i]) {
          ctx.shadowColor = grid.colors[i];
          ctx.shadowBlur = this.fontPx * 0.8;
        } else if (ctx.shadowBlur) {
          ctx.shadowBlur = 0;
        }
        ctx.fillText(ch, (x + 0.5) * this.cellW, (y + 0.55) * this.cellH);
      }
    }
  }

  cellFromClient(clientX: number, clientY: number): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: Math.floor(((clientX - r.left) / r.width) * this.grid.w),
      y: Math.floor(((clientY - r.top) / r.height) * this.grid.h),
    };
  }
}
```

`src/ui/controls.ts`:
```ts
import { canClean, canFeed } from '../sim/feeding';
import { POP_LIMIT, population, type World } from '../sim/world';
import { formatDuration, msUntilMidnight } from './format';

export interface ControlHandlers {
  feed(): void;
  clean(): void;
  toggleLight(): void;
  exportWorld(): void;
  importFile(file: File): void;
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export function bindControls(h: ControlHandlers): void {
  $('btn-feed').addEventListener('click', () => h.feed());
  $('btn-clean').addEventListener('click', () => h.clean());
  $('btn-light').addEventListener('click', () => h.toggleLight());
  $('btn-export').addEventListener('click', () => h.exportWorld());
  const input = $<HTMLInputElement>('file-import');
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    if (file) h.importFile(file);
    input.value = '';
  });
}

export function updateStatus(world: World, now: number): void {
  const feedBtn = $<HTMLButtonElement>('btn-feed');
  const fed = !canFeed(world, now);
  feedBtn.disabled = fed;
  feedBtn.textContent = fed ? `Comida en ${formatDuration(msUntilMidnight(now))}` : 'Dar de comer';
  const cleanBtn = $<HTMLButtonElement>('btn-clean');
  cleanBtn.disabled = !canClean(world, now);
  cleanBtn.textContent = cleanBtn.disabled ? 'Limpia de nuevo mañana' : 'Limpiar';
  const light = $<HTMLButtonElement>('btn-light');
  light.setAttribute('aria-pressed', String(world.lightOn));
  light.textContent = world.lightOn ? 'Luz nocturna: encendida' : 'Luz nocturna: apagada';
  $('st-streak').textContent = `♥ ${world.streak}`;
  $('st-pop').textContent = `Peces ${population(world)}/${POP_LIMIT}`;
  $('st-dirt').textContent = `Suciedad ${Math.round(world.dirt)}%`;
}

let toastTimer = 0;

export function showToast(text: string): void {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove('show'), 3000);
}
```

`src/ui/fishCard.ts`:
```ts
import { stageOf, type Fish } from '../sim/fish';
import { SPECIES } from '../sim/species';
import type { World } from '../sim/world';
import { formatAgeDays } from './format';
import { PATTERN_LABEL, RARE_LABEL, STAGE_LABEL, TRAIT_LABEL } from './labels';

export class FishCard {
  private selectedId: number | null = null;
  private readonly root = document.getElementById('fish-card') as HTMLElement;
  private readonly nameInput = document.getElementById('fc-name') as HTMLInputElement;
  private readonly info = document.getElementById('fc-info') as HTMLElement;

  constructor(private readonly getWorld: () => World, private readonly onChange: () => void) {
    this.nameInput.addEventListener('change', () => {
      const f = this.fish();
      const name = this.nameInput.value.trim().slice(0, 16);
      if (f && name) {
        f.name = name;
        this.onChange();
      }
    });
    document.getElementById('fc-close')!.addEventListener('click', () => this.show(null));
  }

  get selected(): number | null {
    return this.selectedId;
  }

  show(id: number | null): void {
    this.selectedId = id;
    this.root.hidden = id === null;
    const f = this.fish();
    if (f) this.nameInput.value = f.name;
    this.update();
  }

  private fish(): Fish | undefined {
    return this.getWorld().fish.find((f) => f.id === this.selectedId);
  }

  update(): void {
    if (this.selectedId === null) return;
    const f = this.fish();
    if (!f || f.departing) {
      this.show(null);
      return;
    }
    const rows: Array<[string, string]> = [
      ['Especie', SPECIES[f.species].name],
      ['Edad', formatAgeDays(f.ageMs)],
      ['Etapa', STAGE_LABEL[stageOf(f)]],
      ['Rasgo', TRAIT_LABEL[f.genes.trait]],
      ['Patrón', PATTERN_LABEL[f.genes.pattern]],
      ['Hambre', `${Math.round(f.hunger)}%`],
      ['Padres', f.parents ? f.parents.join(' y ') : 'De la tienda'],
      ['Raro', RARE_LABEL[f.genes.rare]],
    ];
    this.info.replaceChildren(
      ...rows.flatMap(([k, v]) => {
        const dt = document.createElement('dt');
        dt.textContent = k;
        const dd = document.createElement('dd');
        dd.textContent = v;
        return [dt, dd];
      }),
    );
  }
}
```

`src/ui/journal.ts`:
```ts
import type { LogEntry } from '../sim/world';

let lastKey = '';

export function renderJournal(el: HTMLElement, log: LogEntry[]): void {
  const key = log.length ? `${log[0].t}|${log[0].text}|${log.length}` : '';
  if (key === lastKey) return;
  lastKey = key;
  el.replaceChildren(
    ...log.map((e) => {
      const li = document.createElement('li');
      li.className = `log-${e.kind}`;
      const time = document.createElement('time');
      time.dateTime = new Date(e.t).toISOString();
      time.textContent = new Date(e.t).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      li.append(time, ' ', e.text);
      return li;
    }),
  );
}
```

`src/ui/dialog.ts`:
```ts
export interface DialogAction {
  label: string;
  onClick: () => void;
}

export function showDialog(title: string, lines: string[], actions: DialogAction[] = []): void {
  const dlg = document.getElementById('dlg') as HTMLDialogElement;
  const body = document.getElementById('dlg-body')!;
  const acts = document.getElementById('dlg-actions')!;
  const h = document.createElement('h2');
  h.textContent = title;
  body.replaceChildren(
    h,
    ...lines.map((l) => {
      const p = document.createElement('p');
      p.textContent = l;
      return p;
    }),
  );
  acts.replaceChildren(
    ...actions.map((a) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = a.label;
      b.addEventListener('click', () => {
        dlg.close();
        a.onClick();
      });
      return b;
    }),
  );
  if (!dlg.open) dlg.showModal();
}
```

`src/ui/input.ts`:
```ts
import { DECOR_DEFS } from '../sim/decor';
import { GRID_H, GRID_W, SURFACE_Y, WATER_LEFT, WATER_RIGHT, clamp } from '../sim/geometry';
import { decorAt, fishAt } from '../sim/query';
import type { World } from '../sim/world';
import type { Painter } from '../render/painter';

export interface InputHandlers {
  selectFish(id: number | null): void;
  feedAt(x: number): void;
  tapGlass(): void;
  decorMoved(): void;
}

export function bindInput(canvas: HTMLCanvasElement, painter: Painter, getWorld: () => World, h: InputHandlers): void {
  let drag: { id: number; offset: number } | null = null;

  canvas.addEventListener('pointerdown', (e) => {
    const c = painter.cellFromClient(e.clientX, e.clientY);
    const world = getWorld();
    const fish = fishAt(world, c.x, c.y);
    if (fish) {
      h.selectFish(fish.id);
      return;
    }
    const d = decorAt(world, c.x, c.y);
    if (d) {
      drag = { id: d.id, offset: c.x - d.x };
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
      return;
    }
    if (c.y >= SURFACE_Y - 1 && c.y <= SURFACE_Y + 1 && c.x > 0 && c.x < GRID_W - 1) {
      h.feedAt(c.x);
      return;
    }
    h.selectFish(null);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const c = painter.cellFromClient(e.clientX, e.clientY);
    const d = getWorld().decor.find((x) => x.id === drag!.id);
    if (!d) return;
    d.x = clamp(Math.round(c.x - drag.offset), WATER_LEFT, WATER_RIGHT - DECOR_DEFS[d.kind].width + 1);
  });

  const end = () => {
    if (!drag) return;
    drag = null;
    canvas.style.cursor = '';
    h.decorMoved();
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  canvas.addEventListener('dblclick', (e) => {
    const c = painter.cellFromClient(e.clientX, e.clientY);
    if (c.x <= 1 || c.x >= GRID_W - 2 || c.y >= GRID_H - 2) h.tapGlass();
  });

  window.addEventListener('keydown', (e) => {
    if ((e.key === 'g' || e.key === 'G') && !(e.target instanceof HTMLInputElement)) h.tapGlass();
  });
}
```

`src/main.ts`:
```ts
import './ui/styles.css';
import { waterColor } from './render/color';
import { composeScene } from './render/compose';
import { Grid } from './render/grid';
import { Painter } from './render/painter';
import { startle } from './sim/behavior';
import { catchUp } from './sim/catchup';
import { clean, feed } from './sim/feeding';
import { GRID_H, GRID_W } from './sim/geometry';
import { Rng } from './sim/rng';
import { tickWorld } from './sim/tick';
import { daylight, isNight } from './sim/time';
import { createInitialWorld, type World } from './sim/world';
import { downloadText, exportFilename } from './storage/io';
import { loadWorld, parseWorld, saveWorld, serializeWorld } from './storage/save';
import { createTabLock } from './storage/tabLock';
import { bindControls, showToast, updateStatus } from './ui/controls';
import { showDialog } from './ui/dialog';
import { FishCard } from './ui/fishCard';
import { formatDuration, formatSummary, msUntilMidnight } from './ui/format';
import { bindInput } from './ui/input';
import { renderJournal } from './ui/journal';

const canvas = document.getElementById('tank') as HTMLCanvasElement;
const journalEl = document.getElementById('journal') as HTMLElement;
const grid = new Grid(GRID_W, GRID_H);
const painter = new Painter(canvas, grid);
const lock = createTabLock(localStorage, crypto.randomUUID(), () => Date.now());

let world: World;
let rng: Rng;
let running = false;
let lastFrame = 0;
let lastUi = 0;
let lastSave = 0;
let lastBeat = 0;

const card = new FishCard(() => world, () => persist());

function persist(): void {
  world.rngState = rng.state;
  try {
    saveWorld(localStorage, world);
  } catch {
    showToast('No se pudo guardar la pecera en este navegador');
  }
}

function sceneLight(now: number): number {
  return world.lightOn && isNight(now) ? 0.8 : 0.25 + 0.75 * daylight(now);
}

function frame(ts: number): void {
  if (!running) return;
  requestAnimationFrame(frame);
  if (ts - lastFrame < 1000 / 31) return;
  const dt = Math.min(0.1, (ts - lastFrame) / 1000);
  lastFrame = ts;
  const now = Date.now();
  tickWorld(world, dt, now, rng);
  const light = sceneLight(now);
  composeScene(world, grid, { light, selectedId: card.selected });
  painter.draw(waterColor(light, world.dirt));
  if (ts - lastUi > 500) {
    lastUi = ts;
    updateStatus(world, now);
    card.update();
    renderJournal(journalEl, world.log);
  }
  if (ts - lastBeat > 2000) {
    lastBeat = ts;
    if (!lock.heartbeat()) {
      lostLock();
      return;
    }
  }
  if (ts - lastSave > 10_000) {
    lastSave = ts;
    persist();
  }
}

function start(): void {
  if (running) return;
  running = true;
  lastFrame = lastSave = lastBeat = performance.now();
  requestAnimationFrame(frame);
}

function stop(): void {
  running = false;
}

function lostLock(): void {
  stop();
  showDialog('La pecera está abierta en otra pestaña', [
    'Para no mezclar los guardados, solo una pestaña puede cuidar la pecera a la vez.',
    'Cierra esta pestaña, o recárgala cuando hayas cerrado la otra.',
  ]);
}

function resume(): void {
  const lines = formatSummary(catchUp(world, Date.now(), rng));
  if (lines.length) showDialog(lines[0], lines.slice(1));
  updateStatus(world, Date.now());
  renderJournal(journalEl, world.log);
}

function doFeed(x?: number): void {
  const now = Date.now();
  if (feed(world, now, rng, x)) {
    persist();
    updateStatus(world, now);
  } else {
    showToast(`Ya comieron hoy. Próxima comida en ${formatDuration(msUntilMidnight(now))}`);
  }
}

function welcomeFirstVisit(): void {
  showDialog('Tu nueva pecera', [
    'Viven aquí guppys, peces payaso, peces ángel, peces globo, gambas, caracoles y un pez espada.',
    'Dales de comer una vez al día: pulsa «Dar de comer» o haz clic en la superficie del agua.',
    'Haz clic en un pez para ver su ficha y ponerle nombre. Arrastra la decoración para moverla.',
    'Pulsa G o haz doble clic en el cristal para dar un golpecito.',
    'La pecera sigue viva aunque cierres la pestaña. ¡Vuelve mañana!',
  ]);
}

function boot(): void {
  const now = Date.now();
  const loaded = loadWorld(localStorage);
  world = loaded.kind === 'ok' ? loaded.world : createInitialWorld(now, (Math.random() * 2 ** 32) >>> 0);
  rng = new Rng(world.rngState);
  painter.resize();
  window.addEventListener('resize', () => painter.resize());

  bindControls({
    feed: () => doFeed(),
    clean: () => {
      if (clean(world, Date.now())) {
        persist();
        showToast('¡Pecera limpia!');
      }
    },
    toggleLight: () => {
      world.lightOn = !world.lightOn;
      persist();
      updateStatus(world, Date.now());
    },
    exportWorld: () => {
      persist();
      downloadText(exportFilename(Date.now()), serializeWorld(world));
    },
    importFile: async (file) => {
      const res = parseWorld(await file.text());
      if (!res.ok) {
        showToast(`No se pudo importar: ${res.error}`);
        return;
      }
      showDialog('Importar pecera', ['Esto reemplazará tu pecera actual por la del archivo. ¿Seguro?'], [
        {
          label: 'Reemplazar',
          onClick: () => {
            world = res.world;
            rng = new Rng(world.rngState);
            card.show(null);
            resume();
            persist();
            showToast('Pecera importada');
          },
        },
      ]);
    },
  });

  bindInput(canvas, painter, () => world, {
    selectFish: (id) => card.show(id),
    feedAt: (x) => doFeed(x),
    tapGlass: () => startle(world, Date.now()),
    decorMoved: () => {
      for (const f of world.fish) {
        if (f.hidden || f.hideTarget !== null) {
          f.hidden = false;
          f.hideTarget = null;
          f.mode = 'wander';
          f.tx = f.x;
          f.ty = f.y;
        }
      }
      persist();
    },
  });

  if (!lock.tryAcquire()) {
    lostLock();
    return;
  }

  if (loaded.kind === 'corrupt') {
    showDialog(
      'No se pudo leer tu pecera',
      [`Motivo: ${loaded.error}`, 'Hemos empezado una pecera nueva. Puedes descargar el guardado dañado por si quieres recuperarlo.'],
      [{ label: 'Descargar guardado dañado', onClick: () => downloadText('pecera-danada.json', loaded.raw) }],
    );
  } else if (loaded.kind === 'empty') {
    welcomeFirstVisit();
  } else {
    resume();
  }
  persist();

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      persist();
      stop();
      return;
    }
    if (!lock.heartbeat()) {
      lostLock();
      return;
    }
    resume();
    start();
  });
  window.addEventListener('pagehide', () => {
    if (running) persist();
    lock.release();
  });

  start();
}

boot();
```

Si `tsc` se queja de que `ts` en `frame` no encaja con `FrameRequestCallback`, la firma `(ts: number) => void` es la correcta y no hace falta cambiarla.

- [ ] **Step 5: Comprobar tipos, tests y build**

Run: `npx vitest run && npm run build`
Expected: todos los tests PASS; `tsc --noEmit` sin errores; Vite genera `dist/`.

- [ ] **Step 6: Verificación manual en el navegador**

Run: `npm run dev` (en segundo plano) y abrir `http://localhost:5173`. Si está disponible, usar Playwright MCP para hacer capturas.

Comprobar y anotar:
1. Aparece el diálogo de bienvenida y, al cerrarlo, la pecera se anima (peces de 7 especies con colores distintos, algas ondulando, superficie moviéndose, burbujas del cofre).
2. Clic en la superficie: caen escamas y los peces van a comer. El botón pasa a "Comida en X h Y min" y un segundo clic muestra el aviso.
3. Clic en un pez: aparece su ficha con los datos. Al renombrarlo, el nombre persiste tras recargar.
4. Tecla G: los peces huyen a algas, rocas y cueva, y el pez globo se infla.
5. Arrastrar la cueva: se mueve por el fondo y no se sale.
6. "Luz nocturna" cambia de texto. Para probar la noche sin esperar, en la consola: `Date.now = () => new Date().setHours(23)` y recargar. Los peces van a la cueva y la escena se oscurece.
7. Exportar descarga `mi-pecera-AAAA-MM-DD.json`; importarlo pide confirmación.
8. Abrir una segunda pestaña: muestra el aviso de "abierta en otra pestaña".
9. Ancho de móvil (390 px): el panel lateral pasa debajo y no hay scroll horizontal.

Si algo falla, corregirlo antes del commit.

- [ ] **Step 7: Commit**

```bash
git add index.html src tests
git commit -m "feat: add canvas painter, UI panels and main loop"
```

---

### Task 13: Despliegue en Vercel

**Files:**
- Create: `vercel.json`, `README.md`

**Interfaces:** ninguna nueva.

- [ ] **Step 1: Configuración de Vercel**

`vercel.json`:
```json
{
  "framework": "vite",
  "buildCommand": "npm run build",
  "outputDirectory": "dist"
}
```

- [ ] **Step 2: README**

`README.md`:
````markdown
# Pecera ASCII

Una pecera hecha solo con caracteres que funciona como un ecosistema vivo: los peces nacen,
crecen, crían y envejecen aunque cierres la pestaña. Dales de comer una vez al día.

Cada persona tiene su propia pecera, guardada en su navegador. Usa **Exportar** para hacer
una copia de seguridad.

## Desarrollo

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # tests de la simulación
npm run build    # genera dist/
```

## Despliegue

El proyecto es un sitio estático de Vite. En Vercel: *Add New → Project*, importar el
repositorio de GitHub y aceptar la configuración detectada (`vercel.json`). Cada push a
`main` publica producción y cada rama genera una vista previa.

## Estructura

- `src/sim`: simulación pura (sin DOM, tiempo y azar inyectados).
- `src/render`: compone el mundo en una rejilla de 120×40 caracteres y la pinta en canvas.
- `src/storage`: guardado versionado en `localStorage`, exportar/importar, bloqueo de pestaña.
- `src/ui`: botones, ficha del pez, diario y diálogos.
- Diseño: `docs/superpowers/specs/2026-12-01-pecera-ascii-design.md`.
````

- [ ] **Step 3: Verificar el build de producción**

Run: `npm run build && npx vite preview --port 4173` (en segundo plano), abrir `http://localhost:4173` y confirmar que la pecera carga igual que en desarrollo.

- [ ] **Step 4: Commit**

```bash
git add vercel.json README.md
git commit -m "chore: add Vercel config and README"
```

- [ ] **Step 5: Publicar (requiere al usuario)**

`gh` no está instalado en esta máquina. Pedir al usuario que:
1. Cree un repositorio vacío en GitHub.
2. Ejecute `! git remote add origin <url> && git push -u origin main`.
3. En vercel.com: *Add New → Project → Import*, elegir el repositorio y desplegar.

No hacer push sin confirmación explícita del usuario.
