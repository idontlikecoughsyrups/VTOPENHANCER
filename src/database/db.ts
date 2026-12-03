/**
 * Local persistence (IndexedDB via Dexie).
 *
 * Phase 1 stores each Zustand slice as one JSON document in a key-value table, so data
 * survives reloads and works offline. Phase 3 moves academic records into per-entity
 * tables with indexes and snapshot history (see database/README in docs).
 * Falls back to memory if IndexedDB is unavailable (private mode, tests).
 */
import Dexie, { type Table } from 'dexie';
import type { StateStorage } from 'zustand/middleware';

interface KvRow {
  key: string;
  value: string;
  updatedAt: string;
}

class VtopEnhancerDB extends Dexie {
  kv!: Table<KvRow, string>;
  constructor() {
    super('vtop-enhancer');
    this.version(1).stores({ kv: 'key' });
  }
}

export const storageAvailable = typeof indexedDB !== 'undefined';
export const db = storageAvailable ? new VtopEnhancerDB() : null;

const memory = new Map<string, string>();

export const idbStorage: StateStorage = {
  async getItem(name) {
    if (!db) return memory.get(name) ?? null;
    try {
      return (await db.kv.get(name))?.value ?? null;
    } catch {
      return memory.get(name) ?? null;
    }
  },
  async setItem(name, value) {
    memory.set(name, value);
    if (!db) return;
    try {
      await db.kv.put({ key: name, value, updatedAt: new Date().toISOString() });
    } catch {
      /* quota or blocked: memory copy still serves this session */
    }
  },
  async removeItem(name) {
    memory.delete(name);
    if (db) await db.kv.delete(name).catch(() => undefined);
  },
};

/** Delete every locally stored record. */
export async function clearAllLocalData(): Promise<void> {
  memory.clear();
  if (db) await db.kv.clear();
  try {
    localStorage.clear();
  } catch {
    /* ignore */
  }
}
