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

const PAN_THRESHOLD = 6;

export function bindInput(canvas: HTMLCanvasElement, painter: Painter, getWorld: () => World, h: InputHandlers, scroller?: HTMLElement): void {
  let drag: { id: number; offset: number; kind: 'decor' | 'plant'; moved: boolean } | null = null;
  type TapAction = { kind: 'fish'; id: number } | { kind: 'feed'; x: number } | { kind: 'water' };
  let pan: { pointerId: number; startX: number; startScroll: number; moved: boolean; action: TapAction } | null = null;
  const canPan = () => !!scroller && scroller.scrollWidth > scroller.clientWidth + 1;

  canvas.addEventListener('pointerdown', (e) => {
    if (h.isBlocked?.()) return;
    if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const c = painter.cellFromClient(e.clientX, e.clientY);
    const world = getWorld();
    const panning = !!scroller && canPan();
    const startPan = (action: TapAction) => {
      pan = { pointerId: e.pointerId, startX: e.clientX, startScroll: scroller!.scrollLeft, moved: false, action };
      canvas.setPointerCapture(e.pointerId);
    };
    const fish = fishAt(world, c.x, c.y);
    if (fish) {
      if (panning) startPan({ kind: 'fish', id: fish.id });
      else h.selectFish(fish.id);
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
      if (panning) startPan({ kind: 'feed', x: c.x });
      else h.feedAt(c.x);
      return;
    }
    if (panning) {
      startPan({ kind: 'water' });
      return;
    }
    h.selectFish(null);
    h.closePanels();
  });

  canvas.addEventListener('pointermove', (e) => {
    if (pan && scroller && e.pointerId === pan.pointerId) {
      const dx = e.clientX - pan.startX;
      if (Math.abs(dx) >= PAN_THRESHOLD) pan.moved = true;
      if (pan.moved) scroller.scrollLeft = pan.startScroll - dx;
      return;
    }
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

  const end = (e: PointerEvent) => {
    if (pan) {
      if (e.pointerId !== pan.pointerId) return;
      const { moved, action } = pan;
      pan = null;
      // Un pointercancel no es un toque: solo termina el gesto.
      if (moved || e.type === 'pointercancel') return;
      if (action.kind === 'fish') h.selectFish(action.id);
      else if (action.kind === 'feed') h.feedAt(action.x);
      else {
        h.selectFish(null);
        h.closePanels();
      }
      return;
    }
    if (!drag) return;
    const { id, moved } = drag;
    drag = null;
    canvas.style.cursor = '';
    if (moved) h.decorMoved(id);
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  canvas.addEventListener(
    'wheel',
    (e) => {
      if (!scroller || !canPan() || h.isBlocked?.()) return;
      const dx = e.deltaX || (e.shiftKey ? e.deltaY : 0);
      if (!dx) return;
      e.preventDefault();
      scroller.scrollLeft += dx;
    },
    { passive: false },
  );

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
