import { canClean, canFeed } from '../sim/feeding';
import { popLimit, population, type World } from '../sim/world';
import { formatDuration, msUntilMidnight } from './format';

export interface ControlHandlers {
  feed(): void;
  clean(): void;
  toggleLight(): void;
  exportWorld(): void;
  importFile(file: File): void;
}

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export function bindControls(h: ControlHandlers): void {
  $('btn-feed').addEventListener('click', () => h.feed());
  $('btn-clean').addEventListener('click', () => h.clean());
  $('btn-light').addEventListener('click', () => h.toggleLight());
  $('btn-export').addEventListener('click', () => h.exportWorld());
  const input = $<HTMLInputElement>('file-import');
  input.addEventListener('change', () => {
    const file = input.files?.[0];
    if (file) h.importFile(file);
    input.value = '';
  });
}

function setText(el: HTMLElement, text: string): void {
  if (el.textContent !== text) el.textContent = text;
}

export function updateStatus(world: World, now: number): void {
  const feedBtn = $<HTMLButtonElement>('btn-feed');
  const fed = !canFeed(world, now);
  feedBtn.disabled = fed;
  setText(feedBtn, fed ? `Comida en ${formatDuration(msUntilMidnight(now))}` : 'Dar de comer');
  const cleanBtn = $<HTMLButtonElement>('btn-clean');
  cleanBtn.disabled = !canClean(world, now);
  setText(cleanBtn, cleanBtn.disabled ? 'Limpia de nuevo mañana' : 'Limpiar');
  const light = $<HTMLButtonElement>('btn-light');
  light.setAttribute('aria-pressed', String(world.lightOn));
  setText(light, world.lightOn ? 'Luz nocturna: encendida' : 'Luz nocturna: apagada');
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
