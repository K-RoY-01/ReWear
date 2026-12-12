/**
 * Demo database.
 *
 * A single source of truth for demo mode: one seeded object persisted in
 * localStorage. Every page reads and writes through the services in
 * `src/services/*`, which delegate here when no REST backend is configured —
 * that is what keeps the dashboard, wardrobe, marketplace and sustainability
 * pages consistent with each other.
 */
import { config } from '@/constants/config';
import { storage } from '@/lib/storage';
import { createSeedDatabase, DEMO_DB_VERSION } from '@/mocks/seed';
import type { DemoDatabase } from '@/types';

let cache: DemoDatabase | null = null;

function isValid(db: unknown): db is DemoDatabase {
  if (!db || typeof db !== 'object') return false;
  const candidate = db as Partial<DemoDatabase>;
  return (
    candidate.version === DEMO_DB_VERSION &&
    Array.isArray(candidate.wardrobe) &&
    Array.isArray(candidate.listings) &&
    Array.isArray(candidate.users)
  );
}

export function getDb(): DemoDatabase {
  if (cache) return cache;
  const stored = storage.read<DemoDatabase | null>(config.demo.storageKey, null);
  if (isValid(stored)) {
    cache = stored;
  } else {
    cache = createSeedDatabase();
    storage.write(config.demo.storageKey, cache);
  }
  return cache;
}

/** Read-only transaction helper. */
export function readDb<T>(selector: (db: DemoDatabase) => T): T {
  return selector(getDb());
}

/** Write transaction helper — persists and returns the selector's result. */
export function writeDb<T>(mutator: (db: DemoDatabase) => T): T {
  const db = getDb();
  const result = mutator(db);
  cache = db;
  storage.write(config.demo.storageKey, db);
  return result;
}

export function resetDb(): DemoDatabase {
  cache = createSeedDatabase();
  storage.write(config.demo.storageKey, cache);
  return cache;
}

export function exportDb() {
  return JSON.stringify(getDb(), null, 2);
}

/** Simulated network latency so loading states are real, not decorative. */
export function latency(): Promise<void> {
  const { min, max } = config.demo.latencyMs;
  const ms = Math.round(min + Math.random() * (max - min));
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export const demoDbMeta = {
  storageKey: config.demo.storageKey,
  version: DEMO_DB_VERSION,
  reset: resetDb,
};
