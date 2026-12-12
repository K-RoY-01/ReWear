/**
 * Namespaced, failure-tolerant localStorage helpers.
 *
 * Private browsing, quota limits and disabled storage all throw — every call
 * is guarded so the app degrades to in-memory state instead of crashing.
 */
type Listener = () => void;
const listeners = new Map<string, Set<Listener>>();

export const storage = {
  available: (() => {
    try {
      const probe = '__rewear_probe__';
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
      return true;
    } catch {
      return false;
    }
  })(),

  read<T>(key: string, fallback: T): T {
    if (!this.available) return fallback;
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  },

  write<T>(key: string, value: T): void {
    if (this.available) {
      try {
        window.localStorage.setItem(key, JSON.stringify(value));
      } catch {
        /* quota exceeded — keep the in-memory copy */
      }
    }
    listeners.get(key)?.forEach((fn) => fn());
  },

  remove(key: string): void {
    if (this.available) {
      try {
        window.localStorage.removeItem(key);
      } catch {
        /* noop */
      }
    }
    listeners.get(key)?.forEach((fn) => fn());
  },

  /** Fire subscribers without touching stored data — used when the session moved to another area. */
  notify(key: string): void {
    listeners.get(key)?.forEach((fn) => fn());
  },

  /** Subscribe to writes for a key (used by cross-tab sync). */
  subscribe(key: string, fn: Listener) {
    const set = listeners.get(key) ?? new Set<Listener>();
    set.add(fn);
    listeners.set(key, set);
    return () => set.delete(fn);
  },
};

export function registerCrossTabSync(keys: string[], onChange: () => void) {
  if (typeof window === 'undefined') return;
  window.addEventListener('storage', (event) => {
    if (event.key && keys.includes(event.key)) onChange();
  });
}
