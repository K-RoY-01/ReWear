import { storage } from './storage';

/** Small, synchronous UI preferences (not application data). */
export function storedFlag(key: string, fallback = false): boolean {
  return storage.read<boolean>(`rewear.ui.${key}`, fallback);
}

export function writeFlag(key: string, value: boolean) {
  storage.write(`rewear.ui.${key}`, value);
}

export function storedValue<T>(key: string, fallback: T): T {
  return storage.read<T>(`rewear.ui.${key}`, fallback);
}

export function writeValue<T>(key: string, value: T) {
  storage.write(`rewear.ui.${key}`, value);
}
