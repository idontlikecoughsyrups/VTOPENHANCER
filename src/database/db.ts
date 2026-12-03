/**
 * Local persistence (IndexedDB via Dexie).
 *
 * Each Zustand slice is stored as one JSON document in a key-value table. When the
 * optional app lock is on, every document is encrypted with AES-GCM using a key derived
 * from the student's passphrase (see services/security/crypto.ts). The key exists only
 * in memory; while locked, nothing is read or written.
 * Falls back to memory if IndexedDB is unavailable (private mode, some test envs).
 */
import Dexie, { type Table } from 'dexie';
import type { StateStorage } from 'zustand/middleware';
import { decryptString, encryptString, isEncryptedBlob, type CryptoMeta } from '@/services/security/crypto';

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

/** Unencrypted row holding salt + verifier. Never contains academic data. */
export const CRYPTO_META_KEY = '__crypto_meta';

const memory = new Map<string, string>();

async function rawGet(name: string): Promise<string | null> {
  if (!db) return memory.get(name) ?? null;
  try {
    return (await db.kv.get(name))?.value ?? null;
  } catch {
    return memory.get(name) ?? null;
  }
}

async function rawSet(name: string, value: string): Promise<void> {
  memory.set(name, value);
  if (!db) return;
  try {
    await db.kv.put({ key: name, value, updatedAt: new Date().toISOString() });
  } catch {
    /* quota or blocked: memory copy still serves this session */
  }
}

// ---- encryption state (module-level, memory only) ----
let encryptionKey: CryptoKey | null = null;
let lockConfigured = false;

export async function readCryptoMeta(): Promise<CryptoMeta | null> {
  const v = await rawGet(CRYPTO_META_KEY);
  lockConfigured = v !== null;
  return v ? (JSON.parse(v) as CryptoMeta) : null;
}
export async function writeCryptoMeta(meta: CryptoMeta | null): Promise<void> {
  lockConfigured = meta !== null;
  if (meta) await rawSet(CRYPTO_META_KEY, JSON.stringify(meta));
  else {
    memory.delete(CRYPTO_META_KEY);
    if (db) await db.kv.delete(CRYPTO_META_KEY).catch(() => undefined);
  }
}
export function setEncryptionKey(key: CryptoKey | null): void {
  encryptionKey = key;
}
export function isLocked(): boolean {
  return lockConfigured && encryptionKey === null;
}

export class LockedError extends Error {
  constructor() {
    super('Local data is locked.');
  }
}

export const idbStorage: StateStorage = {
  async getItem(name) {
    if (isLocked()) throw new LockedError();
    const v = await rawGet(name);
    if (v === null) return null;
    let parsed: unknown;
    try {
      parsed = JSON.parse(v);
    } catch {
      return v;
    }
    if (!isEncryptedBlob(parsed)) return v;
    if (!encryptionKey) throw new LockedError();
    return decryptString(encryptionKey, parsed);
  },
  async setItem(name, value) {
    // Never write while locked: that could overwrite encrypted data with an empty state.
    if (isLocked()) return;
    if (lockConfigured && encryptionKey) return rawSet(name, JSON.stringify(await encryptString(encryptionKey, value)));
    return rawSet(name, value);
  },
  async removeItem(name) {
    memory.delete(name);
    if (db) await db.kv.delete(name).catch(() => undefined);
  },
};

/** Delete every locally stored record, including the lock. */
export async function clearAllLocalData(): Promise<void> {
  memory.clear();
  encryptionKey = null;
  lockConfigured = false;
  if (db) await db.kv.clear();
  try {
    localStorage.clear();
  } catch {
    /* ignore */
  }
  if (typeof caches !== 'undefined') {
    for (const k of await caches.keys()) if (k.startsWith('vtop-enhancer-')) await caches.delete(k);
  }
}
