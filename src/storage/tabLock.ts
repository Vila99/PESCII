export const LOCK_KEY = 'pecera.lock';
export const LOCK_STALE_MS = 6000;

type LockStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

export interface TabLock {
  tryAcquire(): boolean;
  /** Renueva el bloqueo; devuelve false si otra pestaña lo tiene. */
  heartbeat(): boolean;
  release(): void;
}

export function createTabLock(storage: LockStorage, tabId: string, now: () => number): TabLock {
  const read = (): { id: string; t: number } | null => {
    try {
      const v = storage.getItem(LOCK_KEY);
      return v ? JSON.parse(v) : null;
    } catch {
      return null;
    }
  };
  const tryAcquire = (): boolean => {
    const cur = read();
    if (cur && cur.id !== tabId) {
      const age = now() - cur.t;
      if (age >= 0 && age <= LOCK_STALE_MS) return false;
    }
    storage.setItem(LOCK_KEY, JSON.stringify({ id: tabId, t: now() }));
    return true;
  };
  return {
    tryAcquire,
    heartbeat: tryAcquire,
    release: () => {
      if (read()?.id === tabId) storage.removeItem(LOCK_KEY);
    },
  };
}
