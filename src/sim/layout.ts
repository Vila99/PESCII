import { DECOR_DEFS, DECOR_NAMES, type Decor, type DecorKind } from './decor';
import { waterRight, WATER_LEFT } from './geometry';
import { newId } from './ids';
import { PLANT_KINDS, makePlant, plantLimit, type Plant } from './plants';
import type { Rng } from './rng';
import type { World } from './world';

/** Separación mínima entre piezas; el espacio sobrante se reparte al azar. */
const GAP = 2;
/** Fracción máxima del ancho del agua que ocupan las construcciones. */
const DECOR_BUDGET = 0.65;

/** Columnas ocupadas en el fondo por construcciones (y plantas desde la Task 4). */
export function footprints(world: World): Array<{ id: number; x0: number; x1: number }> {
  const out = world.decor.map((d) => ({ id: d.id, x0: d.x, x1: d.x + DECOR_DEFS[d.kind].width - 1 }));
  // Las plantas ocupan su huella adulta para no pisarse al crecer.
  for (const p of world.plants) out.push({ id: p.id, x0: p.x, x1: p.x + p.maxWidth - 1 });
  return out;
}

/** Nombre de la construcción más cercana a la columna x. */
export function nearestDecorName(world: World, x: number): string {
  let best: string = 'el fondo';
  let bestD = Infinity;
  for (const d of world.decor) {
    const dist = Math.abs(d.x + (DECOR_DEFS[d.kind].width - 1) / 2 - x);
    if (dist < bestD) {
      bestD = dist;
      best = DECOR_NAMES[d.kind];
    }
  }
  return best;
}

export function isFree(world: World, x0: number, x1: number, ignoreId?: number): boolean {
  if (x0 < WATER_LEFT || x1 > waterRight(world)) return false;
  return footprints(world).every((f) => f.id === ignoreId || x1 < f.x0 || x0 > f.x1);
}

/** Reparte las construcciones sin solapes. No modifica world.decor: devuelve la lista nueva. */
export function layoutDecor(world: World, rng: Rng, keepAnemoneX?: number): Decor[] {
  const width = world.width;
  const wanted: DecorKind[] = ['castle', 'shipwreck', 'anemone'];

  const avail = waterRight(world) - WATER_LEFT + 1;
  const total = (ks: DecorKind[]) => ks.reduce((s, k) => s + DECOR_DEFS[k].width + GAP, 0);
  // Las construcciones (con sus huecos) ocupan como mucho el 65 % del agua; el resto es para plantas.
  // El núcleo siempre entra; después, por prioridad: buzo y cofre (pareja), arco y piedras.
  const budget = avail * DECOR_BUDGET;
  if (total([...wanted, 'diver', 'chest']) <= budget) wanted.push('diver', 'chest');
  if (total([...wanted, 'arch']) <= budget) wanted.push('arch');
  const stones = Math.max(3, Math.floor(width / 25) + 2);
  for (let i = 0; i < stones; i++) {
    const kind = rng.pick(['stoneS', 'stoneM', 'stoneL'] as const);
    if (total([...wanted, kind]) <= budget) wanted.push(kind);
    else if (total([...wanted, 'stoneS']) <= budget) wanted.push('stoneS');
  }

  // Orden visual: mezcla, pero el buzo va pegado al cofre.
  const order: DecorKind[] = wanted.filter((k) => k !== 'chest');
  for (let i = order.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [order[i], order[j]] = [order[j], order[i]];
  }
  if (wanted.includes('chest')) order.splice(order.indexOf('diver') + 1, 0, 'chest');

  let slack = avail - total(order);
  let x = WATER_LEFT;
  const out: Decor[] = [];
  for (const kind of order) {
    const extra = slack > 0 ? rng.int(0, Math.floor(slack / Math.max(1, order.length - out.length))) : 0;
    slack -= extra;
    x += extra;
    out.push({ id: newId(world), kind, x });
    x += DECOR_DEFS[kind].width + GAP;
  }
  if (keepAnemoneX !== undefined) {
    const a = out.find((d) => d.kind === 'anemone');
    if (a) {
      const others = out.filter((d) => d !== a);
      const w = DECOR_DEFS.anemone.width;
      const fits = others.every((o) => keepAnemoneX + w - 1 < o.x || keepAnemoneX > o.x + DECOR_DEFS[o.kind].width - 1);
      if (fits && keepAnemoneX >= WATER_LEFT && keepAnemoneX + w - 1 <= waterRight(world)) a.x = keepAnemoneX;
    }
  }
  return out;
}

export function layoutPlants(world: World, rng: Rng): Plant[] {
  const target = Math.min(plantLimit(world), rng.int(8, Math.max(8, Math.floor(world.width / 8))));
  const placed: Plant[] = [];
  const saved = world.plants;
  world.plants = placed;
  // Primera pasada: solo huecos libres. Segunda: si el fondo está lleno de construcciones,
  // solo si no se llega al mínimo de 8, las plantas se asientan entre construcciones
  // aceptando solape visual (nunca entre plantas).
  for (const strict of [true, false]) {
    const goal = strict ? target : Math.min(target, 8);
    for (let tries = 0; placed.length < goal && tries < target * 80; tries++) {
      const kind = rng.pick(PLANT_KINDS);
      const plant = makePlant(world, rng, kind, 0, rng.range(0.2, 1));
      const others = strict ? footprints(world) : placed.map((p) => ({ x0: p.x, x1: p.x + p.maxWidth - 1 }));
      // Posiciones válidas para esta planta; se elige una al azar entre ellas.
      const valid: number[] = [];
      for (let x = WATER_LEFT; x + plant.maxWidth - 1 <= waterRight(world); x++) {
        if (others.every((f) => x + plant.maxWidth - 1 < f.x0 || x > f.x1)) valid.push(x);
      }
      if (valid.length === 0) continue;
      plant.x = rng.pick(valid);
      placed.push(plant);
    }
  }
  world.plants = saved;
  return placed;
}
