import type { LogEntry, World } from '../sim/world';

let lastKey = '';

export function unreadCount(log: LogEntry[], readAt: number): number {
  return log.filter((e) => e.t > readAt).length;
}

export function renderJournal(el: HTMLElement, log: LogEntry[], readAt: number): void {
  const key = log.length ? `${log[0].t}|${log[0].text}|${log.length}|${readAt}` : `|${readAt}`;
  if (key === lastKey) return;
  lastKey = key;
  el.replaceChildren(
    ...log.map((e) => {
      const li = document.createElement('li');
      li.className = `log-${e.kind}${e.t > readAt ? ' new' : ''}`;
      const time = document.createElement('time');
      time.dateTime = new Date(e.t).toISOString();
      time.textContent = new Date(e.t).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      li.append(time, ' ', e.text);
      return li;
    }),
  );
}

export interface JournalHandlers {
  getWorld(): World;
  onOpen(): void;
}

export interface JournalControl {
  close(): void;
  /** Redibuja el panel si está abierto, conservando el resalte de la apertura. */
  refresh(): void;
}

export function bindJournal(h: JournalHandlers): JournalControl {
  const btn = document.getElementById('btn-journal') as HTMLButtonElement;
  const panel = document.getElementById('journal-panel') as HTMLElement;
  const list = document.getElementById('journal') as HTMLElement;
  let openReadAt = 0;
  const close = () => {
    panel.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
  };
  btn.addEventListener('click', () => {
    if (!panel.hidden) {
      close();
      return;
    }
    const w = h.getWorld();
    openReadAt = w.journalReadAt;
    renderJournal(list, w.log, openReadAt);
    panel.hidden = false;
    btn.setAttribute('aria-expanded', 'true');
    // El resalte de «nuevas» se ve en esta apertura; el contador se pone a 0 al marcar como leído.
    h.onOpen();
    panel.focus();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.hidden && !(document.getElementById('dlg') as HTMLDialogElement).open) close();
  });
  document.addEventListener('pointerdown', (e) => {
    if (panel.hidden) return;
    const t = e.target as Node;
    if (!panel.contains(t) && !btn.contains(t)) close();
  });
  return {
    close,
    refresh: () => {
      if (!panel.hidden) renderJournal(list, h.getWorld().log, openReadAt);
    },
  };
}
