import { DECOR_DEFS, type Decor, type DecorKind } from './decor';
import { waterRight, WATER_LEFT } from './geometry';
import { newId } from './ids';
import type { Rng } from './rng';
import type { World } from './world';

/** Separación mínima entre piezas; el espacio sobrante se reparte al azar. */
const GAP = 2;

/** Columnas ocupadas en el fondo por construcciones (y plantas desde la Task 4). */
export function footprints(world: World): Array<{ id: number; x0: number; x1: number }> {
  return world.decor.map((d) => ({ id: d.id, x0: d.x, x1: d.x + DECOR_DEFS[d.kind].width - 1 }));
}

export function isFree(world: World, x0: number, x1: number, ignoreId?: number): boolean {
  if (x0 < WATER_LEFT || x1 > waterRight(world)) return false;
  return footprints(world).every((f) => f.id === ignoreId || x1 < f.x0 || x0 > f.x1);
}

/** Reparte las construcciones sin solapes. No modifica world.decor: devuelve la lista nueva. */
export function layoutDecor(world: World, rng: Rng, keepAnemoneX?: number): Decor[] {
  const width = world.width;
  const wanted: DecorKind[] = ['castle', 'shipwreck', 'anemone'];
  if (width >= 90) wanted.push('diver', 'chest');
  if (width >= 100) wanted.push('arch');

  const avail = waterRight(world) - WATER_LEFT + 1;
  const total = (ks: DecorKind[]) => ks.reduce((s, k) => s + DECOR_DEFS[k].width + GAP, 0);
  // Si no cabe todo, se omiten piezas en orden inverso de prioridad: arco, buzo y cofre.
  for (const k of ['arch', 'diver', 'chest'] as const) {
    if (total(wanted) > avail && wanted.includes(k)) wanted.splice(wanted.lastIndexOf(k), 1);
  }
  // Las piedras rellenan el hueco que dejan las piezas grandes.
  const stones = Math.max(3, Math.floor(width / 25) + 2);
  for (let i = 0; i < stones; i++) {
    const kind = rng.pick(['stoneS', 'stoneM', 'stoneL'] as const);
    if (total([...wanted, kind]) <= avail) wanted.push(kind);
    else if (total([...wanted, 'stoneS']) <= avail) wanted.push('stoneS');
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
