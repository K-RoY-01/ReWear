/**
 * Session handling. In demo mode the session is a local record that the UI
 * always labels as demo — it is never described as a verified login.
 *
 * Where that record lives is what "Remember me" controls:
 *   remember = true  → localStorage: survives closing the browser
 *   remember = false → sessionStorage: cleared when the browser closes
 * Keeping both here means demo mode and API mode (where the httpOnly cookie's
 * lifetime carries the choice) feel the same to the user.
 */
import { config } from '@/constants/config';
import { storage } from '@/lib/storage';
import type { AuthSession } from '@/types';

const KEY = config.demo.sessionKey;

/** sessionStorage equivalent of the localStorage helpers, guarded the same way. */
function ephemeral() {
  const available = (() => {
    try {
      window.sessionStorage.setItem('__rewear_probe__', '1');
      window.sessionStorage.removeItem('__rewear_probe__');
      return true;
    } catch {
      return false;
    }
  })();

  return {
    read<T>(fallback: T): T {
      if (!available) return fallback;
      try {
        const raw = window.sessionStorage.getItem(KEY);
        return raw ? (JSON.parse(raw) as T) : fallback;
      } catch {
        return fallback;
      }
    },
    write(value: unknown): void {
      if (!available) return;
      try {
        window.sessionStorage.setItem(KEY, JSON.stringify(value));
      } catch {
        /* quota exceeded */
      }
    },
    remove(): void {
      if (!available) return;
      try {
        window.sessionStorage.removeItem(KEY);
      } catch {
        /* noop */
      }
    },
  };
}

export function readSession(): AuthSession | null {
  // The long-lived record wins; the session-only one is the fallback.
  return storage.read<AuthSession | null>(KEY, null) ?? ephemeral().read<AuthSession | null>(null);
}

/**
 * @param remember false stores the record for this browser session only — the
 *   mirror of a session cookie in API mode.
 */
export function writeSession(session: AuthSession | null, remember = true) {
  const shortLived = ephemeral();
  if (!session) {
    storage.remove(KEY);
    shortLived.remove();
    return;
  }
  if (remember) {
    shortLived.remove(); // one record, not two that can disagree
    storage.write(KEY, session);
    return;
  }
  storage.remove(KEY);
  shortLived.write(session);
  storage.notify(KEY); // the record lives elsewhere now, but the UI must still re-render
}

export function currentUserId(): string {
  return readSession()?.userId ?? '';
}

export function subscribeToSession(fn: () => void) {
  return storage.subscribe(KEY, fn);
}
