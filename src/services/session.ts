/**
 * Session handling. In demo mode the session is a local record that the UI
 * always labels as demo — it is never described as a verified login.
 */
import { config } from '@/constants/config';
import { storage } from '@/lib/storage';
import type { AuthSession } from '@/types';

const KEY = config.demo.sessionKey;

export function readSession(): AuthSession | null {
  return storage.read<AuthSession | null>(KEY, null);
}

export function writeSession(session: AuthSession | null) {
  if (session) storage.write(KEY, session);
  else storage.remove(KEY);
}

export function currentUserId(): string {
  return readSession()?.userId ?? '';
}

export function subscribeToSession(fn: () => void) {
  return storage.subscribe(KEY, fn);
}
