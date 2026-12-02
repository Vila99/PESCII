import { describe, expect, it } from 'vitest';
import { createTabLock, LOCK_STALE_MS } from '../../src/storage/tabLock';

class MemoryStorage {
  private m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, v); }
  removeItem(k: string) { this.m.delete(k); }
}

describe('tab lock', () => {
  it('lets only one tab hold the lock until it goes stale', () => {
    const s = new MemoryStorage();
    let t = 1000;
    const a = createTabLock(s, 'A', () => t);
    const b = createTabLock(s, 'B', () => t);
    expect(a.tryAcquire()).toBe(true);
    expect(b.tryAcquire()).toBe(false);
    t += 2000;
    expect(a.heartbeat()).toBe(true);
    expect(b.tryAcquire()).toBe(false);
    t += LOCK_STALE_MS + 1;
    expect(b.tryAcquire()).toBe(true);
    expect(a.heartbeat()).toBe(false);
  });

  it('treats a lock stamped in the future as stale', () => {
    const s = new MemoryStorage();
    const a = createTabLock(s, 'A', () => 1_000_000);
    const b = createTabLock(s, 'B', () => 1000);
    expect(a.tryAcquire()).toBe(true);
    expect(b.tryAcquire()).toBe(true);
  });

  it('release frees the lock for others', () => {
    const s = new MemoryStorage();
    const a = createTabLock(s, 'A', () => 0);
    const b = createTabLock(s, 'B', () => 0);
    a.tryAcquire();
    a.release();
    expect(b.tryAcquire()).toBe(true);
  });
});
