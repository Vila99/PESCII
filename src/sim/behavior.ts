import { DECOR_DEFS, decorCenter, type Decor, type DecorKind } from './decor';
import { spriteWidth, stageOf, type Fish } from './fish';
import { SURFACE_Y, WATER_LEFT, clamp, floorY, waterRight } from './geometry';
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
  if (f.mode === 'eat' && f.genes.trait === 'glutton') s *= 1.25;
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
    const c = decorCenter(world, d);
    return Math.hypot(c.x - cx, c.y - f.y);
  };
  const free = world.decor
    .filter((d) => allowed.includes(d.kind) && hidersOf(world, d.id, f) < DECOR_DEFS[d.kind].capacity)
    .sort((a, b) => dist(a) - dist(b));
  return free.find((d) => prefer.includes(d.kind)) ?? free[0] ?? null;
}

function setHideTarget(world: World, f: Fish, spot: Decor, t: number): void {
  const c = decorCenter(world, spot);
  f.hideTarget = spot.id;
  f.tx = c.x - (spriteWidth(f, t) - 1) / 2;
  f.ty = SPECIES[f.species].bottomDweller ? floorY(world) : c.y;
}

export function nearestPellet(world: World, f: Fish): Pellet | null {
  const sp = SPECIES[f.species];
  const { top, bottom } = zoneBounds(world, f.species);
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

export function moveToward(world: World, f: Fish, tx: number, ty: number, speed: number, dt: number, t: number): number {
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
  f.x = clamp(f.x, WATER_LEFT, waterRight(world) - w + 1);
  f.y = SPECIES[f.species].bottomDweller ? floorY(world) : clamp(f.y, SURFACE_Y, floorY(world));
  return Math.hypot(tx - f.x, ty - f.y);
}

function pickWander(world: World, f: Fish, rng: Rng): void {
  const sp = SPECIES[f.species];
  const w = spriteWidth(f, world.animTime);
  const { top, bottom } = zoneBounds(world, f.species);
  let x = rng.range(WATER_LEFT, waterRight(world) - w + 1);
  let y = sp.bottomDweller ? floorY(world) : rng.range(top, bottom);
  if (f.genes.trait === 'curious' && !sp.bottomDweller && rng.chance(0.3)) {
    y = rng.range(SURFACE_Y + 1, floorY(world) - 1);
  }
  if (sp.schooling && rng.chance(0.7)) {
    const mates = world.fish.filter((o) => o !== f && o.species === f.species && !o.hidden && !o.departing);
    if (mates.length > 0) {
      const mx = mates.reduce((s, o) => s + o.x, 0) / mates.length;
      const my = mates.reduce((s, o) => s + o.y, 0) / mates.length;
      x = clamp(mx + rng.range(-6, 6), WATER_LEFT, waterRight(world) - w + 1);
      y = clamp(my + rng.range(-3, 3), top, bottom);
    }
  }
  if (sp.home === 'anemone' && rng.chance(0.8)) {
    const home = world.decor.find((d) => d.kind === 'anemone');
    if (home) {
      x = clamp(home.x + rng.range(-4, DECOR_DEFS.anemone.width + 2), WATER_LEFT, waterRight(world) - w + 1);
      y = clamp(floorY(world) - 3 - rng.range(0, 4), top, bottom);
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
  const last = world.log[0];
  if (!(last && last.kind === 'scare' && now - last.t < 10_000)) {
    addLog(world, now, 'scare', '¡Toc, toc! Los peces se asustaron');
  }
}

export function stepBehavior(world: World, dt: number, ctx: SimContext): void {
  for (const f of [...world.fish]) {
    if (f.departing) {
      f.mode = 'depart';
      f.hidden = false;
      f.hideTarget = null;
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
      if (spot) setHideTarget(world, f, spot, t);
      else {
        f.hideTarget = null;
        f.tx = f.x < world.width / 2 ? WATER_LEFT : waterRight(world) - spriteWidth(f, t) + 1;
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
    if (spot) setHideTarget(world, f, spot, t);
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
      const d = moveToward(world, f, f.tx, f.ty, speedOf(f) * 0.6, dt, t);
      if (d < 0.6 && f.hideTarget !== null) f.hidden = true;
      return;
    }
    case 'flee': {
      const d = moveToward(world, f, f.tx, f.ty, speedOf(f), dt, t);
      if (d < 0.6 && f.hideTarget !== null) {
        f.hidden = true;
        f.mode = 'hide';
      }
      return;
    }
    case 'eat':
      moveToward(world, f, f.tx, f.ty, speedOf(f), dt, t);
      tryEat(world, f);
      return;
    case 'wander': {
      const d = moveToward(world, f, f.tx, f.ty, speedOf(f), dt, t);
      if (d < 0.5) {
        f.mode = 'pause';
        f.modeUntil = t + rng.range(0.5, 3) * (f.genes.trait === 'lazy' ? 2 : 1);
      }
      return;
    }
  }
}
