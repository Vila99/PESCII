import { describe, expect, it } from 'vitest';
import { unreadCount } from '../../src/ui/journal';

describe('unreadCount', () => {
  it('counts entries newer than the last read', () => {
    const log = [{ t: 30, kind: 'birth' as const, text: 'c' }, { t: 20, kind: 'info' as const, text: 'b' }, { t: 10, kind: 'info' as const, text: 'a' }];
    expect(unreadCount(log, 0)).toBe(3);
    expect(unreadCount(log, 20)).toBe(1);
    expect(unreadCount(log, 30)).toBe(0);
  });
});
