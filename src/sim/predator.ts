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
  const d = moveToward(world, pred, pred.tx, pred.ty, speed, dt, t);
  if (d < 0.5) {
    const p = randomPointInZone(world, pred.species, rng, spriteWidth(pred, t));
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
        moveToward(world, pred, pellet.x - (spriteWidth(pred, t) - 1) / 2, pellet.y, base, dt, t);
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
      moveToward(world, pred, tx, prey.y, HUNT_SPEED, dt, t);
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
