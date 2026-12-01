import { describe, expect, it } from 'vitest';
import { formatAgeDays, formatDuration, formatSummary, msUntilMidnight } from '../../src/ui/format';
import { DAY, HOUR, MINUTE } from '../../src/sim/time';

const base = { births: 0, rareBirths: [], farewells: [], arrivals: [], elapsedMs: 14 * HOUR, dirtBefore: 10, dirtAfter: 12 };

describe('format', () => {
  it('formats durations', () => {
    expect(formatDuration(3 * DAY + 4 * HOUR)).toBe('3 d 4 h');
    expect(formatDuration(2 * DAY)).toBe('2 d');
    expect(formatDuration(5 * HOUR + 12 * MINUTE)).toBe('5 h 12 min');
    expect(formatDuration(30 * 1000)).toBe('1 min');
  });

  it('formats ages', () => {
    expect(formatAgeDays(HOUR)).toBe('menos de 1 día');
    expect(formatAgeDays(DAY * 1.5)).toBe('1 día');
    expect(formatAgeDays(DAY * 9)).toBe('9 días');
  });

  it('time until midnight', () => {
    expect(msUntilMidnight(new Date(2026, 11, 1, 22, 30).getTime())).toBe(90 * MINUTE);
  });

  it('says nothing after a short absence', () => {
    expect(formatSummary({ ...base, elapsedMs: 5 * MINUTE })).toEqual([]);
  });

  it('summarizes what happened', () => {
    const lines = formatSummary({ ...base, births: 3, rareBirths: ['Coral'], farewells: ['Nilo', 'Pebu'], arrivals: [], dirtAfter: 20 });
    expect(lines).toEqual([
      'Mientras no estabas (14 h):',
      'Nacieron 3 crías.',
      '¡Coral nació con un color raro ✦!',
      'Se despidieron Nilo y Pebu.',
      'La pecera se ensució un poco.',
    ]);
  });

  it('reports calm when nothing happened', () => {
    expect(formatSummary(base)).toEqual(['Mientras no estabas (14 h):', 'Todo tranquilo por aquí.']);
  });
});
