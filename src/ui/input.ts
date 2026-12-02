import { DECOR_DEFS } from '../sim/decor';
import { SURFACE_Y, WATER_LEFT, clamp, waterRight } from '../sim/geometry';
import { decorAt, fishAt, plantAt } from '../sim/query';
import type { World } from '../sim/world';
import type { Painter } from '../render/painter';

export interface InputHandlers {
  selectFish(id: number | null): void;
  feedAt(x: number): void;
  tapGlass(): void;
  decorMoved(id: number): void;
  /** Clic en el agua vacía: cierra ficha y paneles abiertos. */
  closePanels(): void;
  /** Mientras el bestiario está abierto se ignoran los clics en el lienzo y la tecla G. */
  isBlocked?(): boolean;
}

export function bindInput(canvas: HTMLCanvasElement, painter: Painter, getWorld: () => World, h: InputHandlers): void {
  let drag: { id: number; offset: number; kind: 'decor' | 'plant'; moved: boolean } | null = null;

  canvas.addEventListener('pointerdown', (e) => {
    if (h.isBlocked?.()) return;
    const c = painter.cellFromClient(e.clientX, e.clientY);
    const world = getWorld();
    const fish = fishAt(world, c.x, c.y);
    if (fish) {
      h.selectFish(fish.id);
      return;
    }
    const d = decorAt(world, c.x, c.y);
    if (d) {
      drag = { id: d.id, offset: c.x - d.x, kind: 'decor', moved: false };
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
      return;
    }
    const p = plantAt(world, c.x, c.y);
    if (p) {
      drag = { id: p.id, offset: c.x - p.x, kind: 'plant', moved: false };
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = 'grabbing';
      return;
    }
    if (c.y >= SURFACE_Y - 1 && c.y <= SURFACE_Y + 1 && c.x > 0 && c.x < getWorld().width - 1) {
      h.feedAt(c.x);
      return;
    }
    h.selectFish(null);
    h.closePanels();
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const c = painter.cellFromClient(e.clientX, e.clientY);
    const world = getWorld();
    const d = drag.kind === 'decor' ? world.decor.find((x) => x.id === drag!.id) : world.plants.find((x) => x.id === drag!.id);
    if (!d) return;
    const width = 'maxWidth' in d ? d.maxWidth : DECOR_DEFS[d.kind].width;
    const nx = clamp(Math.round(c.x - drag.offset), WATER_LEFT, waterRight(world) - width + 1);
    const dx = nx - d.x;
    d.x = nx;
    if (dx !== 0) drag.moved = true;
    if (dx !== 0) for (const egg of world.eggs) if (egg.ownerId === d.id) egg.x += dx;
  });

  const end = () => {
    if (!drag) return;
    const { id, moved } = drag;
    drag = null;
    canvas.style.cursor = '';
    if (moved) h.decorMoved(id);
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  canvas.addEventListener('dblclick', (e) => {
    if (h.isBlocked?.()) return;
    const c = painter.cellFromClient(e.clientX, e.clientY);
    if (c.x <= 1 || c.x >= getWorld().width - 2 || c.y >= getWorld().height - 2) h.tapGlass();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key !== 'g' && e.key !== 'G') return;
    if (h.isBlocked?.()) return;
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    if ((document.getElementById('dlg') as HTMLDialogElement | null)?.open) return;
    const t = e.target;
    if (t instanceof HTMLElement && (t.isContentEditable || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT')) return;
    h.tapGlass();
  });
}
