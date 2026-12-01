import type { LogEntry } from '../sim/world';

let lastKey = '';

export function renderJournal(el: HTMLElement, log: LogEntry[]): void {
  const key = log.length ? `${log[0].t}|${log[0].text}|${log.length}` : '';
  if (key === lastKey) return;
  lastKey = key;
  el.replaceChildren(
    ...log.map((e) => {
      const li = document.createElement('li');
      li.className = `log-${e.kind}`;
      const time = document.createElement('time');
      time.dateTime = new Date(e.t).toISOString();
      time.textContent = new Date(e.t).toLocaleString('es', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      li.append(time, ' ', e.text);
      return li;
    }),
  );
}
