export const SECOND = 1000;
export const MINUTE = 60 * SECOND;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;

const pad = (n: number) => String(n).padStart(2, '0');

/** Clave del día natural local: 'YYYY-MM-DD'. Ordenable como texto. */
export function dayKey(ms: number): string {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addDays(key: string, n: number): string {
  const [y, m, d] = key.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + n, 12).getTime());
}

export function hourOf(ms: number): number {
  const d = new Date(ms);
  return d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
}

export function isNight(ms: number): boolean {
  const h = hourOf(ms);
  return h >= 22 || h < 7;
}

/** 0 = noche cerrada, 1 = pleno día; rampas 7–8 h y 21–22 h. */
export function daylight(ms: number): number {
  const h = hourOf(ms);
  if (h >= 8 && h < 21) return 1;
  if (h >= 22 || h < 7) return 0;
  if (h < 8) return h - 7;
  return 22 - h;
}
