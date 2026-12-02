import type { CatchupSummary } from '../sim/catchup';
import { DAY, HOUR, MINUTE } from '../sim/time';

export function formatDuration(ms: number): string {
  if (ms >= DAY) {
    const d = Math.floor(ms / DAY);
    const h = Math.floor((ms % DAY) / HOUR);
    return h ? `${d} d ${h} h` : `${d} d`;
  }
  if (ms >= HOUR) {
    const h = Math.floor(ms / HOUR);
    const m = Math.floor((ms % HOUR) / MINUTE);
    return m ? `${h} h ${m} min` : `${h} h`;
  }
  return `${Math.max(1, Math.floor(ms / MINUTE))} min`;
}

export function formatAgeDays(ms: number): string {
  const d = Math.floor(ms / DAY);
  if (d < 1) return 'menos de 1 día';
  return `${d} ${d === 1 ? 'día' : 'días'}`;
}

export function msUntilMidnight(now: number): number {
  const d = new Date(now);
  d.setHours(24, 0, 0, 0);
  return d.getTime() - now;
}

function list(names: string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}

export function formatSummary(s: CatchupSummary): string[] {
  if (s.elapsedMs < 10 * MINUTE) return [];
  const lines = [`Mientras no estabas (${formatDuration(s.elapsedMs)}):`];
  if (s.births === 1) lines.push('Nació 1 cría.');
  else if (s.births > 1) lines.push(`Nacieron ${s.births} crías.`);
  if (s.rareBirths.length) {
    lines.push(`¡${list(s.rareBirths)} ${s.rareBirths.length === 1 ? 'nació' : 'nacieron'} con un color raro ✦!`);
  }
  if (s.farewells.length) {
    lines.push(`${s.farewells.length === 1 ? 'Se despidió' : 'Se despidieron'} ${list(s.farewells)}.`);
  }
  if (s.arrivals.length) {
    lines.push(`${s.arrivals.length === 1 ? 'Llegó' : 'Llegaron'} de la tienda: ${list(s.arrivals)}.`);
  }
  const dd = s.dirtAfter - s.dirtBefore;
  if (dd >= 25) lines.push('La pecera se ensució bastante. Quizá toque limpiar.');
  else if (dd >= 5) lines.push('La pecera se ensució un poco.');
  if (lines.length === 1) lines.push('Todo tranquilo por aquí.');
  return lines;
}
