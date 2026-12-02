import { canClean, canFeed } from '../sim/feeding';
import { unseenCount } from '../sim/bestiary';
import { popLimit, population, type World } from '../sim/world';
import { formatDuration, msUntilMidnight } from './format';
import { unreadCount } from './journal';

export interface ControlHandlers {
  feed(): void;
  clean(): void;
  toggleLight(): void;
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const compact = window.matchMedia('(max-width: 700px)');

export function bindControls(h: ControlHandlers): void {
  $('btn-feed').addEventListener('click', () => {
    // En escritorio el botón deshabilitado no hace nada; en móvil el toque muestra el aviso.
    if ($('btn-feed').getAttribute('aria-disabled') === 'true' && !compact.matches) return;
    h.feed();
  });
  $('btn-clean').addEventListener('click', () => h.clean());
  $('btn-light').addEventListener('click', () => h.toggleLight());
}

function setText(el: HTMLElement, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

/** Cambia el texto visible, el aria-label y el title sin tocar el icono. */
function setLabel(btn: HTMLElement, text: string, full = text): void {
  setText(btn.querySelector('.label') as HTMLElement, text);
  if (btn.getAttribute('aria-label') !== full) btn.setAttribute('aria-label', full);
  if (btn.title !== full) btn.title = full;
}

export function updateStatus(world: World, now: number): void {
  const feedBtn = $<HTMLButtonElement>('btn-feed');
  const fed = !canFeed(world, now);
  if (feedBtn.getAttribute('aria-disabled') !== String(fed)) feedBtn.setAttribute('aria-disabled', String(fed));
  setLabel(feedBtn, fed ? `Comida en ${formatDuration(msUntilMidnight(now))}` : 'Dar de comer');
  const cleanBtn = $<HTMLButtonElement>('btn-clean');
  cleanBtn.disabled = !canClean(world, now);
  setLabel(cleanBtn, cleanBtn.disabled ? 'Limpia mañana' : 'Limpiar');
  const light = $<HTMLButtonElement>('btn-light');
  light.setAttribute('aria-pressed', String(world.lightOn));
  setLabel(light, world.lightOn ? 'Luz nocturna: encendida' : 'Luz nocturna: apagada');
  const unread = unreadCount(world.log, world.journalReadAt);
  const badge = $('journal-badge');
  badge.hidden = unread === 0;
  setText(badge, unread > 99 ? '99+' : String(unread));
  const unseen = unseenCount(world.bestiary);
  const bookBadge = $('book-badge');
  bookBadge.hidden = unseen === 0;
  setText(bookBadge, String(unseen));
  setText($('st-streak'), `♥ ${world.streak}`);
  setText($('st-pop'), `Peces ${population(world)}/${popLimit(world)}`);
  setText($('st-dirt'), `Suciedad ${Math.round(world.dirt)}%`);
}

let toastTimer = 0;

export function showToast(text: string): void {
  const el = $('toast');
  el.textContent = text;
  el.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove('show'), 3000);
}
