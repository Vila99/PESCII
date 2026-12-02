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

export function bindControls(h: ControlHandlers): void {
  $('btn-feed').addEventListener('click', () => h.feed());
  $('btn-clean').addEventListener('click', () => h.clean());
  $('btn-light').addEventListener('click', () => h.toggleLight());
}

function setText(el: HTMLElement, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

const compact = window.matchMedia('(max-width: 700px)');

export function updateStatus(world: World, now: number): void {
  const short = compact.matches;
  const feedBtn = $<HTMLButtonElement>('btn-feed');
  const fed = !canFeed(world, now);
  feedBtn.disabled = fed;
  setText(feedBtn, short ? (fed ? `[${formatDuration(msUntilMidnight(now))}]` : feedBtn.dataset.short!) : fed ? `Comida en ${formatDuration(msUntilMidnight(now))}` : 'Dar de comer');
  const cleanBtn = $<HTMLButtonElement>('btn-clean');
  cleanBtn.disabled = !canClean(world, now);
  setText(cleanBtn, short ? cleanBtn.dataset.short! : cleanBtn.disabled ? 'Limpia mañana' : 'Limpiar');
  const light = $<HTMLButtonElement>('btn-light');
  light.setAttribute('aria-pressed', String(world.lightOn));
  setText(light, short ? light.dataset.short! : world.lightOn ? 'Luz nocturna: encendida' : 'Luz nocturna: apagada');
  setText($('btn-journal').querySelector('.lbl') as HTMLElement, short ? $('btn-journal').dataset.short! : 'Diario');
  const unread = unreadCount(world.log, world.journalReadAt);
  const badge = $('journal-badge');
  badge.hidden = unread === 0;
  setText(badge, unread > 99 ? '99+' : String(unread));
  setText($('btn-book').querySelector('.lbl') as HTMLElement, short ? $('btn-book').dataset.short! : 'Bestiario');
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
