import { DECOR_DEFS } from '../sim/decor';
import { SURFACE_Y, WATER_LEFT, clamp, waterRight } from '../sim/geometry';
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
    if (c.y >= SURFACE_Y - 1 && c.y <= SURFACE_Y + 1 && c.x > 0 && c.x < getWorld().width - 1) {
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
    const nx = clamp(Math.round(c.x - drag.offset), WATER_LEFT, waterRight(getWorld()) - DECOR_DEFS[d.kind].width + 1);
    const dx = nx - d.x;
    d.x = nx;
    if (dx !== 0) for (const e of getWorld().eggs) if (e.ownerId === d.id) e.x += dx;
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
    if (c.x <= 1 || c.x >= getWorld().width - 2 || c.y >= getWorld().height - 2) h.tapGlass();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key !== 'g' && e.key !== 'G') return;
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if ((document.getElementById('dlg') as HTMLDialogElement | null)?.open) return;
    const t = e.target;
    if (t instanceof HTMLElement && (t.isContentEditable || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
    h.tapGlass();
  });
}
