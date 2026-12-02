import { emptyBestiary, noteRare } from '../sim/bestiary';
import { layoutDecor, layoutPlants } from '../sim/layout';
import { eggAnchors } from '../sim/hiding';
import { Rng } from '../sim/rng';
import type { World } from '../sim/world';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function migrateV1toV2(raw: any): any {
  const w = raw as World;
  const rng = new Rng(raw.rngState);
  w.width = 120;
  w.height = 40;
  w.plants = [];
  w.plantAccumMs = 0;
  w.journalReadAt = 0;
  w.diverTimer = 4;
  const anemone = (raw.decor as Array<{ kind: string; x: number }>).find((d) => d.kind === 'anemone');
  w.decor = [];
  w.decor = layoutDecor(w, rng, anemone?.x);
  w.plants = layoutPlants(w, rng);
  const anchors = eggAnchors(w);
  for (const e of w.eggs) {
    if (anchors.length === 0) { e.ownerId = null; continue; }
    const a = rng.pick(anchors);
    e.x = rng.range(a.x0, a.x1);
    e.y = rng.int(a.y0, a.y1);
    e.ownerId = a.ownerId;
  }
  for (const f of w.fish) {
    f.hidden = false;
    f.hideTarget = null;
    if (f.mode === 'hide' || f.mode === 'flee' || f.mode === 'sleep') f.mode = 'wander';
  }
  w.rngState = rng.state;
  w.formatVersion = 2;
  return w;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function migrateV2toV3(raw: any): any {
  const w = raw as World;
  w.bestiary = emptyBestiary(0);
  for (const f of w.fish) {
    if (f.departing || !f.genes || f.genes.rare === 'none' || f.genes.rare === undefined) continue;
    noteRare(w.bestiary, f, w.lastSimulatedAt);
  }
  w.formatVersion = 3;
  return w;
}
