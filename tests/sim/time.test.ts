import { describe, expect, it } from 'vitest';
import { addDays, dayKey, daylight, hourOf, isNight, HOUR } from '../../src/sim/time';

const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).getTime();

describe('time helpers', () => {
  it('dayKey uses local date', () => {
    expect(dayKey(at(1, 0, 0))).toBe('2026-12-01');
    expect(dayKey(at(1, 23, 59))).toBe('2026-12-01');
    expect(dayKey(at(2, 0, 0))).toBe('2026-12-02');
  });

  it('addDays crosses month and year', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-12-01', -1)).toBe('2026-11-30');
  });

  it('hourOf returns fractional hours', () => {
    expect(hourOf(at(1, 7, 30))).toBeCloseTo(7.5);
  });

  it('isNight is true between 22:00 and 07:00', () => {
    expect(isNight(at(1, 23))).toBe(true);
    expect(isNight(at(1, 3))).toBe(true);
    expect(isNight(at(1, 7))).toBe(false);
    expect(isNight(at(1, 12))).toBe(false);
    expect(isNight(at(1, 22))).toBe(true);
  });

  it('daylight ramps at dawn and dusk', () => {
    expect(daylight(at(1, 12))).toBe(1);
    expect(daylight(at(1, 2))).toBe(0);
    expect(daylight(at(1, 7, 30))).toBeCloseTo(0.5);
    expect(daylight(at(1, 21, 30))).toBeCloseTo(0.5);
    expect(daylight(at(1, 12) + HOUR)).toBe(1);
  });
});
